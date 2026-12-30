const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const game = (n) => load(path.resolve(__dirname, '../assets/game/' + n + '.ts'));
const { SurvivalGame } = game('core/SurvivalGame');
const { suitCard } = game('core/content/SuitCards');
const { planVitalHits } = game('presentation/effects/VitalTimeline');
const { StrikeSequence, drawStrike } = game('presentation/effects/StrikeMotion');
const { doublePath, bladeProfile, drawBlade } = game('presentation/effects/BreakthroughMotion');
const {
    vitals,
    strike,
    breakthrough: combo,
} = require('../assets/config/presentation/motion.json');
const pair = { matches: (kind) => suitCard(kind)?.code === '06', gap: combo.gap };
const plan = (events) => planVitalHits(events, vitals, pair);

test('破局 and its upgrade keep the same two damage events and vulnerability at contact two', () => {
    for (const kind of ['suit_06', 'suit_06_plus']) {
        const g = new SurvivalGame(17);
        assert(g.start('standard', undefined, 'magician').ok);
        assert(g.startPreviewEncounter('s04', 's05').ok);
        const id = 'slash-' + ++g.nextId;
        g.battle.hand.push({ kind, id, temporary: true });
        assert(g.play(id, 1).ok);
        const state = g.exportState(),
            events = structuredClone(g.lastCombatEvents);
        const [first, last] = plan(g.lastCombatEvents);
        assert.deepEqual([first.doubleCut, last.doubleCut], ['opening', 'heavy']);
        assert.deepEqual([first.at, last.at], [0, combo.gap]);
        assert.equal(first.slot, 1);
        assert.equal(last.slot, 1);
        assert.deepEqual([first.loss, last.loss], [kind === 'suit_06' ? 6 : 9, 6]);
        assert.equal(first.uses, undefined);
        assert.deepEqual(last.uses, [{ slot: 1, icon: 'vulnerable' }]);
        assert.deepEqual(g.lastCombatEvents, events);
        assert.deepEqual(g.exportState(), state);
    }
});
test('Do not invent a second contact or pair across sources or targets', () => {
    const hit = (slot, kind = 'suit_06', amount = 6) => ({
        type: 'damage-enemy',
        sourceCardKind: kind,
        enemySlot: slot,
        remainingHp: 10,
        amount,
    });
    assert.deepEqual(
        plan([{ ...hit(0), remainingHp: 0 }]).map((h) => h.doubleCut),
        ['light']
    );
    const hits = plan([hit(0), hit(1), hit(0), hit(1)]);
    assert.deepEqual(
        hits.map((h) => [h.slot, h.at, h.doubleCut]),
        [
            [0, 0, 'opening'],
            [1, 0, 'opening'],
            [0, combo.gap, 'heavy'],
            [1, combo.gap, 'heavy'],
        ]
    );
    assert.deepEqual(
        plan([hit(0), hit(0, 'suit_b1')]).map((h) => h.doubleCut),
        ['light', undefined]
    );
    assert.deepEqual(
        plan([hit(0), hit(0), hit(0), hit(0)]).map((h) => h.doubleCut),
        ['opening', 'heavy', 'opening', 'heavy']
    );
    assert.deepEqual(
        plan([hit(0, undefined, 0), hit(0)]).map((h) => h.doubleCut),
        ['light', 'heavy']
    );
    assert.deepEqual(
        plan([hit(0), hit(0, undefined, 0)]).map((h) => h.doubleCut),
        ['light', 'heavy']
    );
    assert.deepEqual(
        plan([hit(0, 'suit_b1'), hit(0, 'suit_b1')]).map((h) => h.at),
        [0, vitals.hitGap]
    );
});
function sample(blade, t, followAt) {
    let segment;
    const active = drawBlade(
        t,
        200,
        blade,
        (tone, alpha, front, rear, r) => {
            assert(alpha >= 0 && alpha <= 1 && front > rear && r > 0);
            if (tone === 'strikeIvory') segment = { front, rear, r };
        },
        followAt
    );
    return active ? segment : undefined;
}
test('An ordinary strike is pixel-compatible. The heavy contact outlasts the opening and both release', () => {
    const light = bladeProfile(strike, combo, 'opening'),
        heavy = bladeProfile(strike, combo, 'heavy');
    const normal = bladeProfile(strike, combo);
    const first = sample(light, light.cut.reach),
        last = sample(heavy, heavy.cut.reach);
    assert(last.r > first.r);
    assert(heavy.cut.reach > light.cut.reach);
    assert(!sample(light, combo.gap + combo.crossing * 2.5, combo.gap));
    assert(!sample(light, Infinity, combo.gap));
    assert(!sample(heavy, heavy.cut.life));
    assert(!sample(light, 3));
    for (let i = 0; i < 30; i++) {
        const a = [],
            b = [];
        drawStrike(i / 120, 200, strike, (...v) => a.push(v));
        drawBlade(i / 120, 200, normal, (...v) => b.push(v));
        assert.deepEqual(a, b);
    }
});
test('Both moving edges intersect briefly in the target disk across 6,000 pairs and three frame rates', () => {
    const seq = new StrikeSequence();
    for (const fps of [30, 60, 120]) {
        const follow = Math.ceil(combo.gap * fps - 1e-6) / fps;
        for (let i = 0; i < 2000; i++) {
            const [a, b] = ['opening', 'heavy'].map((part) => {
                const p = seq.next(i % 2, strike, (point) => doublePath(point, part)),
                    rad = (p.angle * Math.PI) / 180;
                assert(Math.hypot(p.x, p.y) <= strike.centerRadius + 1e-8);
                return {
                    ...p,
                    u: Math.cos(rad),
                    v: Math.sin(rad),
                    style: bladeProfile(strike, combo, part),
                };
            });
            const dx = (b.x - a.x) * 200,
                dy = (b.y - a.y) * 200,
                det = a.u * b.v - a.v * b.u;
            assert(Math.abs(det) > 0.5);
            const contains = (piece, t) =>
                piece && piece.r > 0.5 && piece.rear < t && piece.front > t;
            let crossing = 0;
            for (let j = 0; j / fps < combo.crossing * 2.25; j++) {
                const at = j / fps;
                if (
                    contains(sample(a.style, at + follow, follow), (dx * b.v - dy * b.u) / det) &&
                    contains(sample(b.style, at), (dx * a.v - dy * a.u) / det)
                )
                    crossing++;
            }
            assert(crossing > 0 && crossing / fps < combo.crossing * 2.25);
        }
    }
});
