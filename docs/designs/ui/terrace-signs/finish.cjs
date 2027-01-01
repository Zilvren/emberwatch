// Stage the native UI texture variants using the same renderer as the deck and backpack.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..'), file=n=>path.join(__dirname,n);
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright');
async function main(){
    const manifest=JSON.parse(fs.readFileSync(file('regions.json'),'utf8'));
    assert.equal(Object.keys(manifest.masters).length,3);
    const origin=fs.readFileSync(file('finish-origin.txt'),'utf8').trim();
    const b=await chromium.launch(require(path.join(root,'tools/playwright.config.json')).browser.launchOptions);
    try{
        const p=await b.newPage();
        await p.goto(origin+'/signs/ink.js');
        const rows=await p.evaluate(async d=>{
            const {renderInk}=await import('/signs/ink.js');
            const sets=await renderInk(d);
            return Object.entries(sets).map(([name,{canvas,rects,factor}])=>({
                name,rects,factor,w:canvas.width,h:canvas.height,png:canvas.toDataURL().split(',')[1]
            }));
        },manifest);
        for(const {name,rects,factor,w,h,png} of rows) {
            manifest.ink={factor};
            manifest.sheets[name]={w,h,rects};
            fs.writeFileSync(file(name+'.png'),Buffer.from(png,'base64'));
        }
        fs.writeFileSync(file('finish-regions.json'),JSON.stringify(manifest,null,2));
        console.log('Cocos review textures',rows.map(r=>r.name),manifest.roles.length,'roles each');
    }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
