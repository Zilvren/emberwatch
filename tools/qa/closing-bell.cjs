const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{once}=require('node:events');
const {chromium}=require('playwright'),{servePreview}=require('../serve-preview.cjs');
const {clickDie}=require('./battle-die-region.cjs');
const load=require('../load-ts.cjs').createGameLoader();
const get=n=>load(path.resolve(__dirname,'../../assets/game',n+'.ts'));
const {GameSession}=get('application/GameSession'),{FourSuitSaves}=get('infrastructure/FourSuitSaves');
const output=path.resolve(__dirname,'../../output/verification/closing-bell/native');
fs.mkdirSync(output,{recursive:true});
const file=n=>path.join(output,n);
function fixture(){
 const g=new GameSession(17).game;
 assert(g.start('standard',undefined,'magician').ok);
 g.cards[0].kind='suit_36';
 assert(g.startPreviewEncounter('e01').ok);
 const b=g.battle,all=[...b.hand,...b.draw];
 b.hand=['suit_36','suit_b4'].map(kind=>all.splice(all.findIndex(c=>c.kind===kind),1)[0]).concat(all.splice(0,4));
 b.draw=all;
 b.suit.face='♦';b.suit.lit=['♠','♦','♣'];
 const db=new Map(),storage=new FourSuitSaves({getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)});
 storage.save(g.exportState());assert.equal(storage.warning,'');assert(storage.load().state);return [...db];
}
async function main(){
 const server=servePreview({directory:process.env.THE_END_QA_WEB_DIR||'build/web-desktop',port:0,label:'Seal QA'});await once(server,'listening');
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const size={width:1440,height:900},capture=process.argv.includes('--capture');
 try{
 const p=await browser.newPage({viewport:size,...(capture?{recordVideo:{dir:output,size}}:{})});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(items=>items.forEach(([k,v])=>localStorage.setItem(k,v)),fixture());
 await p.goto('http://127.0.0.1:'+server.address().port+'/?qa=1&save=on');
 const ready=()=>p.waitForFunction(()=>window.__emberUI?.snapshot()?.phase==='battle'&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion.dealing,null,{timeout:32000});
 await ready();await p.waitForTimeout(370);
 const snapshot=()=>p.evaluate(()=>{
    const d=cc.director.getScene().getComponentInChildren('GameDirector'),g=d.game,b=g.battle,m=d.renderer.battleLayout.magician;
    const card=b.hand.find(c=>c.kind==='suit_36');
    return {face:b.suit.face,number:b.suit.lit.length,turn:b.turn,stamina:b.stamina,block:b.block,health:g.health,prevent:b.suit.preventHits,extra:b.suit.nextExtra,choice:!!b.suit.choice,
       active:card?d.hand.getCard(card.id).inspect().conditionState:null,open:m.open,whole:m.faces.filter(f=>f.base.node.activeInHierarchy).map(f=>f.light.spriteFrame.name.startsWith('magician-glow-'))};
 });
 const shot=name=>p.screenshot({path:file(name+'.png')});
 const play=async kind=>{
    await p.evaluate(kind=>{const d=cc.director.getScene().getComponentInChildren('GameDirector');d.playCard(d.game.battle.hand.find(c=>c.kind===kind).id,0)},kind);
    await p.waitForFunction(kind=>!__survivalGame.battle.hand.some(c=>c.kind===kind),kind,{timeout:9000});
    await ready();
 };
 const three=await snapshot();console.log('three',three);
 assert.equal(three.active,'unmet');assert.equal(three.number,3);assert.deepEqual(three.whole,[false]);
 await shot('three');
 await play('suit_b4');await p.waitForTimeout(580);
 const four=await snapshot();console.log('four',four);
 assert.equal(four.number,4);assert.equal(four.active,'ready');assert.deepEqual(four.whole,[true]);
 await shot('four');
 await clickDie(p);await p.waitForTimeout(1250);
 assert.deepEqual((await snapshot()).whole,[true,true,true,true]);await shot('all-open');
 await p.waitForTimeout(610);await play('suit_36');await p.waitForTimeout(390);
 const guard=await snapshot();console.log('guard',guard);
 assert.equal(guard.block,8);assert.equal(guard.stamina,four.stamina-1);assert.equal(guard.number,4);
 assert.equal(guard.prevent,1);assert.equal(guard.extra,0);assert.equal(guard.active,null);await shot('protected');
 await p.mouse.click(1354,678);await p.mouse.move(2,3);
 await p.waitForFunction(()=>__survivalGame.battle.turn===2,null,{timeout:14000});await ready();
 await p.waitForFunction(()=>!cc.director.getScene().getComponentInChildren('GameDirector').renderer.battleLayout.magician.nextView);
 await p.waitForTimeout(450);const next=await snapshot();console.log('next',next);
 assert.equal(next.choice,false);assert.equal(next.prevent,0);assert.equal(next.open,false);assert.equal(next.health,three.health);assert.equal(next.number,1);assert.deepEqual(next.whole,[false]);assert.deepEqual(errors,[]);
 await shot('next');fs.writeFileSync(file('steps.json'),JSON.stringify({three,four,guard,next},null,2));
 const video=p.video();await p.close();if(video)await video.saveAs(file('battle.webm'));
 }finally{await browser.close();server.close()}
}
module.exports={fixture};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
