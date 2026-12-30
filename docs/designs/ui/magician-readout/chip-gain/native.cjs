const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const out=path.join(__dirname,'native'),origin=fs.readFileSync(path.join(out,'origin.txt'),'utf8').trim();
const dir=path.join(out,'frames');fs.mkdirSync(dir,{recursive:true});
const info={errors:[],events:[]};
function ff(...args){
    const cmd=spawnSync(process.env.FFMPEG||'ffmpeg',['-y','-loglevel','error',...args],{windowsHide:true,encoding:'utf8',cwd:out});
    if(cmd.status!==0)throw Error(cmd.error?.message||cmd.stderr);
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 try{
    const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2});
    page.on('pageerror',e=>info.errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')info.errors.push(m.text().slice(0,168))});
    await page.goto(origin+'/stack.html?save=on');
    await page.waitForFunction(()=>window.cc?.director?.getScene?.()?.getComponentInChildren('GameDirector')?.renderer?.combatMeter?.(-1)?.statuses?.initialized,null,{timeout:40000});
    await page.waitForTimeout(490);
    await page.evaluate(()=>{
        if(window.chipReview||window.chipProfiles)throw Error('Review injection on a production page');
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        const sc=cc.game.canvas,meter=d.renderer.combatMeter(-1),s=meter.statuses;
        const full=document.createElement('canvas'),crop=document.createElement('canvas');
        full.width=1440;full.height=900;crop.width=520;crop.height=310;
        const ctx=full.getContext('2d',{alpha:false}),zoom=crop.getContext('2d',{alpha:false});
        ctx.imageSmoothingQuality=zoom.imageSmoothingQuality='high';
        const frames=[],start=performance.now();let next=0;
        const blood=s.root.getChildByName('BattleArt-blood');
        const capture=()=>{
            const t=performance.now()-start;
            if(t<next||t>13500)return;
            next=t+15;
            const row=s.tracks.find(e=>e.icon==='chips'),cell=s.cells[row.index],stack=cell.sprite.node;
            const drops=s.root.children.filter(n=>n.name==='ChipArrival'&&n.activeInHierarchy)
                .map(n=>({x:n.worldPosition.x,y:n.worldPosition.y,front:n.getSiblingIndex()>blood.getSiblingIndex()}));
            const bar=blood.worldPosition.y,amount=d.game.battle.suit.pot;
            zoom.drawImage(sc,25*sc.width/1440,83*sc.height/900,260*sc.width/1440,155*sc.height/900,0,0,520,310);
            const image=crop.toDataURL('image/png').split(',')[1];
            ctx.drawImage(sc,0,0,1440,900);
            frames.push({t,amount,display:cell.amount.string,bar,drops,stackX:stack.worldPosition.x,
                image,full:full.toDataURL('image/jpeg',.972).split(',')[1]});
        };
        cc.director.on(cc.Director.EVENT_AFTER_DRAW,capture);
        window.collectRenderedFrames=()=>{cc.director.off(cc.Director.EVENT_AFTER_DRAW,capture);return frames};
    });
    const wait=ms=>page.waitForTimeout(ms);
    const play=async(kind,x,y)=>{
        const a=await page.evaluate(k=>{
            const d=cc.director.getScene().getComponentInChildren('GameDirector');
            const c=d.game.battle.hand.find(e=>e.kind===k),p=d.hand.getCard(c.id).node.worldPosition;
            return [p.x,900-p.y-12];
        },kind);
        await page.mouse.move(...a);await wait(155);
        await page.mouse.down();await page.mouse.move(x,y,{steps:9});await page.mouse.up();
        await page.mouse.move(19,515);await wait(950);
        const result=await page.evaluate(()=>{
            const d=cc.director.getScene().getComponentInChildren('GameDirector'),s=d.renderer.combatMeter(-1).statuses;
            const row=s.tracks.find(e=>e.icon==='chips');
            return {balance:d.game.battle.suit.pot,count:s.cells[row.index].amount.string,visible:s.arrivals.filter(p=>p.node.activeInHierarchy).length};
        });
        info.events.push(result);
        console.log(kind,JSON.stringify(result));
    };
    await wait(350);
    await play('suit_01',1010,355);await play('suit_59',520,444);await play('suit_59_plus',565,433);
    const frames=await page.evaluate(()=>window.collectRenderedFrames());
    assert.deepEqual(info.events.map(e=>e.balance),[8,9,11]);
    assert(info.events.every(e=>!e.visible&&e.count===String(e.balance)));
    assert(frames.every((f,i)=>Number(f.display)<=f.amount&&(!i||Number(f.display)>=Number(frames[i-1].display))));
    assert(info.events.every(e=>e.count===String(e.balance)));
    assert(frames.every(f=>f.drops.every(drop=>drop.front&&Math.abs(drop.x-f.stackX+1)<.2)));
    const timeline=[];
    for(let i=0;i<frames.length;i++){
        const f=frames[i],name=String(i).padStart(4,'0');
        fs.writeFileSync(path.join(dir,name+'.jpg'),Buffer.from(f.full,'base64'));
        fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(f.image,'base64'));
        delete f.full;delete f.image;
        timeline.push("file '"+name+".EXT'","duration "+(((frames[i+1]?.t??f.t+26)-f.t)/1000).toFixed(6));
    }
    info.crossings=[];
    for(const [amount,n] of [[8,2],[9,1],[11,2]]){
        const samples=frames.filter(f=>f.amount===amount&&f.drops.length);
        assert.equal(Math.max(...samples.map(f=>f.drops.length)),n);
        const nearest=Math.min(...samples.flatMap(f=>f.drops.map(drop=>Math.abs(drop.y-f.bar))));
        console.log('bar',amount,nearest);
        const hit=samples.find(f=>f.drops.some(drop=>Math.abs(drop.y-f.bar)===nearest));
        assert(nearest<8);
        const shot=String(frames.indexOf(hit)).padStart(4,'0');
        fs.copyFileSync(path.join(dir,shot+'.png'),path.join(out,'cross-'+amount+'.png'));
        info.crossings.push({amount,nearest,drops:hit.drops,bar:hit.bar});
    }
    for(const ext of ['jpg','png'])fs.writeFileSync(path.join(dir,ext+'.txt'),timeline.join('\n').replaceAll('.EXT','.'+ext));
    const encode=['-an','-c:v','libx264','-crf','14','-threads','3','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart'];
    ff('-f','concat','-safe','0','-i','frames/jpg.txt','-vf','fps=30',...encode,'battle.mp4');
    ff('-f','concat','-safe','0','-i','frames/png.txt','-vf','fps=30',...encode,'close.mp4');
    ff('-i','close.mp4','-vf','fps=25,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle','-loop','0','close.gif');
    ff('-i','close.mp4','-vf','setpts=2*PTS,fps=30',...encode,'slow.mp4');
    info.frames=frames.length;info.ok=true;assert.deepEqual(info.errors,[]);
 } finally {
    fs.writeFileSync(path.join(out,'live.json'),JSON.stringify(info,null,2));
    await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
