// Probe only the production Cocos nodes and real UI paths in the memory-only fixtures.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {navigation}=require(path.join(root,'assets/config/presentation/battle-hud.json'));
const output=path.join(__dirname,'native');
const origin=fs.readFileSync(path.join(output,'origin.txt'),'utf8').trim();
const report={screens:[],errors:[]};
function readScene(){
 const d=cc.director.getScene().getComponentInChildren('GameDirector');
 const screen=d.scene.screens.battle;
 const hud=d.node.getComponentsInChildren('StatusBar').find(x=>x.battleRail&&x.node.activeInHierarchy);
 const plate=screen.getChildByName('BattleStoneRail');
 const s=plate.getComponent('cc.Sprite');
 const bar=screen.getChildByName('BattleRelicBar');
 const canvas=cc.game.canvas.getBoundingClientRect();
 const bounds=n=>{
    const t=n.getComponent('cc.UITransform'),point=n.worldPosition;
    const k=canvas.width/d.cardTooltip.windowWidth,l=canvas.height/d.cardTooltip.windowHeight;
    const w=t.width*n.worldScale.x*k,h=t.height*n.worldScale.y*l;
    return {x:canvas.left+canvas.width/2+(point.x-d.node.worldPosition.x)*k,
        y:canvas.top+canvas.height/2-(point.y-d.node.worldPosition.y)*l,w,h};
 };
 return {
    overrides:!!(window.railReview||window.iconReview||window.topIcons),
    surface:plate.activeInHierarchy,alpha:s.color.a,texture:s.spriteFrame.name,
    plate:bounds(plate),relicsAbove:bar.getSiblingIndex()>plate.getSiblingIndex(),
    relics:bar.children.filter(n=>n.activeInHierarchy).map(bounds),
    controls:[hud.bag,...hud.utilities].map(n=>{
        const button=n.getComponent('ButtonPresentation');
        return {...bounds(n),sprite:button.paintedIcon.spriteFrame.name,alpha:button.paintedIcon.color.a};
    }),
    health:bounds(screen.getChildByName('PlayerVitals').getChildByName('BattleArt-meter')),
    count:hud.bag.getComponent('ButtonPresentation').surface.getChildByName('ControlQuantity').getComponent('cc.Label').string,
    turn:d.game.battle.turn,profession:d.game.profession,
    tip:d.cardTooltip.inspect().visible?bounds(d.cardTooltip.layer):null,
 };
}
async function run(){
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
 try{
    const desktop={width:1440,height:900};
    const p=await b.newPage({viewport:desktop,reducedMotion:'reduce'});
    p.on('pageerror',e=>report.errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)report.errors.push([r.status(),r.url()])});
    const photo=(id,clip)=>p.screenshot({path:path.join(output,id+'.png'),clip});
    async function shot(id){
        const state=await p.evaluate(readScene);
        const {width,height}=p.viewportSize();
        const {alpha,plate,controls,health,relics}=state;
        assert.ok(!state.overrides&&state.surface&&state.relicsAbove);
        assert.equal(alpha,Math.round(255*(1-navigation.transparency/100)));
        assert.ok(plate.w>=width-1);
        assert.ok(plate.y-plate.h/2<=0.5);
        assert.deepEqual(controls.map(c=>c.sprite),['battle-cards','battle-bag','battle-map','battle-settings']);
        assert.ok(controls.every(c=>c.alpha===255));
        assert.ok(relics.length);
        const row=[...relics,...controls];
        for (const [i,slot] of row.entries()){
            assert.ok(Math.abs(slot.y-controls[0].y)<.5,id+' alignment');
            assert.ok(slot.y>=slot.h/2-.5&&slot.x>=slot.w/2-.5&&slot.x+slot.w/2<=width+.5);
            if(i>0)assert.ok(row[i-1].x+row[i-1].w/2<slot.x-slot.w/2);
        }
        assert.ok(health.y-health.h/2>relics[0].y+relics[0].h/2);
        await photo(id);
        await photo(id+'-top',{x:0,y:0,width,height:Math.ceil(Math.min(height,health.y+health.h*2))});
        report.screens.push({id,width,height,...state});
        console.log(id,alpha,relics.length,state.profession,state.count);
        return state;
    }
    for(const scene of ['trail','forest','plain','warrior']){
        await p.mouse.move(343,246);
        await p.goto(origin+'/'+scene+'.html?save=on');
        await p.waitForFunction(()=>{
            const d=window.cc?.director.getScene()?.getComponentInChildren('GameDirector');
            return d?.hand?.entries()?.length&&!d.ui.busy&&d.scene.screens.battle.getChildByName('BattleStoneRail')?.activeInHierarchy;
        },null,{timeout:33000});
        await p.waitForTimeout(410);
        const a=await shot(scene);
        if(scene==='trail'||scene==='forest'){
            const r=a.relics[0];
            await p.mouse.move(r.x,r.y);
            await p.waitForFunction(()=>cc.director.getScene().getComponentInChildren('GameDirector').cardTooltip.inspect().visible,null,{timeout:3100});
            await p.waitForTimeout(280);
            const {tip,health}=await p.evaluate(readScene);
            assert.ok(tip.x-tip.w/2>health.x+health.w/2);
            await photo(scene+'-hover',{x:0,y:0,width:800,height:440});
            await p.mouse.move(348,290);await p.waitForTimeout(250);
        }
        if(scene==='forest'){
            await p.setViewportSize({width:844,height:390});await p.waitForTimeout(670);
            await shot('small');
            await p.setViewportSize(desktop);await p.waitForTimeout(670);
            await shot('restored');
        }
        const index={trail:0,forest:1,plain:2,warrior:3}[scene],btn=a.controls[index];
        const action=['bag','supply-bag','map','settings'][index];
        await p.mouse.click(btn.x,btn.y);
        await p.waitForFunction(action=>cc.director.getScene().getComponentInChildren('GameDirector').ui.overlay===action,action,{timeout:4000});
        report.screens.at(-1).opened=action;
    }
    assert.deepEqual(report.errors,[]);
    report.ok=true;
 }finally{
    fs.writeFileSync(path.join(output,'checks.json'),JSON.stringify(report,null,2));await b.close();
 }
}
run().catch(e=>{console.error(e.stack);process.exitCode=1});
