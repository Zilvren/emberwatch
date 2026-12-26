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
        const director=cc.director.getScene().getComponentInChildren('GameDirector');
        const sky=director.scene.screens.camp.getComponentInChildren('CampAtmosphere');
        const instance=sky.breeze;
        const startTime=instance.elapsed;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const config={codec:'avc1.640032',width:1440,height:900,framerate:fps,bitrate:14000000,
            hardwareAcceleration:'prefer-hardware',latencyMode:'realtime',avc:{format:'annexb'}};
        if(!(await VideoEncoder.isConfigSupported(config)).supported)config.hardwareAcceleration='no-preference';
        const target=new OffscreenCanvas(config.width,config.height);
        const g=target.getContext('2d',{alpha:false});
        const chunks=[];
        window.movie={n:0,complete:false,frames:count,passes:[],rewinds:0,changes:0};
        const plate=instance.painting.spriteFrame;
        let lastAge=0;
        const writer=new VideoEncoder({output:c=>{
            const bytes=new Uint8Array(c.byteLength);c.copyTo(bytes);chunks.push(bytes);
        },error:e=>{movie.error=e.message}});
        writer.configure(config);
        const start=performance.now();
        const frame=()=>{
            const time=performance.now()-start;
            if(time+1<movie.n*1000/fps)return;
            const age=instance.elapsed-startTime;
            if(age<lastAge)movie.rewinds++;
            if(!instance.active||sky.breeze!==instance||instance.painting.spriteFrame!==plate)movie.changes++;
            for(const mark of [10,20])if(age>=mark&&lastAge<mark)movie.passes.push([+lastAge.toFixed(4),+age.toFixed(4)]);
            lastAge=age;
            const canvas=cc.game.canvas;
            g.drawImage(canvas,0,0,target.width,target.height);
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
    assert.equal(take.passes.length,2);
    return {mode,frames:take.n,elapsedMs:take.duration,passes:take.passes,rewinds:take.rewinds,changes:take.changes};
}

async function check(browser,url,mobile,report){
    const p=await browser.newPage(mobile?{viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true,userAgent:devices['Pixel 5'].userAgent}:{viewport:{width:1440,height:900}});
    p.on('pageerror',err=>{if(report.errors.length<5)report.errors.push(String(err))});
    p.on('console',m=>{if(m.type()==='error'&&report.errors.length<5)report.errors.push(m.text().slice(-155))});
    await p.goto(url);
    await p.waitForFunction(()=>window.campReview&&cc.director.getScene().getComponentInChildren("GameDirector").campLayout.sky.breeze?.active);
    const ui=()=>p.evaluate(()=>__emberUI.snapshot());
    const game=()=>p.evaluate(()=>__survivalGame.exportState());
    const ready=async()=>{
        await p.waitForFunction(()=>__emberUI.snapshot().ready&&!__emberUI.snapshot().busy);
        await p.waitForTimeout(230);
    };
    const select=async key=>{
        await p.evaluate(key=>{campReview.select(key);campReview.show(false)},key);
        await p.waitForTimeout(220);
    };
    const coords=async id=>{
        const h=(await ui()).hits.find(t=>t.id===id&&t.enabled);
        assert.ok(h,id);
        const r=await p.locator('#GameCanvas').boundingBox(),k=Math.min(r.width/1440,r.height/900);
        return [r.x+r.width*.5+(h.x+h.width*.5-720)*k,r.y+r.height*.5+(h.y+h.height*.5-450)*k];
    };
    const click=async id=>{
        const pt=await coords(id);
        if(mobile)await p.touchscreen.tap(...pt);else await p.mouse.click(...pt);
        await ready();
    };
    const shot=name=>p.screenshot({path:path.join(__dirname,name+'.png'),scale:'css'});
    const before=await game();
    const keys=await p.evaluate(()=>campReview.keys);
    const markers=[['journal','journal'],['keeper','keeper'],['warehouse','warehouse'],['skills','bench'],['gate','gate']];
    const row=mobile?'phone':'desktop';
    const data=report[row]={opened:[]};
    if(!process.argv.includes('--video-only')){
        for(const k of keys){
            await select(k);
            await p.evaluate(()=>{
                const r=campReview.rig;
                cc.director.getScene().getComponentInChildren("GameDirector").campLayout.sky.breeze.elapsed=6.45;cc.director.getScene().getComponentInChildren("GameDirector").campLayout.sky.breeze.overlayTime=1;
                r.clock=6.45;
            });
            await p.waitForTimeout(100);await shot(mobile?k+'-phone':k);
            assert.equal(await p.evaluate(()=>campReview.rig.root.activeInHierarchy),k!=='original');
            const inside=await p.evaluate(()=>cc.director.getScene().getComponentInChildren('GameDirector').campLayout.stations.every(({node:button,sign})=>{
                const b=button.getComponent('cc.UITransform').getBoundingBoxToWorld(),w=sign.worldPosition;
                return w.x>=b.xMin&&w.x<=b.xMax&&w.y>=b.yMin&&w.y<=b.yMax;
            }));
            assert.ok(inside,k+' anchor outside control');
            assert.deepEqual(await game(),before);
        }
        console.log(row,'all views checked');
    }
    if(!mobile&&!process.argv.includes('--shots')){
        for(const k of ['meridian','night']){
            await select(k);await p.mouse.move(3,4);await p.waitForTimeout(300);
            await p.evaluate(()=>{cc.director.getScene().getComponentInChildren("GameDirector").campLayout.sky.breeze.elapsed=0;campReview.rig.clock=0});
            await record(p,k,24*fps);
            await p.waitForFunction(()=>movie.n>=180||movie.error);
            const states=[];
            for(const [id,mark] of markers){
                const pt=await coords('camp-'+id);
                await p.mouse.move(...pt,{steps:21});await p.waitForTimeout(760);
                const pose=await p.evaluate(key=>{
                    const rig=campReview.rig;
                    return {key,focus:rig.focus[key],arm:rig.beam,pen:rig.sprites.pen.node.angle,lock:rig.sprites.tumbler.node.angle,disc:rig.disc.node.angle};
                },mark);
                assert.ok(pose.focus>.9,JSON.stringify(pose));states.push(pose);
                if(k==='meridian')await shot(k+'-'+mark);
                await p.waitForTimeout(900);
            }
            await p.mouse.move(1200,795,{steps:30});
            report[k]={...await finish(p,k),states};
        }
    }
    if(!process.argv.includes('--video-only')){
        await select('meridian');
        for(const [id] of markers){
            await click('camp-'+id);assert.equal((await ui()).campPage,id==='gate'?'camp-class':'camp-'+id);
            assert.equal(await p.evaluate(()=>campReview.rig.root.activeInHierarchy),false);
            await click('camp-back');assert.equal((await ui()).campPage,null);
            assert.equal(await p.evaluate(()=>campReview.rig.root.activeInHierarchy),true);
            data.opened.push(id);
        }
        await click('settings');assert.equal((await ui()).overlay,'settings');
        await click('modal-close');await p.emulateMedia({reducedMotion:'reduce'});
        await p.waitForTimeout(300);
        assert.equal(await p.evaluate(()=>campReview.rig.reduced&&campReview.rig.sprites.pen.node.angle===0&&!cc.director.getScene().getComponentInChildren("GameDirector").campLayout.sky.breeze.active),true);
        await p.emulateMedia({reducedMotion:'no-preference'});await ready();
        assert.deepEqual(await game(),before);
        data.reduced=true;data.saveUnchanged=true;
        if(!mobile){
            await p.setViewportSize({width:1920,height:1080});await p.waitForTimeout(380);
            const pt=await coords('camp-keeper');await p.mouse.move(...pt,{steps:19});await p.waitForTimeout(430);
            await p.screenshot({path:path.join(__dirname,'instrument-detail.png'),clip:{x:120,y:498,width:967,height:540}});
            await p.setViewportSize({width:1440,height:900});await p.waitForTimeout(380);
            await click('camp-gate');await click('camp-class-confirm');await click('entry-confirm');await ready();assert.equal((await ui()).phase,'map');
            data.departed=true;
        }
    }
    await p.close();
}
module.exports=async function capture(url){
    const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--mute-audio']});
    const report={errors:[]};
    try{
        await check(b,url,false,report);
        if(!process.argv.includes('--video-only'))await check(b,url,true,report);
        assert.deepEqual(report.errors,[]);
        const file=path.join(__dirname,'checks.json');
        if(process.argv.includes('--video-only')&&fs.existsSync(file)){
            const previous=JSON.parse(fs.readFileSync(file));report.desktop=previous.desktop;report.phone=previous.phone;
        }
        fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');
        console.log('OK',report.desktop,report.phone);
    }finally{console.log(report.errors);await b.close()}
};
