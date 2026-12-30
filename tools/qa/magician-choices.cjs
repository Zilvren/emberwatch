'use strict';
// Real native input only. Preceding cards are resolved through the game in the isolated fixture.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {once}=require('node:events');
const {chromium}=require('playwright');
const {serve,base}=require('./magician-choices-fixture.cjs');
const dest=path.join(base,'output/verification/magician-choice');
const mobile=process.argv.includes('--touch');
const withdraw=process.argv.includes('--cancel');
const evidence={checks:[],strokes:{},errors:[]};
const file=n=>path.join(dest,(withdraw?'withdraw-':'')+(mobile?'touch-':'')+n);
const pause=(page,ms=235)=>page.waitForTimeout(ms);
async function status(p) {
    return p.evaluate(()=>{
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        const h=d.hand,b=d.game.battle,s=b.suit,w=d.compass;
        const canvas=cc.game.canvas.getBoundingClientRect();
        const k=Math.min(canvas.width/1440,canvas.height/900);
        function at(n) {
            const p=n.worldPosition;
            return [canvas.x+canvas.width/2+(p.x-720)*k,canvas.y+canvas.height/2-(p.y-450)*k].map(Math.round);
        }
        const buttons=w.pickerButtons()||[];
        const targets=Object.fromEntries(buttons.filter(btn=>btn.interactable).map(btn=>[btn.node.name,at(btn.node)]));
        const hands=b.hand.map(row=>{
            const c=h.getCard(row.id);
            return {id:row.id,kind:row.kind,pos:c&&at(c.node),dim:c?.node.getComponent('cc.UIOpacity')?.opacity??255,
                current:c?.suitMark?.current,die:c?.dieSprite?.spriteFrame?.name,hover:c?.inspect().hovered,blocked:c?.blocked,
                dyeMotion:c?.inspect().dyeMotion};
        });
        const condition=s.choice?s.stack.at(-1):undefined;
        return {phase:d.game.phase,draw:b.draw.length,discard:b.discard.length,stamina:b.stamina,played:s.turn.played,
            turn:b.turn,hands,targets,dye:s.turn.dye,keep:s.turn.retained,mode:w.picker?.model.mode,
            face:s.face,lit:s.lit,rounds:s.rounds,ticket:s.ticket,choice:condition?.step,count:condition?.count,
            color:condition?.color,candidates:s.choice?.options.map(o=>o.id),
            fallback:!!w.dialog?.getChildByName('Dialog'),hint:w.dialog?.getComponentInChildren(cc.Label)?.string,
            overlay:!!w.dialog,locked:h.locked,review:!!window.dyeReview,alpha:d.scene.screens.battle.getChildByName('end-turn').getComponent('cc.UIOpacity')?.opacity};
    });
}
async function open(browser,origin,key){
    const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1440,height:900},
        reducedMotion:mobile?'reduce':'no-preference',hasTouch:mobile,isMobile:mobile});
    p.on('pageerror',e=>evidence.errors.push(e.stack));p.on('console',m=>{if(m.type()==='error')evidence.errors.push(m.text().slice(0,400))});
    p.on('response',r=>{if(r.status()>=400)evidence.errors.push(r.url())});
    const ready=async()=>{
        await p.waitForFunction(()=>window.__emberUI?.snapshot()?.phase==='battle'&&!__emberUI.snapshot().busy&&!__emberUI.snapshot().handMotion?.dealing,null,{timeout:42000});
        await pause(p,300);
    };
    await p.goto(origin+'/'+key+'.html?qa=1&save=on');await ready();
    // Observe the native render pass, never advance the effect clock or patch a card.
    await p.evaluate(()=>{
        const director=cc.director.getScene().getComponentInChildren('GameDirector');
        const trace=window.strokeTrace={};
        cc.director.on(cc.Director.EVENT_AFTER_DRAW,()=>{
            for (const card of director.hand.entries()) {
                const state=card.dyeEffect?.inspect();
                if (!state) continue;
                const id=card.cardId;
                const row=trace[id]??={before:[],after:[],wet:false,queued:false,onArrival:true,starts:0,last:-1};
                if (row.last<0||state.progress<row.last) row.starts++;
                row.last=state.progress;
                if (state.waiting) {
                    row.queued=true;
                    if (state.progress!==0 || card.illustrationMaterial.getProperty('dyeFlow')?.y) row.onArrival=false;
                } else if (director.hand.dealingIds.has(id)) row.onArrival=false;
                const mark=card.dieSprite.node.active?card.dieSprite.spriteFrame?.name.slice(-1):null;
                const phase=state.stamped?row.after:row.before;
                if(!phase.includes(mark))phase.push(mark);
                if(card.illustrationMaterial.getProperty('dyeFlow')?.y>.4)row.wet=true;
            }
        });
    });
    const read=()=>status(p);
    const shot=async label=>{
        const row=await read();assert(!row.review&&!row.fallback);assert.deepEqual(evidence.errors,[]);
        evidence.checks.push({label,...row});
        console.log(label,row.choice,row.color,row.count,Object.keys(row.targets),row.dye,row.keep);
        await p.screenshot({path:file(label+'.png')});return row;
    };
    const tap=async control=>{
        const before=await read();
        const coords=Array.isArray(control)?control:before.targets[control];
        assert(coords,'missing '+control);
        if(mobile)await p.touchscreen.tap(...coords);
        else{await p.mouse.click(...coords);await p.mouse.move(8,59)}
        await ready();
    };
    return {p,tap,shot,read,ready};
}
async function cancelPlay(browser,origin,key) {
    const {p,tap,shot,read,ready}=await open(browser,origin,key);
    const model=()=>p.evaluate(()=>__survivalGame.exportState());
    const initial=await model();
    const before=initial.pendingSuitPlay??initial;
    const original=await read();
    if (!initial.pendingSuitPlay) {
        const [x,y]=original.hands[0].pos;
        await p.mouse.move(x,y-12);await p.mouse.down();
        await p.mouse.move(...(key==='throw'?[1010,354]:[438,480]),{steps:14});
        await p.mouse.up();await p.mouse.move(8,59);
        await p.waitForFunction(()=>!!__survivalGame.battle?.suit.choice,null,{timeout:6500});
        await ready();
    }
    const entry=await shot(key+'-open');
    assert(entry.targets.Cancel);
    if (key==='throw'||key==='forward') {
        assert.equal(entry.mode,'forward');
        assert((await model()).battle.hp<before.battle.hp);
    }
    if(key==='two'||key==='double'||key==='start') {
        if(entry.mode==='dye')await tap('Suit-♥');
        if(key!=='start')await tap('HandTarget-3');
        const next=await shot(key+'-targets');
        assert.deepEqual(next.targets.Cancel,entry.targets.Cancel);
        if(key!=='start')assert.equal(next.dye[next.hands[3].id],'♥');
    }
    // Compare the hand actually drawn on each frame. A final screenshot cannot detect
    // five cards fanning out, then snapping sideways when the sixth is put back.
    await p.evaluate(()=>{
        const d=cc.director.getScene().getComponentInChildren('GameDirector'), hand=d.hand;
        const pending=d.game.exportState().pendingSuitPlay;
        const kept=hand.entries().filter(c=>pending.battle.hand.some(item=>item.id===c.cardId));
        const poses=[];
        const sample=()=>{
            const card=hand.getCard(pending.cardId);
            if(!card)return;
            const n=card.node;
            poses.push({x:n.position.x,y:n.position.y,scale:n.scale.x,
                kept:kept.every(c=>hand.getCard(c.cardId)===c),moving:d.compass.moving,
                count:hand.entries().length,beams:hand.inspectMotion().activeBeams});
        };
        cc.director.on(cc.Director.EVENT_AFTER_DRAW,sample);
        window.endReturnTrace=()=>{cc.director.off(cc.Director.EVENT_AFTER_DRAW,sample);return poses};
    });
    if(!mobile&&['start','quick','ink'].includes(key)){
        await p.keyboard.press('Escape');await ready();
    } else await tap('Cancel');
    const restored=await shot(key+'-undone');
    const trace=await p.evaluate(()=>window.endReturnTrace());
    assert(trace.length>0&&trace.every(row=>row.kept&&row.count===before.battle.hand.length&&!row.beams),key);
    if(!mobile){
        const first=trace[0],last=trace.at(-1);
        const stacked=['throw','forward','quick','newColor'].includes(key);
        if(stacked)assert(first.moving&&first.scale<last.scale,key+' returned outside the stack');
        else assert(first.y<0,key+' appeared at its final position');
        assert(trace.some(r=>r.y>first.y&&r.y<last.y),key+' skipped motion');
        assert(trace.slice(-2).every(r=>r.x===last.x&&r.y===last.y&&!r.moving),key+' unstable final pose');
    }
    const after=await model();
    assert.equal(after.pendingSuitPlay,undefined);
    assert.deepEqual(after.battle,before.battle);
    for(const field of ['health','randomState','nextId'])assert.equal(after[field],before[field]);
    assert(!restored.overlay&&!restored.locked&&!restored.choice);
    assert(restored.hands.every(row=>row.dim===255&&!row.dyeMotion));
    assert(restored.hands.every(row=>(row.die?.slice(-1)??null)===row.current));
    const stored=await p.evaluate(()=>JSON.parse(localStorage.getItem(localStorage.key(0))).state);
    assert.deepEqual(stored.battle,before.battle);
    assert(!stored.pendingSuitPlay);
    if (!mobile&&['throw','two'].includes(key)) {
        const guard=restored.hands.find(row=>row.kind==='suit_b2');
        const [x,y]=guard.pos;
        await p.mouse.move(x,y-10);await pause(p,275);
        assert((await read()).hands.find(row=>row.id===guard.id).hover);
        await p.mouse.down();await p.mouse.move(610,455,{steps:12});await p.mouse.up();
        await p.waitForFunction(()=>__survivalGame.battle.block>0,null,{timeout:6500});await ready();
        const done=await shot(key+'-guard');
        assert(!done.hands.some(row=>row.id===guard.id));
        assert(done.hands.some(row=>row.id===before.battle.hand[0].id));
        assert.equal(done.played,1);
    }
    await p.close();
}
async function run(browser,origin,key){
    const {p,tap,shot,read,ready}=await open(browser,origin,key);
    const start=await shot(key);
    assert.equal(start.phase,'battle');
    const handIds=s=>s.hands.map(c=>c.id);
    const settle=()=>p.waitForFunction(()=>{
        const h=cc.director.getScene().getComponentInChildren('GameDirector').hand;
        return h.entries().every(c=>!c.dyeEffect && !c.visualRoot.getChildByName('InkStroke') &&
            !c.visualRoot.getChildByName('ReturningDrop') && !c.illustrationMaterial?.getProperty('dyeFlow')?.y &&
            (!c.dieSprite || c.dieSprite.node.scale.x===1));
    },null,{timeout:5000});
    if(key==='back'||key==='backOne'){
        assert(start.targets.SkipBack);
        assert(!start.targets.PlaceWager && !start.targets.Cancel);
        assert.deepEqual(Object.keys(start.targets),key==='back'?['Suit-♠','Suit-♥','SkipBack']:['Suit-♣','SkipBack']);
        if(key==='backOne')await tap('SkipBack');else await tap('Suit-♥');
        const next=await shot(key+'-after');
        assert.deepEqual(next.ticket,start.ticket);assert.deepEqual(next.lit,start.lit);
        assert.equal(next.rounds,start.rounds);assert.equal(next.face,key==='backOne'?start.face:'♥');
        assert.equal(next.overlay,false);
        if(!mobile&&key==='back'){
            await p.reload();await ready();await p.keyboard.press('Escape');await ready();
            const skip=await read();assert(!skip.choice);assert.equal(skip.face,start.face);
        }
    } else if(key==='newColor'){
        assert.equal(start.mode,'dye');
        assert.deepEqual(Object.keys(start.targets),['Suit-♠','Suit-♦','Suit-♣','Suit-♥','Cancel']);
        await tap('Suit-♥');const next=await shot('choose-card');
        assert.deepEqual(next.targets.Cancel,start.targets.Cancel);
        assert.equal(next.color,'♥');assert.equal(next.count,1);
        assert.deepEqual(handIds(next),handIds(start));
        if(!mobile){
            await p.mouse.move(...next.targets['HandTarget-2']);await pause(p);const hover=await shot('hover');
            assert(hover.hands[2].hover);assert.equal(hover.hands.filter(c=>c.hover).length,1);
        }
        await tap('HandTarget-2');await settle();const done=await shot('dyed');
        assert.deepEqual(done.dye,{[start.hands[2].id]:'♥'});
        assert.equal(done.hands[2].die,'four_suit_die_♥');assert.equal(done.face,start.face);
        assert.equal(done.stamina,start.stamina);assert.equal(done.played,start.played+1);
        assert.deepEqual(handIds(done),handIds(start));assert(!done.locked&&!done.overlay);
    } else if(key==='ink'||key==='double'){
        assert.equal(start.count,2);
        await tap('HandTarget-3');const half=await shot(key+'-second');
        assert.equal(half.count,1);assert(!half.targets['HandTarget-3']);assert(half.hands[3].dim<200);
        assert.equal(half.hands[1].dim,255);
        await tap(half.hands[3].pos);assert.deepEqual((await read()).dye,half.dye);
        if(!mobile)await p.keyboard.press('4');
        assert.equal((await read()).count,1);
        await tap('HandTarget-1');const done=await shot(key+'-done');
        assert(!done.choice);assert.equal(done.hands[3].dim,255);
        assert.deepEqual(done.dye,{[start.hands[3].id]:start.color,[start.hands[1].id]:start.color});
    } else if(key==='drawn'){
        assert.equal(start.hands.length,6);
        assert(!start.choice&&!start.overlay);
        assert.deepEqual(start.dye,{[start.hands.at(-1).id]:start.face});
        assert(start.hands.every(c=>c.dim===255));
    } else if(key==='retain'||key==='crowded'){
        assert.equal(start.choice,'retain');assert.equal(start.hands.length,Object.keys(start.targets).length);
        const slot=key==='retain'?3:start.hands.length-1;
        await tap('HandTarget-'+slot);
        const next=await shot(key+'-after');
        assert.deepEqual(next.keep,[start.hands[slot].id]);assert(!next.choice);
        assert.equal(next.stamina,start.stamina);assert.equal(next.played,start.played+1);
        assert.deepEqual(handIds(next),handIds(start));
        if(key==='retain'&&!mobile){
            await p.mouse.click(1350,677);await p.mouse.move(10,60);
            await p.waitForFunction(()=>__survivalGame.battle?.turn===2,null,{timeout:14000});await ready();
            const following=await shot('retained-next-turn');
            assert(handIds(following).includes(next.keep[0]));
        }
    } else if(key==='last'||key==='backNone'){
        assert(!start.choice&&!start.overlay);
        if(key==='last')assert.deepEqual(start.keep,handIds(start));
    } else if(key==='return'||key==='same'){
        await p.keyboard.press('3');await ready();await settle();
        const after=await read();
        assert.equal(after.hands[2].die,'four_suit_die_♠');assert.deepEqual(after.dye,{});
    } else if(key==='flow'||key==='allInk'){
        await p.mouse.move(339,771);await p.mouse.down();
        await p.mouse.move(...(key==='flow'?[438,480]:[1010,354]),{steps:16});
        await p.mouse.up();await p.mouse.move(14,59);
        await p.waitForFunction(()=>Object.keys(__survivalGame.battle.suit.turn.dye).length>0,null,{timeout:9000});
        await ready();await settle();const done=await shot(key+'-done');
        const keys=Object.keys(done.dye).sort();
        assert.deepEqual(keys,(key==='flow'?handIds(done).slice(-1):handIds(start).slice(1)).sort());
        assert(!done.choice&&!done.overlay);
        assert(done.hands.filter(c=>keys.includes(c.id)).every(c=>c.die==='four_suit_die_'+start.face));
        assert.equal(done.face,start.face);
    } else if(key==='start'){
        assert(!start.choice);
        await p.mouse.move(339,771);await p.mouse.down();await p.mouse.move(438,480,{steps:15});await p.mouse.up();
        await p.mouse.move(50,82);await p.waitForFunction(()=>__survivalGame.battle.suit.choice?.options.length===4,null,{timeout:9000});await ready();
        const chosen=await shot('play-58');assert.equal(chosen.mode,'dye');
        await tap('Suit-♥');await tap('HandTarget-2');const done=await read();
        assert.equal(done.hands[2].current,'♥');assert.equal(done.played,1);
    }
    await settle();
    const trace=await p.evaluate(()=>window.strokeTrace??{});
    evidence.strokes[key]=trace;
    const count={newColor:1,ink:2,double:2,drawn:0,return:1,start:1,flow:1,allInk:5};
    assert.equal(Object.keys(trace).length,mobile?0:count[key]??0,key+' '+JSON.stringify(trace));
    const end=await read();
    for(const [id,step] of Object.entries(trace)){
        const from=start.hands.find(c=>c.id===id)?.current??null;
        const to=end.hands.find(c=>c.id===id)?.current;
        assert.equal(step.starts,1);
        assert(step.wet&&step.onArrival);
        if(key==='flow')assert(step.queued);
        if(key!=='flow')assert.deepEqual(step.before,[from]);
        assert.deepEqual(step.after,[to]);
    }
    await p.close();
}
(async()=>{
    const server=serve({out:file("fixtures")});await once(server,'listening');
    const b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try{
        const explicit=process.argv.slice(2).filter(k=>!k.startsWith('--'));
        const tasks=explicit.length?explicit:mobile?['newColor','backOne','double','retain']:['newColor','back','backOne','double','drawn','ink','retain','crowded','last','backNone','return','start','same','flow','allInk'];
        const undoTasks=explicit.length?explicit:mobile?['forward','newColor','double']:['throw','forward','quick','two','start','newColor','ink'];
        for(const key of withdraw?undoTasks:tasks)await (withdraw?cancelPlay:run)(b,'http://127.0.0.1:'+server.address().port,key);
        assert.deepEqual(evidence.errors,[]);evidence.ok=true;
    }finally{
        fs.writeFileSync(file('steps.json'),JSON.stringify(evidence,null,2));
        await b.close();server.close();
    }
})().catch(e=>{console.error(e);process.exitCode=1});
