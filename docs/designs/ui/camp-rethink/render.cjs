if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Render just the isolated study. Run with node from the game repository.
const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const [mode,width,height] of [['desk',1440,900],['phone',844,390]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
    await page.addStyleTag({content:'header,footer,p{display:none} body{padding:0} #view{box-shadow:none}'});
    await page.evaluate(async mode=>{
      size=mode;
      const image=new Image();image.src='night.png';await image.decode();
      await document.fonts.ready;
    },mode);
    for(const key of ['A','B','C']){
      await page.evaluate(key=>{
        id=key;render();
        view.style.width=innerWidth+'px';view.style.height=innerHeight+'px';
        camp.style.transform='scale('+(innerWidth/1440)+')';
      },key);
      await page.screenshot({path:path.join(__dirname,mode+'-'+key+'.jpg'),quality:96});
      for(const node of await page.locator('#camp button').all()){
        const label=node.locator('.line');
        await (await label.count()?label:node).tap({timeout:1700});
        assert(await node.evaluate(b=>b.classList.contains('picked')));
      }
      console.log(mode,key,'ok');
    }
    assert.deepEqual(errors,[]);await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
