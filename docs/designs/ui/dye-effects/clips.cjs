// Each source frame comes from capture.cjs. Play once at game speed, then at half speed.
const path=require('node:path'),fs=require('node:fs'),{spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const base=path.resolve(__dirname,'../../../..');
require(path.join(base,'tools/stage-art-review.cjs')).runReview(__filename);
const ink=process.argv.includes('--ink'),dir=ink?path.join(__dirname,'ink'):__dirname;
const outfile=n=>path.join(dir,n),info=require(outfile('capture.json')),study=require(outfile('study.json'));
const ff=process.env.FFMPEG||'ffmpeg';
function run(...args){
    const r=spawnSync(ff,['-loglevel','error','-y','-threads','3',...args],{cwd:dir,encoding:'utf8',windowsHide:true});
    if(r.status!==0)throw Error(r.error?.message||r.stderr);
}
const encode=['-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-an','-movflags','+faststart'];
const versions=Object.keys(study.styles).filter(v=>study.styles[v].duration>0);
const keys=ink?{O:9,A:7,B:8,C:16}:{A:11,B:11,C:9};
async function make(){
    if(!info.ok)throw Error('Capture failed');
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const p=await browser.newPage({viewport:{width:versions.length*525+9,height:764}});
        for(const n of [0,1,2]){
            const body=versions.map((v,i)=>{
                const source=outfile('frames/'+v+'/'+String(keys[v]).padStart(3,'0')+'.png');
                return '<div><header><b>'+(ink?study.styles[v].name.slice(0,2):v)+'</b>'+(ink?study.styles[v].name.slice(3):study.styles[v].name)+'<em>'+['1 ×','0.5 ×',''][n]+'</em></header>'+
                    (n===2?'<img src="data:image/png;base64,'+fs.readFileSync(source,'base64')+'">':'')+'</div>'
            }).join('');
            await p.setContent('<!doctype html><meta charset=utf-8><style>*{box-sizing:border-box;margin:0}body{background:#0e1521;display:flex;justify-content:space-evenly;color:#f4ead4}div{width:516px}header{height:84px;line-height:84px;font-size:30px;font-family:SimSun,serif;letter-spacing:2px;font-weight:600;padding:0 17px}b{font:29px Georgia,serif;color:#ddba7e;margin-right:19px}em{float:right;font:22px/84px Georgia,serif;color:#bbae98;letter-spacing:1px}img{display:block}</style>'+body);
            await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
            await p.screenshot({path:outfile(n===2?'compare.png':'plate'+n+'.png')});
        }
    }finally{await browser.close()}
    for(const v of versions) {
        const source='frames/'+v+'/%03d.png';
        const filter='[0:v]split=2[r][s];[r]tpad=start_mode=clone:start_duration=0.40:stop_mode=clone:stop_duration=0.66[normal];[s]setpts=2*PTS,fps=30,tpad=start_mode=clone:start_duration=0.25:stop_mode=clone:stop_duration=0.82[slow];[normal][slow]concat=n=2:v=1:a=0,fps=30[out]';
        run('-framerate','30','-i',source,'-filter_complex',filter,'-map','[out]',...encode,v+'.mp4');
    }
    for(const n of [0,1]){
        const args=['-framerate','30','-loop','1','-i','plate'+n+'.png'];
        const filters=[];
        for(const [i,v]of versions.entries()){
            args.push('-framerate','30','-i','frames/'+v+'/%03d.png');
            filters.push('['+(i+1)+':v]setpts='+(n+1)+'*PTS,fps=30,tpad=start_mode=clone:start_duration=0.46:stop_mode=clone:stop_duration=1.65[f'+i+']');
        }
        for(let i=0;i<versions.length;i++) filters.push((i?'[p'+(i-1)+']':'[0:v]')+'[f'+i+']overlay='+(9+525*i)+':84['+(i+1===versions.length?'all':'p'+i)+']');
        filters.push('[all]pad=ceil(iw/2)*2:ih,setsar=1[out]');
        run(...args,'-filter_complex',filters.join(';'),'-map','[out]','-t',n?'3.0':'2.0',...encode,'phase'+n+'.mp4');
    }
    run('-i','phase0.mp4','-i','phase1.mp4','-filter_complex','[0:v][1:v]concat=n=2:v=1:a=0[seq];[seq]loop=loop=1:size=150:start=0,setpts=N/(30*TB)[both]','-map','[both]',...encode,'compare.mp4');
    run('-i','phase1.mp4','-filter_complex','fps=18,scale=1088:-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle','-loop','0','compare.gif');
    for(const name of ['A.mp4','B.mp4','C.mp4','compare.mp4','compare.gif','compare.png'])console.log(name,fs.statSync(outfile(name)).size);
}
make().catch(e=>{console.error(e);process.exitCode=1});
