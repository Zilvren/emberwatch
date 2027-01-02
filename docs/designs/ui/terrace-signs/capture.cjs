'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..'),file=n=>path.join(__dirname,n);
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright');
const forms=process.argv.includes('--forms'),ink=process.argv.includes('--ink'),prefix=forms?'forms-':ink?'finish-':'';
const origin=fs.readFileSync(file(prefix+'origin.txt'),'utf8').trim(),report={seed:17,samples:[],errors:[]};
const wait=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done)))));
async function run(browser,full){
    const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    p.on('pageerror',e=>{if(report.errors.length<8)report.errors.push(e.stack)});
    p.on('console',m=>{if(m.type()==='error'&&report.errors.length<8)report.errors.push(m.text().slice(0,220))});
    p.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
    try{
        await p.goto(origin+(full?'/atlas.html':'/trail.html')+'?qa=1&save=on&look=original');
        await p.waitForFunction(()=>window.terraceSigns?.ready||window.terraceSigns?.error,null,{timeout:45000});
        const err=await p.evaluate(()=>terraceSigns.error);
        if(err)throw Error(err);
        await p.mouse.move(1,1);
        await p.waitForTimeout(620);
        const progress=()=>p.evaluate(()=>JSON.stringify(__survivalGame.exportState()));
        const before=await progress();
        for(const name of (full?['clear','all']:['route','near','key','narrow','phone'])){
            if(name==='narrow'||name==='phone'){
                await p.setViewportSize(name==='phone'?{width:844,height:390}:{width:896,height:1202});
                await p.waitForTimeout(640);
            }
            await p.evaluate(n=>terraceSigns.camera(n),name);await wait(p);
            let baseline,geometry;
            for(const look of forms?['original','E','F','G']:ink?['original','D1','D2','D3']:['original','A','B','C']){
                await p.evaluate(v=>terraceSigns.set(v),look);await wait(p);
                const snap=await p.evaluate(()=>{
                    const m=terraceSigns.map(),world=m.terrain.getChildByName('Landmarks'),legend=m.legendRoot.getChildByName('Key');
                    const names=parent=>parent?.children?.map(n=>n.getComponent(cc.Sprite)?.spriteFrame?.name).filter(Boolean)||[];
                    const {nodes,edges,pan,zoom,gates,mode}=m.inspect();
                    const xy=world.children.map(n=>[n.name,n.position.x,n.position.y]);
                    const hits=m.interactiveLayer.children.map(n=>[n.name,n.position.x,n.position.y,n.getComponent('cc.UITransform').width]);
                    return {geom:{nodes,edges,pan,zoom,gates,mode,xy,hits},paint:names(world),legend:names(legend)};
                });
                assert.equal(snap.geom.mode,'star-terrace');
                if(!baseline){baseline=snap;geometry=snap.geom;}
                assert.deepEqual(snap.geom,geometry);
                const op=snap.paint.filter(s=>s.startsWith('terraceStudy-'));
                const masked=snap.paint.filter(s=>s==='terrace-hidden').length;
                assert.equal(masked,baseline.paint.filter(s=>s==='terrace-hidden').length);
                assert.equal(op.length,look==='original'?0:snap.paint.length-masked,name+' '+look+' wrong number of painted landmarks');
                if(look!=='original'){
                    assert.ok(op.every(f=>f.startsWith('terraceStudy-'+look+'-')));
                    if(name==='key')assert.ok(snap.legend.filter(s=>s.startsWith('terraceStudy-'+look+'-')).length===11);
                }
                if(full){
                    assert.equal(masked,0);
                    if(look!=='original')for(const key of ['start','relicChest','openedChest','elite','boss']){
                        assert.ok(op.includes('terraceStudy-'+look+'-'+key), 'Missing '+key);
                    }
                }
                else assert.ok(masked>0);
                await p.screenshot({path:file(look+'-'+name+'.png')});
                report.samples.push({name,look,zoom:snap.geom.zoom,masked,painted:op.length,
                    labels:[...new Set(op)],nodes:snap.geom.nodes.length,links:snap.geom.edges.length});
            }
            console.log('OK',name,geometry.nodes.length,geometry.edges.length);
        }
        assert.equal(await progress(),before);
        if(!full){
            await p.keyboard.press('2');
            await wait(p);
            assert.equal(await p.evaluate(()=>terraceSigns.mode()),forms?'F':ink?'D2':'B');
            const hit=await p.evaluate(()=>{
                const m=terraceSigns.map(),n=m.model.nodes.find(n=>n.reachable);
                const mark=m.terrain.getChildByName('Landmarks').getChildByName('node-'+n.id);
                const r=cc.game.canvas.getBoundingClientRect(),s=Math.min(r.width/1440,r.height/900);
                const c=cc.director.getScene().getComponentInChildren('GameDirector').node;
                return {id:n.id,x:r.left+r.width/2+s*(mark.worldPosition.x-c.worldPosition.x),
                    y:r.top+r.height/2-s*(mark.worldPosition.y-c.worldPosition.y)};
            });
            await p.mouse.click(hit.x,hit.y);
            await p.waitForFunction(key=>__survivalGame.extractionMap?.currentNodeId===key,hit.id,{timeout:7000});
            report.reached=hit.id;
        }
    }finally{await p.close()}
}
async function main(){
    const b=await chromium.launch({...require(path.join(root,'tools/playwright.config.json')).browser.launchOptions,args:['--enable-unsafe-swiftshader','--mute-audio']});
    try{await run(b,false);await run(b,true);assert.deepEqual(report.errors,[]);report.passed=true}
    finally{fs.writeFileSync(file(prefix+'report.json'),JSON.stringify(report,null,2));await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
