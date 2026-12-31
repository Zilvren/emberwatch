const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const origin=fs.readFileSync(path.join(__dirname,'transparency-origin.txt'),'utf8').trim();
const out=path.join(__dirname,'opacity');
fs.mkdirSync(out,{recursive:true});
const proof={errors:[],samples:[]};
const desktop={width:1440,height:900};
const take=(p,name,clip)=>p.screenshot({path:path.join(out,name+'.png'),clip});
const sample=p=>p.evaluate(()=>{const {stoneAlpha,transparency,...rest}=railReview.inspect();return {stoneAlpha,transparency,state:rest}});
async function checkVisibility(p){
 const board=await p.context().browser().newPage({viewport:desktop});
 try{
  await board.goto(origin+'/?export');
  await board.waitForFunction(()=>window.selection==='trail-strip');
  await board.evaluate(async()=>{
   const rows=document.getElementById('rows');
   const list=[];
   for(const [key,scene] of [['strip','风过花坡'],['canopy','林间空地']]){
    for(const t of [0,60]){
     const item=rows.querySelector('[data-alpha="'+t+'"]').cloneNode(true);
     item.querySelector('.level').replaceChildren(scene+'　 ·　 '+(t?'B3　透明度 60%':'B　不透明原稿'));
     item.querySelector('img').src='opacity/'+key+'-'+t+'.png';
     item.querySelector('.clip').style.height='172px';
     list.push(item);
    }
   }
   rows.replaceChildren(...list);
   await Promise.all(Array.from(document.images,i=>i.decode()));
   await document.fonts.ready;
  });
  await board.locator('main').screenshot({path:path.join(out,'visibility.png')});
 }finally{await board.close();}
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:desktop,reducedMotion:'reduce'});
  p.on('pageerror',e=>proof.errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)proof.errors.push(r.url())});
  for(const scene of ['trail','forest','small','plain']){
   if(scene==='plain'||scene==='small') await p.setViewportSize(scene==='small'?{width:844,height:390}:desktop);
   await p.goto(origin+'/'+(scene==='small'?'trail':scene)+'.html?save=on&transparency=0');
   await p.waitForFunction(()=>window.railReview?.ready||window.railReview?.error,null,{timeout:30000});
   await p.waitForTimeout(470);
   const initial=await sample(p);
   assert.equal(initial.state.mode,'B');
   for(const [i,level] of [0,20,40,60].entries()){
    await p.keyboard.press(String(i));await p.waitForTimeout(120);
    const actual=await sample(p);
    assert.deepEqual(actual.state,initial.state);
    assert.equal(actual.transparency,level);
    assert.equal(actual.stoneAlpha,Math.round(255*(1-level/100)));
    await take(p,scene+'-'+level);
    if(scene==='trail'||scene==='forest') await take(p,(scene==='trail'?'strip':'canopy')+'-'+level,{x:0,y:0,width:1440,height:184});
    proof.samples.push({scene,level,alpha:actual.stoneAlpha,relics:actual.state.relics.length});
   }
   console.log(scene,proof.samples.length);
  }
  for (const [k,level] of [['[',55], [']',60], ['2',40]]){
    await p.keyboard.press(k);const s=await sample(p);assert.equal(s.transparency,level);
  }
  const {x,y,w,h}=(await sample(p)).state.controls[0].box;
  await p.mouse.click(x+w/2,y+h/2);
  await p.waitForFunction(()=>railReview.inspect().actions==='bag',null,{timeout:3500});
  await checkVisibility(p);
  assert.deepEqual(proof.errors,[]);proof.ok=true;
 }finally{
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(proof,null,2));await browser.close();
 }
})().catch(e=>{console.error(e.stack);process.exitCode=1});
