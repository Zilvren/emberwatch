if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
    const browser=await chromium.launch({channel:'chrome'});
    try{
        for (const size of ['desk','phone']){
            const page=await browser.newPage({viewport:{width:1600,height:1100}});
            const errors=[];
            page.on('pageerror',e=>errors.push(e.message));
            await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
            await page.locator('[data-size='+size+']').click();
            for(const id of ['A','B','C']){
                await page.locator('[data-choice='+id+']').click();
                await page.mouse.move(1,1);
                await page.evaluate(async()=>{
                    stage.style.transform='none';
                    viewport.style.margin='0';
                    document.body.style.padding='0';
                    document.querySelector('header').style.height='72px';
                    viewport.style.width=stage.style.width;
                    viewport.style.height=stage.style.height;
                    await document.fonts.ready;
                    const img=new Image();
                    img.src=size+'-world.jpg'; await img.decode();
                });
                await page.waitForTimeout(185);
                await page.locator('#stage').screenshot({path:path.join(__dirname,size+'-'+id+'.jpg'),quality:96});
                for(const button of await page.locator('#stage button').all()){
                    const sign=button.locator('.sign');
                    if(await sign.count())await sign.click({timeout:2000});
                    else await button.click({timeout:2000});
                    assert(await button.evaluate(b=>b.classList.contains('on')));
                }
            }
            await page.keyboard.press('ArrowRight');
            assert(await page.locator('#stage').evaluate(el=>el.classList.contains('00')));
            assert.deepEqual(errors,[]);
            await page.close();
            console.log(size,'ABC ready');
        }
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
