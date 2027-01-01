'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright');
const {PNG}=require('playwright-core/lib/utilsBundle');
const config=require('./design.json'),file=name=>path.join(__dirname,name);
const origin=fs.readFileSync(file('origin.txt'),'utf8').trim();
const keys=Object.keys(config.versions), desktop={width:1440,height:900}, phone={width:844,height:390};
const trace={seed:17,build:fs.statSync(path.join(root,'build/web-desktop/assets/main/index.js')).mtime,errors:[],views:[],clicks:[]};
const delay=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
async function open(browser,look,viewport=desktop){
    const p=await browser.newPage({viewport,reducedMotion:'reduce',hasTouch:viewport===phone});
    p.on('pageerror',e=>trace.errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)trace.errors.push(r.url())});
    p.on('console',m=>{if(m.type()==='error'&&trace.errors.length<8)trace.errors.push(m.text().slice(0,200))});
    const page=look?'/play.html':'/';
    await p.goto(origin+page+'?save=off&qa=1&preview=map&seed='+trace.seed+'&look='+look);
    await p.waitForFunction(s=>(!s||window.terraceStudy?.ready||window.terraceStudy?.error)&&window.__emberUI?.snapshot()?.phase==='map'&&!__emberUI.snapshot().busy,look,{timeout:44000});
    await p.waitForTimeout(360);
    assert.equal(await p.evaluate(()=>window.terraceStudy?.error),undefined);
    await p.mouse.move(2,2);await delay(p);
    return p;
}
async function inspect(p,key){
    const state=await p.evaluate(k=>{
        const review=window.terraceStudy;
        review.set(k);
        const m=review.host();
        const {nodes,gates,edges,pan,zoom}=m.inspect();
        return {nodes,gates,edges,pan,zoom};
    },key);
    await delay(p);
    return state;
}
async function capture(p,name){
    let original;
    for(const key of keys){
        const current=await inspect(p,key);
        if(!original)original=current;
        else assert.deepEqual(current,original,key+' changed the map');
        await p.screenshot({path:file(key+'-'+name+'.png')});
    }
    const {nodes,gates,edges,pan,zoom}=original;
    const summary={name,zoom,pan,nodes:nodes.length,links:edges.length,gates:gates.length};
    console.log(summary);trace.views.push(summary);
}
async function press(p,name,touch){
    const target=await p.evaluate(key=>{
        const m=terraceStudy.host();
        const n=m.zoomBarRoot.getComponentsInChildren('cc.UITransform').map(t=>t.node).find(n=>n.name===key);
        const box=n.getComponent('cc.UITransform'),r=cc.game.canvas.getBoundingClientRect();
        const s=Math.min(r.width/1440,r.height/900),c=cc.director.getScene().getComponentInChildren('GameDirector').node;
        return [r.left+r.width/2+s*(n.worldPosition.x-c.worldPosition.x),r.top+r.height/2-s*(n.worldPosition.y-c.worldPosition.y),s*box.width*n.worldScale.x,s*box.height*n.worldScale.y];
    },name);
    const [x,y,w,h]=target,v=p.viewportSize();
    assert.ok(x-w/2>=0&&y-h/2>=0&&x+w/2<=v.width&&y+h/2<=v.height,name+' out of bounds '+target);
    if(touch)await p.touchscreen.tap(x,y);
    else {await p.mouse.click(x,y);await p.mouse.move(2,2)}
    await delay(p);
    trace.clicks.push({name,touch,target});
}
async function exercise(p,key,touch){
    await inspect(p,key);
    const zoom=()=>p.evaluate(()=>terraceStudy.host().inspect().targetZoom);
    const waitZoom=()=>p.waitForFunction(()=>!terraceStudy.host().inspect().cameraMoving,null,{timeout:5500});
    await press(p,'ZoomOverviewBtn',touch);await waitZoom();
    assert.ok(Math.abs((await zoom())-.667)<.002);
    await press(p,'ZoomLocateBtn',touch);await waitZoom();
    assert.equal(await zoom(),1);
    await press(p,'ZoomInBtn',touch);await waitZoom();
    assert.ok(await zoom()>1);
    await press(p,'ZoomOutBtn',touch);await waitZoom();
    assert.equal(await zoom(),1);
    await press(p,'ZoomLegendBtn',touch);
    assert.equal(await p.evaluate(()=>terraceStudy.host().legendOpen),true);
    if(!touch)await p.screenshot({path:file(key+'-legend.png')});
    if(touch)await p.touchscreen.tap(120,180);else await p.mouse.click(120,180);
    await delay(p);assert.equal(await p.evaluate(()=>terraceStudy.host().legendOpen),false);
    console.log('input passed',key,touch);
}
async function main(){
    const browser=await chromium.launch({...require(path.join(root,'tools/playwright.config.json')).browser.launchOptions,args:['--mute-audio','--enable-unsafe-swiftshader']});
    try{
        const p=await open(browser,'original');
        const state=await p.evaluate(()=>__survivalGame.exportState());
        for(const view of ['field','overview','close']){
            await p.evaluate(v=>terraceStudy.focus(v),view);
            await capture(p,view);
        }
        await p.evaluate(()=>terraceStudy.focus('field'));
        await inspect(p,'original');
        const reset=PNG.sync.read(await p.screenshot()), first=PNG.sync.read(fs.readFileSync(file('original-field.png')));
        let errors=0;for(let i=0;i<reset.data.length;i+=4)if(Math.abs(first.data[i]-reset.data[i])>5)errors++;
        trace.restore=errors;console.log('pixels changed on return to original',errors);
        for(const k of keys)await exercise(p,k,false);
        assert.deepEqual(await p.evaluate(()=>__survivalGame.exportState()),state);
        trace.unchanged=true;
        await p.close();
        const small=await open(browser,'B',phone);
        await capture(small,'phone');
        for(const k of ['A','B','C'])await exercise(small,k,true);
        await small.close();
        assert.deepEqual(trace.errors,[]);trace.ok=true;
    }finally{
        fs.writeFileSync(file('checks.json'),JSON.stringify(trace,null,2));
        await browser.close();
    }
}
main().catch(e=>{console.error(e);process.exitCode=1});
