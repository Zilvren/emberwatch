const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const code = (name) => load(resolve(__dirname, '../assets/game', name + '.ts'));
const { SurvivalGame } = code('core/SurvivalGame');
const { Random } = code('core/Random');
const { SuitRuntime } = code('core/systems/suits/SuitRuntime');
const { planVitalHits, HERO } = code('presentation/effects/VitalTimeline');
const { arrangeStatuses, statusPose, statusShift, statusExit } = code(
    'presentation/effects/StatusMotion'
);
const { status: timing, vitals } = require('../assets/config/presentation/motion.json');
test('chip income falls vertically across the meter and settles to the printed stack', () => {
    const {chipGainPose,chipDuration,queueChips}=code('presentation/effects/StatusMotion');
    const {magician,vitals:layout}=require('../assets/config/presentation/battle-hud.json');
    const at=(age,count=2,first=false)=>chipGainPose(age,queueChips(undefined,0,count,count,first,timing),timing);
    assert.equal(at(-1),undefined);
    assert.equal(at(.1,0),undefined);
    assert.equal(at(Infinity),undefined);
    const start=at(.001,1,true);
    assert(start.drops[0].y>layout.statusOffset);
    assert(start.opacity<255);
    const landing=at(timing.chipFall,1);
    assert.equal(landing.drops[0].y,3.88);
    const time=timing.chipGap+.05;
    assert.equal(at(time,1).drops.length,1);
    assert.equal(at(time,2).drops.length,2);
    assert.equal(at(time,40).drops.length,2);
    assert(at(time).drops[0].y < at(time).drops[1].y);
    assert.equal(at(time).drops[0].x,at(time).drops[1].x);
    const centers=Array.from({length:21},(_,i)=>at(timing.chipFall*(i+1)/21,1).drops[0]);
    for(let i=1;i<centers.length;i++){
        assert.equal(centers[i].x,centers[0].x);
        assert(centers[i].y<centers[i-1].y);
        assert(centers[i].opacity>0);
    }
    const press=at(timing.chipFall+.04,1);
    assert(press.scaleY<1&&press.digit>1);
    assert.equal(at(chipDuration(2,timing)),undefined);
    assert(chipDuration(8,timing)>chipDuration(2,timing));
    assert(magician.badges.includes('chips'));
});

test('a chip receipt follows the amount across row changes and never replays on a restored hand',()=>{
    const {queueChips}=code('presentation/effects/StatusMotion');
    const chips={icon:'chips',amount:8};
    const rows=arrangeStatuses([], [chips], -50,48,1,timing);
    const gain=queueChips(undefined,1,2,8,false,timing);
    rows[0].income=gain;
    const moved=arrangeStatuses(rows,[{icon:'weak',amount:1},chips],-50,48,1.1,timing,
        false,[{x:-50,y:-20},{x:-50,y:-56}]);
    assert.equal(moved[1].at,1);
    assert.equal(moved[1].income,gain);
    assert.equal(moved[0].income,undefined);
    assert.equal(arrangeStatuses(moved,[chips],-50,48,1.2,timing,true)[0].income,undefined);
    assert.equal(arrangeStatuses(moved,[{...chips,amount:0}],-50,48,1.2,timing)[0].income,undefined);
});

test('one fall per earned chip, with a separate decelerating value ending on the last impact',()=>{
    const {queueChips,chipGainPose,chipReadout,chipDuration}=code('presentation/effects/StatusMotion');
    const gain=queueChips(undefined,0,8,14,false,timing);
    const times=[];
    let shown=6;
    for(let ms=0;ms<=Math.ceil(gain.lastLanding*1000);ms++){
        const seconds=ms/1000,next=chipReadout(gain,seconds,timing);
        if(next!==shown){assert.equal(next,shown+1);times.push(ms);shown=next;}
        const fast=chipGainPose(seconds,gain,timing);
        const linear=chipGainPose(seconds,gain,{...timing,chipCountEase:0});
        assert.deepEqual(fast,linear);
    }
    assert.equal(times.length,8);
    assert.equal(chipReadout(gain,gain.lastLanding,timing),14);
    const gaps=times.map((t,i)=>t-(times[i-1]??0));
    assert(gaps.every((n,i)=>!i||n>=gaps[i-1]-1));
    assert(gaps[0]<gaps.at(-1));
    for(let i=0;i<8;i++){
        const p=chipGainPose(i*timing.chipGap+.008,gain,timing);
        assert(p.drops.some(d=>d.y>timing.chipHeight));
    }
    assert.equal(chipGainPose(chipDuration(8,timing)+.001,gain,timing),undefined);
    const large=queueChips(undefined,0,50000,50006,false,timing);
    assert(large.batches.length===1&&large.lastLanding>gain.lastLanding);
    assert(chipGainPose(2000,large,timing).drops.length<6);
});

test('successive receipts keep flights in progress and carry forward only the remaining count',()=>{
    const {queueChips,chipGainPose,chipReadout}=code('presentation/effects/StatusMotion');
    const a=queueChips(undefined,1,8,14,false,timing);
    const b=queueChips(a,1.3,2,16,false,timing);
    assert.equal(chipReadout(a,1.3,timing),chipReadout(b,1.3,timing));
    assert.deepEqual(chipGainPose(1.3,a,timing),chipGainPose(1.3,b,timing));
    assert.equal(a.batches[0].count,8);
    assert.equal(b.batches[0].count,10);
    assert(Math.abs(b.lastLanding-a.lastLanding-2*timing.chipGap)<1e-9);
    const c=queueChips(b,b.lastLanding-.04,1,17,false,timing);
    assert.equal(c.batches.length,2);
    assert.equal(chipReadout(c,c.lastLanding,timing),17);
});

test('the status readout ignores wagers and refunds but keeps independent same-turn income',()=>{
    const {earnedChips}=code('presentation/ui/BattleVitalModel');
    const meter=(amount,ticketId,settlement)=>({effects:amount===undefined?[]:[{icon:'chips',amount}],ticketId,settlement});
    assert.equal(earnedChips(undefined,meter(6)),0);
    assert.equal(earnedChips(meter(),meter(1)),1);
    assert.equal(earnedChips(meter(6),meter(8)),2);
    assert.equal(earnedChips(meter(8),meter(8)),0);
    assert.equal(earnedChips(meter(8),meter(0,9)),0);
    assert.equal(earnedChips(meter(0,9),meter(16,undefined,{id:9,returned:16})),0);
    assert.equal(earnedChips(meter(0,9),meter(8,undefined,{id:9,returned:8})),0);
    assert.equal(earnedChips(meter(0,9),meter(12,undefined,{id:9,returned:8})),4);
    assert.equal(earnedChips(meter(10),meter(12,undefined,{id:9,returned:8})),2);
});
test('all single and paired stakes have distinct halves, and only the number fades before the split',()=>{
    const {tornTicketFrames,wagerTearPose}=code('presentation/effects/StatusMotion');
    const {badges}=require('../assets/config/presentation/battle-hud.json').magician;
    const frames=new Set();
    for(const [index,key] of badges.entries()){
        if(key==='chips')continue;
        for(const id of tornTicketFrames(index,badges)){
            assert(id>=24+badges.length && id<24+badges.length*3-2);
            frames.add(id);
        }
    }
    assert.equal(frames.size,20);
    const start=wagerTearPose(0,timing), tear=wagerTearPose(timing.tearDuration*.5,timing);
    assert.equal(start.whole.alpha,1);
    assert.equal(start.digit.alpha,1);
    assert.equal(tear.whole,undefined);
    assert.equal(tear.digit.alpha,0);
    assert(tear.top.x<0 && tear.bottom.x>0 && tear.top.y>tear.bottom.y);
    const end=wagerTearPose(timing.tearDuration,timing);
    assert.equal(end.top.alpha+end.bottom.alpha,0);
});
const shield = (amount) => ({ icon: 'vulnerable', amount });
const sword = { icon: 'weak', amount: 1 };
const place = (rows, effects, now, snap = false) =>
    arrangeStatuses(rows, effects, -67, 48, now, timing, snap);

function encounter(profession = 'magician') {
    const game = new SurvivalGame(17);
    assert(game.start('standard', undefined, profession).ok);
    assert(game.startPreviewEncounter('s04', 's05').ok);
    let count = 0;
    return {
        game,
        cast(kind, slot = 0) {
            const id = 'status-' + ++count;
            game.battle.hand.push({ kind, id, temporary: true });
            const result = game.play(id, slot);
            assert.equal(result.ok, true, result.message);
            return planVitalHits(game.lastCombatEvents, vitals);
        },
    };
}

test('an inserted weak moves the existing shield without replaying its acquisition', () => {
    const gained = place([], [shield(2)], 0);
    const up = place(gained, [shield(4)], 1);
    assert.equal(gained[0].amount, 2);
    assert.equal(up[0].change, 'stack');
    const moved = place(up, [sword, shield(4)], 2);
    assert.equal(moved[1].at, 1);
    assert.equal(moved[0].change, 'gain');
    assert.equal(moved[1].x + statusShift(moved[1], 2, timing), up[0].x);
    const t = 2 + timing.slide * 0.5;
    const current = moved[1].x + statusShift(moved[1], t, timing);
    const back = place(moved, [shield(3)], t);
    assert.equal(back[0].change, 'decay');
    assert.equal(back[0].x + statusShift(back[0], t, timing), current);
    assert.equal(statusShift(back[0], t + 1, timing), 0);
    assert.equal(place(back, [shield(3)], t + 0.02)[0].at, t);
});
test('restoring status or reducing motion skips entries, trigger echoes and shifting', () => {
    const rows = place([], [shield(2)], 0);
    rows[0].usedAt = 0.05;
    const fresh = place(rows, [sword, shield(4)], 0.07, true);
    for (const row of fresh) {
        assert.equal(row.at, -Infinity);
        assert.equal(row.usedAt, -Infinity);
        assert.equal(statusShift(row, 0.07, timing), 0);
        assert.deepEqual(statusPose(row.icon, row.change, Infinity, Infinity, timing), {
            scale: 1,
            digit: 1,
            lift: 0,
            bump: 0,
            angle: 0,
            split: 0,
            nudge: 0,
            opacity: 255,
        });
    }
    assert.deepEqual(place(fresh, [], 2), []);
});
test('B entrance and stack curves stay independent of C gestures at 30, 60 and 120 Hz', () => {
    const alt = { ...timing, triggerScale: 0.05, triggerRise: 0, angle: 0, split: 0 };
    for (const fps of [30, 60, 120])
        for (let n = 0; n <= fps; n++) {
            for (const change of ['gain', 'stack', 'decay']) {
                const p = statusPose('weak', change, n / fps, Infinity, timing);
                assert.equal(p.angle, 0);
                assert.equal(p.split, 0);
                assert.deepEqual(p, statusPose('weak', change, n / fps, Infinity, alt));
            }
        }
    const use = (icon, progress) =>
        statusPose(icon, 'gain', Infinity, timing.trigger * progress, timing);
    assert.equal(use('vulnerable', 0.22).split, timing.split);
    assert(use('weak', 0.22).angle < 0);
    assert(use('strength', 0.4).lift > 0);
    assert.equal(use('weak', 1).angle, 0);
    assert.equal(use('vulnerable', 1).split, 0);
    assert.equal(statusExit(timing.exit, timing).opacity, 0);
});
test('破局 applies vulnerability between hits and each weakened attacker owns only its own gesture', () => {
    const { game, cast } = encounter();
    const attacks = cast('suit_06');
    assert.equal(attacks[0].uses, undefined);
    assert.deepEqual(attacks[1].uses, [{ slot: 0, icon: 'vulnerable' }]);
    cast('suit_65');
    assert(game.endTurn().ok);
    const responses = planVitalHits(game.lastCombatEvents, vitals);
    assert.deepEqual(
        responses.map((r) => r.uses),
        [[{ slot: 0, icon: 'weak' }], [{ slot: 1, icon: 'weak' }]]
    );
    assert.equal(game.battle.weak, 0);
    assert.equal(game.battle.vulnerable, 0);
    const snapshot = game.exportState();
    const restored = SurvivalGame.fromState(snapshot);
    assert.deepEqual(restored.exportState(), snapshot);
    assert.deepEqual(restored.lastCombatEvents, []);
});
test('a strength attack triggers the player, while power damage bypasses attack modifiers', () => {
    const { cast, game: warrior } = encounter('warrior');
    const { suit_b1, whetstone_1, whetstone_2 } = warrior.content.cards;
    cast('whetstone_1');
    cast('whetstone_2');
    const strength = whetstone_1.effect.amount + whetstone_2.effect.amount;
    assert.equal(warrior.strength, strength);
    const [hit] = cast('suit_b1');
    assert.equal(hit.loss, suit_b1.effect.amount + strength);
    assert.deepEqual(hit.uses, [{ slot: HERO, icon: 'strength' }]);
    const { game } = encounter();
    game.battle.vulnerable = 2;
    game.battle.suit.playerWeak = 1;
    const events = [];
    const runtime = new SuitRuntime(game.battle, new Random(9), {
        strength: 2,
        emit: (e) => events.push(e),
    });
    runtime.damage(0, 4, 'suit_06', 'power');
    assert.equal(events[0].amount, 4);
    assert.equal(planVitalHits(events, vitals)[0].uses, undefined);
});
