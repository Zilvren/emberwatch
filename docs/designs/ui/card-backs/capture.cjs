// Screenshot the existing Cocos scene, then separately render card-sized proofs on its canvas.
const { chromium,devices }=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {study,media}=require('./review-set.cjs');
const {choices,defaultBack,boards:proofs}=study;
const keys=Object.keys(choices);
const file=name=>path.join(__dirname,media,name);
const screenshot=(page,name,clip)=>page.screenshot({path:file(name+'.png'),scale:'css',clip});
const idle=async p=>{
    await p.waitForFunction(()=>{
        const ui=window.__emberUI?.snapshot();
        return window.backStudy&&ui?.ready&&ui.phase==='battle'&&!ui.busy&&!ui.handMotion?.dealing;
    });
    await p.waitForTimeout(320);
};
async function specimens(page) {
    // No overlay belongs in the gameplay shots. The two plates below are for magnification only.
    const spread=study.wholeBack?158:116;
    const detail={x:720-spread*2,y:264,width:spread*4,height:372};
    await page.evaluate(()=>{
        cc.game.pause();
        backStudy.nav.hidden=true;
    });
    for(const key of keys){
        await page.evaluate(key=>{
            if(window.proofNode)proofNode.removeFromParent();
            window.proofNode=backStudy.specimen(key);
            cc.director.tick(0);cc.director.tick(0);
        },key);
        await screenshot(page,key+'-card',{x:492,y:106,width:456,height:688});
    }
    await page.evaluate(spread=>{
        proofNode.removeFromParent();
        const screen=backStudy.controls.node;
        const panel=new cc.Node('Enlarged');
        panel.layer=screen.layer;screen.addChild(panel);
        const g=panel.addComponent('cc.Graphics');
        g.fillColor=new cc.Color(16,23,35);
        g.rect(-360,-250,720,500);g.fill();
        for(const [i,{pile}] of backStudy.piles.entries()){
            const n=pile.node.parent;
            n.setSiblingIndex(screen.children.length-1);
            n.setPosition(i?spread:-spread,-12);
            n.setScale(n.scale.x*3,n.scale.y*3,1);
            for(const child of n.children){
                const l=child.getComponent('cc.Label');
                if(!l)continue;
                const b=child.getComponent('cc.UITransform');
                b.setContentSize(b.width*3,b.height*3);
                l.lineHeight*=3; l.fontSize*=3;l.outlineWidth*=3;l.shadowBlur*=3;
                l.shadowOffset=l.shadowOffset.clone().multiplyScalar(3);
                child.setScale(child.scale.x/3,child.scale.y/3,1);
            }
        }
    },spread);
    for(const key of keys){
        await page.evaluate(k=>{backStudy.select(k);cc.director.tick(0);cc.director.tick(0)},key);
        await screenshot(page,key+'-stack',detail);
        if(study.wholeBack&&key!=='original') {
            await page.evaluate(()=>{backStudy.showWhole(false);cc.director.tick(0);cc.director.tick(0)});
            await screenshot(page,key+'-insetStack',detail);
            await page.evaluate(()=>backStudy.showWhole(true));
        }
    }
}
async function play(browser,url,mobile) {
    const page=await browser.newPage({
        viewport:mobile?{width:844,height:390}:{width:1440,height:900},
        reducedMotion:'reduce',isMobile:mobile,hasTouch:mobile,
        userAgent:mobile?devices['Pixel 5'].userAgent:undefined,deviceScaleFactor:mobile?2:1
    });
    const errors=[],shots=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))});
    page.setDefaultTimeout(42000);
    const snapshot=()=>page.evaluate(()=>__emberUI.snapshot());
    const state=()=>page.evaluate(()=>__survivalGame.exportState());
    const click=async id=>{
        const h=(await snapshot()).hits.find(h=>h.id===id&&h.enabled);
        assert(h,'No hit: '+id);
        const r=await page.locator('#GameCanvas').boundingBox();
        const k=Math.min(r.width/1440,r.height/900);
        const pt=[r.x+r.width/2+(h.x+h.width/2-720)*k,r.y+r.height/2+(h.y+h.height/2-450)*k];
        if(mobile)await page.touchscreen.tap(...pt);
        else await page.mouse.click(...pt);
        await idle(page);
    };
    async function compare(name){
        await page.mouse.move(2,3);
        await page.waitForTimeout(260);
        const before=await state();
        let sample;
        await page.evaluate(()=>cc.game.pause());
        for(const key of keys){
            const report=await page.evaluate(key=>{
                backStudy.select(key);
                cc.director.tick(0);cc.director.tick(0);
                const {piles,controls}=backStudy;
                const hits=__emberUI.snapshot().hits.filter(h=>['draw-pile','discard-pile','end-turn'].includes(h.id));
                if(key!=='original')for(const {pile,leaves} of piles){
                    if(pile.illustration.spriteFrame!==backStudy.prints[key][backStudy.whole()?'full':'inset']||
                        !leaves.every(l=>l.sp.spriteFrame===backStudy.prints[key].full))throw Error('Missing print '+key);
                }
                if(key==='original'&&!piles.every(p=>p.pile.illustration.spriteFrame===p.front&&p.leaves.every(l=>l.sp.spriteFrame===l.back)))
                    throw Error('Original pile changed');
                const anchors=piles.map(({pile:p})=>({
                    label:p.node.parent.getChildByName(p.node.parent.name+'-text0').getComponent('cc.Label').string,
                    count:p.count,showRear:p.rearLeaf.active,showMiddle:p.middleLeaf.active,
                    position:p.node.worldPosition,angle:p.painted.node.angle,scale:p.node.worldScale,
                    ink:p.illustration.color.toHEX('#rrggbbaa'),
                }));
                return {anchors,hits,energy:controls.stamina.string,turn:controls.endTurn.caption.string};
            },key);
            assert(report.hits.length>=3);
            if(!sample)sample=report;
            assert.deepEqual(report,sample,key+' anchors '+name);
            for(const a of report.anchors){
                assert.equal(Number(a.label),a.count);
                assert.equal(a.showRear,a.count>=3);
                assert.equal(a.showMiddle,a.count>=2);
            }
            assert.deepEqual(await state(),before,'Save changed');
            await screenshot(page,key+'-'+name);
            if(study.wholeBack&&key!=='original'&&['next','phoneSpent'].includes(name)){
                await page.evaluate(()=>{backStudy.showWhole(false);cc.director.tick(0);cc.director.tick(0)});
                await screenshot(page,key+'-inset'+name);
                await page.evaluate(()=>backStudy.showWhole(true));
                assert.deepEqual(await state(),before,'Switching quantity position changed state');
            }
        }
        await page.evaluate(id=>{backStudy.select(id);cc.game.resume()},defaultBack||'moon');
        console.log(name,sample.anchors.map(a=>a.count));
        shots.push({name,...sample,choices:keys,unchanged:true});
    }
    try {
        await page.goto(url+'play.html');
        await idle(page);
        await page.locator('[data-back="'+keys[1]+'"]').click();
        await page.waitForFunction(k=>backStudy.current()===k,keys[1]);
        await page.evaluate(()=>backStudy.nav.hidden=true);
        await page.waitForFunction(()=>!cc.director.getScene().getComponentInChildren('GameDirector').toastRoot?.active);
        if(process.argv.includes('--cards')){await specimens(page);return;}
        await compare(mobile?'phone':'start');
        if(!mobile){
            for(let turn=0;turn<3;turn++){
                const b=(await state()).battle;
                const card=b.hand.find(c=>c.kind==='suit_b1')??b.hand[0];
                const where=()=>page.evaluate(id=>{
                    const t=cc.director.getScene().getComponentInChildren('GameDirector').hand.getCard(id).titleLabel.node.worldPosition;
                    return [t.x,900-t.y];
                },card.id);
                await page.mouse.move(...await where());
                await page.waitForTimeout(460);
                const [x,y]=await where();
                await page.mouse.click(x,y-17);
                await idle(page);
                if((await snapshot()).selectedCard)await click('enemy-target');
                await page.mouse.move(5,8);
                await page.waitForTimeout(480);
                await idle(page);
                assert.equal((await state()).battle.stamina,2-turn);
            }
            await compare('spent');
        }
        for(const id of ['draw-pile','discard-pile']){
            await click(id);
            assert.equal((await snapshot()).overlay,id);
            await click('modal-close');
            assert.equal((await snapshot()).overlay,null);
        }
        await click('end-turn');
        await page.waitForTimeout(650);
        await idle(page);
        assert.equal((await state()).battle.turn,2);
        await compare(mobile?'phoneSpent':'next');
        if(!mobile) await specimens(page);
        assert.deepEqual(errors,[]);
        return {mobile,shots,openedAndClosed:['draw-pile','discard-pile'],turn:2,errors};
    } catch(err) {
        console.error(errors);
        await screenshot(page,'failed');
        throw err;
    } finally {await page.close();}
}
async function boards(browser,url){
    const page=await browser.newPage({viewport:{width:1600,height:1140}});
    for(const id of proofs||['proof','piles','spacing','readability','simplified','sizes','paired']){
        await page.goto(url+'compare?board='+id);
        await page.evaluate(async()=>{
            await Promise.all([...document.images].filter(im=>im.src).map(im=>im.decode()));
            await document.fonts.ready;
        });
        await page.locator('#board').screenshot({path:file(id+'.png')});
    }
    await page.close();
}
module.exports=async function capture(url){
    const browser=await chromium.launch({channel:'chrome'});
    try{
        if(!process.argv.includes('--boards')){
            const desktop=await play(browser,url,false);
            if(process.argv.includes('--cards'))return;
            const phone=await play(browser,url,true);
            fs.writeFileSync(file('checks.json'),JSON.stringify({desktop,phone},null,2)+'\n');
        }
        if(!process.argv.includes('--game-only'))await boards(browser,url);
    } finally{await browser.close();}
};
