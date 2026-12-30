// Deliberately shares the exported battle and the native server's in-memory saves.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const out=path.join(__dirname,'native'),url=fs.readFileSync(path.join(out,'origin.txt'),'utf8').trim();
const report={cases:[],errors:[]};
async function verify(browser,mode){
    const reducedMotion=mode==='reduced'?'reduce':'no-preference';
    const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion});
    p.on('pageerror',e=>report.errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,220))});
    p.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())});
    await p.goto(url+'/'+(mode==='reduced'||mode==='use'?'stack':mode)+'.html?save=on');
    await p.waitForFunction(()=>window.cc?.director?.getScene?.()?.getComponentInChildren('GameDirector')?.renderer?.combatMeter?.(-1)?.statuses?.initialized,null,{timeout:45000});
    await p.waitForTimeout(370);
    const index=mode==='first'?1:['win','refund'].includes(mode)?4:0;
    const before=await p.evaluate(index=>{
        if(window.chipReview||window.chipProfiles)throw Error('Unexpected review page');
        const d=cc.director.getScene().getComponentInChildren('GameDirector'),meter=d.renderer.combatMeter(-1),strip=meter.statuses;
        const trace={activeBefore:strip.arrivals.length,peak:0,before:d.game.battle.suit.pot,front:true,amount:true,hits:true};
        let last=trace.before;
        const blood=strip.root.getChildByName('BattleArt-blood');
        let hitX;
        const frame=()=>{
            const row=strip.tracks.find(c=>c.icon==='chips');
            const cell=row&&strip.cells[row.index];
            const active=strip.arrivals.filter(c=>c.node.activeInHierarchy);
            trace.peak=Math.max(trace.peak,active.length);
            if(active.length){
                trace.front &&= active.every(a=>a.node.getSiblingIndex()>blood.getSiblingIndex());
                const value=Number(cell?.amount.string);
                trace.amount &&= value>=last && value<=d.game.battle.suit.pot;
                last=value;
                const hit=meter.wagerHit?.worldPosition.x;
                hitX??=hit;
                trace.hits &&= !!hit&&hitX===hit;
            }
        };
        cc.director.on(cc.Director.EVENT_AFTER_DRAW,frame);
        window.readChips=()=>{cc.director.off(cc.Director.EVENT_AFTER_DRAW,frame);return {
            ...trace,balance:d.game.battle.suit.pot,result:d.game.battle.suit.lastWager?.outcome,
            active:strip.arrivals.filter(a=>a.node.activeInHierarchy).length,
            shown:strip.cells[strip.tracks.find(row=>row.icon==='chips').index].amount.string,
            stock:d.game.battle.suit.ticket?.entries.map(e=>e.amount),choice:!!d.game.battle.suit.choice
        }};
        d.playCard(d.game.battle.hand[index].id,0);
        return trace.before;
    },index);
    if(mode==='use'){
        await p.waitForTimeout(120);
        const hit=await p.evaluate(()=>{
            const d=cc.director.getScene().getComponentInChildren('GameDirector'),pos=d.renderer.combatMeter(-1).wagerHit.worldPosition;
            return [pos.x,900-pos.y];
        });
        await p.mouse.click(...hit);
    }
    await p.waitForTimeout(970);
    const r=await p.evaluate(()=>readChips());
    console.log(mode,JSON.stringify(r));report.cases.push({mode,...r});
    assert(!r.activeBefore&&!r.active&&r.front&&r.hits&&r.amount);
    assert.equal(r.shown,String(r.balance));
    if(['win','refund'].includes(mode)){
        assert.equal(r.result,mode);assert.equal(r.peak,0);
    }else{
        assert.equal(r.balance-before,mode==='first'?1:2);
        assert.equal(r.peak,mode==='reduced'?0:mode==='first'?1:2);
        if(mode==='full')assert.deepEqual(r.stock,[5]);
        if(mode==='use')assert(r.choice);
    }
    await p.close();
}
(async()=>{
    const b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        for (const mode of ['first','full','wide','win','refund','reduced','use'])await verify(b,mode);
        assert.deepEqual(report.errors,[]);report.ok=true;
    }finally{
        fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(report,null,2));await b.close();
    }
})().catch(e=>{console.error(e);process.exitCode=1});
