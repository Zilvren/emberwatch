// Observe the actual player meter and the printed chips. Capture only after the native draw.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const out=path.join(__dirname,'native'),dir=path.join(out,'counts');
fs.mkdirSync(dir,{recursive:true});
const timing=require(path.join(root,'assets/config/presentation/motion.json')).status;
const origin=fs.readFileSync(path.join(out,'origin.txt'),'utf8').trim();
const report={runs:[],errors:[]};
const ff=(...args)=>{
    const r=spawnSync(process.env.FFMPEG||'ffmpeg',['-y','-loglevel','error',...args],
        {cwd:out,encoding:'utf8',windowsHide:true});
    if(r.status!==0)throw Error(r.error?.message||r.stderr);
};
async function run(b,mode,count){
    const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2});
    p.on('pageerror',e=>report.errors.push(e.message));
    p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,128))});
    await p.goto(origin+'/'+mode+'.html?save=on');
    await p.waitForFunction(()=>window.cc?.director?.getScene?.()?.getComponentInChildren('GameDirector')?.renderer?.combatMeter?.(-1)?.statuses?.initialized,null,{timeout:42500});
    await p.waitForTimeout(430);
    await p.evaluate(n=>{
        if(window.chipReview||window.chipProfiles)throw Error('Unexpected trial');
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        const strip=d.renderer.combatMeter(-1).statuses,sc=cc.game.canvas;
        const bar=strip.root.getChildByName('BattleArt-blood'),frames=[],trace=[];
        const draw=()=>{
            const row=strip.tracks.find(x=>x.icon==='chips');
            if(!row)return;
            const balance=d.game.battle.suit.pot;
            const now=performance.now(),v=Number(strip.cells[row.index].amount.string);
            const drops=strip.arrivals.filter(x=>x.node.activeInHierarchy).map(x=>({
                y:x.node.worldPosition.y-bar.worldPosition.y,front:x.node.getSiblingIndex()>bar.getSiblingIndex()
            }));
            trace.push({now,v,balance,drops});
            if (n>8 || (frames.length&&now-frames.at(-1).now<23)) return;
            const cv=document.createElement('canvas');cv.width=460;cv.height=290;
            cv.getContext('2d',{alpha:false}).drawImage(sc,28*sc.width/1440,85*sc.height/900,230*sc.width/1440,145*sc.height/900,0,0,460,290);
            frames.push({now,cv});
            if(balance===6&&frames.length>9)frames.shift();
        };
        cc.director.on(cc.Director.EVENT_AFTER_DRAW,draw);
        window.readDrops=()=>{
            cc.director.off(cc.Director.EVENT_AFTER_DRAW,draw);
            return {trace,frames:frames.map(f=>({now:f.now,img:f.cv.toDataURL('image/png').split(',')[1]}))};
        };
    },count);
    await p.waitForTimeout(265);
    if(count===2){
        await p.mouse.move(339,771);await p.mouse.down();await p.mouse.move(1010,355,{steps:12});
        await p.mouse.up();await p.mouse.move(715,58);
    }else{
        await p.mouse.click(1351,678);await p.mouse.move(715,58);
    }
    await p.waitForFunction(expected=>{
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        return d.game.battle.suit.pot===expected;
    },6+count,{timeout:12500});
    const duration=timing.chipFall+timing.chipGap*(count-1);
    await p.waitForTimeout(1000*(duration+timing.chipSettle)+1000);
    const {trace,frames}=await p.evaluate(()=>readDrops());
    await p.close();
    assert(trace.length>12);
    // End-turn gains settle in the model before the enemy presentation finishes.
    // Compare the visible counter starting at the first rendered chip.
    const first=trace.find(r=>r.drops.length>0),end=trace.at(-1);
    assert(first&&first.balance===6+count);
    const changes=trace.filter((r,i)=>!i||trace[i-1].v!==r.v).map(r=>({ms:Math.round(r.now-first.now),value:r.v}));
    const actual=trace.filter(r=>r.drops.length);
    const peaks=actual.filter((r,i)=>!i||Math.max(...r.drops.map(d=>d.y))>Math.max(...actual[i-1].drops.map(d=>d.y))+1).map(r=>+(r.now-first.now).toFixed(1));
    const record={count,changes,peaks,maxVisible:Math.max(...trace.map(r=>r.drops.length)),duration};
    console.log(JSON.stringify(record));
    report.runs.push(record);
    assert.equal(peaks.length,count);
    assert(trace.every(r=>r.drops.every(d=>d.front)));
    assert.equal(end.drops.length,0);
    assert.equal(end.v,6+count);
    assert.equal(changes[0].value,6);
    assert(changes.every((row,i)=>!i||row.value===changes[i-1].value+1));
    if(count>=8)assert(changes[3].ms-changes[1].ms<changes.at(-1).ms-changes.at(-3).ms);
    if(!frames.length)return;
    // Same wall-clock scale, aligned on each first drop. No injected animation frames.
    for(let i=0;i<68;i++){
        const time=first.now+(i/30-.32)*1000;
        const snap=frames.reduce((a,b)=>Math.abs(a.now-time)<Math.abs(b.now-time)?a:b);
        fs.writeFileSync(path.join(dir,count+'-'+String(i).padStart(2,'0')+'.png'),Buffer.from(snap.img,'base64'));
    }
}
(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        for(const [key,n] of [['stack',2],['four',4],['eight',8],['many',20]])await run(browser,key,n);
        const p=await browser.newPage({viewport:{width:1396,height:352}});
        await p.setContent('<style>body{display:flex;gap:8px;margin:0;background:#111720;color:#eddfbf;font:600 22px/62px "Microsoft YaHei",sans-serif}div{width:460px}b{padding-left:20px}small{float:right;margin-right:20px;color:#cbbc9f;font-size:18px}</style>'+[2,4,8].map(n=>'<div><b>获得 '+n+' 枚</b><small>6 → '+(6+n)+'</small></div>').join(''));
        await p.screenshot({path:path.join(dir,'labels.png')});
        const args=['-framerate','30','-loop','1','-i','counts/labels.png'],filter=[];
        for(const [i,n] of [2,4,8].entries()){
            args.push('-framerate','30','-i','counts/'+n+'-%02d.png');
            filter.push((i?'[p'+(i-1)+']':'[0:v]')+'['+(i+1)+':v]overlay='+i*468+':62:shortest=1[p'+i+']');
        }
        const encode=['-an','-c:v','libx264','-threads','3','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart'];
        ff(...args,'-filter_complex',filter.join(';'),'-map','[p2]',...encode,'count.mp4');
        ff('-i','count.mp4','-vf','fps=25,scale=1072:-2:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle','-loop','0','count.gif');
        ff('-i','count.mp4','-vf','setpts=2*PTS,fps=30',...encode,'count-slow.mp4');
        assert.deepEqual(report.errors,[]);report.ok=true;
    }finally{fs.writeFileSync(path.join(out,'count-report.json'),JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
