if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Isolated 1440x900 review. Run from repo root after npm run build:web.
// Only move the existing display nodes on a paused frame. No save or gameplay changes.
const path = require('node:path');
const fs = require('node:fs');
const {once} = require('node:events');
const {chromium} = require('playwright');
const {servePreview} = require('../../../../tools/serve-preview.cjs');

function review({pair, roll}) {
    const director = cc.director.getScene().getComponentInChildren('GameDirector');
    const renderer = director.renderer;
    const battle = renderer.shoulder;
    battle.light.apply(battle.backdrop, 'room');
    const room = battle.backdrop.customMaterial;
    const depth = room.getProperty('wallDepth');
    if (Math.abs(depth.x-.74)>.001 || Math.abs(depth.y-.34)>.001)
        throw Error('EF3 surface settings missing');
    const actors = renderer.opponents;
    if (actors.length !== (pair ? 2 : 1)) throw Error('Unexpected battle formation');
    const views = actors.map((actor,i) => {
        const ctrl = renderer.battleLayout.enemyControls[i];
        return {actor:actor.node, hp:ctrl.vitals, attack:ctrl.intent.node};
    });
    const stages = {
        '00': null,
        '03A': pair ? [[946,516],[1258,480]] : [[1031,581]],
        '03B': pair ? [[946,537],[1258,464]] : [[1031,548]],
        '03C': pair ? [[946,539],[1258,465]] : [[1031,568]],
    };
    const draw = () => {
        cc.director.tick(0);
        return document.getElementById('GameCanvas').toDataURL('image/png').split(',')[1];
    };
    const output = {};
    const screen = n => [n.worldPosition.x, 900 - n.worldPosition.y];
    const move = (node,x,y) => node.setWorldPosition(x,900-y,node.worldPosition.z);
    const poses = views.map(({actor,hp,attack})=>({body:screen(actor),hp:screen(hp),attack:screen(attack)}));
    for (const [id, positions] of Object.entries(stages)) {
        if (positions) views.forEach(({actor,hp,attack},i)=>{
            const [x,y] = positions[i], old = poses[i];
            move(actor,x,y);
            const top = y + old.attack[1] - old.body[1];
            if (id==='03C') {
                move(hp,x-39,top);
                move(attack,x+91,top);
            } else {
                move(attack,x,top);
                if (id==='03A' && !pair) move(hp,old.hp[0],old.hp[1]);
                else move(hp,x,y+55);
            }
        });
        output[id] = draw();
    }
    if (roll && !renderer.presentingDie) throw Error('Missing center die');
    return output;
}

async function run(page,base,pair){
    await require('../battle-slate-fusion/wall-reference.cjs')(page);
    const ready = turn=>page.waitForFunction(n=>{
        const ui=window.__emberUI?.snapshot();
        return ui?.ready && __survivalGame.battle?.turn===n && !ui.busy && !ui.handMotion?.dealing;
    },turn);
    await page.goto(base+'/?seed=1&save=off&preview=encounter&enemy=s01'+(pair?'&partner=s02':''));
    await ready(1);
    const hit=await page.evaluate(()=>__emberUI.snapshot().hits.find(h=>h.enabled&&h.id==='end-turn'));
    if(pair) await page.evaluate(()=>cc.game.pause());
    await page.mouse.click(hit.x+hit.width/2,hit.y+hit.height/2);
    await page.mouse.move(700,595);
    if(pair){
        await page.evaluate(()=>{
            const r=cc.director.getScene().getComponentInChildren('GameDirector').renderer;
            for(let n=0;n<260;n++){
                cc.director.tick(.02);
                if (r.presentingDie && r.dieRoll.elapsed>=.38) return;
            }
            throw Error('Roll not reached');
        });
        const shots = await page.evaluate(review, {pair,roll:true});
        save(shots,'roll');
        // Start a fresh encounter so the comparison hasn't moved any resting anchors.
        await page.reload();
        await ready(1);
        await page.mouse.click(hit.x+hit.width/2,hit.y+hit.height/2);
        await page.mouse.move(700,595);
    }
    await ready(2);
    await page.evaluate(()=>cc.game.pause());
    save(await page.evaluate(review,{pair,roll:false}),pair?'pair':'single');
}
function save(shots,phase) {
    for (const [key,bytes] of Object.entries(shots))
        fs.writeFileSync(path.join(__dirname,key+'-'+phase+'.png'),Buffer.from(bytes,'base64'));
    console.log(phase,Object.keys(shots));
}
async function capture(){
    const server=servePreview({directory:'build/web-desktop',port:0,label:'Battle layout'});
    let browser;
    try{
        await once(server,'listening');
        const base='http://127.0.0.1:'+server.address().port;
        browser=await chromium.launch({channel:'chrome'});
        const errors=[];
        await Promise.all([false,true].map(async pair=>{
            const page=await browser.newPage({viewport:{width:1440,height:900}});
            page.on('pageerror',e=>errors.push(String(e)));
            page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
            await run(page,base,pair);
        }));
        if(errors.length)throw Error(errors.slice(0,3).join('\n'));
    }finally{
        await browser?.close();
        server.close();
    }
}
capture().catch(e=>{console.error(e);process.exitCode=1});
