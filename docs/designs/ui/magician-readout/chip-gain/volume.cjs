// Candidate pacing only. Final balances come from a real attack or the next-turn powers.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {sample,seed}=require(path.join(root,'tools/qa/magician-choices-fixture.cjs'));
const origin=fs.readFileSync(path.join(__dirname,'native/origin.txt'),'utf8').trim();
const out=path.join(__dirname,'volume');fs.mkdirSync(path.join(out,'frames'),{recursive:true});
const timing=require(path.join(root,'assets/config/presentation/motion.json')).status;
const receipt={samples:[],errors:[]};
const sampleArt=async (browser,n,count,gap)=>{
    const g=sample('start'),b=g.battle;
    b.suit.pot=6;
    if(n===2)b.hand[0].kind=g.cards.find(c=>c.id===b.hand[0].id).kind='suit_01';
    else{b.block=50;b.suit.powers=Array(n/4).fill('suit_67')}
    const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2});
    p.on('pageerror',e=>receipt.errors.push(e.message));p.on('console',m=>{if(m.type()==='error')receipt.errors.push(m.text().slice(0,180))});
    await p.addInitScript(data=>{for(const [key,value] of data)localStorage.setItem(key,value)},seed(g));
    await p.goto(origin+'/?save=on');
    await p.waitForFunction(()=>window.cc?.director?.getScene?.()?.getComponentInChildren('GameDirector')?.renderer?.combatMeter?.(-1)?.statuses?.initialized,null,{timeout:42000});
    await p.waitForTimeout(400);
    const result=await p.evaluate(async({n,count,gap,t})=>{
        const d=cc.director.getScene().getComponentInChildren('GameDirector'),strip=d.renderer.combatMeter(-1).statuses;
        const {chipGainPose,queueChips}=await System.import('chunks:///_virtual/StatusMotion.js');
        if(!chipGainPose)throw Error('missing live motion');
        const screen=cc.game.canvas,cv=document.createElement('canvas');
        cv.width=454;cv.height=288;
        const ctx=cv.getContext('2d',{alpha:false});
        const shot=()=>new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>{
            ctx.drawImage(screen,27*screen.width/1440,83*screen.height/900,227*screen.width/1440,144*screen.height/900,0,0,454,288);
            resolve(cv.toDataURL().split(',')[1])
        }));
        const start=await shot();
        const cmd=n===2?{type:'play-card',id:d.game.battle.hand[0].id,target:0}:{type:'end-turn'};
        const action=d.session.execute(cmd);
        if(!action.ok)throw Error(action.message);
        d.refresh();
        await new Promise(ok=>setTimeout(ok,880));
        const row=strip.tracks.find(x=>x.icon==='chips'),cell=strip.cells[row.index];
        const balance=d.game.battle.suit.pot,before=JSON.stringify(d.game.exportState()),frames=[];
        if(balance!==6+n||Number(cell.amount.string)!==balance)throw Error('amount mismatch '+balance);
        for(let f=0;f<=27;f++){
            const age=f/30;
            strip.draw();
            for(const part of strip.arrivals)part.node.active=false;
            let pressure=0,kick=0,items=0;
            for(let i=0;i<count;i++){
                const pass=queueChips?chipGainPose(age-i*gap,queueChips(undefined,0,1,1,false,t),t)
                    :chipGainPose(age-i*gap,1,false,t);
                if(!pass)continue;
                pressure+=pass.lift;kick=Math.max(kick,pass.bump);
                for(const chip of pass.drops){
                    const node=strip.arrivals[items++]??strip.createArrival();
                    node.node.active=true;
                    node.node.setPosition(row.x+cell.art.x+chip.x,row.y+chip.y);
                    node.node.setScale(chip.scale,chip.scale,1);
                    node.node.angle=(i%2?-1:1)*chip.angle;
                    node.alpha.opacity=chip.opacity;
                }
            }
            const press=Math.max(-1,Math.min(1,-pressure/t.chipPress));
            cell.sprite.node.setPosition(cell.art.x,cell.art.y-press*t.chipPress);
            cell.sprite.node.setScale(1.01*(1+.09*press),1.01*(1-.17*press),1);
            cell.sprite.node.angle=-3.5*press;
            const scale=cell.digitScale*(1+kick/2.25*t.chipBounce);
            cell.amount.node.setPosition(cell.digit.x+kick/1.5,cell.digit.y+kick);cell.amount.node.setScale(scale,scale,1);
            frames.push(await shot());
        }
        return {start,frames,balance,same:before===JSON.stringify(d.game.exportState())};
    },{n,count,gap,t:timing});
    await p.close();
    assert(result.same&&result.balance===6+n);
    for(let i=0;i<58;i++){
        const img=i<11?result.start:result.frames[Math.min(i-11,27)];
        fs.writeFileSync(path.join(out,'frames',n+'-'+String(i).padStart(2,'0')+'.png'),Buffer.from(img,'base64'));
    }
    receipt.samples.push({n,count,gap,balance:result.balance,finishedAt:timing.chipFall+(count-1)*gap+timing.chipSettle});
    console.log('gain',n,'frames',result.frames.length,'balance',result.balance);
};
function ff(...args){
    const cmd=spawnSync(process.env.FFMPEG||'ffmpeg',['-y','-loglevel','error',...args],{windowsHide:true,encoding:'utf8',cwd:out});
    if(cmd.status!==0)throw Error(cmd.error?.message||cmd.stderr);
}
(async()=>{
    const b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        for(const [n,count,gap] of [[2,2,timing.chipGap],[4,4,.08],[8,5,.06]])await sampleArt(b,n,count,gap);
        const p=await b.newPage({viewport:{width:1378,height:358}});
        await p.setContent('<style>body{margin:0;background:#111720;display:flex;gap:8px;color:#ead9bd;font:600 23px/70px "Microsoft YaHei",sans-serif}div{width:454px}span{margin-left:20px}small{float:right;margin-right:18px;color:#b9ae99;font-size:18px}</style>'+
            receipt.samples.map(s=>'<div><span>获得 '+s.n+' 枚</span><small>落下 '+s.count+' 枚</small></div>').join(''));
        await p.screenshot({path:path.join(out,'board.png')});
        const args=['-loop','1','-framerate','30','-i','board.png'],filters=[];
        for(const [i,n] of [2,4,8].entries()){
            args.push('-framerate','30','-i','frames/'+n+'-%02d.png');
            filters.push((i?'[p'+(i-1)+']':'[0:v]')+'['+(i+1)+':v]overlay='+(i*462)+':70:shortest=1[p'+i+']');
        }
        ff(...args,'-filter_complex',filters.join(';'),'-map','[p2]','-c:v','libx264','-preset','fast','-crf','15','-an','-pix_fmt','yuv420p','-movflags','+faststart','compare.mp4');
        ff('-i','compare.mp4','-vf','fps=25,scale=1110:-2:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle','-loop','0','compare.gif');
        ff('-ss','0.68','-i','compare.mp4','-frames:v','1','sample.png');
        assert.deepEqual(receipt.errors,[]);receipt.ok=true;
    } finally {fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(receipt,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
