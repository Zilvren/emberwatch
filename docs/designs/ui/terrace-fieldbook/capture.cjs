'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'../../../..'),file=n=>path.join(__dirname,n);
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright'),study=require('./study.json');
const origin=fs.readFileSync(file('origin.txt'),'utf8').trim();
const report={seed:17,shots:[],zoom:[],errors:[]};
const draw=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done)))));
const wait=p=>p.waitForFunction(()=>window.fieldbook?.ready||window.fieldbook?.error,null,{timeout:55000});
async function snapshot(browser,full){
    const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    p.on('pageerror',err=>{if(report.errors.length<10)report.errors.push(err.stack)});
    p.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
    const save=()=>p.evaluate(()=>JSON.stringify(__survivalGame.exportState()));
    const shot=k=>p.screenshot({path:file(k+'.png')});
    try{
        await p.goto(origin+(full?'/summit.html':'/start.html')+'?save=on&qa=1&look=original');
        await wait(p);assert.equal(await p.evaluate(()=>fieldbook.error),undefined);
        await p.mouse.move(8,4);await p.waitForTimeout(450);
        const before=await save();
        for(const view of full?['focus','all','key','phone','narrow']:['route','overview','close']){
            if(process.argv.includes('--legend')&&view!=='key')continue;
            if(view==='phone'||view==='narrow'){
                await p.setViewportSize(view==='phone'?{width:844,height:390}:{width:896,height:1202});
                await p.waitForTimeout(540);
            }
            await p.evaluate(v=>fieldbook.camera(v==='focus'?'clear':v),view);
            await draw(p);
            let first;
            for(const look of study.order){
                await p.evaluate(k=>fieldbook.set(k),look);await draw(p);
                const check=await p.evaluate(()=>{
                    const m=fieldbook.map(), {nodes,edges,gates,mode,zoom,pan}=m.inspect();
                    const marks=m.terrain.getChildByName('Landmarks');
                    const hidden=marks.children.filter(n=>n.name.startsWith('fog-')).map(n=>[n.name,n.getComponent(cc.Sprite).spriteFrame.name]);
                    const pos=marks.children.map(n=>[n.name,n.position.x,n.position.y]);
                    const touches=m.interactiveLayer.children.map(n=>[n.name,n.position.x,n.position.y,n.getComponent('cc.UITransform').width]);
                    const shown=fieldbook.items().map(t=>[t.role,t.sp.spriteFrame.name,t.legend]);
                    return {geometry:{nodes,edges,gates,mode,zoom,pan,hidden,pos,touches},shown};
                });
                if(!first)first=check.geometry;
                assert.deepEqual(check.geometry,first);
                assert.equal(first.mode,'star-terrace');
                assert.equal(!first.hidden.length,full);
                assert.ok(check.shown.length>0);
                if(view==='key')assert.equal(check.shown.filter(cell=>cell[2]).length,11);
                for(const [role,frame] of check.shown){
                    if(look==='original')assert.ok(!frame.startsWith('fieldbook-'));
                    else if(look!=='adaptive'){
                        const actual=study.refined.includes(look)&&!study.caseKeys.includes(role)?study.fixedSource:look;
                        assert.equal(frame,'fieldbook-'+actual+'-'+role);
                    }
                    else assert.ok(frame.startsWith('fieldbook-'));
                }
                if(full)for(const key of ['monster','elite','boss','start','relicChest','openedChest'])
                    assert.ok(check.shown.some(item=>item[0]===key),'Missing '+key);
                await shot(look+'-'+view);
                report.shots.push({view,look,zoom:first.zoom,links:first.edges.length,nodes:first.nodes.length,hidden:first.hidden.length});
            }
            console.log(view,study.order.length,first.nodes.length,first.edges.length);
        }
        if(process.argv.includes('--legend'))return;
        if(!full){
            await p.keyboard.press('1');await p.keyboard.press('9');await draw(p);
            assert.equal(await p.evaluate(()=>fieldbook.mode()),'adaptive');
            const profiles=[[0,'wide','cognac-wide'],[1,'standard','cognac-mid'],[1.35,'transition','cognac-mid'],[1.5,'near','cognac']];
            for(const [z,label,expect] of profiles){
                await p.evaluate(z=>{const m=fieldbook.map();if(z)m.focusOnCurrentNode(true,z);else m.showOverview(true)},z);
                await draw(p);
                const info=await p.evaluate(()=>{
                    const item=fieldbook.items().find(o=>o.role==='monster');
                    return {zoom:fieldbook.map().zoom,source:item.sp.spriteFrame.name,blend:item.extra.node.active?item.extra.color.a:0};
                });
                assert.equal(info.source,'fieldbook-'+expect+'-monster');
                if(z===1.35)assert.ok(info.blend>0&&info.blend<255);
                report.zoom.push(info);await shot('zoom-'+label);
            }
            await p.evaluate(()=>fieldbook.camera('route'));await draw(p);
            const target=await p.evaluate(()=>{
                const a=fieldbook.items().find(o=>o.canGo);return {...fieldbook.point(a),name:a.node.name};
            });
            await shot('zoom-before');
            await p.mouse.move(target.x,target.y);await draw(p);
            assert.equal(await p.evaluate(()=>fieldbook.hover()),target.name);
            await shot('zoom-hover');await p.mouse.move(10,10);await draw(p);
            assert.equal(await p.evaluate(()=>fieldbook.hover()),undefined);
            assert.equal(await save(),before);
            await p.mouse.click(target.x,target.y);
            await p.waitForFunction(id=>__survivalGame.extractionMap?.currentNodeId===id,target.name.replace('node-',''),{timeout:6500});
            report.reached=target.name;
        }else assert.equal(await save(),before);
    }finally{await p.close()}
}
(async()=>{
    const b=await chromium.launch({...require(path.join(root,'tools/playwright.config.json')).browser.launchOptions,args:['--enable-unsafe-swiftshader','--mute-audio']});
    try{await snapshot(b,true);if(!process.argv.includes('--legend'))await snapshot(b,false);assert.deepEqual(report.errors,[]);report.passed=true}
    finally{fs.writeFileSync(file(process.argv.includes('--legend')?'legend-report.json':'report.json'),JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
