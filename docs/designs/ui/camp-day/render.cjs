if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Run from the repository root. Reuse the previous B composition without changing game code.
const {chromium}=require('playwright');
const path=require('node:path'), {pathToFileURL}=require('node:url');
const url=f=>pathToFileURL(path.join(__dirname,f)).href;
(async()=>{
    const browser=await chromium.launch({channel:'chrome'});
    try{
        for(const [format,width,height] of [['desk',1440,900],['phone',844,390]]){
            const page=await browser.newPage({viewport:{width,height}});
            await page.goto(url('../camp-rethink/index.html'));
            await page.addStyleTag({content:'header,footer,p{display:none} body{padding:0} #view{box-shadow:none}'});
            // Shared daylight contrast treatment, kept local to the review.
            await page.addStyleTag({content:`
                .modeB .shade:after{content:"";position:absolute;inset:0;
                   background:radial-gradient(ellipse 490px 315px at 272px 230px,#0a20414d 24%,transparent 86%)}
                .phone.modeB .shade:after{background:radial-gradient(ellipse 472px 282px at 270px 206px,#0c234b87 23%,transparent 88%)}
                .modeB .brand .title{filter:drop-shadow(0 1px 2px #0b1b36b0)}
                .modeB .stats{text-shadow:0 1px 3px #0c1530,0 0 6px #0c1530}
            `});
            await page.evaluate(format=>{
                size=format; id='B'; render();
                view.style.width=innerWidth+'px';view.style.height=innerHeight+'px';
                camp.style.transform='scale('+(innerWidth/1440)+')';
            },format);
            for(const light of ['01','02','03']){
                await page.evaluate(async source=>{
                    const img=new Image(); img.src=source; await img.decode();
                    camp.style.backgroundImage='url("'+source+'")';
                    await document.fonts.ready;
                },url(light+'.png'));
                await page.screenshot({path:path.join(__dirname,format+'-'+light+'.jpg'),quality:96});
            }
            await page.close();
        }
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
