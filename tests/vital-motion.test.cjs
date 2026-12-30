const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const game = (file) => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
const { SurvivalGame } = game('core/SurvivalGame');
const { createPreviousState } = game('core/state/EncounterState');
const { VitalTimeline, HERO, planVitalHits, hitSpacing, vitalFrame, shieldShards } = game(
    'presentation/effects/VitalTimeline'
);
const { handFaceOptions } = game('presentation/cards/SuitCardContext');
const { numberFrame, numberPose } = game('presentation/effects/DamageNumberMotion');
const { numbers } = require('../assets/config/presentation/motion.json');
const { vitals: settings } = require('../assets/config/presentation/motion.json');
function start(job, first = 's04', other = 's05') {
    const run = new SurvivalGame(17);
    assert.ok(run.start('standard', undefined, job).ok);
    assert.ok(run.startPreviewEncounter(first, other || undefined).ok);
    return run;
}
function cast(run, kind, slot = 0) {
    const b = run.battle;
    const id = 'slash-' + ++run.nextId;
    b.hand.push({ id, kind: 'suit_' + kind, temporary: true });
    const r = run.play(id, slot);
    assert.equal(r.ok, true, r.message);
}
test('each 破局 step follows real remaining HP, never guesses from the card or total', () => {
    // The current snail starts with eight armor. One real strike leaves two for 破局.
    const run = start('magician', 's01', null);
    const initial = run.battle.hp;
    assert.equal(run.battle.armor, 8);
    cast(run, 'b1');
    assert.equal(run.battle.hp, initial);
    assert.equal(run.battle.armor, 2);
    cast(run, '06');
    const snapshot = run.exportState();
    const marks = planVitalHits(run.lastCombatEvents, settings);
    assert.deepEqual(
        marks.map((x) => [x.slot, x.hp, x.guard, x.loss, x.absorbed, x.at]),
        [
            [0, initial - 4, 0, 4, 2, 0],
            [0, initial - 10, 0, 6, 0, settings.hitGap],
        ]
    );
    assert.equal(run.battle.vulnerable, 1);
    assert.deepEqual(run.exportState(), snapshot);
    const restored = SurvivalGame.fromState(snapshot);
    assert.equal(restored.battle.hp, initial - 10);
    assert.equal(restored.lastCombatEvents.length, 0);
});
test('B shows both contact numbers, keeps the follow-up clear, and does not consume another slot', () => {
    const first = { slot: 0, index: 0, count: 2, loss: 4, absorbed: 2, guard: 0 };
    const one = numberPose(first, [], numbers);
    const two = numberPose({ ...first, index: 1, loss: 6, absorbed: 0 }, [one.lane], numbers);
    const next = { ...first, count: 1, absorbed: 0 };
    const follow = numberPose(next, [one.lane, two.lane], numbers);
    assert.deepEqual([one.lane, two.lane, follow.lane], [0, 1, 2]);
    assert.deepEqual([one.color, two.color], ['vitalBreak', 'vitalHit']);
    assert.deepEqual([one.size, two.size, follow.size], [numbers.number, numbers.finisher, numbers.number]);
    assert.equal(follow.y, numbers.thirdY);
    assert.equal(numberPose(next, [1, 0, 2], numbers).lane, 1);
    assert.equal(numberPose({ ...next, slot: 1 }, [], numbers).x, numbers.normalX);
    assert.equal(numberFrame(one, settings.hitGap, numbers).opacity, 255);
});
test('B uses draft settings, preserves fully blocked hits and stays still under reduced motion', () => {
    const cfg = { ...numbers, number: numbers.number + 1, rise: numbers.rise + 7 };
    const hit = { slot: HERO, index: 1, count: 2, loss: 1, absorbed: 2, guard: 0 };
    const pose = numberPose(hit, [], cfg);
    assert.equal(pose.y, cfg.heroY);
    assert.equal(pose.size, cfg.number);
    const stop = numberPose({ ...hit, loss: 0 }, [], cfg);
    assert.equal(stop.color, 'vitalGuard');
    assert.equal(stop.size, cfg.guard);
    assert.equal(numberFrame(pose, cfg.inTime, cfg).scale, 1 + cfg.pop);
    assert.equal(numberFrame(pose, cfg.settle, cfg).scale, 1);
    for (const fps of [30, 60, 120]) {
        let last = 255;
        for (let i = 0; i <= Math.ceil(cfg.life * fps); i++) {
            const frame = numberFrame(pose, i / fps, cfg, true);
            assert.deepEqual([frame.x, frame.y, frame.scale], [pose.x, pose.y, 1]);
            assert(frame.opacity <= last);
            last = frame.opacity;
        }
        assert.equal(last, 0);
    }
    assert.equal(numberFrame(pose, cfg.life, cfg).y, cfg.heroY + cfg.rise);
});
test('both templates distinguish current armor from legacy on-target shell reduction', () => {
    for (const [job, kind, base] of [['magician', 'suit_b1', 6], ['warrior', 'lab_throw_stone', 5]]) {
        const run = start(job, 's01', null);
        const card = run.battle.hand.find((c) => c.kind === kind);
        assert(card);
        const amount = (slot) => {
            const ctx = handFaceOptions(run, card, slot);
            return ctx.suit?.preview?.damage ?? ctx.damage;
        };
        assert.deepEqual([amount(), amount(0), amount(), amount(5)], [base, base, base, base], job);
        run.battle.encounter = createPreviousState('s01');
        run.battle.armor = 0;
        assert.deepEqual([amount(), amount(0), amount(), amount(5)], [base, base - 2, base, base], job);
    }
});
test('actual guard consumption survives multi-hit intake in both combat paths', () => {
    for (const job of ['magician', 'warrior']) {
        const run = start(job, 's07', null);
        run.endTurn();
        // The second action now hits twice for five. Leave two guard after hit one.
        run.battle.block = 7;
        const old = run.health;
        run.endTurn();
        const strikes = planVitalHits(run.lastCombatEvents, settings);
        assert.deepEqual(
            strikes.map((h) => [h.slot, h.guard, h.loss, h.hp, h.absorbed]),
            [
                [HERO, 2, 0, old, 5],
                [HERO, 0, 3, old - 3, 2],
            ],
            job
        );
        assert.equal(run.health, old - 3);
    }
});
test('area contacts share a start, chains fit their cap and can drain on a new input', () => {
    const attacks = Array.from({ length: 8 }, (_, i) => ({
        type: 'damage-enemy',
        enemySlot: 0,
        amount: 1,
        remainingHp: 20 - i,
    }));
    attacks.push({ type: 'damage-enemy', enemySlot: 1, amount: 5, remainingHp: 23 });
    const list = planVitalHits(attacks, settings);
    assert.equal(list[0].at, 0);
    assert.equal(list[1].at, 0);
    assert.equal(list.at(-1).at, settings.comboLimit);
    const queue = new VitalTimeline(),
        seen = [];
    let done = 0;
    queue.start(
        list,
        (m) => seen.push(m.slot),
        () => done++
    );
    assert.deepEqual(seen, [0, 1]);
    queue.advance(hitSpacing(8, settings));
    assert.equal(seen.length, 3);
    queue.finish();
    queue.advance(1);
    assert.equal(seen.length, list.length);
    assert.equal(done, 1);
    queue.start(
        list,
        () => {},
        () => done++,
        true
    );
    assert.equal(done, 2);
    queue.start(
        list,
        () => {},
        () => done++
    );
    queue.clear();
    queue.advance(1);
    assert.equal(done, 2);
});
test('the bright edge contracts without growing back and fragments expire across frame rates', () => {
    for (const fps of [24, 30, 60, 120]) {
        let old = 17;
        for (let i = 0; i <= fps; i++) {
            const a = vitalFrame(17, 7, i / fps, true, settings);
            assert(a.edge >= 7 && a.edge <= old && a.flash >= 0 && a.flash <= 1);
            old = a.edge;
        }
        assert.equal(old, 7);
    }
    assert.equal(vitalFrame(17, 7, 0, false, settings).edge, 17);
    assert.equal(vitalFrame(17, 7, 1, true, settings).recoil, 0);
    assert(shieldShards(0.01, settings).length > 1);
    assert.deepEqual(shieldShards(settings.shatterTime, settings), []);
});
test('enemy self-recoil during its attack stays marked as in-attack so it never cancels attack completion', () => {
    const burn = require('../assets/config/gameplay/suit-traits.json').traits.s15.burn;
    for (const job of ['magician', 'warrior']) {
        const run = start(job, 's15', null);
        const startHp = run.battle.hp;
        assert.equal(run.endTurn().ok, true);
        const hits = planVitalHits(run.lastCombatEvents, settings);
        const recoil = hits.find((h) => h.slot === 0);
        assert.ok(recoil, job + ' missing recoil hit');
        assert.equal(recoil.counter, true, job + ' recoil must not interrupt actor attack');
        assert.equal(recoil.loss, burn, job);
        assert.equal(recoil.hp, startHp - burn, job);
        assert.equal(recoil.guard, 0, job);

        const lethal = start(job, 's15', null);
        lethal.battle.hp = burn;
        assert.equal(lethal.endTurn().ok, true);
        assert.equal(lethal.phase, 'rewards', job);
        const killHits = planVitalHits(lethal.lastCombatEvents, settings);
        const fatalRecoil = killHits.find((h) => h.slot === 0);
        assert.ok(fatalRecoil, job + ' missing lethal recoil hit');
        assert.equal(fatalRecoil.counter, true, job);
        assert.equal(fatalRecoil.hp, 0, job);
        assert.equal(fatalRecoil.loss, burn, job);
    }
});
