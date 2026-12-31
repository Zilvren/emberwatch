// Capture the same resting pose, breathing highlights and fold for each
// material. Pause the clock only once the live opacity reaches the threshold.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright');
const {dieRegion,clickDie}=require(path.join(root,'tools/qa/battle-die-region.cjs'));
const native=process.argv.includes('--native');
const out=native?path.join(__dirname,'native'):__dirname;
fs.mkdirSync(out,{recursive:true});
const origins=native?{L2:fs.readFileSync(path.join(__dirname,'native-origin.txt'),'utf8').trim()}
    :JSON.parse(fs.readFileSync(path.join(__dirname,'origins.json'),'utf8'));
const results={views:[],errors:[]};
const controls={card:{x:288,y:766,width:552,height:112},relicbar:{x:2,y:0,width:96,height:78}};
async function run(b,c){
 const page=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 page.on('pageerror',e=>results.errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)results.errors.push(r.url())});
 const shot=(key,clip)=>page.screenshot({path:path.join(out,c+'-'+key+'.png'),clip});
 const open=async file=>{
   await page.goto(origins[c]+'/'+file+'.html?save=on');
   await page.waitForFunction(()=>{
     const d=window.cc?.director?.getScene()?.getComponentInChildren('GameDirector');
     return !!(d?.hand?.entries()?.length&&!d.ui.busy&&d.renderer.battleLayout.magician?.read);
   },null,{timeout:38000});
 };
 const state=()=>page.evaluate(()=>{
    const d=cc.director.getScene().getComponentInChildren('GameDirector'),battle=d.renderer.battleLayout,die=battle.magician;
    const relic=battle.relicBar.container.children[0].getChildByName('Icon').getComponent('cc.Sprite').spriteFrame;
    return {
      face:d.game.battle.suit.face,mark:relic.name,full:die.read.full,
      open:die.open,n:die.faces.filter(f=>f.base.node.activeInHierarchy).length,
      strength:die.faces[die.read.face].breath.opacity,
      shared:d.game.battle.hand.filter(c=>d.hand.getCard(c.id).dieSprite?.spriteFrame===relic).length,
    };
 });
 const peak=async key=>{
    await page.waitForFunction(k=>{
       const d=cc.director.getScene().getComponentInChildren('GameDirector'),die=d.renderer.battleLayout.magician;
       const face=die.faces[die.read.face];
       if(die.motion||die.roll||die.gesture)return false;
       const ok=k==='full'?die.read.full&&face.alpha.opacity>=246:
          k==='open'?die.open&&die.progress===1&&face.breath.opacity<=16:
          k==='peak'?face.breath.opacity>=247:face.breath.opacity<=6;
       if(ok)cc.director.pause();
       return ok;
    },key,{timeout:12400});
    await page.waitForTimeout(85);
 };
 const resume=()=>page.evaluate(()=>cc.director.resume());
 try{
   await open('play');
   await page.waitForTimeout(380);
   await peak('rest');
   const rest=await state();
   const dock=await page.evaluate(dieRegion);
   const crop=(r,width,height)=>({x:Math.max(0,Math.min(1440-width,Math.round(r.x-width/2))),
       y:Math.round(r.y-height/2),width,height});
   controls.single=crop(dock,146,114);
   assert.ok(Math.abs(dock.x-dock.energy.x)<1);
   assert.ok(dock.y+dock.height/2<dock.energy.y-dock.energy.height/2);
   assert.equal(rest.shared,1);
   assert.equal(rest.full,false);
   assert.equal(rest.mark,'four_suit_die_'+rest.face);
   await shot('rest');
   for(const key of ['single','card','relicbar'])await shot(key,controls[key]);
   await resume();
   await peak('peak');
   const light=await state();
   await shot('highlight',controls.single);
   await resume();
   await clickDie(page);
   await page.mouse.move(806,469);
   await peak('open');
   const expanded=await state();
   const strip=await page.evaluate(dieRegion);
   assert.ok(strip.x-strip.width/2>0);
   controls.fold=crop(strip,190,116);
   assert.equal(expanded.n,4);assert.equal(expanded.open,true);
   await shot('open');await shot('fold',controls.fold);
   await resume();
   await clickDie(page);
   await page.waitForFunction(()=>{
      const die=cc.director.getScene().getComponentInChildren('GameDirector').renderer.battleLayout.magician;
      return !die.open&&die.progress===0;
   },null,{timeout:3300});
   await page.mouse.move(480,820);await page.waitForTimeout(350);
   await shot('hover');
   await page.mouse.move(500,440);await page.waitForTimeout(300);
   await open('full');await peak('full');
   const all=await state();
   assert.equal(all.full,true);
   await shot('full');await shot('all',controls.single);
   await resume();
   results.views.push({c,rest,light,expanded,all,dock,strip});
   console.log(c,rest.strength,light.strength,expanded.n,all.full);
 }finally{await page.close()}
}
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
 try{
   const keys=native?['L2']:process.argv.slice(2);
   for(const key of (keys.length?keys:Object.keys(origins)))await run(b,key);
   assert.deepEqual(results.errors,[]);
   if(native){results.ok=true;return;}
   const board=await b.newPage({viewport:{width:1260,height:920}});
   const origin=fs.readFileSync(path.join(__dirname,'origin.txt'),'utf8').trim();
   const boards=[['',''],['middle&','center-'],['warm&','warm-'],['dim&','dim-']];
   for(const [query,prefix] of boards){
     if(keys.length&&keys[0].startsWith('L')&&prefix!=='dim-')continue;
     for(const view of ['battle','hand']){
       await board.goto(origin+'/?'+query+'export&view='+view);
       await board.waitForFunction(k=>window.mode===k,view,{timeout:6000});
       const file=prefix ? prefix+view : view+'-compare';
       await board.locator('main').screenshot({path:path.join(__dirname,file+'.png')});
     }
   }
   results.ok=true;
 }finally{const report=process.argv[2]?.startsWith('L')?'checks-dim.json':process.argv[2]==='AB'?'checks-mid.json':process.argv[2]==='A65'?'checks-warm.json':'checks.json';
   fs.writeFileSync(path.join(out,report),JSON.stringify(results,null,2));await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
