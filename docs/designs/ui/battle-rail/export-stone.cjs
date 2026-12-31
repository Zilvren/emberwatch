// Offline bake. The colour and opacity of the native panel remain independent.
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const source=path.join(root,'art-source/ashen-labyrinth/interface/battle-stone-rail.png');
const {navigation}=require(path.join(root,'assets/config/presentation/battle-hud.json'));
(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        const page=await browser.newPage();
        await page.addScriptTag({path:path.join(__dirname,'surfaces.js')});
        const png=await page.evaluate(async master=>{
            const surface=await prepareRailSurface('data:image/png;base64,'+master);
            // The separator follows the actual navigation buttons at runtime.
            return surface('B',1440,106,0).toDataURL().split(',')[1];
        },fs.readFileSync(source,'base64'));
        fs.writeFileSync(path.join(root,'assets/resources',navigation.stoneRail+'.png'),Buffer.from(png,'base64'));
    }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
