const { test } = require('node:test');
const assert = require('node:assert/strict'),
    path = require('node:path');
const { decide } = require('../tools/balance/four-suit.cjs');
const load = require('../tools/load-ts.cjs').createGameLoader();
const source = (key) => load(path.resolve(__dirname, '../assets/game', key + '.ts'));
const { GameSession } = source('application/GameSession');
const { FourSuitSaves } = source('infrastructure/FourSuitSaves');
const { UiActionRouter } = source('presentation/ui/UiActionRouter');
const { initialUiState } = source('presentation/ui/UiState');
const { isVictory, victoryOffers } = source('presentation/cards/VictoryModel');
const { victoryLayout, cardPose, advanceHighlight, lootRow, lootLayout, lootPose, lootFocus } =
    source('presentation/effects/VictoryMotion');
const settings = require('../assets/config/presentation/motion.json').victory;
test('Loot separators frame both offers or recenter the remaining one without moving the hit region', () => {
    const two = lootLayout(2, settings),
        one = lootLayout(1, settings);
    assert.deepEqual(two.rows, [settings.listGap / 2, -settings.listGap / 2]);
    assert.deepEqual(one.rows, [0]);
    assert.ok(two.rules[1].alpha < two.rules[0].alpha);
    for (const layout of [two, one]) {
        assert.equal(layout.rules.length, layout.rows.length + 1);
        layout.rows.forEach((y, i) => {
            assert.ok(layout.rules[i].y > y + lootRow.height / 2);
            assert.ok(layout.rules[i + 1].y < y - lootRow.height / 2);
        });
        assert.ok(layout.proceedY + 28 < layout.rules.at(-1).y);
    }
    assert.ok(one.proceedY > two.proceedY);
    assert.deepEqual(lootPose(1, settings), lootPose(10, settings));
    const hover = lootFocus(0, true, Infinity, settings);
    assert.equal(hover.iconScale, settings.listIconZoom);
    assert.ok(hover.arrowX > lootRow.arrowX);
    assert.deepEqual(
        lootFocus(hover.mix, false, Infinity, settings),
        lootFocus(0, false, 0, settings)
    );
});
function play(session) {
    const ui = initialUiState(),
        g = session.game,
        acts = [];
    const router = new UiActionRouter(session, ui, {
        act(command) {
            acts.push(command);
            const r = session.execute(command);
            assert.ok(r.ok, r.message);
        },
        refresh() {},
        sound() {},
    });
    return {
        ui,
        g,
        acts,
        click: (id) => router.handle({ id, payload: '' }),
        offers: () => victoryOffers(g).map((o) => o.kind),
    };
}
function won() {
    const session = new GameSession(2),
        g = session.game;
    assert.ok(session.execute({ type: 'start', tier: 'standard' }).ok);
    const m = g.extractionMap,
        node = 'b0-n7',
        edge = m.map.edges.find((e) => e.from === node || e.to === node);
    m.currentNodeId = edge.from === node ? edge.to : edge.from;
    m.revealedSectors = m.map.sectors.map((s) => s.id);
    m.exploredNodeIds = [...new Set([m.map.startNodeId, m.currentNodeId])];
    assert.ok(g.enterNode(node).ok);
    for (let i = 0; g.phase === 'battle' && i < 80; i++) {
        const [action, ...args] = decide(g, 'balanced');
        const r = g[action](...args);
        assert.ok(r.ok, r.message);
    }
    assert.ok(isVictory(g));
    return play(session);
}
function restore(g) {
    const store = new Map(),
        saves = new FourSuitSaves({
            getItem: (k) => store.get(k) ?? null,
            setItem: (k, v) => store.set(k, v),
        });
    saves.save(g.exportState());
    assert.equal(saves.warning, '');
    const session = new GameSession(undefined, saves);
    assert.ok(session.restored);
    return play(session);
}
test('Only combat offers enter the list, with no claim on open, collapse, inspect or back', () => {
    const { g, click, ui, acts, offers } = won();
    const before = g.exportState();
    assert.deepEqual(offers(), ['battle', 'supply']);
    const chest = g.extractionMap.map.nodes.find((n) => n.role === 'chest');
    assert.equal(isVictory({ ...before, rewards: { ...before.rewards, source: chest.id } }), false);
    for (const id of ['reward-select-1', 'discover-confirm', 'rewards-done']) click(id);
    assert.equal(ui.rewardSelection, -1);
    click('victory-battle');
    click('reward-select-1');
    click('victory-hide');
    click('discover-confirm');
    click('rewards-done');
    click('bag');
    assert.equal(ui.bagFilter, 'all');
    click('modal-close');
    click('victory-resume');
    assert.equal(ui.rewardSelection, 1);
    click('victory-back');
    assert.equal(ui.rewardPicker, false);
    assert.equal(acts.length, 0);
    assert.deepEqual(g.exportState(), before);
    click('victory-supply');
    assert.equal(ui.rewardSelection, -1);
    assert.deepEqual(g.rewards.cards, before.rewards.nextCards);
    assert.equal(g.rewards.cards.length, require('../assets/config/gameplay/rewards.json').supplyChoices.battle);
});
for (const kind of ['battle', 'supply'])
    test('Either order can be saved, resumed and claimed once: ' + kind, () => {
        const run = won(),
            deck = run.g.usableCards.length,
            base = run.g.supplySlots.base.filter(Boolean).length,
            supplies = run.g.supplies;
        const other = kind === 'battle' ? 'supply' : 'battle';
        run.click('victory-' + kind);
        const first = restore(run.g);
        assert.equal(first.ui.rewardPicker, false);
        assert.ok(isVictory(first.g));
        first.click('victory-' + kind);
        first.click('reward-select-0');
        first.click('discover-confirm');
        first.click('discover-confirm');
        assert.equal(first.ui.rewardPicker, false);
        assert.deepEqual(first.offers(), [other]);
        assert.equal(first.g.supplies, supplies);
        const end = restore(first.g);
        assert.deepEqual(end.offers(), [other]);
        end.click('victory-' + other);
        end.click('reward-select-0');
        end.click('discover-confirm');
        assert.equal(end.g.phase, 'map');
        assert.equal(end.g.usableCards.length, deck + 1);
        assert.equal(end.g.supplySlots.base.filter(Boolean).length, base + 1);
        assert.equal(end.g.supplies, supplies);
        assert.equal(end.g.rewards, null);
    });
test('Continue or skip stores all remaining drops on this map node without a modal or reroll', () => {
    const { buildParchmentMapView } = source('presentation/map/ExtractionMapViewModel');
    for (const skip of [false, true]) {
        let run = won();
        if (skip) run.click('victory-supply');
        const r = structuredClone(run.g.rewards),
            supplies = run.g.supplies,
            deck = run.g.cards.length;
        run.click(skip ? 'rewards-done' : 'victory-continue');
        assert.equal(run.ui.overlay, null);
        assert.equal(run.g.phase, 'map');
        assert.deepEqual(run.g.extractionMap.deferredRewards, r);
        assert.equal(run.g.enterNode('invalid-destination').ok, false);
        run = restore(run.g);
        const current = (readonly) =>
            buildParchmentMapView(run.g, '', 1440, 900, readonly).nodes.find((n) => n.current);
        assert.equal(current(true).actionId, '');
        assert.equal(current(false).actionId, 'enter-' + r.source);
        for (let i = 0; i < 2; i++) {
            run.click(current(false).actionId);
            assert.equal(run.g.phase, 'rewards');
            assert.deepEqual(run.g.rewards, r);
            assert.equal(run.g.extractionMap.deferredRewards, undefined);
            assert.equal(run.g.supplies, supplies);
            assert.equal(run.g.cards.length, deck);
            assert.equal(run.g.extractionMap.battlesCompleted, 1);
            run = restore(run.g);
            run.click('victory-continue');
        }
        run.click('enter-' + r.source);
        run.click('victory-battle');
        run.click('reward-select-0');
        run.click('discover-confirm');
        run.click('victory-continue');
        run = restore(run.g);
        run.click('enter-' + r.source);
        assert.deepEqual(run.offers(), ['supply']);
        run.click('victory-supply');
        run.click('reward-select-0');
        run.click('discover-confirm');
        assert.equal(run.g.phase, 'map');
        assert.equal(run.g.cards.length, deck + 2);
        assert.equal(run.g.supplies, supplies);
        assert.equal(current(false).actionId, '');
        assert.equal(run.g.extractionMap.deferredRewards, undefined);
    }
});
test('Entering the next node expires the offer, invalid map or reward saves are rejected', () => {
    const { SurvivalGame } = source('core/SurvivalGame');
    const { g, click } = won();
    click('victory-continue');
    const m = g.extractionMap,
        sourceId = m.currentNodeId;
    for (const mutate of [
        (r) => (r.source = 'different'),
        (r) => (r.cards = ['non-existent']),
        (r) => (r.supplyTaken = false),
    ]) {
        const state = g.exportState();
        mutate(state.extractionMap.deferredRewards);
        assert.throws(() => SurvivalGame.fromState(state));
    }
    const e = m.map.edges.find((e) => e.from === sourceId || e.to === sourceId),
        next = e.from === sourceId ? e.to : e.from;
    assert.ok(g.enterNode(next).ok);
    assert.equal(m.deferredRewards, undefined);
    assert.equal(restore(g).g.extractionMap.deferredRewards, undefined);
});
test('A5 keeps a hovered card clear of a separate selected card and snaps on reduced motion', () => {
    const layout = victoryLayout(1408, 880, 3, settings);
    const pose = (i, s, h) => cardPose(i, 3, layout, 2, true, s, h, 0, settings);
    const a = pose(0, 1, 0),
        b = pose(1, 0, 1);
    assert.ok(a.x + 140 * a.scale < b.x - 140 * b.scale);
    assert.equal(b.y, settings.center + settings.lift);
    assert.equal(b.opacity, 1);
    assert.equal(advanceHighlight(0, 1, Infinity, settings), 1);
});
