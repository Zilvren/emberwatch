// Isolated Web Desktop review, using the built-in battle layout and real hit areas.
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const painted=process.argv.includes('--painted');
const out=path.join(__dirname,painted?'painted':'deck');
fs.mkdirSync(out,{recursive:true});
const base=fs.readFileSync(path.join(__dirname,'origin.txt'),'utf8').trim();
const report={errors:[],checks:[]};
function inspect(){
 const d=cc.director.getScene().getComponentInChildren('GameDirector');
 const hud=d.node.getComponentsInChildren('StatusBar').find(v=>v.battleRail&&v.node.activeInHierarchy);
 const button=hud.bag.getComponent('ButtonPresentation');
 const rect=cc.game.canvas.getBoundingClientRect(),w=d.cardTooltip.windowWidth,h=d.cardTooltip.windowHeight;
 function bounds(n){
  const b=n.getComponent('cc.UITransform').getBoundingBoxToWorld(),center=d.node.worldPosition;
  return [rect.width*(.5+(b.xMin-center.x)/w),rect.height*(.5-(b.yMax-center.y)/h),b.width*rect.width/w,b.height*rect.height/h];
 }
 const text=button.surface.getChildByName('ControlQuantity');
 return {number:text.getComponent('cc.Label').string,icon:bounds(button.paintedIcon.node),numberBox:bounds(text),hit:bounds(hud.bag),
   others:hud.utilities.map(n=>n.getComponent('ButtonPresentation').paintedIcon.spriteFrame.name),
   sprite:button.paintedIcon.spriteFrame.name};
}
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
 try{
 const page=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 page.on('pageerror',e=>report.errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
 async function capture(scene){
  const w=page.viewportSize().width;
  const {sprite,...before}=await page.evaluate(inspect);
  // Let the real button apply its resting font after the first pointer cycle
  // before capturing *any* of the options, including the control.
  const [left,top,width,height]=before.icon;
  await page.mouse.move(left+width/2,top+height/2);
  await page.waitForFunction(()=>cc.director.getScene().getComponentInChildren('GameDirector').controls.tip.active);
  await page.mouse.move(300,250);
  await page.waitForTimeout(320);
  for(let i=0;i<4;i++){
   await page.keyboard.press(String(i));
   await page.waitForFunction(i=>railReview.selected===i,i,{timeout:3000});
   await page.waitForTimeout(170);
   const {sprite,...state}=await page.evaluate(inspect);
   assert.equal(sprite,i?'deck-study-'+i:'battle-cards');
   assert.equal(state.number,'12');assert.deepEqual(state,before);
   assert.deepEqual(state.others,['battle-bag','battle-map','battle-settings']);
   const id=scene+(painted?'-E':'-D')+i;
   const shot=(s,clip)=>page.screenshot({path:path.join(out,id+s+'.png'),clip});
   await shot('');
   if(scene!=='small')await shot('-corner',{x:w-346,y:0,width:346,height:84});
   const [x,y,iw,ih]=state.icon;
   await page.mouse.move(x+iw/2,y+ih/2);
   await page.waitForFunction(()=>cc.director.getScene().getComponentInChildren('GameDirector').controls.tip.active,null,{timeout:3500});
   const tip=await page.evaluate(()=>cc.director.getScene().getComponentInChildren('GameDirector').controls.tipText.string);
   assert.ok(tip.includes('牌组'));
   report.checks.push({id,...state,tip});
   if(scene!=='small')await shot('-hover',{x:w-370,y:0,width:370,height:132});
   await page.mouse.move(300,250); await page.waitForTimeout(200);
  }
  console.log(scene,'ok');
 }
 for(const scene of ['trail','forest']){
   await page.goto(base+'/'+scene+'.html?save=on&deck=0'+(painted?'&painted':''));
   await page.waitForFunction(()=>window.railReview?.error||window.railReview?.ready,null,{timeout:36000});
   assert.equal(await page.evaluate(()=>railReview.error),undefined);
   await page.waitForTimeout(520);
   await capture(scene);
 }
 await page.setViewportSize({width:844,height:390});await page.waitForTimeout(610);
 await capture('small');
 const {icon:[x,y,iw,ih]}=await page.evaluate(inspect);
 await page.mouse.click(x+iw/2,y+ih/2);
 await page.waitForFunction(()=>cc.director.getScene().getComponentInChildren('GameDirector').ui.overlay==='bag',null,{timeout:4000});
 const review=base+(painted?'/painted-deck.html':'/deck.html');
 await page.setViewportSize({width:1190,height:800});
 await page.goto(review+'?export');
 await page.waitForFunction(()=>window.mode==='corner');
 await page.locator('main').screenshot({path:path.join(out,'compare.png')});
 await page.goto(review);
 await page.waitForFunction(()=>window.mode==='corner');
 for(const mode of ['hover','full','corner']){
   await page.locator('[data-key='+mode+']').click();
   await page.waitForFunction(value=>window.mode===value,mode);
   assert.equal(await page.locator('a').count(),8);
 }
 assert.deepEqual(report.errors,[]);report.ok=true;
 }finally{fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
