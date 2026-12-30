const { test } = require('node:test');
const assert = require('node:assert/strict'),
    path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const source = (file) => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
const { GameSession } = source('application/GameSession');
const { SurvivalGame } = source('core/SurvivalGame');
const { FourSuitSaves } = source('infrastructure/FourSuitSaves');
const { pileLayout, defeatCardPose } = source('presentation/effects/DefeatMotion');
const settings = require('../assets/config/presentation/motion.json').defeat;
const { expeditionPainting } = source('presentation/IllustrationCatalog');
const { cardGridLayout } = source('presentation/cards/CardGridLayout');
test('Collection layout keeps copies distinct across rows and allows scrolling to the last print', () => {
    for (const width of [590, 946, 1144, 1240])
        for (const count of [1, 2, 5, 6, 10, 30, 42]) {
            const grid = cardGridLayout(count, width, 570, 5, true);
            const positions = new Set();
            for (let i = 0; i < count; i++) {
                assert(Math.abs(grid.x(i)) + grid.cardWidth / 2 < width / 2);
                assert(-grid.y(i) + (grid.cardWidth * 340) / 448 < Math.max(570, grid.length));
                positions.add([grid.x(i), grid.y(i)].join(','));
            }
            assert.equal(positions.size, count);
            const finalCaption = -grid.y(count - 1) + grid.cardWidth * (340 / 448 + 0.17);
            assert(finalCaption <= Math.max(570, grid.length));
        }
});
function lost(kept, lost, profession = 'magician') {
    const s = new GameSession(2);
    const g = s.game;
    assert.ok(g.start('standard', undefined, profession).ok);
    const choices = Object.keys(g.content.cards).filter(
        (k) =>
            g.content.cards[k].weight === 1 &&
            g.content.cards[k].role === 'supply' &&
            k !== 'supply_1'
    );
    for (let i = 0; i < kept + lost; i++) {
        assert.ok(g.inventoryRules.acceptReward(choices[i % choices.length], i % 2 === 0).ok);
        if (i < kept) assert.ok(g.moveSupply(g.cards.at(-1).id, 'overflow').ok);
    }
    const m = g.extractionMap,
        node = 'b0-n7',
        e = m.map.edges.find((e) => e.from === node || e.to === node);
    m.currentNodeId = e.from === node ? e.to : e.from;
    m.revealedSectors = m.map.sectors.map((s) => s.id);
    assert.ok(g.enterNode(node).ok);
    const location = expeditionPainting(g);
    const zones = g.supplySlots;
    for (let i = 0; i < 40 && g.battle; i++) assert.ok(g.endTurn().ok);
    assert.equal(g.phase, 'failure');
    assert.equal(expeditionPainting(g), location);
    assert.deepEqual(
        g.defeatLoot.kept.map((v) => v.kind),
        zones.overflow.filter(Boolean).map((v) => v.kind)
    );
    assert.deepEqual(
        g.defeatLoot.lost.map((v) => v.kind),
        zones.base.filter(Boolean).map((v) => v.kind)
    );
    for (const [side, slots] of [['kept', zones.overflow], ['lost', zones.base]]) {
        assert.deepEqual(g.defeatLoot[side].map(v => v.foil), slots.filter(Boolean).map(v => v.foil));
    }
    return g;
}
test('The summary stacks from three, preserves each physical card, and handles either empty side', () => {
    for (const [kept, missing] of [
        [0, 0],
        [0, 3],
        [3, 0],
        [1, 2],
        [10, 30],
    ]) {
        const g = lost(kept, missing);
        for (const [key, count] of [
            ['kept', kept],
            ['lost', missing],
        ]) {
            const layout = pileLayout(key, count, !!(kept && missing));
            assert.equal(layout.stacked, count > 2);
            assert.equal(layout.faces, Math.min(count, 4));
            assert.equal(g.defeatLoot[key].length, count);
            if (!kept || !missing) assert.equal(layout.x, 0);
            for (let i = 0; i < layout.faces; i++) {
                const pose = defeatCardPose(layout, i, 10, 0, settings);
                assert.equal(pose.alpha, 1);
                assert.equal(pose.dim, key === 'lost' ? 1 - settings.lostOpacity : 0);
            }
        }
        assert.equal(g.cards.length, 0);
        assert.equal(
            Object.values(g.storedSupplies ?? {}).reduce((s, n) => s + n, 0),
            kept
        );
    }
});
test('Defeat data survives an actual save/reload; returning to camp consumes only the receipt', () => {
    for (const job of ['magician', 'warrior']) {
        const g = lost(10, 30, job),
            store = new Map(),
            saves = new FourSuitSaves({
                getItem: (k) => store.get(k) ?? null,
                setItem: (k, v) => store.set(k, v),
            });
        saves.save(g.exportState());
        assert.equal(saves.warning, '');
        const next = new GameSession(undefined, saves);
        assert(next.restored);
        assert.deepEqual(next.view.defeatLoot, g.defeatLoot);
        assert.equal(next.view.profession, job);
        assert(next.execute({ type: 'retry' }).ok);
        assert.equal(next.view.phase, 'shelter');
        assert.equal(next.view.defeatLoot, undefined);
        assert.deepEqual(next.view.storedSupplies, g.storedSupplies);
        assert.equal(next.view.day, g.day);
        assert(!next.execute({ type: 'retry' }).ok);
        assert.equal(new GameSession(undefined, saves).view.defeatLoot, undefined);
    }
});
test('Existing v6 defeats load with no receipt. Reject invalid card roles, weights or impossible counts', () => {
    const state = lost(1, 2).exportState();
    const legacy = structuredClone(state);
    delete legacy.defeatLoot;
    assert.equal(SurvivalGame.fromState(legacy).phase, 'failure');
    for (const mutate of [
        (r) => (r.lost[0].kind = 'suit_b1'),
        (r) => (r.kept[0].packedWeight = 11),
        (r) => (r.kept[0].foil = 'yes'),
        (r) => (r.location.x = NaN),
        (r) => (r.lost = Array(31).fill(r.lost[0])),
    ]) {
        const bad = structuredClone(state);
        mutate(bad.defeatLoot);
        assert.throws(() => SurvivalGame.fromState(bad));
    }
});
