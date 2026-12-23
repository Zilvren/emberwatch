if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  for(const [name,width,height] of [['desktop',1440,900],['phone',844,390]]){
   const p=await browser.newPage({viewport:{width,height},hasTouch:true});
   p.setDefaultTimeout(2000);
   await p.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
   const image=p.locator('img');
   for(const mode of ['placement','gate','art','preview']){
    await p.locator('[data-page='+mode+']').tap();await image.evaluate(el=>el.decode());
   }
   await p.locator('figure').screenshot({path:path.join(__dirname,name+'.jpg'),quality:97});
   const rect=await image.boundingBox();
   for(const [x,y,key] of [[29,40,'技能树'],[19,66,'日志'],[27,74,'遗物商店'],[43,74,'仓库'],[73,31,'进入迷宫']]){
    const point=[rect.x+rect.width*x/100,rect.y+rect.height*y/100];
    assert.equal(await p.evaluate(pt=>document.elementFromPoint(...pt).closest('button')?.ariaLabel,point),key);
   }
   for(const b of await p.locator('#overlay button').all()){
    const label=b.locator('.label');
    await (await label.count()?label:b).tap();
    if(await b.getAttribute('aria-label')==='进入迷宫'){
     assert(await p.locator('#overlay').isHidden());await image.evaluate(el=>el.decode());
     await p.keyboard.press('Escape');
    }else assert(await b.evaluate(el=>el.classList.contains('on')));
   }
   console.log(name,'ok');await p.close();
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
