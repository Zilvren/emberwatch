const {runReview}=require('../../../../tools/stage-art-review.cjs');
runReview(__filename);
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const file=name=>path.join(__dirname,name);
const images=Array.from({length:75},(_,n)=>file(`loss-frames/${1+Math.floor(n/25)}-${String(n%25).padStart(2,'0')}.png`));
images.push(file('loss-after.png'));
const template=fs.readFileSync(file('loss-player.html'),'utf8');
const html=template.replace('{{IMAGES}}',()=>JSON.stringify(images.map(n=>fs.readFileSync(n).toString('base64'))));
fs.writeFileSync(file('loss.html'),html);
const ff=(...args)=>execFileSync(process.env.FFMPEG_PATH||'ffmpeg',['-loglevel','error','-y',...args],{windowsHide:true});
async function main(){
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const p=await browser.newPage({viewport:{width:1532,height:900}});
        const errors=[];
        p.on('pageerror',e=>errors.push(e.message));
        await p.goto(pathToFileURL(file('loss.html')).href+'#capture');
        await p.waitForFunction(()=>window.ready);
        for(let n=0;n<25;n++){
            const png=await p.evaluate(f=>{
                display(f);
                return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
            },n);
            fs.writeFileSync(file(`loss-frames/board${String(n).padStart(2,'0')}.png`),Buffer.from(png,'base64'));
        }
        await p.click('[data-rate="0.5"]');
        await p.click('[data-view="1"]');
        await p.click('#replay');
        await p.waitForTimeout(270);
        await p.click('#pause');
        assert(await p.evaluate(()=>view===1&&rate===.5&&!playing&&done>0&&done<23));
        await p.keyboard.press('Escape');
        assert.equal(await p.evaluate(()=>view),-1);
        assert.deepEqual(errors,[]);
    }finally{await browser.close()}
    const input=file('loss-frames/board%02d.png');
    const palette='split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle';
    for(const [name,fps] of [['loss',40],['loss-slow',20]]){
        const timing='tpad=start_mode=clone:start_duration=.54:stop_mode=clone:stop_duration=.68'.replaceAll('=.','=0.');
        ff('-framerate',String(fps),'-i',input,'-filter_complex',`${timing},fps=${fps===40?50:20},${palette}`,'-loop','0',file(name+'.gif'));
    }
    console.log('Verified player, normal loop, and half-speed loop');
}
main().catch(e=>{console.error(e);process.exitCode=1});
