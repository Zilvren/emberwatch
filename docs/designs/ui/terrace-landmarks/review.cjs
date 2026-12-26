// Layout and check the native screenshots without modifying their contents.
require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const config=require('./styles.json');
config.styles.fine={title:'C+　细虚线',caption:'山野地标不变，虚线更细，间隔更宽'};
fs.writeFileSync(path.join(__dirname,'review-data.js'),'window.reviewData='+JSON.stringify(config)+';');
async function main(){
    const browser=await chromium.launch({channel:'chrome'});
    try {
        const page=await browser.newPage({viewport:{width:1448,height:1088}});
        const url=pathToFileURL(path.join(__dirname,'index.html')).href;
        for (const view of ['near','summit']){
            await page.goto(url+'?proof='+view);
            await page.evaluate(()=>Promise.all([...document.querySelectorAll('#board img')].map(i=>i.decode())));
            await page.locator('#board').screenshot({path:path.join(__dirname,view+'-grid.png')});
        }
        await page.goto(url);
        for(const view of Object.keys(config.cameras)){
            await page.locator('[data-id="'+view+'"]').click();
            for(const key of Object.keys(config.styles)){
                await page.locator('[data-id="'+key+'"]').click();
                assert.equal(await page.locator('#image').evaluate(async i=>{await i.decode();return i.src.split('/').pop()}),key+'-'+view+'.png');
            }
        }
        await page.locator('#reset').hover();
        await page.mouse.down();
        assert.equal(await page.locator('#image').getAttribute('src'),'original-phone.png');
        await page.mouse.up();
        await page.waitForSelector('[src="fine-phone.png"]');
        console.log('All five styles and six camera views loaded. Comparison hold and release passed.');
    } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
