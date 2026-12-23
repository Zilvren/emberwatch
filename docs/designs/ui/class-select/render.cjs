if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const [format,width,height] of [['desk',1440,900],['phone',844,390]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(2600);
  await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
  assert.equal(await page.locator('main').getAttribute('data-design'),'C3');
  assert.equal(await page.locator('nav [data-design="C3"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#features .keepsake').count(),1);
  const tap=selector=>page.locator(selector).tap();
  await page.evaluate(async()=>{
   await document.fonts.ready;
   await document.querySelector('#figure').decode();
   for(const selector of ['.die','.portrait']){
     const img=new Image();img.src=getComputedStyle(document.querySelector(selector)).backgroundImage.slice(5,-2);await img.decode();
   }
  });
  let referenceRoster;
  for(const name of ['C','C3','C3v','A','B']){
    await tap('nav [data-design="'+name+'"]');
    const album=name.startsWith('C3');
    const roster=await page.locator('#roster button').evaluateAll(buttons=>buttons.map(b=>{
      const {x,y,width,height}=b.getBoundingClientRect();
      const {border,boxShadow}=getComputedStyle(b);
      return {x,y,width,height,border,boxShadow,diamond:getComputedStyle(b,'::after').transform};
    }));
    if(name==='C')referenceRoster=roster;
    if(album){
      assert.deepEqual(roster,referenceRoster);
      assert.equal(await page.locator('#features button').count(),1);
      assert(await page.locator('#features .keepsake').isVisible());
      assert(await page.locator('#deck').isHidden());
      assert.doesNotMatch(await page.locator('main').innerText(),/初始牌组|起始牌组/);
    }
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    if(album)await page.locator('main').screenshot({path:path.join(__dirname,'folio','relic',format+'-'+name+'.jpg'),quality:97});
    await page.evaluate(()=>{
      for(const e of document.querySelectorAll('#profile,#features')){
       const r=e.getBoundingClientRect();
       if(r.bottom>document.querySelector('footer').getBoundingClientRect().top||r.top<document.querySelector('header').getBoundingClientRect().bottom)
           throw Error('Overlap '+e.id);
      }
    });
    for(const item of await page.locator('#features button').all()){
      await item.tap();assert(await page.locator('dialog').isVisible());
      if(album)assert.match(await page.locator('#detailTitle').innerText(),/固有遗物/);
      await tap('.close');
    }
  }
  await tap('nav [data-design="C"]');
  await tap('#deck');assert.equal(await page.locator('.detail').count(),4);await page.keyboard.press('Escape');
  await tap('nav [data-design="C3"]');
  const preview=async source=>{
    await page.locator('#artFile').setInputFiles(path.join(__dirname,'../camp-gate-labels/arches',source+'.png'));
    await page.locator('#resetArt').waitFor({state:'visible'});
    return page.locator('#background').evaluate(el=>el.style.backgroundImage);
  };
  const first=await preview('day');
  await tap('#roster button:nth-child(2)');assert(await page.locator('#choose').isDisabled());
  assert(await page.locator('#resetArt').isHidden());
  assert.notEqual(await preview('night'),first);
  assert.equal(await page.locator('#figure').getAttribute('src'),null);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.locator('#background').evaluate(el=>el.style.backgroundImage),first);
  await tap('#resetArt');
  assert.equal(await page.locator('#background').evaluate(el=>el.style.backgroundImage),'none');
  await tap('#choose');
  assert(await page.locator('dialog').isVisible());await tap('.close');
  await tap('#toggle');assert(await page.locator('#figure').isHidden());
  assert.deepEqual(errors,[]);console.log(format,'ok');await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
