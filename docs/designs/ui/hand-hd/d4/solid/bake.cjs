if (require.main === module) require("../../../../../../tools/stage-art-review.cjs").runReview(__filename);
// Optional authoring job, never run by a normal build.
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const {bakeStartingRelic,bakeArsenalHeart}=require('./bake-relic.cjs');
const root=path.resolve(__dirname,'../../../../../..');
(async()=>{
    const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const browser=await chromium.launch(fs.existsSync(chrome)?{executablePath:chrome}:{});
    try{
        const page=await browser.newPage();
        for(const source of ['../../../hand-suit/suit-divider.js','../../copper.js','mesh.js','studio.js','divider.js'])
            await page.addScriptTag({path:path.resolve(__dirname,source)});
        const {divider}=require(path.join(root,'assets/config/catalogs/card-atlases.json'));
        await page.evaluate(spec => { window.dividerLayout = spec; }, divider);
        const dest=path.join(root,'assets/resources',divider.resource+'.png');
        for(const scale of [2,8]){
            const data=await page.evaluate(async s=>(await d4Divider.sheet(s)).toDataURL().split(',')[1],scale);
            fs.writeFileSync(scale===2?dest:path.resolve(__dirname,'../../layers/R3.png'),Buffer.from(data,'base64'));
        }
        await page.close();
        await bakeStartingRelic(browser);
        await bakeArsenalHeart(browser);
    }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
