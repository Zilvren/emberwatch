// Read frames after Cocos draws. The art comparison samples only the presentation clock.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const fall=process.argv.includes('--drop');
const out=fall?path.join(__dirname,'drop'):__dirname;
const file=n=>path.join(out,n);
const origin=fs.readFileSync(file('origin.txt'),'utf8').trim();
const profiles=require(fall?'./drop.json':'./profiles.json');
const fps=30;
const video=['-c:v','libx264','-crf','15','-preset','fast','-threads','3','-pix_fmt','yuv420p','-an','-movflags','+faststart'];
function ff(...args){
    const r=spawnSync(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y',...args],
        {cwd:out,windowsHide:true,encoding:'utf8'});
    if(r.status!==0)throw Error(r.error?.message||r.stderr);
}
async function open(b,key,opts={}){
    const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2,...opts});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,230))});
    p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    await p.goto(origin+'/'+key+'.html?save=on&variant=B');
    await p.waitForFunction(()=>window.chipReview?.ready,null,{timeout:45000});
    await p.waitForTimeout(430);
    assert.deepEqual(errors,[]);
    return {p,errors};
}
function saveFrame(dst,base64){fs.writeFileSync(file(dst),Buffer.from(base64,'base64'))}

async function record(b){
    const {p,errors}=await open(b,'stack');
    fs.mkdirSync(file('frames'),{recursive:true});
    const old=await p.evaluate(()=>chipReview.status());assert.equal(old.balance,6);
    const stamp=async(v,t)=>p.evaluate(async([v,t,vertical])=>{
        if(v)chipReview.seek(v,t);
        const sc=cc.game.canvas,cv=document.createElement('canvas');
        cv.width=580;cv.height=vertical?310:260;
        const ctx=cv.getContext('2d',{alpha:false});ctx.imageSmoothingQuality='high';
        await new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>{
            ctx.drawImage(sc,30*sc.width/1440,(vertical?96:119)*sc.height/900,232*sc.width/1440,(vertical?124:104)*sc.height/900,0,0,cv.width,cv.height);
            resolve();
        }));
        return cv.toDataURL('image/png').split(',')[1];
    },[v,t,fall]);
    const before=await stamp(null,0);
    await p.evaluate(()=>chipReview.play());
    await p.waitForTimeout(1150);
    const after=await p.evaluate(()=>chipReview.status());assert.equal(after.balance,8);
    assert.equal(after.drops,0);assert.equal(after.count,'8');
    const state=await p.evaluate(()=>JSON.stringify(cc.director.getScene().getComponentInChildren('GameDirector').game.exportState()));
    for(const v of Object.keys(profiles)){
        for(let i=0;i<24;i++)saveFrame('frames/'+v+'-'+String(i).padStart(2,'0')+'.png',await stamp(v,i/fps));
        saveFrame('frames/'+v+'-pre.png',before);
        console.log(v,'captured');
    }
    assert.equal(await p.evaluate(()=>JSON.stringify(cc.director.getScene().getComponentInChildren('GameDirector').game.exportState())),state);
    assert.deepEqual(errors,[]);await p.close();
    const board=await b.newPage({viewport:{width:1172,height:fall?748:648}});
    await board.setContent(`<style>*{box-sizing:border-box}body{display:grid;grid-template-columns:580px 580px;gap:10px 12px;background:#111720;color:#f0dfbd;font:600 25px/57px "Microsoft YaHei",sans-serif;margin:0}section{width:580px;height:319px}b{padding-left:20px}i{float:right;padding-right:20px;font:16px/57px "Microsoft YaHei",sans-serif;color:#b7ad9c}</style>`+
        Object.values(profiles).map(({name})=>'<section><b>'+name+'</b><i>6 → 8</i></section>').join(''));
    if(fall)await board.addStyleTag({content:'section{height:369px}'});
    await board.screenshot({path:file('board.png')});await board.close();
    const args=['-framerate','30','-loop','1','-i','board.png'],filters=[];
    for(const [j,v] of Object.keys(profiles).entries()){
        for(let i=0;i<52;i++){
            const a=i<11?'pre':String(Math.min(i-11,23)).padStart(2,'0');
            fs.copyFileSync(file('frames/'+v+'-'+a+'.png'),file('frames/show-'+v+'-'+String(i).padStart(2,'0')+'.png'));
        }
        args.push('-framerate','30','-i','frames/show-'+v+'-%02d.png');
        filters.push((j?'[p'+(j-1)+']':'[0:v]')+'['+(j+1)+':v]overlay='+(592*(j%2))+':'+(58+(fall?378:328)*Math.floor(j/2))+':shortest=1[p'+j+']');
    }
    ff(...args,'-filter_complex',filters.join(';'),'-map','[p3]',...video,'compare.mp4');
    ff('-ss','0.535','-i','compare.mp4','-frames:v','1','compare.png');
    ff('-i','compare.mp4','-vf','fps=25,scale=940:-2:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle','-loop','0','compare.gif');
    ff('-i','compare.mp4','-vf','setpts=2*PTS,fps=30',...video,'slow.mp4');
    fs.writeFileSync(file('capture.json'),JSON.stringify({old,after,errors,ok:true},null,2));
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 try{await record(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
