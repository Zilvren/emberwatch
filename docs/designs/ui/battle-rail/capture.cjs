// Playwright drives the same Cocos battle and real buttons for every frame of the study.
const fs=require('node:fs'), path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright');
const out=name=>path.join(__dirname,name);
const origin=fs.readFileSync(out('origin.txt'),'utf8').trim();
const log={errors:[],captures:[],clicks:[],hover:[]};
const byScreen=(p)=>p.evaluate(()=>railReview.inspect());
const mid=box=>[box.x+box.w/2,box.y+box.h/2];
const separated=(a,b)=>a.x+a.w<=b.x+.3||b.x+b.w<=a.x+.3||a.y+a.h<=b.y+.3||b.y+b.h<=a.y+.3;
async function prepared(p,scene='trail',mode='0'){
    await p.mouse.move(357,260);
    await p.goto(origin+'/'+scene+'.html?save=on&rail='+mode);
    await p.waitForFunction(()=>window.railReview?.ready || window.railReview?.error,null,{timeout:38000});
    assert.equal(await p.evaluate(()=>railReview.error),undefined);
    await p.waitForTimeout(550);
}
async function shot(p,file,clip){
    await p.screenshot({path:out(file+'.png'),clip});
}
async function picture(p,scene,mode){
    const {width,height}=p.viewportSize();
    await p.keyboard.press(mode);
    await p.waitForTimeout(215);
    const now=await byScreen(p);
    assert.equal(now.mode,mode);
    assert.equal(now.phase,'battle');
    assert.equal(now.relics.length,scene==='plain'?1:scene==='trail'||scene==='small'?5:8);
    assert.deepEqual(now.controls.map(c=>c.frame),['battle-cards','battle-bag','battle-map','battle-settings']);
    const rects=[...now.relics.map(r=>r.hit),...now.controls.map(c=>c.hit)];
    for(const [i,r] of rects.entries()){
        assert.ok(r.x>=-1&&r.y>=-1&&r.x+r.w<=width+1&&r.y+r.h<=height,JSON.stringify(r));
        for(const other of rects.slice(i+1))assert.ok(separated(r,other),JSON.stringify({r,other}));
    }
    if(mode!=='0'){
        for(const {hit,box} of now.controls){
            for(const n of ['x','y'])assert.ok(box[n]>=hit[n]-1);
            assert.ok(box.x+box.w<=hit.x+hit.w+1);
            assert.ok(box.y+box.h<=hit.y+hit.h+1);
        }
        for (const r of now.relics) for(const badge of now.buffs)
            assert.ok(separated(r.hit,badge),'Relic overlaps a status');
    }
    log.captures.push({scene,width,height,...now});
    const id=scene+'-'+mode;
    await shot(p,id);
    if(scene==='trail'){
        await shot(p,'strip-'+mode,{x:0,y:0,width,height:208});
        await shot(p,'context-'+mode,{x:0,y:0,width,height:320});
        await shot(p,'crop-'+mode,{x:1020,y:0,width:420,height:162});
    }
    console.log(id,now.health,now.count,now.relics.length);
}
async function main(){
    const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
    try{
        const desktop={width:1440,height:900};
        const p=await b.newPage({viewport:desktop,reducedMotion:'reduce'});
        p.on('pageerror',e=>log.errors.push(e.message));
        p.on('response',r=>{if(r.status()>=400)log.errors.push([r.status(),r.url()])});
        for(const scene of ['trail','full','plain','warrior']){
            await prepared(p,scene);
            if(scene==='trail') {
                const state=await byScreen(p);
                await p.mouse.move(...mid(state.controls[0].box));
                await p.waitForTimeout(150);await p.mouse.move(418,216);await p.waitForTimeout(140);
            }
            for(const mode of '0ABC')await picture(p,scene,mode);
            if(scene==='trail'){
                for(const mode of 'ABC'){
                    await p.keyboard.press(mode);await p.waitForTimeout(150);
                    const state=await byScreen(p);
                    for(const [slot,ctrl] of state.controls.entries()){
                        await p.mouse.move(...mid(ctrl.box),{steps:5});
                        await p.waitForFunction(i=>{const r=railReview.inspect();return r.controls[i].hover&&r.tip;},slot,{timeout:2500});
                        const c=await byScreen(p);log.hover.push([mode,ctrl.action,c.tip]);
                        if(slot===2)await shot(p,'hover-'+mode,{x:1010,y:0,width:430,height:164});
                    }
                    const [rx,ry]=mid(state.relics[0].hit);
                    await p.mouse.move(rx,235);
                    await p.mouse.move(rx,ry,{steps:6});
                    await p.waitForFunction(()=>{
                        const state=railReview.inspect();
                        return state.relics[0].hover && state.tooltip.visible;
                    },null,{timeout:2500});
                    const relic=await byScreen(p);
                    assert.ok(relic.relics[0].hover&&relic.tooltip.visible,'hover relic '+mode);
                    await p.mouse.move(370,218);
                    await p.waitForTimeout(250);
                }
                await p.setViewportSize({width:844,height:390});
                await p.waitForTimeout(740);
                for(const mode of '0ABC')await picture(p,'small',mode);
                await p.setViewportSize(desktop);await p.waitForTimeout(640);
            }
        }
        const expected=['bag','supply-bag','map','settings'];
        for (const [i,action] of expected.entries()){
            const mode=['A','B','C','C'][i];await prepared(p,'trail',mode);
            const item=(await byScreen(p)).controls[i];
            assert.equal(item.action,action);
            await p.mouse.click(...mid(item.box));
            await p.waitForFunction(id=>railReview.inspect().actions===id,action,{timeout:5000});
            log.clicks.push({mode,action});
            console.log(action,'opened');
        }
        assert.deepEqual(log.errors,[]);log.ok=true;
    } finally {fs.writeFileSync(out('checks.json'),JSON.stringify(log,null,2));await b.close()}
}
main().catch(e=>{console.error(e.stack);process.exitCode=1});
