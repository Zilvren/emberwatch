const {runReview}=require('../../../../tools/stage-art-review.cjs');
runReview(__filename);
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{once}=require('node:events'),{spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const {dir:where,initial,ink,metal,samples,matched,alloys}=require('./die-study.cjs'),file=name=>path.join(where,name);
const exe=process.env.FFMPEG_PATH||'ffmpeg';
async function exportMovie(p,name,len,update,area,fps=25){
    const encoder=spawn(exe,['-loglevel','error','-y','-framerate',String(fps),'-f','image2pipe','-i','-','-an','-c:v','libx264','-crf','15','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',file(name+'.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']});
    const ended=once(encoder,'close');
    for(let frame=0;frame<Math.ceil(len*fps/1000);frame++){
        await update(frame*1000/fps);
        const img=await p.screenshot({type:'jpeg',quality:96,...(area?{clip:area}:{})});
        if(!encoder.stdin.write(img))await once(encoder.stdin,'drain');
    }
    encoder.stdin.end();
    assert.equal((await ended)[0],0);
    console.log(name,len);
}
// The four finishes see the same pose, fixed lights and camera on every frame.
async function compare(p){
    const width=1216,height=352,period=6400;
    await p.evaluate(({width,height,samples})=>{
        const c=document.createElement('canvas');
        c.width=width;c.height=height;
        const g=c.getContext('2d'),tile=document.createElement('canvas');
        tile.width=tile.height=520;
        const studio=BronzeStudio.create(tile,true,window.DieAlloy),M=dieMath;
        const bg=g.createLinearGradient(0,0,0,height);
        bg.addColorStop(0,'#0b1423');bg.addColorStop(.79,'#1d2b3e');bg.addColorStop(1,'#152236');
        document.body.replaceChildren(c);
        const sequence=[0,3,2,1];
        window.paintCompare=t=>{
            const k=Math.floor(4*t),i=k%4,u=t*4-k;
            const change=M.smooth((u-.25)/.59);
            const pose=M.slerp(M.front(sequence[i]),M.front(sequence[(i+1)%4]),change);
            const mat=M.mul(M.rot([.38,1.,.06],.10*Math.sin(2*Math.PI*u)),pose);
            g.fillStyle=bg;g.fillRect(0,0,width,height);
            g.textAlign='center';g.font='21px Georgia,SimSun,serif';
            g.imageSmoothingQuality='high';
            for(const [col,[material,name]] of samples.entries()){
                const x=(col+.5)*(width/4);
                g.fillStyle='#e9dbc0';g.fillText(name,x,38);
                studio.draw(2,'♠',{material,matrix:mat,frame:[0,0,.879],lights:[0,0,0,0]});
                g.save();
                g.shadowColor='#07101b99';g.shadowBlur=11;g.shadowOffsetY=8;
                g.drawImage(tile,x-148,52,304,304);g.restore();
            }
        };
    },{width,height,samples});
    await p.setViewportSize({width,height});
    await exportMovie(p,'turntable',period,t=>p.evaluate(u=>paintCompare(u),t/period));
}
async function shoot(){
    const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']});
    try{
        const p=await b.newPage({viewport:{width:1440,height:900}});
        await p.goto(pathToFileURL(file('index.html')).href+'#record');
        await p.waitForFunction(()=>window.readyDie);
        if(process.argv.includes('--turntable'))return await compare(p);
        if(matched){
            const duration=await p.evaluate(()=>breath.breathSeconds*1000);
            for(const id of alloys?[20,21]:[initial]){
                await p.evaluate(async id=>{
                    recordDie.skin(id);recordDie.fresh();
                    await document.querySelector('#back').decode();
                },id);
                await exportMovie(p,alloys?'breath-'+id:'breath',duration*2,t=>p.evaluate(({t,duration,alloys})=>{
                    const f=t/duration;
                    recordDie.unfold(Math.max(0,Math.min(1,(f-.27)*4,(1.94-f)*4)));
                    recordDie.charged(!alloys||(f>=.62&&f<1.85),t);
                },{t,duration,alloys}),{x:1184,y:424,width:256,height:318});
            }
            return;
        }
        const show=(i,n,t)=>p.evaluate(({i,n,t})=>{
            if(t<0)recordDie.fresh();
            else if(t<recordDie.duration(n))recordDie.roll(t,n,i);
            else recordDie.commit(i);
        },{i,n,t});
        await p.evaluate(i=>recordDie.skin(i),initial);
        await exportMovie(p,'unfold',3800,t=>p.evaluate(t=>{
            if(t<1320)recordDie.turn(.51*Math.sin(t/1320*Math.PI)**2,.21*Math.sin(t/1320*Math.PI*2));
            else recordDie.unfold(Math.max(0,Math.min(1,(t-1320)/750,(3610-t)/750)));
        },t),metal?{x:1104,y:370,width:336,height:392}:{x:440,y:152,width:560,height:554});
        for(const mode of [1,0,2]){
            const elapsed=await p.evaluate(i=>recordDie.duration(i),mode);
            await p.evaluate(()=>recordDie.inspect(1));
            await exportMovie(p,'cast-'+mode,elapsed+620,t=>show(2,mode,t-210),null);
        }
        if(!ink)await compare(p);
    }finally{await b.close()}
}
shoot().catch(e=>{console.error(e);process.exitCode=1});
