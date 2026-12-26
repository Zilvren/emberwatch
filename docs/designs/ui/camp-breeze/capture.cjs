if(require.main===module)require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const {once}=require('node:events');
const {servePreview}=require('../../../../tools/serve-preview.cjs');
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

async function verify(browser,url,mode,mobile,report){
    const light=mobile?'night':mode;
    const page=await browser.newPage(mobile?{
        viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true,userAgent:devices['Pixel 5'].userAgent
    }:{viewport:{width:1440,height:900},reducedMotion:'no-preference'});
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,220))});
    await page.goto(url+'/?seed=17&save=off&campLight='+light);
    await page.waitForFunction(()=>window.__emberUI?.snapshot()?.ready);
    await page.evaluate(()=>{
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        window.campSky=d.scene.screens.camp.getComponentInChildren('CampAtmosphere');
    });
    const ready=()=>page.waitForFunction(()=>window.campSky.breeze?.active&&!__emberUI.snapshot().busy,null,{timeout:16000});
    await ready();
    const shot=name=>page.screenshot({path:path.join(__dirname,mode+name+'.png'),scale:'css'});
    const ui=()=>page.evaluate(()=>__emberUI.snapshot());
    const game=()=>page.evaluate(()=>__survivalGame.exportState());
    const position=async id=>{
        const h=(await ui()).hits.find(t=>t.id===id&&t.enabled);
        assert.ok(h,id);
        const r=await page.locator('#GameCanvas').boundingBox(),k=Math.min(r.width/1440,r.height/900);
        return [r.x+r.width/2+(h.x+h.width/2-720)*k,r.y+r.height/2+(h.y+h.height/2-450)*k];
    };
    const click=async id=>{
        const pt=await position(id);
        if(mobile)await page.touchscreen.tap(...pt);else await page.mouse.click(...pt);
        await page.waitForTimeout(360);
    };
    const before=await game();
    const initial=(await ui()).hits.filter(h=>h.enabled);
    const states={};
    const markers=[['skills','bench'],['journal','journal'],['keeper','keeper'],['warehouse','warehouse'],['gate','gate']];
    assert.equal(await page.evaluate(()=>campSky.breeze.night),light==='night');
    await page.waitForTimeout(360);
    if(!mobile&&!process.argv.includes('--check-only')){
        await record(page,mode,24*fps);
        await page.waitForFunction(()=>movie.n>=186||movie.error);
        await shot('');
        await page.waitForFunction(()=>movie.n>=285||movie.error);
        for(const [id,control] of markers){
            const pos=await position('camp-'+id);
            await page.mouse.move(...pos,{steps:21});
            await page.waitForTimeout(1240);
            states[id]=await page.evaluate(key=>campSky[key].state,control);
        }
        await page.mouse.move(880,820,{steps:12});
        report[mode]=await finish(page,mode);
        assert.ok(Object.values(states).every(k=>k==='hover'),JSON.stringify(states));
    }else await shot('');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>!campSky.breeze.active&&!campSky.breeze.painting.customMaterial&&!campSky.breeze.air.node.active);
    await page.waitForTimeout(200);await shot('-still');
    assert.deepEqual((await ui()).hits.filter(h=>h.enabled),initial);
    await page.emulateMedia({reducedMotion:'no-preference'});await ready();
    const results=[];
    for(const [id] of markers){
        await click('camp-'+id);
        const key=id==='gate'?'camp-class':'camp-'+id;
        assert.equal((await ui()).campPage,key);
        assert.equal(await page.evaluate(()=>campSky.breeze.active),false);
        await click('camp-back');await ready();
        assert.equal((await ui()).campPage,null);
        results.push(id);
    }
    await click('settings');
    assert.equal((await ui()).overlay,'settings');
    await click('modal-close');await ready();
    assert.deepEqual(await game(),before);
    assert.deepEqual((await ui()).hits.filter(h=>h.enabled),initial);
    report[mode]={...report[mode],focus:states,opened:results,reduced:true,unchanged:true};
    console.log(mode,'hover, controls, state, reduced motion and settings OK');
    await page.close();
}
(async()=>{
    const dir=path.resolve(__dirname,'../../../../build/web-desktop');
    const server=servePreview({directory:dir,port:0,label:'Camp breeze'});
    await once(server,'listening');
    const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=d3d11',
        '--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--mute-audio']});
    const url='http://127.0.0.1:'+server.address().port;
    const report={fps,errors:[]};
    try{
        for(const mode of ['day','night','landscape']){
            if(process.argv.includes('--only')&&process.argv[process.argv.indexOf('--only')+1]!==mode)continue;
            await verify(browser,url,mode,mode==='landscape',report);
        }
        assert.deepEqual(report.errors,[]);
        const file=path.join(__dirname,'checks.json');
        const old=process.argv.includes('--only')&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):null;
        fs.writeFileSync(file,JSON.stringify({...old,...report},null,2)+'\n');
    }catch(error){console.error(report.errors.slice(0,5));throw error}
    finally{await browser.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
