'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..'),file=n=>path.join(__dirname,n);
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright'),study=require('./study.json');
const origin=fs.readFileSync(file('origin.txt'),'utf8').trim();
const url=origin+'/book/index.html';
(async()=>{
    const b=await chromium.launch(require(path.join(root,'tools/playwright.config.json')).browser.launchOptions);
    try{
        const p=await b.newPage({viewport:{width:1540,height:1040}}),errors=[];
        p.on('pageerror',e=>errors.push(e.message));
        p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
        for(const view of ['cases',...study.refined,'styles','zoom']){
            await p.goto(url+'?board='+view,{waitUntil:'networkidle'});
            await p.waitForSelector('body[data-ready="1"]');
            const name=study.refined.includes(view)?view+'-sheet':view;
            await p.locator('#sheet').screenshot({path:file(name+'.png')});
        }
        await p.setViewportSize({width:1440,height:900});
        await p.goto(url,{waitUntil:'networkidle'});await p.screenshot({path:file('gallery.png')});
        for(const k of study.refined){
            await p.locator('#palette [data-key="'+k+'"]').click();
            for(const shot of ['sheet','route','focus','key','all','close','narrow','phone']){
                await p.locator('#modes [data-key="'+shot+'"]').click();
                const src=await p.locator('#art').evaluate(async i=>{await i.decode();return i.getAttribute('src')});
                assert.equal(src,k+'-'+shot+'.png');
            }
        }
        await p.keyboard.down('Space');assert.equal(await p.locator('#art').getAttribute('src'),'notes-phone.png');
        await p.keyboard.up('Space');assert.equal(await p.locator('#art').getAttribute('src'),'wine-phone.png');
        await p.locator('#archive').click();
        for(const k of study.directions.slice(1)){
            await p.locator('#palette [data-key="'+k+'"]').click();
            const src=await p.locator('#art').evaluate(async i=>{await i.decode();return i.getAttribute('src')});
            assert.equal(src,k+'-focus.png');
        }
        assert.deepEqual(errors,[]);console.log('Gallery checked',url);
    }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
