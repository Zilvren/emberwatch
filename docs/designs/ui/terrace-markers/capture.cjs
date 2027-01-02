'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../../..'),file=n=>path.join(__dirname,process.argv.includes('--symbols')?'symbols':'',n);
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright'),study=require(file('study.json'));
const origin=fs.readFileSync(file('origin.txt'),'utf8').trim();
const report={seed:17,launch:[],checks:[],errors:[]};
const delay=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
async function mapRun(browser,full){
    const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    p.on('pageerror',e=>report.errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
    try{
        await p.goto(origin+(full?'/summit.html':'/start.html')+'?qa=1&save=on&look=original');
        await p.waitForFunction(()=>window.terraceSigns?.cameraReady||window.terraceSigns?.error,null,{timeout:32000});
        assert.equal(await p.evaluate(()=>terraceSigns.error),undefined);
        await p.mouse.move(2,2);await p.waitForTimeout(400);
        const state=()=>p.evaluate(()=>JSON.stringify(__survivalGame.exportState()));
        const before=await state();
        for(const shot of full?['clear','all','key','phone','narrow']:['route']){
            if(shot==='phone'||shot==='narrow'){
                await p.setViewportSize(shot==='phone'?{width:844,height:390}:{width:896,height:1202});
                await p.waitForTimeout(490);
            }
            await p.evaluate(name=>{
                const api=terraceSigns;
                if(name==='phone')api.camera('clear');
                else if(name==='narrow'){
                    api.camera('clear');const m=api.map();m.setLinearZoom(1.18,true);
                    const bounds=m.clampPan(115,-10,1.18);
                    m.panX=m.targetPanX=bounds.x;m.panY=m.targetPanY=bounds.y;m.applyCanvasTransform();
                }else api.camera(name);
            },shot);
            await delay(p);
            let ref;
            for(const key of Object.keys(study.sets)){
                await p.evaluate(k=>terraceSigns.set(k),key);
                await delay(p);
                const sample=await p.evaluate(()=>{
                    const m=terraceSigns.map(),info=m.inspect(),marks=m.terrain.getChildByName('Landmarks');
                    const list=n=>n?.children.map(x=>[x.name,x.getComponent(cc.Sprite)?.spriteFrame?.name]).filter(pair=>pair[1])||[];
                    const {nodes,gates,edges,zoom,pan,mode}=info;
                    const refs=marks.children.map(n=>[n.name,n.position.x,n.position.y]);
                    const hits=m.interactiveLayer.children.map(n=>[n.name,n.position.x,n.position.y,n.getComponent('cc.UITransform').width]);
                    return {geom:{nodes,gates,edges,zoom,pan,mode,refs,hits},art:list(marks),legend:list(m.legendRoot.getChildByName('Key'))};
                });
                if(!ref)ref=sample;
                assert.equal(sample.geom.mode,'star-terrace');
                assert.deepEqual(sample.geom,ref.geom);
                let painted=0;
                for(const group of ['art','legend']){
                    assert.equal(sample[group].length,ref[group].length);
                    for(const [i,[name,src]] of ref[group].entries()){
                        const role=src.replace(/^(terrace|relic)-/,'');
                        const replace=study.roles.includes(role)&&key!=='original';
                        const expected=replace?'terraceStudy-'+key+'-'+role:src;
                        assert.deepEqual(sample[group][i],[name,expected]);
                        if(group==='art'&&replace)painted++;
                    }
                }
                if(key!=='original'&&full)for(const role of study.roles)
                    assert.ok(sample.art.some(([,s])=>s==='terraceStudy-'+key+'-'+role));
                await p.screenshot({path:file(key+'-'+shot+'.png')});
                report.checks.push({key,shot,zoom:sample.geom.zoom,nodes:sample.geom.nodes.length,links:sample.geom.edges.length,painted});
            }
            console.log(shot,ref.geom.zoom,ref.geom.nodes.length,ref.geom.edges.length);
        }
        assert.equal(await state(),before);
        if(!full){
            for(const [i,k] of Object.keys(study.sets).entries()){
                await p.keyboard.press(String(i));await delay(p);
                assert.equal(await p.evaluate(()=>terraceSigns.mode()),k);
            }
            const next=await p.evaluate(()=>{
                const m=terraceSigns.map(),n=m.model.nodes.find(x=>x.reachable);
                const mark=m.terrain.getChildByName('Landmarks').getChildByName('node-'+n.id);
                const r=cc.game.canvas.getBoundingClientRect(),s=Math.min(r.width/1440,r.height/900);
                const c=cc.director.getScene().getComponentInChildren('GameDirector').node;
                return {id:n.id,x:r.left+r.width/2+s*(mark.worldPosition.x-c.worldPosition.x),
                    y:r.top+r.height/2-s*(mark.worldPosition.y-c.worldPosition.y)};
            });
            await p.mouse.click(next.x,next.y);
            await p.waitForFunction(id=>__survivalGame.extractionMap?.currentNodeId===id,next.id,{timeout:6500});
            report.reached=next.id;
        }
    }finally{await p.close()}
}
(async()=>{
    const b=await chromium.launch({...require(path.join(root,'tools/playwright.config.json')).browser.launchOptions,args:['--enable-unsafe-swiftshader','--mute-audio']});
    try{await mapRun(b,true);await mapRun(b,false);assert.deepEqual(report.errors,[]);report.passed=true;}
    finally{fs.writeFileSync(file('audit.json'),JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
