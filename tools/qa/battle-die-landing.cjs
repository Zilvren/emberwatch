// Inspect the production component with a disposable battle. Sample its original
// tick at a fixed cadence for slow motion; no position, lighting or result edits.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {PNG}=require('playwright-core/lib/utilsBundle');
const {dieRegion,clickDie}=require('./battle-die-region.cjs');
const {magician}=require('../../assets/config/presentation/battle-hud.json');
const root=path.resolve(__dirname,'../..'),out=path.join(root,'output/verification/die-flash');
const {rollStillAt}=require('../load-ts.cjs').createLoader()(path.join(root,'assets/game/presentation/ui/MagicianReadoutModel.ts'));
const origin=process.argv[2]||fs.readFileSync(path.join(root,'output/designs/ui/magician-readout/material/native-origin.txt'),'utf8').trim();
const report={frames:[],errors:[]};
const frames=path.join(out,'frames');
fs.mkdirSync(frames,{recursive:true});
const shot=(p,key,clip)=>p.screenshot({path:path.join(out,key+'.png'),clip});
// Compare the visible result, including the formerly mismatched side, from
// the first still frame through the switch back to normal battle updates.
function checkHold(start,end,clip,die){
   const read=i=>PNG.sync.read(fs.readFileSync(path.join(frames,String(i).padStart(3,'0')+'.png')));
   const ref=read(start);
   const x0=Math.round(die.x-clip.x-die.width/2),y0=Math.round(die.y-clip.y-die.height/2);
   let maxMeanDelta=0;
   for(let i=start;i<=end;i++){
      const f=report.frames[i];
      assert.equal(f.resting,i<end);
      assert.equal(f.ink,null);
      assert.equal(f.shell,false);
      assert.deepEqual(f.base,report.frames[end].base);
      assert.equal(f.base.length,1);
      assert.equal(f.glow,0);
      assert.equal(f.y,0);
      assert.deepEqual(f.rotation,report.frames[end].rotation);
      const next=read(i);
      let total=0,n=0;
      for(let y=y0;y<y0+die.height;y++)for(let x=x0;x<x0+die.width;x++){
         const k=(y*ref.width+x)*4;
         for(let c=k;c<k+3;c++) total+=Math.abs(ref.data[c]-next.data[c]);
         n+=3;
      }
      maxMeanDelta=Math.max(maxMeanDelta,total/n);
   }
   report.hold={start,end,maxMeanDelta};
   assert.ok(maxMeanDelta<1,'stationary die must keep its final shading: '+maxMeanDelta);
   assert.ok(report.frames.slice(end+1).some(f=>f.glow>0),'breathing resumes after the hold');
}
async function checkRescue(browser){
   const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
   p.on('pageerror',error=>report.errors.push(error.message));
   await p.addInitScript(db=>db.forEach(([k,v])=>localStorage.setItem(k,v)),require('./wager-tear.cjs').sample('refund'));
   await p.goto(origin+'/?save=on&qa=1');
   await p.waitForFunction(()=>window.__emberUI?.snapshot()?.phase==='battle'&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion.dealing);
   await p.evaluate(()=>{
      const d=cc.director.getScene().getComponentInChildren('GameDirector');
      const die=d.renderer.battleLayout.magician;
      window.testClock={die,tick:die.tick.bind(die)};
      die.tick=()=>{};
      d.playCard(d.game.battle.hand.find(c=>c.kind==='suit_46').id);
   });
   await p.waitForFunction(()=>testClock.die.roll);
   report.rescue=await p.evaluate(({dt,still})=>{
      const {die,tick}=testClock;
      const rolled=[],steps=[];
      for(let i=0;i<160&&die.roll;i++){
         const event=die.roll,prev=die.spin;
         if(!event.age)rolled.push(event.face);
         tick(dt);
         if(rolled.length===2&&event.age>=still){
            const dot=Math.min(1,Math.abs(cc.Quat.dot(prev,die.spin)));
            steps.push(2*Math.acos(dot)*180/Math.PI);
         }
      }
      return {rolled,steps,active:die.read.face,finished:!die.roll};
   },{dt:magician.rollSeconds/54,still:magician.rollSeconds*rollStillAt});
   const {rolled,steps,active,finished}=report.rescue;
   assert.ok(finished&&rolled.length===2);
   assert.notEqual(rolled[1],rolled[0]);
   assert.equal(active,rolled[0]);
   assert.ok(steps.some(angle=>angle>1)&&Math.max(...steps)<30,'return spans several frames');
   assert.ok(steps.at(-1)<.01,'no snap on the final frame');
   await p.close();
}
async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
 try{
   const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
   p.on('pageerror',error=>report.errors.push(error.message));
   p.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
   await p.goto(origin+'/play.html?save=on');
   await p.waitForFunction(()=>{
     const d=window.cc?.director?.getScene()?.getComponentInChildren('GameDirector');
     return !!(d?.hand?.entries()?.length&&!d.ui.busy&&d.renderer.battleLayout.magician?.read);
   },null,{timeout:32000});
   const waitFold=open=>p.waitForFunction(open=>{
      const m=cc.director.getScene().getComponentInChildren('GameDirector').renderer.battleLayout.magician;
      return !m.motion && m.open===open && m.progress===(open?1:0);
   },open,{timeout:4500});
   const check=async(open)=>{
      const r=await p.evaluate(dieRegion);
      if(!open)assert.ok(Math.abs(r.x-r.energy.x)<.1);
      assert.ok(r.x-r.width/2>0);
      assert.ok(r.y+r.height/2<r.energy.y-r.energy.height/2);
      assert.ok(r.y+r.height/2<r.pile.y-r.pile.height/2);
      return r;
   };
   await p.waitForTimeout(320);
   const r=report.closed=await check(false);
   await p.mouse.move(r.x,r.y);await p.mouse.down();
   await p.mouse.move(r.x+104,r.y-40,{steps:6});
   assert.ok(await p.evaluate(()=>cc.director.getScene().getComponentInChildren('GameDirector').renderer.battleLayout.magician.gesture?.moved));
   await p.mouse.up();await waitFold(false);
   await clickDie(p);await waitFold(true);
   report.open=await check(true);
   await p.setViewportSize({width:844,height:390});await p.waitForTimeout(580);
   report.small=await check(true);
   await shot(p,'small-open');
   await p.setViewportSize({width:1440,height:900});await p.waitForTimeout(560);
   report.restored=await check(true);
   await p.evaluate(()=>{
      const d=cc.director.getScene().getComponentInChildren('GameDirector');
      const die=d.renderer.battleLayout.magician;
      const clock=window.testClock={die,tick:die.tick.bind(die),hold:false};
      die.tick=dt=>{if(!die.roll&&!clock.hold)return clock.tick(dt);clock.hold=true};
   });
   await p.mouse.click(r.end.x,r.end.y);
   await p.mouse.move(480,300);
   await p.waitForFunction(()=>testClock.hold,null,{timeout:13000});
   report.launch=await check(false);
   const span=magician.rollSeconds,total=Math.round(span*40);
   const clip={x:0,y:Math.round(r.y-94),width:200,height:244};
   for(let i=0;i<=total+10;i++){
      const step=await p.evaluate(async({dt})=>{
        const {tick,die}=testClock;
        if(dt>0)tick(dt);
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        return {time:die.roll?.age,progress:die.progress,x:die.model.position.x,y:die.model.position.y,
           rotation:[die.spin.x,die.spin.y,die.spin.z,die.spin.w],
           resting:!!die.roll?.resting,shell:die.shell.node.active,
           base:die.faces.filter(f=>f.base.node.active).map(f=>f.base.spriteFrame.name),
           glow:Math.max(...die.faces.map(f=>Math.max(f.breath.opacity,f.alpha.opacity))),
           face:die.roll?.face??die.read.face,ink:die.landing.node.active?die.landing.color.a:null};
      },{dt:i===0?0:span/total});
      report.frames.push(step);
      assert.equal(step.progress,0);assert.equal(step.x,0);
      await shot(p,'frames/'+String(i).padStart(3,'0'),clip);
   }
   const end=report.frames.findIndex(f=>f.time===undefined);
   assert.ok(end>=total && end<=total+1);
   assert.equal(report.frames[0].face,report.frames.at(-1).face);
   assert.equal(report.frames.at(-1).y,0);
   assert.ok(report.frames.some(f=>f.ink>0&&f.ink<255));
   assert.ok(report.frames.every((f,i,all)=>!f.ink||f.ink>=all[i-1].ink));
   checkHold(Math.ceil(rollStillAt*total),end,clip,report.launch);
   await checkRescue(browser);
   assert.deepEqual(report.errors,[]);
   report.ok=true;
   console.log('Closed, drag, unfold, resize, return, launch and landing OK:',end,report.frames.length);
 }finally{
   fs.writeFileSync(path.join(out,'landing.json'),JSON.stringify(report,null,2));
   await browser.close();
 }
}
run().catch(e=>{console.error(e.stack);process.exitCode=1});
