// Record the live Pink Web Desktop canvas after each native draw. No clock override or visual injection.
const fs = require('node:fs');
const path = require('node:path');
const {once} = require('node:events');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {chromium} = require('playwright');
const root = path.resolve(__dirname,'../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {serve} = require(path.join(root, 'tools/qa/magician-choices-fixture.cjs'));
const out = path.join(__dirname, 'native');
const shots = ['start','double','flow','allInk','dye'];
const fps = 30;
const ff = process.env.FFMPEG || 'ffmpeg';
const video = ['-an','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart'];
function encode(args) {
    const r = spawnSync(ff,['-loglevel','error','-y','-threads','3',...args],
        {cwd:out,encoding:'utf8',windowsHide:true});
    if (r.status !== 0) throw Error(r.error?.message || r.stderr);
}
function writeFrames(key, rows) {
    const dir = path.join(out,'frames',key);
    fs.mkdirSync(dir,{recursive:true});
    const lines = [], drawn = rows.filter(r=>r.phase!==null);
    assert(drawn.length>=5, key+' native frames '+drawn.length);
    for (let i=0; i<rows.length; ++i) {
        const file = String(i).padStart(4,'0')+'.jpg';
        fs.writeFileSync(path.join(dir,file), Buffer.from(rows[i].img,'base64'));
        lines.push("file '"+file+"'","duration "+(((rows[i+1]?.at ?? rows[i].at+33)-rows[i].at)/1000).toFixed(6));
        delete rows[i].img;
    }
    for(const [tag,time] of [['wash',.391],['stamp',.683]]) {
        const best = drawn.reduce((a,b)=>Math.abs(a.phase-time)<Math.abs(b.phase-time)?a:b);
        fs.copyFileSync(path.join(dir, String(rows.indexOf(best)).padStart(4,'0')+'.jpg'),path.join(out,key+'-'+tag+'.jpg'));
    }
    fs.writeFileSync(path.join(dir,'frames.txt'),lines.join('\n'));
    fs.writeFileSync(path.join(dir,'timing.json'),JSON.stringify(rows));
    encode(['-f','concat','-safe','0','-i','frames/'+key+'/frames.txt','-vf','fps='+fps,...video,key+'.mp4']);
    console.log(key, rows.length, 'frames,',drawn.length,'in the dye,',Math.round(rows.at(-1).at)+'ms');
}
async function capture(browser, origin, key) {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()) });
    await page.goto(origin+'/'+key+'.html?qa=1&save=on');
    const ready=()=>page.waitForFunction(()=>window.__emberUI?.snapshot().phase==='battle' &&
        !__emberUI.snapshot().busy && !__emberUI.snapshot().handMotion.dealing,null,{timeout:45000});
    await ready();
    await page.waitForTimeout(440);
    if(key==='dye') { await page.mouse.move(720,766); await page.waitForTimeout(295); }
    await page.evaluate(close=>{
        if (window.dyeReview) throw Error('Requires an unmodified combat view');
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        const screen=cc.game.canvas,cv=document.createElement('canvas');
        cv.width=close?516:1440;cv.height=close?656:900;
        const ctx=cv.getContext('2d',{alpha:false});
        ctx.imageSmoothingQuality='high';
        const frames=[],start=performance.now();
        let last=-1e3;
        const sample=()=>{
            const at=performance.now()-start;
            if(at-last<24||at>12000)return;
            last=at;
            const states=d.hand.entries().map(c=>c.inspect().dyeMotion).filter(a=>a&&!a.waiting);
            if (close) ctx.drawImage(screen,591*screen.width/1440,558*screen.height/900,
                258*screen.width/1440,328*screen.height/900,0,0,cv.width,cv.height);
            else ctx.drawImage(screen,0,0,cv.width,cv.height);
            frames.push({at,count:states.length,phase:states[0]?.progress??null,
                img:cv.toDataURL('image/jpeg',.98).split(',')[1]});
        };
        cc.director.on(cc.Director.EVENT_AFTER_DRAW,sample);
        window.recorded=()=>{cc.director.off(cc.Director.EVENT_AFTER_DRAW,sample);return frames};
    },key==='dye');
    const click=async(x,y,delay=165)=>{
        await page.mouse.move(x,y,{steps:4});await page.waitForTimeout(delay);await page.mouse.click(x,y);
    };
    await page.waitForTimeout(key==='dye'?270:450);
    if (['start','flow','allInk'].includes(key)) {
        await page.mouse.move(339,771);await page.waitForTimeout(205);await page.mouse.down();
        await page.mouse.move(...(key==='allInk'?[1010,354]:[438,480]),{steps:19});
        await page.mouse.up();await page.mouse.move(14,60);
        if(key==='start'){
            await page.waitForFunction(()=>__survivalGame.battle.suit.choice?.options.length===4);
            await ready();await page.waitForTimeout(425);
            await click(953,799);await page.waitForTimeout(490);
            await click(720,767,375);
        }
    } else if(key==='double') {
        await click(871,781);await click(568,781,217);
    } else await page.mouse.click(720,766);
    await page.waitForFunction(()=>Object.keys(__survivalGame.battle.suit.turn.dye).length>0,null,{timeout:7000});
    await ready();
    await page.waitForTimeout(970);
    if (key!=='dye') {await page.mouse.move(14,62); await page.waitForTimeout(390);}
    const rows=await page.evaluate(()=>window.recorded());
    await page.close();
    assert.deepEqual(errors,[]);
    writeFrames(key,rows);
}
(async()=>{
    const server=serve({out:path.join(out,'fixtures')});
    await once(server,'listening');
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try {
        for(const key of shots) if(!process.argv[2]||process.argv.includes(key))
            await capture(browser,'http://127.0.0.1:'+server.address().port,key);
        if (shots.some(key=>!fs.existsSync(path.join(out,key+'.mp4'))))return;
        const items=shots.filter(key=>key!=='dye').map(key=>"file '"+key+".mp4'");
        fs.writeFileSync(path.join(out,'examples.txt'),items.join('\n'));
        encode(['-f','concat','-safe','0','-i','examples.txt','-c','copy','-movflags','+faststart','battle.mp4']);
        encode(['-i','dye.mp4','-vf','fps=25,scale=420:-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle','-loop','0','close.gif']);
    } finally {await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
