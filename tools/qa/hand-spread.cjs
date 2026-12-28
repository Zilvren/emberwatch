'use strict';
// Samples use the real hand component, not a replacement game session.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const root = path.resolve(__dirname, '../..');
const before = process.argv.includes('--before');
const out = path.resolve(root, process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright',
    'hand-spread', before ? 'before' : 'after');
assert.ok(out.startsWith(path.join(root, 'output/playwright') + path.sep));
fs.mkdirSync(out,{recursive:true});
const kinds = ['b1','b3','21','b4','56','b2','22','38','05','37'];
function fixture(n) {
    const load=require('../load-ts.cjs').createGameLoader();
    const {SurvivalGame}=load(path.join(root,'assets/game/core/SurvivalGame.ts'));
    const {FOUR_SUIT_SCENARIO}=load(path.join(root,'assets/game/core/content/GameScenario.ts'));
    const {FourSuitSaves}=load(path.join(root,'assets/game/infrastructure/FourSuitSaves.ts'));
    const values=new Map();
    const save=new FourSuitSaves({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)});
    const run=new SurvivalGame(17,FOUR_SUIT_SCENARIO);
    run.supplies = 30;
    run.storedRelics = { keeper_watch: 1 };
    assert.ok(run.start('standard', 'keeper_watch').ok);
    kinds.forEach((code,i)=>run.cards[i].kind='suit_'+code);
    assert.ok(run.startPreviewEncounter('s04','s05').ok);
    const b=run.battle, pile=[...b.hand,...b.draw,...b.discard];
    b.hand=kinds.slice(0,n).map(code=>pile.splice(pile.findIndex(c=>c.kind==='suit_'+code),1)[0]);
    b.draw=pile;b.discard=[];
    b.suit.face='♠';b.suit.lit=['♠'];
    save.save(run.exportState());
    return {key:save.key,body:values.get(save.key)};
}
async function run(page, url) {
    const errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    await page.goto(url+'/?seed=17&save=off&preview=encounter&enemy=s04&partner=s05');
    await page.waitForFunction(()=>globalThis.__emberUI?.snapshot()?.ready &&
        __emberUI.snapshot().phase==='battle'&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion?.dealing,null,{timeout:45000});
    const saved=await page.evaluate(()=>__survivalGame.exportState());
    const show=async n=>{
        await page.mouse.move(3,3);
        await page.evaluate(({kinds,n})=>{
            const d=cc.director.getScene().getComponentInChildren('GameDirector');
            const battle=d.game.battle;
            const hand=kinds.slice(0,n).map((k,i)=>({id:'sample-'+i,kind:'suit_'+k}));
            const view=Object.create(d.game,{battle:{value:{...battle,hand}}});
            d.hand.refresh(view,'',false,true,true);
        },{n,kinds});
        await page.waitForTimeout(210);
    };
    const capture=async()=>page.evaluate(()=>{
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        const cv=document.querySelector('#GameCanvas').getBoundingClientRect();
        const k=Math.min(cv.width/1440,cv.height/900);
        const left=cv.x+cv.width/2-720*k, bottom=cv.y+cv.height/2+450*k;
        const entries=d.hand.entries();
        return entries.map((c,index)=>{
            const n=c.node,t=c.titleLabel.node,type=c.typeLabel.node;
            const face=c.visualRoot,ui=n.getComponent('cc.UITransform');
            const b=type.getComponent('cc.UITransform').getBoundingBoxToWorld();
            const next=entries[index+1]?.node.getComponent('cc.UITransform');
            const labels=[c.titleLabel,c.typeLabel,c.effectLabel,c.descriptionLabel];
            const textBottom=Math.min(...labels.filter(label=>label.node.activeInHierarchy&&label.string)
                .map(label=>label.node.getComponent('cc.UITransform').getBoundingBoxToWorld().yMin));
            const clearOfNeighbor=!next || labels.every(label=>{
                if(!label.node.activeInHierarchy || !label.string)return true;
                const box=label.node.getComponent('cc.UITransform');
                for(const sx of [-1,1])for(const sy of [-1,1]){
                    const p=box.convertToWorldSpaceAR(new cc.Vec3(box.width*sx/2,box.height*sy/2,0));
                    if(next.convertToNodeSpaceAR(p).x > -next.width/2+.7)return false;
                }
                return true;
            });
            return {id:c.cardId,name:c.titleLabel.string,type:c.typeLabel.string,typeVisible:type.activeInHierarchy,
                rules:c.effectLabel.node.activeInHierarchy,extra:c.descriptionLabel.node.activeInHierarchy,
                clearOfNeighbor, textClear:cv.height-bottom+textBottom*k,
                effect:c.effectLabel.string, description:c.descriptionLabel.string,
                hasDie:!!c.hasDieDivider,
                under:cv.height-bottom+face.getComponent('cc.UITransform').getBoundingBoxToWorld().yMin*k,
                hover:c.inspect().hovered,front:n.getSiblingIndex()===n.parent.children.length-1,
                w:ui.width*face.worldScale.x*k,scale:n.scale.x,tx:left+t.worldPosition.x*k,ty:bottom-t.worldPosition.y*k,
                x:left+type.worldPosition.x*k,y:bottom-type.worldPosition.y*k,clear:cv.height-bottom+b.yMin*k,angle:n.angle,
                width:c.titleLabel.getComponent('cc.UITransform').width*t.scale.x,
                font:c.titleLabel.fontSize*t.scale.x,baseline:n.worldPosition.y*k};
        });
    });
    const observations={};
    const frames=before?[[1440,900]]:[[1440,900],[1280,720],[1024,768],[390,844]];
    for(const [width,height] of frames) {
        await page.setViewportSize({width,height});await page.waitForTimeout(230);
        let lastWidth=Infinity;
        for(const n of (before ? [5,8,10] : Array.from({length:kinds.length},(_,i)=>i+1))) {
            await show(n);
            const name=width+'-'+n;
            const rows=await capture();
            observations[name]=rows;
            await page.screenshot({path:path.join(out,name+'.png')});
            const step=(rows.at(-1).tx-rows[0].tx)/Math.max(1,n-1);
            console.log(name,'width',rows[0].w.toFixed(1),'step at titles',step.toFixed(1),'types',rows.filter(c=>c.typeVisible).length,'min clearance',Math.min(...rows.map(c=>c.clear)).toFixed(1));
            if(before) continue;
            assert.equal(rows.length,n);
            assert.ok(rows[0].w<lastWidth, name+' must shrink on every draw');
            lastWidth=rows[0].w;
            const mid = rows[Math.floor(rows.length / 2)];
            assert.ok(rows.every(c=>c.typeVisible&&c.rules&&c.extra&&c.hasDie),
                name+' '+JSON.stringify(rows.filter(c=>!c.hasDie||!c.rules||!c.typeVisible)));
            assert.ok(mid.textClear>=0, name+' middle card description clipped: '+mid.textClear);
            if(n===1||n===5||n===10)for(let idx=0; idx<rows.length; idx++) {
                const c = rows[idx];
                const next = rows[idx + 1];
                // Aim inside the card's uncovered left strip when densely overlapped on narrow screens.
                const aimX = next ? Math.min(c.tx, c.tx - c.w * 0.25) : c.tx;
                await page.mouse.move(aimX, c.ty);
                await page.waitForTimeout(45);
                const hovered=(await capture()).filter(t=>t.hover);
                assert.equal(hovered.length,1,name+' '+c.id);
                assert.equal(hovered[0].id,c.id);
                assert.ok(hovered[0].front&&hovered[0].rules&&hovered[0].typeVisible);
                assert.ok(hovered[0].w>=c.w-.01, name+' must not shrink on focus');
                if(c.id==='sample-4')await page.screenshot({path:path.join(out,name+'-raised.png')});
            }
        }
    }
    assert.deepEqual(await page.evaluate(()=>__survivalGame.exportState()),saved);
    if(!before) {
        await page.setViewportSize({width:1440,height:900});
        await page.mouse.move(3,3);
        await page.waitForTimeout(240);
        const motion=await sampleReflow(page);
        fs.writeFileSync(path.join(out,'reflow.json'),JSON.stringify(motion,null,2));
        assert.deepEqual(await page.evaluate(()=>__survivalGame.exportState()),saved);
        for (const n of [5,8,10]){
            await page.mouse.move(3,3);
            await page.evaluate(({key,body})=>localStorage.setItem(key,body),fixture(n));
            await page.goto(url+'/?seed=17&save=on&sample='+n);
            await page.waitForFunction(()=>globalThis.__emberUI?.snapshot()?.ready &&
                __emberUI.snapshot().phase==='battle'&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion?.dealing,null,{timeout:35000});
            // Let the restore notice leave before capturing the battle.
            await page.waitForTimeout(2550);
            const rows=await capture();
            assert.equal(rows.length,n);
            const mid = rows[Math.floor(rows.length / 2)];
            assert.ok(rows.every(c=>c.typeVisible&&c.rules&&c.extra&&c.hasDie)&&mid.textClear>=0);
            const uiChecks = await page.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                const battle = d.scene.screens.battle;
                const relicBar = battle.getChildByName('BattleRelicBar');
                const activePlates = d.hand.entries().reduce((sum, card) =>
                    sum + card.keywordPlates.filter(p => p && p.activeInHierarchy).length, 0);
                const intents = cc.director.getScene().getComponentsInChildren('EnemyIntent')
                    .filter(c => c.node.activeInHierarchy)
                    .map(c => ({
                        amount: c.amount?.getComponent('cc.Label')?.string ?? '',
                        mechanicActive: !!c.node.getChildByName('Mechanic')?.activeInHierarchy,
                        conditionsActive: !!c.node.getChildByName('Conditions')?.activeInHierarchy,
                        boxEnabled: !!c.node.getComponent('PaperPanel')?.enabled || !!c.node.getComponent('cc.Graphics')?.enabled,
                        grayscale: !!c.attackGlyph?.getComponent('cc.Sprite')?.grayscale,
                    }));
                return {
                    relicBarVisible: !!relicBar?.activeInHierarchy,
                    relicSlots: relicBar?.children.filter(c => c.activeInHierarchy).length ?? 0,
                    toastVisible: !!d.toastRoot?.activeInHierarchy,
                    activePlates,
                    intents,
                };
            });
            assert.equal(uiChecks.relicBarVisible, true, 'carried relic should render in BattleRelicBar');
            assert.equal(uiChecks.relicSlots, 2, 'intrinsic plus carried relic slot count');
            assert.equal(uiChecks.toastVisible, false, 'battle top toast should stay hidden');
            assert.equal(uiChecks.activePlates, 0, 'no floating badges over card illustrations');
            assert.equal(uiChecks.intents.length, 2, 'two active enemy intents');
            for (const intent of uiChecks.intents) {
                assert.match(intent.amount, /^\d+$/, 'intent damage must be a direct total number');
                assert.equal(intent.mechanicActive, false, 'enemy overhead mechanic text must stay hidden');
                assert.equal(intent.conditionsActive, false, 'enemy overhead conditions text must stay hidden');
                assert.equal(intent.boxEnabled, false, 'S2 frameless intent must not draw an opaque box');
                assert.equal(intent.grayscale, false, 'S2 attack icon must render in full color');
            }
            await page.screenshot({path:path.join(out,'fixture-'+n+'.png')});
            if(n===10){
                const selected=rows[4];
                await page.mouse.move(selected.tx,selected.ty);
                await page.waitForTimeout(220);
                const focus=(await capture()).filter(row=>row.hover);
                assert.equal(focus[0]?.id,selected.id);
                assert.ok(focus[0].w>selected.w && focus[0].under>=0);
                await page.screenshot({path:path.join(out,'fixture-10-raised.png')});
            }
            console.log('loaded and verified',n);
        }
    }
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'measurements.json'),JSON.stringify(observations,null,2));
}

// Advance the actual Cocos hand clock deterministically within one browser task.
// A projected view keeps game state intact while we change the hand faster than a real player.
async function sampleReflow(page) {
    const data=await page.evaluate(kinds=>{
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        const battle={...d.game.battle,hand:[]};
        const view=Object.create(d.game,{battle:{value:battle}});
        const hand=d.hand;
        const entries=kinds.map((kind,i)=>({id:'anim-'+i,kind:'suit_'+kind}));
        const set=(ids,instant=false)=>{
            battle.hand=ids.map(i=>entries[i]);
            hand.refresh(view,'',false,instant,instant);
        };
        const read=i=>{
            const node=hand.getCard(entries[i].id).node;
            return {x:node.position.x,y:node.position.y,angle:node.angle,scale:node.scale.x};
        };
        const frames=(i,count)=>Array.from({length:count},()=>{
            hand.update(1/60);
            return read(i);
        });
        set([0,1,2,3,4],true);
        const start=read(0);
        set([0,1,2,3]);
        const grow=[read(0),...frames(0,5)];
        set([0,1,2]);
        grow.push(read(0),...frames(0,18));
        set([0,1,2,3]);
        const shrink=[read(0),...frames(0,26)];
        // Move the destination just before the last draw lands. Sample across the handoff.
        const drawStart=read(3);
        set([1,2,3]);
        const landing=[read(3),...frames(3,20)];
        const after=hand.inspectMotion();
        set([0,1,2,3],true);
        const reduced=read(1);
        frames(1,18);
        const settled=read(1);
        set([0,1,2,3,4,5,6,7]);
        const batch=[read(0),...frames(0,50)];
        const batchEnd=hand.inspectMotion();
        return {start,grow,shrink,drawStart,landing,after,reduced,settled,batch,batchEnd};
    },kinds);
    assert.deepEqual(data.start,data.grow[0]);
    assert.deepEqual(data.grow[5],data.grow[6]);
    assert.deepEqual(data.drawStart,data.landing[0]);
    assert.deepEqual(data.reduced,data.settled);
    assert.equal(data.after.dealing,0);
    assert.equal(data.after.lastDrawCount,1);
    assert.ok(data.grow.at(-1).scale>data.start.scale && data.shrink.at(-1).scale<data.grow.at(-1).scale);
    assert.equal(data.batchEnd.dealing,0);
    assert.equal(data.batchEnd.lastDrawCount,4);
    assert.ok(data.batch[14].scale>data.batch.at(-1).scale+.01,'space opens progressively during four draws');
    for(const [key,dir] of [['grow',1],['shrink',-1],['batch',-1]]){
        const rows=data[key];
        for(let i=1;i<rows.length;i++){
            const diff=(rows[i].scale-rows[i-1].scale)*dir;
            assert.ok(diff>=-1e-6 && diff<.008,key+' frame '+i+' scale delta '+diff);
        }
    }
    assert.ok(data.drawStart.scale>.95 && data.landing.at(-1).x<data.drawStart.x);
    for(let i=1;i<data.landing.length;i++){
        const a=data.landing[i-1],b=data.landing[i];
        assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<15 && Math.abs(a.angle-b.angle)<1 &&
            Math.abs(a.scale-b.scale)<.006,'draw landing discontinuity on frame '+i);
    }
    return data;
}
(async()=>{
    const server=servePreview({directory:path.join(root,'build/web-desktop'),port:0,label:'Hand QA'});
    await once(server,'listening');
    let browser;
    try{
        const executablePath=[process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,chromium.executablePath(),'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&fs.existsSync(p));
        browser=await chromium.launch({headless:true,executablePath,args:['--enable-unsafe-swiftshader']});
        const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
        await run(page,'http://127.0.0.1:'+server.address().port);
    }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
