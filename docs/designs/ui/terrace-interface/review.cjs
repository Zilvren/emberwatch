'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright');
const file=n=>path.join(__dirname,n), origin=fs.readFileSync(file('origin.txt'),'utf8').trim();
async function run(){
    const browser=await chromium.launch(require(path.join(root,'tools/playwright.config.json')).browser.launchOptions);
    try{
        const page=await browser.newPage({viewport:{width:2200,height:1650}});
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
        for(const view of ['field','overview','phone']){
            await page.goto(origin+'/review.html?board=1&view='+view);
            await page.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('article img'),el=>el.decode())));
            await page.locator('#board').screenshot({path:file('compare-'+view+'.png')});
        }
        await page.setViewportSize({width:1440,height:900});
        await page.goto(origin+'/review.html');
        await page.locator('#scene').evaluate(n=>n.decode());
        await page.screenshot({path:file('review.png')});
        for(const view of ['field','overview','close','phone','legend']){
            await page.locator('[data-value="'+view+'"]').click();
            for(const key of ['original','A','B','C']){
                await page.locator('[data-value="'+key+'"]').click();
                const name=await page.locator('#scene').evaluate(async n=>{await n.decode();return n.src.split('/').pop()});
                assert.equal(name,key+'-'+view+'.png');
            }
        }
        await page.keyboard.press('2');
        await page.keyboard.down('Space');
        assert.equal(await page.locator('#scene').getAttribute('src'),'/still/original-legend.png');
        await page.keyboard.up('Space');
        assert.equal(await page.locator('#scene').getAttribute('src'),'/still/B-legend.png');
        assert.deepEqual(errors,[]);
        console.log('20 views and keyboard comparison verified.');
    }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
