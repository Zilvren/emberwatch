const {runReview}=require('../../../../tools/stage-art-review.cjs');
runReview(__filename);
const {chromium}=require('playwright');
const {once}=require('node:events'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {servePreview}=require('../../../../tools/serve-preview.cjs');
const load=require('../../../../tools/load-ts.cjs').createGameLoader();
const from=k=>load(path.resolve('assets/game',k+'.ts'));
const {GameSession}=from('application/GameSession');
const {FourSuitSaves}=from('infrastructure/FourSuitSaves');
const {Random}=from('core/Random');
const {SUITS}=from('core/content/SuitCards');
const out=name=>path.join(__dirname,name);
const dir=out('loss-frames');
fs.mkdirSync(dir,{recursive:true});
function seed(face){
    for(let n=1;n<100000;n+=73)if(SUITS[new Random(n).int(0,3)]===face)return n;
    throw Error('seed');
}
function sample(outcome){
    const g=new GameSession(17).game;
    assert(g.start('standard',undefined,'magician').ok);
    g.cards.find(c=>c.kind==='suit_b1').kind='suit_46';
    assert(g.startPreviewEncounter('s04','s05').ok);
    const b=g.battle,s=b.suit;
    const i=b.draw.findIndex(c=>c.kind==='suit_46');
    if(i>=0)[b.hand[0],b.draw[i]]=[b.draw[i],b.hand[0]];
    s.playerWeak=1;s.playerVulnerable=2;b.block=5;
    s.gamble=true;s.powers=['suit_67'];s.pot=8;s.wagerSerial=1;
    s.ticket={id:1,colors:['♠','♥'],entries:[{kind:'suit_59_plus',amount:5}],riders:[],rescues:1};
    s.rng.roll=seed(outcome==='win'?'♠':'♣');
    s.rng.rescue=seed(outcome==='refund'?'♥':'♦');
    const store=new Map(),repo=new FourSuitSaves({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)});
    repo.save(g.exportState());assert(repo.load().state,repo.warning);
    return [...store];
}
async function main(){
    const server=servePreview({port:0,directory:'build/web-desktop',label:'First failed wager'});
    await once(server,'listening');
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    const results=[];
    try{
        const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2,reducedMotion:'no-preference'});
        const errors=[];p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
        const modes=process.argv.includes('--guard')?['refund','win']:['loss'];
        await p.addInitScript(table=>{
            const key=new URL(location.href).searchParams.get('test');
            for (const [k,v] of table[key])localStorage.setItem(k,v);
        },Object.fromEntries(modes.map(m=>[m,sample(m)])));
        const ready=()=>p.waitForFunction(()=>window.__emberUI?.snapshot()?.phase==='battle'&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion?.dealing,null,{timeout:45000});
        const state=()=>p.evaluate(()=>__survivalGame.exportState());
        const wait=()=>p.evaluate(()=>new Promise(done=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>done())));
        const shot=file=>p.screenshot({path:out(file+'.png'),scale:'css'});
        for(const name of modes){
            await p.goto('http://127.0.0.1:'+server.address().port+'/?test='+name+'&qa=1&save=on');
            await ready();await p.waitForTimeout(480);
            for (const script of ['../battle-vitals/settings.js','../battle-vitals/paint.js','status-badges.js','loss-study.js'])
                await p.addScriptTag({path:out(script)});
            await p.evaluate(()=>{
                const d=cc.director.getScene().getComponentInChildren('GameDirector');
                window.studyDirector=d;
                prepareLossStudy(d);
                d.playCard(d.game.battle.hand.find(c=>c.kind==='suit_46').id);
            });
            await ready();await p.waitForTimeout(420);
            let pending=false;
            if(name!=='win'){
                pending=await p.evaluate(()=>{
                    const d=studyDirector, s=d.game.battle.suit;
                    lossReview.draw(1,132);
                    return s.choice?.options.some(o=>o.id==='rescue') && s.ticket?.entries[0].amount===5 &&
                        d.renderer.combatMeter(-1).statuses.tracks.some(t=>t.icon==='stake'&&t.amount===5)&&!lossReview.active().length;
                });
                assert(pending,'must keep the ticket while rescue is pending');
                if(name==='loss')await shot('loss-pending');
                await p.evaluate(()=>studyDirector.resolveSuit('rescue'));
                await ready();await p.waitForTimeout(660);
            }
            const saved=await state(),s=saved.battle.suit;
            assert.equal(s.lastWager.outcome,name);
            assert.equal(s.ticket,undefined);
            assert.equal(await p.evaluate(()=>lossReview.loss()),name==='loss');
            console.log(name,{pot:s.pot,result:s.lastWager,heldDuringChoice:pending});
            results.push({mode:name,pot:s.pot,last:s.lastWager,pending});
            if(name!=='loss'){
                for(const i of [0,1,2])assert.deepEqual(await p.evaluate(i=>{lossReview.draw(i,145);return lossReview.active()},i),[]);
                continue;
            }
            assert.equal(s.pot,8);
            const clip={x:14,y:115,width:250,height:116};
            await wait();await shot('loss-after');
            for(const key of [0,1,2]){
                for(let f=0;f<25;f++){
                    const t=f===0?-1:f*25;
                    const active=await p.evaluate(({key,t})=>{
                        lossReview.draw(key,t);
                        return lossReview.active();
                    },{key,t});
                    if(f===0)assert.equal(active.length,2);
                    if(f===24)assert.equal(active.length,0);
                    await wait();
                    await p.screenshot({path:path.join(dir,`${key+1}-${String(f).padStart(2,'0')}.png`),clip});
                    if(f===8)await shot('loss-'+(key+1));
                }
                assert.deepEqual(await state(),saved);
                console.log('Checked',key+1);
            }
            await p.evaluate(()=>lossReview.done());
        }
        assert.deepEqual(errors,[]);
        fs.writeFileSync(out('loss-'+modes[0]+'.json'),JSON.stringify(results,null,2));
    }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
