const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const game = (file) => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
const { StrikeSequence, drawStrike, strikeSize } = game('presentation/effects/StrikeMotion');
const { isActiveAttackStrike, planVitalHits } = game('presentation/effects/VitalTimeline');
const { SurvivalGame } = game('core/SurvivalGame');
const { suitCard } = game('core/content/SuitCards');
const { strike, vitals } = require('../assets/config/presentation/motion.json');

function sample(t, size = 200) {
    const parts = {};
    drawStrike(t, size, strike, (name, alpha, front, back, r) => {
        assert(alpha > 0 && alpha <= 1 && r > 0 && front > back);
        parts[name] = { front, back, r, alpha };
    });
    return parts;
}
test('01B reaches full length before the tail moves; the bright core crosses a thin, centered blade', () => {
    const a = sample(0),
        b = sample(strike.reach),
        c = sample((strike.life + strike.tailStart) * 0.5);
    assert.equal(b.strikeIvory.front, -b.strikeIvory.back);
    assert.equal(b.strikeIvory.r * 2, strike.width);
    assert.equal(b.strikeIvory.front * 2, strike.span * 200);
    assert(a.strikeIvory.front < b.strikeIvory.front);
    assert.equal(a.strikeIvory.back, b.strikeIvory.back);
    assert(c.strikeIvory.back > b.strikeIvory.back);
    assert(c.strikeIvory.r < b.strikeIvory.r);
    assert(a.strikeCore.front < b.strikeCore.front);
    for (const fps of [30, 60, 120]) {
        let visible = 0;
        for (let i = 0; i <= Math.ceil(strike.life * fps); i++) {
            const frame = sample(i / fps);
            if (frame.strikeIvory) visible++;
        }
        assert(visible > 2);
    }
    assert.deepEqual(sample(-1), {});
    assert.deepEqual(sample(strike.life), {});
    assert.deepEqual(sample(Infinity), {});
});
test('20,000 strikes stay in the impact disk, change axis and move relative to both previous contacts', () => {
    for (const order of [[0], [0, 1], [0, 0, 1, 1, 1, 0], [0, 1, 0]]) {
        const seq = new StrikeSequence(),
            history = new Map();
        const sides = new Set();
        let previous;
        for (let i = 0; i < 5000; i++) {
            const target = order[i % order.length],
                p = seq.next(target, strike);
            assert(Math.hypot(p.x, p.y) <= strike.centerRadius + 1e-10);
            for (const other of [previous, history.get(target)]) {
                if (!other) continue;
                assert(Math.abs(Math.sin(((p.angle - other.angle) * Math.PI) / 180)) > 0.19);
                assert(Math.hypot(p.x - other.x, p.y - other.y) >= strike.centerRadius * 0.55);
            }
            const rad = (p.angle * Math.PI) / 180;
            sides.add([Math.sign(Math.cos(rad)), Math.sign(Math.sin(rad))].join());
            previous = p;
            history.set(target, p);
        }
        assert.equal(sides.size, 4);
    }
});
test('workshop radii scale with the target, including small and large limits; no forced reset after leaving combat', () => {
    assert.equal(strikeSize(25, 48, strike), strike.minSize);
    assert.equal(strikeSize(760, 842, strike), strike.maxSize);
    assert.equal(strikeSize(180, 180, strike), 180);
    for (const centerRadius of [0.02, 0.12]) {
        const s = new StrikeSequence(),
            c = { ...strike, centerRadius, angleRange: 8 };
        const last = new Map();
        let previous;
        for (let i = 0; i < 1000; i++) {
            const slot = i % 2,
                p = s.next(slot, c);
            for (const old of [previous, last.get(slot)]) {
                if (!old) continue;
                assert(Math.hypot(p.x - old.x, p.y - old.y) > 0.1 * centerRadius);
                assert(Math.abs(Math.sin(((p.angle - old.angle) * Math.PI) / 180)) > 0.02);
            }
            assert(Math.hypot(p.x, p.y) <= centerRadius + 1e-10);
            previous = p;
            last.set(slot, p);
            if (i % 71 === 0) {
                s.leaveBattle();
                last.clear();
            }
        }
    }
});
test('active attack cards trigger strike flash on both professions while passive, blocked, counter and incoming hits do not', () => {
    for (const [job, kinds] of [
        ['warrior', ['lab_throw_stone', 'lab_blood_erosion', 'slash', 'fist_left_hook', 'suit_b1', 'suit_b1_plus']],
        ['magician', ['suit_b1', 'suit_b1_plus', 'suit_b3', 'suit_55']],
    ]) {
        for (const [index, kind] of kinds.entries()) {
            const g = new SurvivalGame(17);
            assert(g.start('standard', undefined, job).ok);
            assert(g.startPreviewEncounter('s04', 's05').ok);
            const slot = index % 2;
            const id = 'slash-' + ++g.nextId;
            g.battle.hand.push({ id, kind, temporary: true });
            g.battle.stamina = Math.max(g.battle.stamina, 5);
            assert(g.play(id, slot).ok, job + ' failed to play ' + kind);
            const state = g.exportState();
            const hits = planVitalHits(g.lastCombatEvents, vitals);
            const hit = hits.find((h) => !h.counter && h.slot === slot);
            assert.ok(hit, job + ' ' + kind + ' produced a hit');
            assert.equal(hit.sourceCardKind, kind, job + ' ' + kind);
            assert(hit.loss > 0, job + ' ' + kind + ' caused hp loss');
            assert.equal(isActiveAttackStrike(hit, g.content.cards), true, job + ' ' + kind + ' should trigger strike');
            assert.deepEqual(g.exportState(), state);
        }
    }
    const g = new SurvivalGame(17);
    assert(g.start('standard', undefined, 'magician').ok);
    const cards = g.content.cards;
    // Joker played as attack triggers; passive power damage, warrior shock, blocked, counter and incoming do not.
    const mixed = planVitalHits(
        [
            {
                type: 'damage-enemy',
                enemySlot: 0,
                remainingHp: 12,
                amount: 6,
                sourceCardKind: 'suit_35',
            },
            {
                type: 'damage-enemy',
                enemySlot: 0,
                remainingHp: 9,
                amount: 3,
                sourceCardKind: 'suit_14',
                passive: true,
            },
            {
                type: 'damage-enemy',
                enemySlot: 0,
                remainingHp: 6,
                amount: 3,
                sourceCardKind: 'shock',
                passive: true,
            },
            {
                type: 'damage-enemy',
                enemySlot: 0,
                remainingHp: 6,
                amount: 0,
                armorBlocked: 5,
                sourceCardKind: 'lab_throw_stone',
            },
            {
                type: 'counter-damage',
                enemySlot: 0,
                remainingHp: 3,
                amount: 3,
                fromFist: false,
            },
            {
                type: 'enemy-attack',
                enemySlot: 0,
                strikes: [{ health: 44, block: 0, loss: 6, absorbed: 0 }],
            },
        ],
        vitals
    );
    const triggers = mixed.filter((h) => isActiveAttackStrike(h, cards));
    assert.deepEqual(
        triggers.map((h) => h.sourceCardKind),
        ['suit_35']
    );
    assert.equal(mixed.filter((h) => h.sourceCardKind === 'suit_14').length, 0);
    assert.equal(mixed.filter((h) => h.sourceCardKind === 'shock').length, 0);
});
