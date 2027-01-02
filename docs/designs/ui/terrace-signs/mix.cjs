'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..'),file=n=>path.join(__dirname,n);
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright');
const origin=fs.readFileSync(file('forms-origin.txt'),'utf8').trim();
const manifest=require(file('forms-regions.json'));
async function run(){
    const b=await chromium.launch({...require(path.join(root,'tools/playwright.config.json')).browser.launchOptions,args:['--mute-audio','--enable-unsafe-swiftshader']});
    const errors=[],report=[];
    try{
        const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
        p.on('pageerror',e=>errors.push(e.message));
        p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
        await p.goto(origin+'/signs/index.html',{waitUntil:'networkidle'});
        const href=()=>p.locator('#blend').getAttribute('href');
        const original=await href();
        await p.mouse.click(307,430);
        assert.equal(await p.locator('#subject').textContent(),'普通战斗');
        await p.locator('dialog section button').last().click();
        assert.equal(new URL(await href(),origin).searchParams.get('mix')[1],'G');
        assert.notEqual(original,await href());
        for (const full of [false,true]) {
            await p.goto(origin+'/'+(full?'atlas.html':'trail.html')+'?save=on&qa=1&look=mix');
            await p.waitForFunction(()=>window.terraceSigns?.ready||window.terraceSigns?.error,null,{timeout:26000});
            assert.equal(await p.evaluate(()=>terraceSigns.mode()),'mix');
            const initial=await p.evaluate(()=>JSON.stringify(__survivalGame.exportState()));
            for(const v of full?['all','clear']:['route','near','key']){
                await p.evaluate(v=>terraceSigns.camera(v),v);
                await p.waitForTimeout(450);
                const data=await p.evaluate(()=>terraceSigns.map().terrain.getChildByName('Landmarks').children.map(n=>n.getComponent(cc.Sprite).spriteFrame.name));
                for(const id of data){
                    if(id==='terrace-hidden')continue;
                    const [,look,role]=id.split('-');
                    assert.equal(look,manifest.mix[role],id);
                }
                await p.screenshot({path:file('mix-'+v+'.png')});report.push([v,data.length]);
            }
            for(const key of ['0','1','2','3','4']){
                await p.keyboard.press(key);assert.equal(await p.evaluate(()=>terraceSigns.mode()),['original','E','F','G','mix'][+key]);
            }
            assert.equal(await p.evaluate(()=>JSON.stringify(__survivalGame.exportState())),initial);
        }
        assert.deepEqual(errors,[]);
        console.log('Custom choice, presets, mixed thumbnails and unchanged state passed',report);
        fs.writeFileSync(file('mix-report.json'),JSON.stringify({report,errors,mix:manifest.mix},null,2));
    }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
