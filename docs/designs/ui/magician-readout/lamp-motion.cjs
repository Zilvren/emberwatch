const {runReview}=require('../../../../tools/stage-art-review.cjs');
runReview(__filename);
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {chromium}=require('playwright');
const file=n=>path.join(__dirname,n);
const encoder=process.env.FFMPEG_PATH||'ffmpeg';
const full=process.argv.includes('--full');
const gif=process.argv.includes('--gif');
async function movie(p,name,frames,fps,update,clip) {
    const options=name.endsWith('gif')?[
        '-filter_complex','split[x][y];[x]palettegen=stats_mode=full:reserve_transparent=0[pal];[y][pal]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle',
        '-loop','0'
    ]:['-an','-pix_fmt','yuv420p','-c:v','libx264','-crf','15','-preset','veryfast','-movflags','+faststart'];
    const ff=spawn(encoder,['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-i','-',...options,file(name)],
        {windowsHide:true,stdio:['pipe','ignore','inherit']});
    const ended=once(ff,'close');
    for(let i=0;i<frames;i++){
        await update(i*1000/fps,i);
        const picture=await p.screenshot(clip?{clip}:{type:'jpeg',quality:98});
        if(!ff.stdin.write(picture))await once(ff.stdin,'drain');
    }
    ff.stdin.end();
    const [exit]=await ended;
    assert.equal(exit,0);
    console.log(name,frames,fps,fs.statSync(file(name)).size);
}
async function main(){
    const source=require('./wagers.cjs').reviewHTML({above:true,inks:true,mix:true});
    const html=source.replace('</body>',()=>'<script>'+fs.readFileSync(file('lamp-motion.js'),'utf8')+'</script></body>');
    const out=file('lamp-motion.html');
    fs.writeFileSync(out,html);
    fs.writeFileSync(file('four-lights.html'),html);
    const b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:gif?2:1});
        const errors=[];
        p.on('pageerror',e=>errors.push(e.message));
        await p.goto(pathToFileURL(out).href+'#sample');
        assert.deepEqual(errors,[]);
        const check=await p.evaluate(()=>{
            const api=window.motionStudy;
            const counts=[];
            for(const n of [1,2,3,4,3,4]){
                api.count(n);
                const groups=[...document.querySelectorAll('#grid [data-suits]')];
                if(groups.length!==3||groups.some(g=>g.querySelector(':scope > path, :scope > g > path')))throw Error('marker');
                const before=groups.map(g=>g.outerHTML);
                const opacity=api.tracks.flatMap(t=>t.layers);
                if(opacity.some(layer=>Number(layer.getAttribute('opacity'))!==0))throw Error('phase');
                api.draw(api.rise);
                counts.push([api.tracks.length,groups.filter((g,i)=>g.outerHTML!==before[i]).length]);
            }
            api.draw(0);
            const watched=new Set(api.tracks.flatMap(track=>track.layers));
            const observer=new MutationObserver(()=>{});
            observer.observe(document.querySelector('#grid'),{subtree:true,attributes:true,childList:true});
            const peak=[0,0,0];
            for(let t=0;t<=api.period;t+=8) {
                api.draw(t);
                for (const {layers,id} of api.tracks)
                    peak[id]=Math.max(peak[id],...layers.map(n=>Number(n.getAttribute('opacity'))));
            }
            const mutations=observer.takeRecords();
            observer.disconnect();
            const unexpected=mutations.filter(m=>m.attributeName!=='opacity'||!watched.has(m.target));
            return {period:api.period,rise:api.rise,peak,counts,
                seam:[...watched].every(n=>Number(n.getAttribute('opacity'))===0),unexpected:unexpected.length};
        });
        console.log(check);
        assert.deepEqual(check.counts,[[0,0],[0,0],[0,0],[12,3],[0,0],[12,3]]);
        assert(!check.unexpected&&check.seam&&check.peak.every(n=>n===1));
        const at=t=>p.evaluate(ms=>{
            motionStudy.count(Math.min(4,1+Math.floor(ms/800)));
            motionStudy.draw(Math.max(ms-2400,0));
        },t);
        if(!gif&&!full){
            await p.evaluate(()=>motionStudy.draw(motionStudy.rise));
            await p.locator('#grid').screenshot({path:file('four-variants.png')});
        }
        await p.evaluate(()=>motionStudy.choose(1,1));
        if(gif){
            const clip={x:0,y:56,width:442,height:200};
            await movie(p,'four-lights.gif',140,25,at,clip);
        }else if(full){
            await movie(p,'four-lights.mp4',264,30,at);
        }else{
            await at(2000);
            await p.screenshot({path:file('three-steady.png')});
            await at(2400+check.rise);
            await p.screenshot({path:file('four-lit.png')});
            await p.goto(pathToFileURL(out).href);
            await p.locator('#grid button').nth(1).click();
            assert(await p.locator('#full').isVisible());
            await p.keyboard.press('2');
            assert.equal(await p.locator('#full filter').count(),0);
            await p.keyboard.press('r');
            await p.waitForSelector('#full filter',{state:'attached',timeout:7000});
            await p.keyboard.press('Escape');
            assert.equal(await p.locator('#grid button').count(),3);
        }
        assert.deepEqual(errors,[]);
        console.log('Verified visual study');
    } finally {await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
