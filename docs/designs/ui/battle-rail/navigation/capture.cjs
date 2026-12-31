// Independent Cocos review. The only values that may change between samples are the four frames.
const path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root=path.resolve(__dirname, '../../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const prefixes={tall:'T',height:'H',rounded:'R',width:'F',outline:'K',palettes:'P',saturation:'A'};
const study=Object.keys(prefixes).find(s=>process.argv.includes('--'+s));
const widthStudy=study==='width';
const ink=widthStudy||study==='outline';
const tones=Boolean(study);
const folder=tones?path.join(__dirname,study):__dirname;
fs.mkdirSync(folder,{recursive:true});
const out = file=>path.join(folder,file);
const origin=fs.readFileSync(path.join(__dirname,'origin.txt'),'utf8').trim();
const page=origin+(tones?'/'+study+'.html':'/');
const prefix=prefixes[study];
const looks=tones?[0,1,2,3].map(i=>prefix+i):['0','A','B','C'];
const switchLook=(p,look)=>p.keyboard.press(look.slice(-1));
const log={views:[],actions:[],hover:[],errors:[]};
const read=p=>p.evaluate(()=>railReview.inspect());
const shot=(p,name,clip)=>p.screenshot({path:out(name+'.png'),clip});
const middle=b=>[b.x+b.w/2,b.y+b.h/2];
const stable=({controls,tooltip,...rest})=>({...rest,controls:controls.map(({frame,box,...c},i)=>
    widthStudy&&i<3?{...c,y:box.y,h:box.h,cx:Math.round((box.x+box.w/2)*100)}:{...c,box})});
const desktop={width:1440,height:900};
async function open(p,scene,look){
 await p.goto(origin+'/'+scene+'.html?save=on&icons='+look);
 await p.waitForFunction(()=>window.railReview?.ready||window.railReview?.error,null,{timeout:35000});
 assert.equal(await p.evaluate(()=>railReview.error),undefined);
 await p.mouse.move(356,206);
 await p.waitForTimeout(490);
}
async function compare(p,scene){
 if(widthStudy){await switchLook(p,looks[0]);await p.waitForTimeout(120);}
 const baseline=await read(p);
 assert.equal(baseline.mode,'B');
 assert.equal(baseline.stoneAlpha,102);
 assert.equal(baseline.scale,125);
 assert.equal(baseline.count,'12');
 for (const look of looks){
   await switchLook(p,look);
   await p.waitForTimeout(190);
   const state=await read(p);
   assert.deepEqual(stable(state),stable(baseline));
   if(study==='tall')for(const {box,hit} of state.controls){
     assert.ok(box.y>=0 && box.y>=hit.y-0.1 && box.y+box.h<=hit.y+hit.h+0.1);
   }
   if(widthStudy){
     const gains=await p.evaluate(async key=>(await import('/navigation/outline.js')).widthProfiles[Number(key.slice(-1))].gains,look);
     for(const [i,item] of state.controls.entries()){
       const expected=baseline.controls[i].box.w*(1+gains[i]/100);
       assert.ok(Math.abs(item.box.w-expected)<.01);
     }
   }
   if(ink)assert.equal(await p.evaluate(()=>railReview.icons.current),look);
   assert.deepEqual(state.controls.map(x=>x.frame), ['cards','bag','map','settings'].map(id=>(ink?'P1':look==='0'?'battle':look)+'-'+id));
   const name=scene+'-'+look;
   log.views.push({scene,look,...state});
   await shot(p,name);
   if(scene!=='small')
     await shot(p,name+'-corner',{x:1060,y:0,width:380,height:104});
 }
 console.log(scene,'passed');
}
async function hovers(p,scene){
 for(const look of looks){
   await switchLook(p,look);await p.waitForTimeout(150);
   const frame=await read(p);
   for (const [i,c] of frame.controls.entries()){
     await p.mouse.move(...middle(c.box),{steps:4});
     await p.waitForFunction(i=>{
       const state=railReview.inspect();
       return state.controls[i].hover && state.tip;
     },i,{timeout:3000});
     const hover=await read(p);
     assert.equal(hover.controls[i].frame,c.frame);
     assert.ok(hover.tip.includes(['牌组','背包','地图','设置'][i]));
     log.hover.push([scene,look,c.action,hover.tip]);
     if (i===3){
       await p.waitForTimeout(210);
       await shot(p,scene+'-'+look+'-hover',{x:1060,y:0,width:380,height:140});
     }
   }
   await p.mouse.move(356,206);
   await p.waitForTimeout(220);
 }
}
async function main(){
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
 try{
   const p=await browser.newPage({viewport:desktop,reducedMotion:'reduce'});
   p.on('pageerror',e=>log.errors.push(e.message));
   p.on('response',r=>{if(r.status()>=400)log.errors.push([r.status(),r.url()])});
   for(const scene of ['trail','forest']){
     await open(p,scene,looks[0]);
     await compare(p,scene);
     await hovers(p,scene);
   }
   await p.setViewportSize({width:844,height:390});
   await p.waitForTimeout(820);
   await compare(p,'small');
   await p.setViewportSize(desktop);
   await p.waitForTimeout(780);
   for (const i of (tones?[3]:[3,0,1,2])){
     const look=looks[[1,2,3,2][i]];
     if(i===3) await switchLook(p,look);
     else await open(p,'trail',look);
     const {box,action,frame}=(await read(p)).controls[i];
     assert.equal(action,['bag','supply-bag','map','settings'][i]);
     assert.ok(frame.startsWith((ink?'P1':look)+'-'));
     await p.mouse.click(...middle(box));
     await p.waitForFunction(a=>railReview.inspect().actions===a,action,{timeout:4000});
     log.actions.push([look,action]);console.log(look,action);
   }
   await p.goto(page+'?export');
   await p.waitForFunction(()=>window.mode==='corner');
   await p.locator('main').screenshot({path:out('contact.png')});
   if(tones){
     await p.goto(page+'?export&view=detail');
     await p.waitForFunction(()=>window.mode==='detail');
     assert.equal(await p.locator('.swatches canvas').count(),16);
     await p.locator('main').screenshot({path:out('detail.png')});
     if(study!=='saturation'){
       await p.addStyleTag({content:'.references,.grid>small,.grid>a:not(.swatches){display:none}.detail .grid{grid-template-columns:180px auto}.swatches canvas{width:168px;height:168px}'});
       if(study==='tall')await p.addStyleTag({content:'.swatches canvas{width:142px;height:auto}'});
       await p.locator('#grid').screenshot({path:out('samples.png')});
     }
   }
   await p.goto(page);
   await p.waitForFunction(()=>window.mode==='corner');
   for(const key of ['hover','full','corner']){
     await p.locator('[data-view='+key+']').click();
     await p.waitForFunction(k=>window.mode===k,key);
     assert.equal(await p.locator('#grid a').count(),8);
     assert.equal(await p.locator('#grid a').nth(5).getAttribute('href'),'/forest.html?save=on&icons='+looks[2]);
   }
   assert.deepEqual(log.errors,[]);
   log.ok=true;
 }finally{
   fs.writeFileSync(out('checks.json'),JSON.stringify(log,null,2));
   await browser.close();
 }
}
main().catch(e=>{console.error(e.stack);process.exitCode=1});
