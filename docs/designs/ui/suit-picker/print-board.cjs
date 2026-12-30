// The review uses the native screen's actual card size; crop the viewport around that same hand area.
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {base}=require('./fixture.cjs');
require(path.join(base,'tools/stage-art-review.cjs')).runReview(__filename);
const pic=n=>path.join(__dirname,'prints',n+'.png');
const current=n=>path.join(base,'output/verification/suit-selection',n+'.png');
function tile(source,index,name){
    const image=fs.readFileSync(source,'base64');
    return '<section><h2><b>'+index+'</b>'+name+'</h2><div><img src="data:image/png;base64,'+image+'"></div></section>';
}
const style='*{margin:0;padding:0;box-sizing:border-box}body{width:max-content;background:#0d1420;color:#e8dfd0;padding:15px 18px 20px;display:grid;gap:12px;grid-template-columns:repeat(2,max-content)} h2{font:600 18px/38px SimSun,serif;letter-spacing:2px} b{color:#e9c691;display:inline-block;min-width:44px;font:16px Georgia;letter-spacing:1px}section>div{position:relative;width:708px;height:272px;overflow:hidden}img{position:absolute;width:1440px;left:-366px;top:-628px}section:first-child{grid-column:1/-1;justify-self:center}';
(async()=>{
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const page=await browser.newPage({viewport:{width:1480,height:1100}});
        for(const [file,suffix] of [['compare',''],['choices','-bet']]){
            const html=[tile(current('normal-four'),'REF','普通手牌'),tile(suffix?current('double'):pic('O'),'00','现行浅刻'),
                tile(pic('A'+suffix),'A','侧转筹码'),tile(pic('B'+suffix),'B','翻卷纸片'),tile(pic('C'+suffix),'C','离纸墨迹')];
            await page.setContent('<!DOCTYPE html><style>'+style+'</style><body>'+html.join('')+'</body>');
            await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
            await page.locator('body').screenshot({path:pic(file)});
        }
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
