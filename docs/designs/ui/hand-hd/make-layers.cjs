if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Explicit art authoring only; never part of build:web. Run with Node + Playwright.
const path = require('node:path');
const fs = require('node:fs');
const {chromium}=require('playwright');

async function main() {
    const dir = path.join(__dirname,'layers');
    fs.mkdirSync(dir,{recursive:true});
    const executablePath=process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const browser=await chromium.launch(fs.existsSync(executablePath)?{executablePath}:{});
    try{
        const page=await browser.newPage();
        await page.addScriptTag({path:path.resolve(__dirname,'copper.js')});
        await page.addScriptTag({path:path.resolve(__dirname,'../hand-suit/suit-divider.js')});
        const layer=async(file,how,args=[])=>{
            const encoded=await page.evaluate(({how,args})=>{
                // B1 is locked. Use the original uncoloured die as-is.
                if(how==='pip'){
                    const test=document.createElement('div');
                    HandSuitDivider.set(test,args[0],'B1');
                    return test.querySelector('img').src;
                }
                return CardMaster[how](...args,8).toDataURL();
            },{how,args});
            const raw=Buffer.from(encoded.split(',')[1],'base64');
            fs.writeFileSync(path.join(dir,file+'.png'),raw);
            console.log(file,raw.readUInt32BE(16),raw.readUInt32BE(20));
        };
        for(const version of [1,2,3])await layer('plain-'+version,'surface',['plain',version]);
        if(process.argv.includes('--plain-only'))return;
        for(const [index,suit] of ['♠','♦','♣','♥'].entries())
            await layer(['spade','diamond','club','heart'][index],'pip',[suit]);
        for(const version of [1,2,3]){
            await layer('wire-'+version,'surface',['wire',version]);
            await layer('rim-'+version,'surface',['rim',version]);
        }
        await layer('slate','slate');
    }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
