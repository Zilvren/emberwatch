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
   for(const light of ['night','day']){
    for(const mode of [light,'art',light]){
     await p.locator('[data-page='+mode+']').tap();await image.evaluate(el=>el.decode());
     assert.equal(await image.getAttribute('src'),'arches/'+light+'.png');
    }
    assert.equal((await p.locator('#overlay').textContent()).replace(/\s+/g,''),'技能树日志遗物商店仓库进入迷宫');
    assert.equal(await p.locator('#overlay .label .pin').count(),5);
    assert.equal(await p.locator('header button').count(),2);
    await p.locator('figure').screenshot({path:path.join(__dirname,'arches',light+'-'+name+'.jpg'),quality:97});
    const rect=await image.boundingBox();
    for(const [x,y,key] of [[29,40,'技能树'],[19,66,'日志'],[27,74,'遗物商店'],[43,74,'仓库'],[73,31,'进入迷宫']]){
     const point=[rect.x+rect.width*x/100,rect.y+rect.height*y/100];
     assert.equal(await p.evaluate(pt=>document.elementFromPoint(...pt).closest('button')?.ariaLabel,point),key);
    }
    for(const b of await p.locator('#overlay button').all()){
     const action=await b.getAttribute('aria-label');
     const label=b.locator('.label');
     await (await label.count()?label:b).tap();
     if(action==='进入迷宫'){
      await p.waitForURL('**/class-select/index.html?camp='+light);
      await p.locator('#back').tap();
      await p.waitForURL('**/camp-gate-labels/index.html#'+light);
      await image.evaluate(el=>el.decode());
      assert.equal(await image.getAttribute('src'),'arches/'+light+'.png');
      assert(await b.isVisible());
     }else assert(await b.evaluate(el=>el.classList.contains('on')));
    }
   }
   console.log(name,'ok');await p.close();
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
