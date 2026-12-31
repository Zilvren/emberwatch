// Load isolated real saves, play 提前开奖, and observe the shipped nodes. No review layers.
const {chromium}=require('playwright');
const {once}=require('node:events'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {servePreview}=require('../serve-preview.cjs');
const load=require('../load-ts.cjs').createGameLoader();
const root=path.resolve(__dirname,'../..');
const from=key=>load(path.resolve(root,'assets/game',key+'.ts'));
const {GameSession}=from('application/GameSession');
const {FourSuitSaves}=from('infrastructure/FourSuitSaves');
const {Random}=from('core/Random');
const {SUITS}=from('core/content/SuitCards');
const {badges}=require('../../assets/config/presentation/battle-hud.json').magician;
const {tornTicketFrames}=from('presentation/effects/StatusMotion');
const file=name=>path.resolve(root,process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright','wager-tear',name);
fs.mkdirSync(file(''),{recursive:true});
function seed(face){
    for(let n=1;n<100000;n+=73)if(SUITS[new Random(n).int(0,3)]===face)return n;
    throw Error('roll');
}
function sample(mode){
    const game=new GameSession(17).game;
    assert(game.start('standard',undefined,'magician').ok);
    game.cards.find(c=>c.kind==='suit_b1').kind='suit_46';
    assert(game.startPreviewEncounter('s04','s05').ok);
    const b=game.battle,s=b.suit;
    const i=b.draw.findIndex(c=>c.kind==='suit_46');
    if(i>=0)[b.hand[0],b.draw[i]]=[b.draw[i],b.hand[0]];
    s.playerWeak=1;s.playerVulnerable=2;b.block=5;
    if(mode==='single'){s.preventHits=2;s.turn.reduction=1}
    s.gamble=true;s.powers=['suit_67'];s.pot=8;s.wagerSerial=1;
    s.ticket={id:1,colors:mode==='single'?['♠']:['♠','♥'],entries:[{kind:'manual',amount:5}],
        riders:[],rescues:['direct','single','reduced'].includes(mode)?0:1};
    s.rng.roll=seed(mode==='win'?'♠':'♣');
    s.rng.rescue=seed(mode==='refund'?'♥':'♦');
    const store=new Map(),repo=new FourSuitSaves({getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)});
    repo.save(game.exportState());assert(repo.load().state,repo.warning);
    return [...store];
}
async function verify(browser,origin,mode){
    const detail=mode==='direct'&&process.argv.includes('--detail');
    const record=mode==='direct'&&!detail;
    const viewport={width:1440,height:900};
    const page=await browser.newPage({viewport,reducedMotion:mode==='reduced'?'reduce':'no-preference',
        ...(record?{recordVideo:{dir:file(''),size:viewport}}:{})});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    const ready=()=>page.waitForFunction(()=>window.__emberUI?.snapshot()?.phase==='battle'&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion?.dealing,null,{timeout:45000});
    await page.addInitScript(entries=>{
        for(const [k,v] of entries)if(!localStorage.getItem(k))localStorage.setItem(k,v);
    },sample(mode));
    await page.goto(origin+'/?save=on&qa=1');
    await ready();await page.waitForTimeout(420);
    await page.evaluate(detail=>{
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        const meter=d.renderer.combatMeter(-1), parent=meter.root;
        const report=window.tearCheck={nodes:[],frames:[],times:[],ordinary:false};
        if(detail){
            const source=document.querySelector('#GameCanvas'), patch=document.createElement('canvas');
            patch.width=500;patch.height=232;
            const ctx=patch.getContext('2d');
            const sx=source.width/1440,sy=source.height/900;
            const images=window.tearSamples=[];
            let last=-Infinity;
            cc.director.on(cc.Director.EVENT_AFTER_DRAW,()=>{
                const now=performance.now();
                if(now-last<18 || now-report.times[0]>750)return;
                last=now;
                ctx.drawImage(source,14*sx,115*sy,250*sx,116*sy,0,0,500,232);
                images.push({ms:now,frame:patch.toDataURL().split(',')[1]});
                if(!report.times.length&&images.length>18)images.shift();
            });
        }
        const nodes=new Set();
        cc.director.on(cc.Director.EVENT_BEFORE_DRAW,()=>{
            const node=parent.getChildByName('WagerTear');
            if(meter.statuses.exits.some(item=>item.icon==='stake'))report.ordinary=true;
            if(!node?.activeInHierarchy)return;
            if(!nodes.has(node)){
                nodes.add(node);
                report.nodes.push([node.position.x,node.position.y]);
            }
            for(const child of node.children) {
                const frame=child.getComponent('cc.Sprite')?.spriteFrame?.name;
                if(child.active&&frame&&!report.frames.includes(frame))report.frames.push(frame);
            }
            report.times.push(performance.now());
        });
    },detail);
    await page.waitForTimeout(440);
    await page.evaluate(()=>{
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        d.playCard(d.game.battle.hand.find(c=>c.kind==='suit_46').id);
    });
    await ready();
    assert.equal(await page.evaluate(()=>!!__survivalGame.battle.suit.choice),false);
    await page.waitForFunction(()=>!!__survivalGame.battle.suit.lastWager,null,{timeout:5000});
    await page.waitForTimeout(1150);
    const data=await page.evaluate(()=>{
        const s=__survivalGame.battle.suit;
        const trace=cc.director.getScene().getComponentInChildren('GameDirector').renderer.combatMeter(-1).root.getChildByName('WagerTear');
        return {pot:s.pot,outcome:s.lastWager.outcome,alive:!!trace,...tearCheck};
    });
    console.log(mode,JSON.stringify({...data,times:data.times.length}));
    if(detail){
        const images=await page.evaluate(()=>window.tearSamples);
        const sequence=file('detail');
        fs.mkdirSync(sequence,{recursive:true});
        for(let i=0;i<60;i++){
            const goal=data.times[0]-500+i*25;
            const nearest=images.reduce((a,b)=>Math.abs(a.ms-goal)<=Math.abs(b.ms-goal)?a:b);
            fs.writeFileSync(path.join(sequence,String(i).padStart(2,'0')+'.png'),Buffer.from(nearest.frame,'base64'));
        }
    }
    if(record){
        const video=page.video();
        await page.close();await video.saveAs(file('direct.webm'));await video.delete();
    }else await page.close();
    assert.deepEqual(errors,[]);
    const outcome=mode==='win'?'win':mode==='refund'?'refund':'loss';
    assert.equal(data.outcome,outcome);
    assert.equal(data.pot,outcome==='win'?18:outcome==='refund'?13:8);
    assert.equal(data.alive,false);
    if(outcome==='loss'&&mode!=='reduced'){
        assert.equal(data.nodes.length,1);
        assert.equal(data.ordinary,false);
        const i=badges.indexOf(mode==='single'?'♠':'♠♥');
        for(const tile of tornTicketFrames(i,badges))assert(data.frames.includes('magician-mark-'+tile));
    }else assert.equal(data.nodes.length,0);
    return {mode,...data};
}
async function main(){
    const server=servePreview({directory:process.env.THE_END_QA_WEB_DIR||path.join(root,'build/web-desktop'),port:0,label:'Wager retreat'});
    await once(server,'listening');
    const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        const args=process.argv.slice(2).filter(a=>a!=='--detail');
        const cases=args.length?args:['direct','single','miss','refund','win','reduced'];
        const results=[];
        for(const mode of cases)results.push(await verify(browser,'http://127.0.0.1:'+server.address().port,mode));
        fs.writeFileSync(file('audit-'+cases[0]+'.json'),JSON.stringify(results,null,2));
    }finally{await browser.close();server.close()}
}
module.exports={sample};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
