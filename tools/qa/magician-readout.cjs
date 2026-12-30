// Read real isolated saves through the same Cocos launch path used by a returning player.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{once}=require('node:events');
const {chromium}=require('playwright');
const {servePreview}=require('../serve-preview.cjs');
const load=require('../load-ts.cjs').createGameLoader();
const root=path.resolve(__dirname,'../..');
const source=f=>load(path.resolve(root,'assets/game',f+'.ts'));
const {GameSession}=source('application/GameSession');
const {FourSuitSaves}=source('infrastructure/FourSuitSaves');
const {RELIC_CHEST}=source('core/content/ExpeditionRelics');
const {SUITS}=source('core/content/SuitCards');
const entry=process.argv.includes('--entry');
const output=path.join(root,'output/playwright','approved-states',entry?'entry':'hud');
fs.mkdirSync(output,{recursive:true});
function fixture(n){
    const g=new GameSession(17).game;
    assert(g.start('standard',undefined,n==='warrior'?'warrior':'magician').ok);
    if(entry&&n==='cast')g.cards.find(c=>c.kind==='suit_b1').kind='suit_67_plus';
    assert(g.startPreviewEncounter('s04','s05').ok);
    const s=g.battle.suit;
    if(n==='cast'||n==='three'||n==='full'||n==='gamble'){
        if(n==='cast'){
            const {hand,draw}=g.battle;
            for(const kind of entry?['suit_67_plus','suit_b4']:['suit_b4']){
                const index=draw.findIndex(c=>c.kind===kind);
                const replace=hand.findIndex(c=>c.kind==='suit_b1'||c.kind==='suit_b2');
                if(index>=0)[hand[replace],draw[index]]=[draw[index],hand[replace]];
            }
        }else{
            const e=g.extractionMap;
            e.foundRelics=Object.fromEntries(RELIC_CHEST.pool.map(id=>[id,1]));
            e.relicCountAtEntry=RELIC_CHEST.pool.length;
            e.stage=e.relicCountAtEntry+1;
        }
        s.lit=n==='full'?[...SUITS]:['♠','♦','♥'];
        s.gamble=n==='gamble';
        g.battle.block=5;
        if(n==='full'||n==='cast'){s.turn.reduction=1;s.preventHits=2;}
        if(n==='three'){
            const b=g.battle;
            b.hand.push(...b.draw.splice(0,10-b.hand.length));
        }
        s.playerWeak=1;
        s.playerVulnerable=2;
        s.pot=n==='three'?18:8;
        s.wagerSerial=1;
        s.ticket={id:1,colors:n==='three'?['♦']:['♠','♥'],entries:[{kind:'manual',amount:n==='three'?12:5}],riders:[],rescues:0};
    }
    const db=new Map();
    const saves=new FourSuitSaves({getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)});
    saves.save(g.exportState());
    assert.equal(saves.warning,'',n+' '+saves.warning);
    assert(saves.load().state);
    return [...db];
}
async function main(){
    const server=servePreview({port:0,label:'HUD',directory:process.env.THE_END_QA_WEB_DIR||path.join(root,'build/web-desktop')});
    await once(server,'listening');
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        const capture=entry||process.argv.includes('--capture');
        const size={width:1440,height:900};
        const page=await browser.newPage({viewport:size,reducedMotion:'no-preference',
            ...(capture?{recordVideo:{dir:output,size}}:{})});
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,200))});
        const fixtures=Object.fromEntries(['cast','three','full','gamble','warrior','one'].map(n=>[n,fixture(n)]));
        await page.addInitScript(data=>{
            const name=new URL(location.href).searchParams.get('fixture');
            if(data[name])for(const [k,v] of data[name])localStorage.setItem(k,v);
        },fixtures);
        const inspect=()=>page.evaluate(()=>{
            const d=cc.director.getScene().getComponentInChildren('GameDirector');
            const screen=d.scene.screens.battle, hud=screen.getChildByName('MagicianReadout');
            const lights=hud.getChildByName('Die').children.filter(c=>c.name.startsWith('Suit')&&c.activeInHierarchy);
            const meter=d.renderer.combatMeter(-1);
            const effects=meter.statuses.tracks;
            const label=icon=>{
                const row=effects.find(t=>t.icon===icon);
                if(!row)return null;
                const cell=meter.badges[row.index];
                if(!cell.root.activeInHierarchy || !cell.sprite.spriteFrame.name.startsWith('magician-mark-'))
                    throw Error('Missing '+icon+' badge');
                return cell.amount.string;
            };
            return {visible:hud.activeInHierarchy,lights:lights.map(n=>n.getComponent('cc.Sprite').spriteFrame.name),
                whole:lights.map(n=>n.getChildByName('Light').getComponent('cc.Sprite').spriteFrame.name.startsWith('magician-glow-')),
                glow:lights.map(n=>n.getChildByName('Light').getComponent('cc.UIOpacity').opacity),
                pot:label('chips'),amount:label('stake'),
                rows:effects.map(t=>meter.badges[t.index].root.position.y),
                relics:screen.getChildByName('BattleRelicBar').children.filter(c=>c.activeInHierarchy).length};
        });
        const shot=name=>page.screenshot({path:path.join(output,name+'.png')});
        for(const name of capture?['cast']:['full','three','one','gamble','warrior']){
            await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&save=on&fixture='+name);
            await page.waitForFunction(()=>window.__emberUI?.snapshot()?.phase==='battle'&&!__emberUI.snapshot().busy,null,{timeout:35000});
            await page.waitForTimeout(350);
            await shot(name);
            const info=await inspect();
            console.log(name,JSON.stringify(info));
            if(name==='cast'){
                assert.deepEqual(info.glow,[0]);
                await page.waitForTimeout(950);
                if(entry){
                    await page.evaluate(()=>{
                        const d=cc.director.getScene().getComponentInChildren('GameDirector');
                        d.playCard(d.game.battle.hand.find(c=>c.kind==='suit_67_plus').id);
                    });
                    await page.waitForFunction(()=>__survivalGame.battle.suit.gamble&&!__emberUI.snapshot().busy,null,{timeout:8000});
                    assert.equal(await page.evaluate(()=>!!__survivalGame.battle.suit.choice),false);
                    await page.waitForTimeout(700);
                    assert.deepEqual(await inspect(),info);
                    await shot('entered');
                }
                const button=await page.evaluate(()=>{
                    const d=cc.director.getScene().getComponentInChildren('GameDirector');
                    const n=d.renderer.battleLayout.magician.root;
                    return {x:n.worldPosition.x,y:900-n.worldPosition.y};
                });
                await page.mouse.click(button.x,button.y);
                await page.waitForTimeout(1050);
                await shot('before-four');
                await page.evaluate(()=>{
                    const d=cc.director.getScene().getComponentInChildren('GameDirector');
                    const die=d.renderer.battleLayout.magician;
                    const log=window.dieLight=[];
                    function sample(){
                        const marks=die.faces.map(f=>f.alpha.opacity);
                        const visible=die.faces.filter(f=>f.base.node.activeInHierarchy).length;
                        if(!log.length||log[log.length-1].value!==marks[0]||log[log.length-1].visible!==visible)
                            log.push({value:marks[0],same:marks.every(n=>n===marks[0]),visible,age:die.elapsed});
                        if(log.length<160&&window.dieLight===log)requestAnimationFrame(sample);
                    }
                    sample();
                });
                await page.evaluate(()=>{
                    const d=cc.director.getScene().getComponentInChildren('GameDirector');
                    d.playCard(d.game.battle.hand.find(c=>c.kind==='suit_b4').id,0);
                });
                await page.waitForFunction(()=>!__emberUI.snapshot().busy,null,{timeout:8000});
                await page.evaluate(()=>{
                    const d=cc.director.getScene().getComponentInChildren('GameDirector');
                    const choice=d.game.battle.suit.choice;
                    if(choice)d.resolveSuit(choice.options[0].id);
                });
                await page.waitForFunction(()=>__survivalGame.battle.suit.lit.length===4,null,{timeout:6000});
                await page.waitForTimeout(1300);
                const lit=await inspect();
                assert.equal(lit.lights.length,4);
                assert.deepEqual(lit.whole,[true,true,true,true]);
                assert(lit.glow.every(n=>n>0));
                const levels=await page.evaluate(()=>{const log=window.dieLight;delete window.dieLight;return log});
                console.log('Full suit transition',JSON.stringify(levels.map(e=>e.value)));
                assert(levels.every(e=>e.same));
                assert(levels.every(e=>e.visible===4),'An unfolded face vanished at a change of suit');
                assert.equal(levels[0].value,0);
                assert(levels.some(e=>e.value>0&&e.value<128));
                assert(levels.some(e=>e.value>=250));
                if(entry){
                    assert.equal(lit.amount,info.amount);
                    assert.equal(lit.pot,info.pot);
                    assert(await page.evaluate(()=>__survivalGame.battle.suit.gamble));
                }
                console.log('Fourth lamp',JSON.stringify(lit));
                await shot('four-in-game');
                await page.waitForTimeout(2550);
                await page.mouse.click(1348,677);
                await page.mouse.move(4,5);
                await page.waitForFunction(()=>__survivalGame.battle?.turn===2&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion?.dealing,null,{timeout:20000});
                await page.waitForTimeout(650);
                const settled=await inspect();
                console.log('Settled',JSON.stringify(settled));
                assert.equal(settled.amount,null);
                assert.equal(settled.pot,String(await page.evaluate(()=>__survivalGame.battle.suit.pot)));
                assert.equal(new Set(settled.rows).size,1);
                await shot('settled');
                const video=page.video();
                await page.close();
                await video.saveAs(path.join(output,'cast.webm'));
                await video.delete();
                continue;
            }
            assert.equal(info.visible,name!=='warrior');
            assert.equal(info.lights.length,name==='warrior'?0:1);
            assert.deepEqual(info.whole,name==='warrior'?[]:[name==='full']);
            if(name==='full'||name==='three'||name==='gamble'){
                assert.equal(info.pot,name==='three'?'18':'8');
                assert.equal(info.amount,name==='three'?'12':'5');
                assert.equal(new Set(info.rows).size,name==='full'?2:1);
                assert.equal(info.relics,10);
            }else assert.equal(info.pot,null);
            if(name==='warrior') continue;
            const geometry=()=>page.evaluate(()=>{
                const d=cc.director.getScene().getComponentInChildren('GameDirector');
                const screen=d.scene.screens.battle;
                const die=screen.getChildByName('MagicianReadout');
                const end=screen.getChildByName('end-turn');
                // Only the two controls own touch listeners. World bounds include
                // the transparent corners of rotated sprite children.
                const box=n=>n.getComponent('cc.UITransform').getBoundingBox();
                return {x:die.worldPosition.x,y:900-die.worldPosition.y,buttonX:end.worldPosition.x,
                    buttonY:900-end.worldPosition.y,clearance:box(die).yMin-box(end).yMax};
            });
            const pos=await geometry(), {x,y}=pos;
            assert.equal(x,pos.buttonX);
            assert(pos.clearance>0,JSON.stringify(pos));
            const save=()=>page.evaluate(()=>__survivalGame.exportState());
            const before=await save();
            const waitForFaces=n=>page.waitForFunction(n=>{
                const d=cc.director.getScene().getComponentInChildren('GameDirector');
                const die=d.renderer.battleLayout.magician;
                return !die.motion&&!die.roll&&die.faces.filter(f=>f.base.node.activeInHierarchy).length===n;
            },n,{timeout:2600});
            if(name==='three'){
                await page.mouse.move(674,783);
                await page.waitForTimeout(460);
                assert.deepEqual(await geometry(),pos);
                await shot('hand-hover');
                await page.mouse.move(x,y);
                await page.mouse.down();
                await page.mouse.move(x-64,y+20,{steps:7});
                await shot('rotating');
                await page.mouse.up();
                await page.waitForTimeout(530);
                await shot('rotated');
                assert(await page.evaluate(()=>{
                    const die=cc.director.getScene().getComponentInChildren('GameDirector').renderer.battleLayout.magician;
                    return !die.open&&die.inspect!==die.read.face;
                }));
                await waitForFaces(1);
                assert.deepEqual(await geometry(),pos);
            }
            await page.mouse.click(x,y);
            await waitForFaces(4);
            const spread=await geometry();
            assert.equal(spread.x,x);
            assert.equal(spread.y,y);
            await shot(name+'-open');
            assert(spread.clearance>0,JSON.stringify(spread));
            const strip=await page.evaluate(()=>{
                const die=cc.director.getScene().getComponentInChildren('GameDirector').renderer.battleLayout.magician;
                return die.faces.map(f=>[f.base.node.position.x,f.base.node.position.y]).sort((a,b)=>a[0]-b[0]);
            });
            assert(Math.abs(strip[0][0]+strip[3][0])<.1);
            assert(strip.every(([x,y],i)=>!i||(x>strip[i-1][0]&&y*strip[i-1][1]<0)));
            assert.deepEqual(await save(),before);
            if(name==='full'){
                const values=[];
                for(let t=0;t<35;t++){
                    const read=await inspect();
                    assert.equal(new Set(read.glow).size,1);
                    values.push(read.glow[0]);
                    if(t===0||values[t]>Math.max(...values.slice(0,-1)))await shot('peak');
                    await page.waitForTimeout(90);
                }
                console.log('Range',Math.min(...values),Math.max(...values));
                assert(Math.max(...values)>244&&Math.min(...values)<209);
                await page.setViewportSize({width:844,height:390});
                await page.waitForTimeout(560);
                await shot('landscape');
                await page.setViewportSize({width:1440,height:900});
                await page.emulateMedia({reducedMotion:'reduce'});
                await page.waitForTimeout(500);
                assert.deepEqual((await inspect()).glow,Array(4).fill(255));
                await page.emulateMedia({reducedMotion:'no-preference'});
            }else assert(info.glow.every(n=>n===0));
            if(name==='one'){
                await page.evaluate(()=>{
                    const d=cc.director.getScene().getComponentInChildren('GameDirector');
                    const die=d.renderer.battleLayout.magician;
                    const log=window.dieTurns=[];
                    const start=performance.now();
                    function sample(){
                        log.push({roll:!!die.roll,fold:die.progress,x:die.model.position.x,y:die.model.position.y,
                            light:die.faces[die.read.face].breath.opacity});
                        if(performance.now()-start<15000&&log===window.dieTurns)requestAnimationFrame(sample);
                    }
                    sample();
                });
                await page.mouse.click(pos.buttonX,pos.buttonY);
                await page.waitForFunction(()=>__survivalGame.battle?.turn===2,null,{timeout:15000});
                await page.waitForFunction(()=>window.dieTurns.some(v=>v.roll)&&!window.dieTurns.at(-1).roll,null,{timeout:6500});
                const trace=await page.evaluate(()=>{const result=window.dieTurns;delete window.dieTurns;return result});
                assert(trace.some(f=>f.fold>0&&f.fold<1));
                assert(trace.some(f=>f.roll&&f.y>0));
                assert(trace.every(f=>f.x===0&&f.y>=0&&(!f.roll||f.fold===0)));
                assert.equal(trace.at(-1).fold,0);
                assert.equal(trace.at(-1).y,0);
                assert(trace.some(f=>f.light>0));
                await shot('end-with-die-open');
            }else{
                await page.mouse.click(x,y);
                await waitForFaces(1);
                assert.deepEqual(await save(),before);
            }
        }
        assert.deepEqual(errors,[]);
    }finally{await browser.close();server.close();}
}
module.exports={fixture};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
