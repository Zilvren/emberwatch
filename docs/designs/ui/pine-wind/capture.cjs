// Record the Pink canvas immediately after each rendered frame. Keep
// native particles, masking, inputs and combat time. No audio track.
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const fps=30;
const ffmpeg=process.env.FFMPEG_PATH||'ffmpeg';
function encode(args,folder){
    execFileSync(ffmpeg,['-y','-hide_banner','-v','error',...args],{cwd:folder,stdio:'inherit',windowsHide:true});
}
async function record(page,mode,count) {
    await page.evaluate(async({mode,count,fps})=>{
        const session=window.pineStudy;
        session.controls.hidden=true;
        session.select(mode==='tips'?'living':mode);
        session.seek(0);
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const config={codec:'avc1.640032',width:1440,height:900,framerate:fps,bitrate:14000000,
            hardwareAcceleration:'prefer-hardware',latencyMode:'realtime',avc:{format:'annexb'}};
        if(!(await VideoEncoder.isConfigSupported(config)).supported)config.hardwareAcceleration='no-preference';
        const target=new OffscreenCanvas(config.width,config.height);
        const g=target.getContext('2d',{alpha:false});
        const chunks=[];
        window.movie={n:0,complete:false,frames:count,passes:[],rewinds:0,changes:0};
        const room=session.stage;
        let lastAge=0;
        const writer=new VideoEncoder({output:c=>{
            const bytes=new Uint8Array(c.byteLength);c.copyTo(bytes);chunks.push(bytes);
        },error:e=>{movie.error=e.message}});
        writer.configure(config);
        const start=performance.now();
        session.resume();
        const frame=()=>{
            const time=performance.now()-start;
            if(time+1<movie.n*1000/fps)return;
            const age=session.age;
            if(age<lastAge)movie.rewinds++;
            if(session.stage!==room)movie.changes++;
            for(const mark of [10,20])if(age>=mark&&lastAge<mark)movie.passes.push([+lastAge.toFixed(4),+age.toFixed(4)]);
            lastAge=age;
            const canvas=cc.game.canvas;
            if(mode==='tips'){
                const k=canvas.width/1440;
                g.drawImage(canvas,270*k,86*k,400*k,250*k,0,0,target.width,target.height);
            }else g.drawImage(canvas,0,0,target.width,target.height);
            const image=new VideoFrame(target,{timestamp:Math.round(movie.n*1000000/fps)});
            writer.encode(image,{keyFrame:movie.n%(2*fps)===0});image.close();
            if(++movie.n<count)return;
            cc.director.off('director_after_draw',frame);
            movie.duration=time;
            writer.flush().then(async()=>{
                writer.close();
                const file=new FileReader();
                file.onload=()=>{
                    movie.bytes=file.result.split(',')[1];
                    movie.complete=true;
                };
                file.readAsDataURL(new Blob(chunks));
            }).catch(err=>movie.error=err.message);
        };
        cc.director.on('director_after_draw',frame);
    },{mode,count,fps});
}
async function finish(page,mode,folder=__dirname) {
    await page.waitForFunction(()=>movie.complete||movie.error,null,{timeout:45000});
    const take=await page.evaluate(()=>window.movie);
    assert.ok(!take.error,take.error);
    assert.equal(take.frames,take.n);
    assert.ok(Math.abs(take.duration-1000*(take.n-1)/fps)<350,'Lost frames');
    const file=mode+'.h264';
    fs.writeFileSync(path.join(folder,file),Buffer.from(take.bytes,'base64'));
    encode(['-r',String(fps),'-i',file,'-an','-c:v','copy','-movflags','+faststart',mode+'.mp4'],folder);
    fs.unlinkSync(path.join(folder,file));
    console.log(mode,take.n,take.duration);
    assert.equal(take.rewinds+take.changes,0);
    if(mode==='breeze')assert.equal(take.passes.length,2);
    return {mode,frames:take.n,elapsedMs:take.duration,passes:take.passes,rewinds:take.rewinds,changes:take.changes};
}
async function strike(p){
    const pos=()=>p.evaluate(()=>{
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        const card=d.game.battle.hand.find(c=>c.kind==='suit_b1');
        const point=d.hand.getCard(card.id).titleLabel.node.worldPosition;
        return [point.x,900-point.y];
    });
    await p.mouse.move(...await pos());await p.waitForTimeout(410);
    const [x,y]=await pos();
    await p.mouse.click(x,y-18);
    await p.waitForFunction(()=>__emberUI.snapshot().selectedCard,{},{timeout:3000});
    const target=await p.evaluate(()=>__emberUI.snapshot().hits.find(h=>h.id==='enemy-target'&&h.enabled));
    const X=target.x+target.width/2,Y=target.y+target.height/2;
    await p.mouse.move(X,Y,{steps:13});await p.waitForTimeout(275);
    await p.mouse.click(X,Y);
    await p.mouse.move(4,3);
    await p.waitForFunction(()=>pineStudy.stage.strikes>0,null,{timeout:3500});
}
// Freeze illumination and all atmospheric particles, then rotate the painted
// branches between opposite extremes. Sample the actual room in the game canvas.
async function checkCanopy(p){
    const stats=await p.evaluate(async()=>{
        const g=pineStudy.stage;
        const canvas=cc.game.canvas;
        const k=canvas.width/1440;
        const scale=g.surface.width/groveLayout.width;
        const canvasPoint=(x,y)=>[Math.round(k*(720+scale*(x-836))),Math.round(k*(450+scale*(y-470.5)))];
        const debug=document.createElement('canvas');
        debug.width=canvas.width;debug.height=canvas.height;
        const ctx=debug.getContext('2d',{willReadFrequently:true});
        g.layer.active=false;
        g.material.setProperty('air',new cc.Vec4(0,0,0,0));
        g.material.setProperty('wind',new cc.Vec4(1,0,0,0));
        const shot=async angle=>{
            g.canopy.parts.forEach(part=>part.node.angle=angle-part.angle);
            await new Promise(resolve=>requestAnimationFrame(()=>cc.director.once('director_after_draw',()=>{
                ctx.drawImage(canvas,0,0);resolve();
            })));
            return ctx.getImageData(0,0,debug.width,debug.height).data;
        };
        const a=await shot(-3.1),b=await shot(3.1);
        function changed(x,y,w,h){
            const [x0,y0]=canvasPoint(x,y),[x1,y1]=canvasPoint(x+w,y+h);
            let count=0;
            for(let row=y0;row<y1;row++)for(let col=x0;col<x1;col++){
                const i=(row*debug.width+col)*4;
                if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])count++;
            }
            return count;
        }
        return {parts:g.canopy.parts.length,sky:changed(486,128,61,33),
            farPine:changed(1311,263,19,19),bough:changed(513,91,27,19),
            west:changed(470,181,68,64),east:changed(1228,61,85,42)};
    });
    console.log('Canopy probe',stats);
    assert.equal(stats.parts,16);
    assert.ok(stats.west>150&&stats.east>150);
    assert.equal(stats.sky+stats.farPine+stats.bough,0);
    return stats;
}

module.exports=async function run(url) {
    const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist',
        '--use-angle=d3d11','--disable-background-timer-throttling','--disable-renderer-backgrounding','--mute-audio']});
    const report={fps,movies:[],errors:[]};
    try {
        const listen=p=>{
            p.on('pageerror',e=>report.errors.push(String(e)));
            p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,240))});
        };
        const idle=p=>p.waitForFunction(()=>{
            const s=window.__emberUI?.snapshot();
            return s?.ready&&!s.busy&&!s.handMotion?.dealing&&window.pineStudy?.stage?.room?.spriteFrame?.name==='surface';
        },null,{timeout:33000});
        const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
        listen(p);await p.goto(url);await idle(p);await p.waitForTimeout(350);
        const shot=async(name)=>p.screenshot({path:path.join(__dirname,name+'.png')});
        const state=()=>p.evaluate(()=>__survivalGame.exportState());
        const initial=await state();
        for(const key of ['still','quiet','breeze','living']){
            await p.evaluate(k=>{pineStudy.controls.hidden=true;pineStudy.select(k);pineStudy.seek(2.6)},key);
            await p.waitForTimeout(160);await shot(key);
            assert.deepEqual(await state(),initial);
            assert.equal(await p.evaluate(()=>pineStudy.stage.layer.active),key!=='still');
        }
        if(process.argv.includes('--shots'))return;
        report.mask=await checkCanopy(p);
        await record(p,'tips',fps*8);
        report.detail=await finish(p,'tips');
        if(process.argv.includes('--tips-only')){
            fs.writeFileSync(path.join(__dirname,'detail.json'),JSON.stringify({mask:report.mask,detail:report.detail},null,2)+'\n');
            assert.deepEqual(report.errors,[]);
            return;
        }
        for(const mode of ['quiet','breeze','living']){
            assert.deepEqual(await state(),initial);
            await record(p,mode,fps*(mode==='breeze'?24:10));
            if(mode==='living'){
                await p.waitForFunction(()=>movie.n>181||movie.error);
                await strike(p);
                await p.waitForTimeout(150);
                await shot('impact');
            }
            report.movies.push(await finish(p,mode));
            if(mode==='living'){
                await idle(p);
                const result=await state();
                report.hits=await p.evaluate(()=>pineStudy.stage.strikes);
                report.energy=result.battle.stamina;
                assert.ok(report.hits>=1);
                assert.equal(result.battle.stamina,initial.battle.stamina-1);
            }
        }
        await p.emulateMedia({reducedMotion:'reduce'});
        await p.waitForFunction(()=>!pineStudy.stage.layer.active&&!pineStudy.stage.room.customMaterial);
        report.reduced=true;
        await p.close();
        const phone=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2,
            reducedMotion:'no-preference',userAgent:devices['Pixel 5'].userAgent});
        listen(phone);await phone.goto(url);await idle(phone);
        for(const k of ['quiet','living','still','breeze']){
            await phone.locator('[data-look="'+k+'"]').tap();
            await phone.waitForFunction(k=>pineStudy.look===k&&pineStudy.stage.layer.active===(k!=='still'),k);
        }
        await phone.getByText('收起 H').tap();
        await phone.screenshot({path:path.join(__dirname,'landscape.png'),scale:'css'});
        report.touch=true;await phone.close();
        assert.deepEqual(report.errors,[]);
        fs.writeFileSync(path.join(__dirname,'review.json'),JSON.stringify(report,null,2)+'\n');
        console.log('A01',JSON.stringify(report));
    }finally{await browser.close()}
};
// Shared by the terrain review to capture the same Cocos presentation pass.
Object.assign(module.exports,{record,finish});
