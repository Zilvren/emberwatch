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
    const { cast } = encounter('warrior');
    cast('whetstone_1');
    cast('whetstone_2');
    const [hit] = cast('suit_b1');
    assert.equal(hit.loss, 8);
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
