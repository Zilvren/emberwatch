// Drive a physical pointer through the native hit areas and capture game frames, never input overlays.
if (require.main===module)require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const dest=file=>path.join(__dirname,file);
async function main(){
 const {server,url}=await require('./serve.cjs')();
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url+'aim.html');await p.waitForFunction(()=>window.trialDealt==='aim');await p.waitForTimeout(550);
  const targets=await p.evaluate(()=>{
      const d=cc.director.getScene().getComponentInChildren('GameDirector');
      const g=__survivalGame;
      const cards=()=>g.battle.hand.filter(c=>c.kind==='suit_b1').map(c=>d.hand.getCard(c.id));
      const title=()=>{const pos=cards()[0].titleLabel.node.worldPosition;return [pos.x,900-pos.y-17]};
      const config={codec:'avc1.640033',width:1920,height:1200,framerate:60,bitrate:18000000,latencyMode:'realtime',avc:{format:'annexb'}};
      const frames=[],points=[];
      let err,n=0;
      const writer=new VideoEncoder({output:chunk=>{const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes);frames.push(bytes)},error:e=>err=e});
      writer.configure(config);
      const canvas=new OffscreenCanvas(config.width,config.height),ctx=canvas.getContext('2d',{alpha:false});ctx.imageSmoothingQuality='high';
      cc.game.pause();
      const tick=async cnt=>{
          for(let i=0;i<cnt;i++){
             while(writer.encodeQueueSize>3&&!err)await new Promise(resolve=>setTimeout(resolve,4));
             if(err)throw err;
             cc.director.tick(1/60);ctx.drawImage(cc.game.canvas,0,0,canvas.width,canvas.height);
             const f=new VideoFrame(canvas,{timestamp:Math.round(n*1e6/60),duration:Math.round(1e6/60)});
             writer.encode(f,{keyFrame:n%120===0});f.close();n++;
          }
      };
      const read=()=>({frame:n,values:cards().map(card=>Number(card.effectLabel.string.match(/\d+/)?.[0])),slot:d.hand.aimedSlot,health:g.battle.hp});
      const finish=async()=>{
         await writer.flush();writer.close();cc.game.resume();
         const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(new Blob(frames))});
         return {frames:frames.length,n,data};
      };
      window.aimFilm={tick,read,title,finish};
      return d.renderer.opponents.map((_,i)=>{const a=d.renderer.enemyTargetBox(i).center;return [a.x,900-a.y]});
  });
  const tick=n=>p.evaluate(n=>aimFilm.tick(n),n);
  const title=()=>p.evaluate(()=>aimFilm.title());
  const log=[];
  async function check(name,expected,hp=29){
      const data=await p.evaluate(()=>aimFilm.read());
      log.push({name,...data});console.log(name,data.frame,data.values,data.health);
      assert.deepEqual(data.values,expected);assert.equal(data.health,hp);
  }
  await tick(28);await check('rest',[6,6,6]);
  await p.mouse.move(...await title());await tick(24);
  let from=await title();
  await p.mouse.move(...from);await tick(4);await p.mouse.down();await tick(5);
  async function drag(to,steps){
     for(let i=1;i<=steps;i++){
         const x=i/steps,t=x*x*(3-2*x);
         await p.mouse.move(from[0]+t*(to[0]-from[0]),from[1]+t*(to[1]-from[1]));
         await tick(2);
     }
     from=to;
  }
  await drag([675,517],12);await check('field',[6,6,6]);
  await drag(targets[0],13);await tick(40);await check('vulnerable',[9,6,6]);
  await drag(targets[1],14);await tick(40);await check('plain',[6,6,6]);
  await drag([702,393],22);await tick(22);await check('outside',[6,6,6]);
  await drag(targets[0],14);await tick(36);await check('vulnerable-again',[9,6,6]);
  await p.mouse.up();await p.mouse.move(2,4);await tick(77);await check('played',[6,6],20);
  const {n,frames,data}=await p.evaluate(()=>aimFilm.finish());
  assert.equal(n,frames);assert.deepEqual(errors,[]);
  execFileSync(process.env.FFMPEG_PATH||'ffmpeg',['-y','-v','error','-r','60','-f','h264','-i','pipe:0','-an','-c:v','copy','-movflags','+faststart',dest('aiming.mp4')],{windowsHide:true,input:Buffer.from(data,'base64')});
  fs.writeFileSync(dest('aiming.json'),JSON.stringify({frames,fps:60,log,errors},null,2));
 }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
