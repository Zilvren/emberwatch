const { test } = require('node:test');
const assert = require('node:assert/strict'),
    path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const game = (n) => load(path.resolve(__dirname, '../assets/game/' + n + '.ts'));
const { SurvivalGame } = game('core/SurvivalGame');
const { suitCard } = game('core/content/SuitCards');
const { planVitalHits } = game('presentation/effects/VitalTimeline');
const { seriesBlade, seriesPart, seriesSpacing, strikesPerEvent } = game(
    'presentation/effects/StrikeSeries'
);
const { drawBlade } = game('presentation/effects/BreakthroughMotion');
const {
    strike,
    vitals,
    breakthrough: tempo,
} = require('../assets/config/presentation/motion.json');

function encounter(job = 'magician', enemy = 'b07', other) {
    const g = new SurvivalGame(17);
    assert(g.start('standard', undefined, job).ok);
    assert(g.startPreviewEncounter(enemy, other).ok);
    function plan(events) {
        return planVitalHits(events, vitals, {
            matches: (k) => suitCard(k)?.code === '06',
            gap: tempo.gap,
            seriesGap: tempo.seriesGap,
            strokes: (k) => strikesPerEvent(suitCard(k)?.type, g.content.cards[k]?.effect),
        });
    }
    function cast(kind) {
        const id = 'slash-' + ++g.nextId;
        g.battle.hand.push({ kind, id, temporary: true });
        const r = g.play(id, 0);
        assert(r.ok, r.message);
        const before = g.exportState();
        const result = plan(g.lastCombatEvents);
        assert.deepEqual(g.exportState(), before);
        return result;
    }
    return { g, plan, cast };
}

test('Every actual blow in a variable attack gets one edge, with a bounded and even cadence', () => {
    for (const x of [3, 4, 5, 8, 12, 26]) {
        const { g, cast } = encounter();
        g.battle.suit.rounds = x - 3;
        const hits = cast('suit_17'),
            step = seriesSpacing(x, tempo, vitals.comboLimit);
        assert.equal(hits.length, x);
        assert(hits.at(-1).at <= vitals.comboLimit + 1e-6);
        for (const [i, hit] of hits.entries()) {
            assert.deepEqual(hit.series, { index: i, count: x, gap: step, grouped: false });
            assert(Math.abs(hit.at - i * step) < 1e-8);
            assert.equal(hit.loss, 6);
        }
        assert.equal(g.battle.hp, 158 - 6 * x);
    }
});

test('All blade cores, including the closing pair, enter and retreat at the same speed', () => {
    for (const count of [3, 5, 8, 12, 26]) {
        const gap = seriesSpacing(count, tempo, vitals.comboLimit);
        const shapes = Array.from({ length: count }, (_, index) =>
            seriesBlade(strike, tempo, seriesPart(index, count), {
                index,
                count,
                gap,
                grouped: false,
            })
        );
        for (const k of ['reach', 'tailStart', 'glint', 'life'])
            assert.equal(new Set(shapes.map((b) => b.cut[k])).size, 1);
        assert(shapes.at(-1).cut.width > shapes[0].cut.width);
        for (const b of shapes) {
            assert(b.cut.reach < gap);
            for (const f of [0.3, 0.6, 0.88]) {
                const edge = (blade) => {
                    let p;
                    drawBlade(
                        blade.cut.life * f,
                        200,
                        blade,
                        (key, alpha, lead, tail, r) => {
                            if (key === 'strikeEdge')
                                p = [lead, tail].map((v) =>
                                    Math.round((1000 * v) / blade.cut.span)
                                );
                        },
                        gap
                    );
                    return p;
                };
                assert.deepEqual(edge(b), edge(shapes[0]));
            }
            assert(!drawBlade(1, 200, b, () => {}, gap));
        }
    }
});

test('Warrior multi-hit damage keeps a single settlement and exactly the declared number of cuts', () => {
    for (const [id, count] of [
        ['fist_one_two', 2],
        ['fist_triple', 3],
        ['fist_straight_four', 2],
    ]) {
        const { cast, g } = encounter('warrior');
        const before = g.battle.hp;
        const hits = cast(id);
        assert.equal(hits.length, 1);
        assert(hits[0].series.grouped);
        assert.equal(hits[0].series.count, count);
        assert.equal(hits[0].loss, before - g.battle.hp);
    }
});
test('Area attacks land together. Unrelated cards are not combined into a series', () => {
    const { cast, plan } = encounter('magician', 's04', 's05'),
        hits = cast('suit_02');
    assert.deepEqual(
        hits.map((h) => [h.slot, h.series.count, h.at]),
        [
            [0, 1, 0],
            [1, 1, 0],
        ]
    );
    const hit = (kind) => ({
        type: 'damage-enemy',
        enemySlot: 0,
        sourceCardKind: kind,
        amount: 4,
        remainingHp: 16,
    });
    const list = plan([hit('suit_b1'), hit('suit_55'), hit('suit_06'), hit('suit_06')]);
    assert.deepEqual(
        list.map((h) => h.series?.count),
        [1, 1, undefined, undefined]
    );
    assert.deepEqual(
        list.map((h) => h.doubleCut),
        [undefined, undefined, 'opening', 'heavy']
    );
});
test('A lethal hit stops a series, and fully blocked or passive loss cannot spawn a slash', () => {
    const { cast, g, plan } = encounter();
    g.battle.hp = 9;
    g.battle.suit.rounds = 8;
    const hits = cast('suit_17');
    assert.equal(hits.length, 2);
    assert.equal(hits.at(-1).series.count, 2);
    const attack = {
        type: 'damage-enemy',
        enemySlot: 0,
        sourceCardKind: 'suit_10',
        amount: 5,
        remainingHp: 20,
    };
    for (const evt of [
        { ...attack, passive: true },
        { ...attack, amount: 0, armorBlocked: 5 },
        { ...attack, type: 'counter-damage' },
        { ...attack, type: 'enemy-recoil' },
    ]) {
        const [h] = plan([evt]);
        assert.equal(h.series, undefined);
        assert.equal(h.doubleCut, undefined);
    }
    assert.equal(plan([attack])[0].series.count, 1);
    assert.equal(strikesPerEvent('joker'), 1);
    assert.equal(strikesPerEvent('power'), 0);
    assert.equal(strikesPerEvent(undefined, { type: 'damage', hits: 4 }), 4);
});
