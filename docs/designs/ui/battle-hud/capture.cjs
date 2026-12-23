if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Run after npm run build:web. The regular game never loads this review.
const path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const {once}=require('node:events');
const {servePreview}=require('../../../../tools/serve-preview.cjs');
const out=__dirname, delay=ms=>new Promise(r=>setTimeout(r,ms));
const assert=require('node:assert/strict');
async function boot(){
 const server=servePreview({directory:'build/web-desktop',port:0,label:'HUD'});
 let browser;
 try {
 await once(server,'listening');
 browser=await chromium.launch({channel:'chrome'});
 const errors=[];
 async function frame(damaged){
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,230))});
 const ready=()=>page.waitForFunction(()=>{const s=globalThis.__emberUI?.snapshot();return s?.ready&&s.phase==='battle'&&!s.busy&&!s.handMotion?.dealing;},null,{timeout:26000});
 const state=()=>page.evaluate(()=>__survivalGame.exportState().battle);
 const play=async (id,slot)=>{
    const face=()=>page.evaluate(id=>{
      const d=cc.director.getScene().getComponentInChildren('GameDirector');
      const t=d.hand.getCard(id).titleLabel.node.worldPosition;
      return {x:t.x,y:900-t.y}
    },id);
    const p=await face();await page.mouse.move(p.x,p.y);await delay(250);
    const q=await face();await page.mouse.click(q.x,q.y-20);await ready();await delay(80);
    const rect=await page.evaluate(i=>{const r=cc.director.getScene().getComponentInChildren('GameDirector').renderer.enemyTargetBox(i);return {x:r.center.x,y:900-r.center.y}},slot);
    await page.mouse.click(rect.x,rect.y);await page.mouse.move(2,3);await delay(650);await ready();
 };

 await page.goto('http://127.0.0.1:'+server.address().port+'/?seed=17&save=off&preview=encounter&enemy=s01&partner=s02');
 await ready();await delay(260);
 if(damaged){
    const start=await state();
    const card=start.hand.find(c=>c.kind.startsWith('suit_b1'));
    await play(card.id,1);
    const after=await state();
    assert.ok(after.companions[0].hp<start.companions[0].hp);
    await delay(400);
 }
 await page.evaluate(()=>cc.game.pause());
 await page.addScriptTag({path:path.resolve(out,'metal.js')});
 for(const [n,key] of ['00','04A','04B','04C','recommended'].entries()){
    if(n){
        const info=await page.evaluate(n=>applyStudy(n),key==='recommended'?key:n);
        console.log(damaged,key,info);
        assert.equal(info.amount,damaged?2:3);
    }
    const data=await page.evaluate(()=>{cc.director.tick(0);return document.getElementById('GameCanvas').toDataURL('image/png').split(',')[1]});
    fs.writeFileSync(path.join(out,key+(damaged?'-spent':'')+'.png'),Buffer.from(data,'base64'));
 }
 await page.close();
 }
 await Promise.all([frame(false),frame(true)]);
 assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close()}
}
boot().catch(e=>{console.error(e);process.exitCode=1});
