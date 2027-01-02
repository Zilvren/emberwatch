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
const { isVictory, isScavenge, victoryOffers } = source('presentation/cards/VictoryModel');
const { victoryLayout, cardPose, advanceHighlight, board, boardLayout, lootRow, lootLayout, lootPose, lootFocus } =
    source('presentation/effects/VictoryMotion');
const settings = require('../assets/config/presentation/motion.json').victory;

test('the three hybrid lights keep the approved clocks and reuse a single moving surface per grade', () => {
    const { RewardGlow } = source('presentation/effects/RewardGlow');
    const { rewardClips } = source('presentation/effects/RewardArt');
    let bytes = 0;
    for (const [grade, width, height, frames, duration] of [
        ['rare', 288, 404, 72, 3], ['scarce', 816, 912, 120, 4.8], ['red', 816, 912, 144, 6],
    ]) {
        const glow = new RewardGlow(grade), clip = rewardClips[grade];
        assert.deepEqual([glow.brush.width, glow.brush.height, clip.frames, clip.duration],
            [width, height, frames, duration]);
        const pixels = glow.brush.pixels;
        bytes += pixels.byteLength + clip.haloWidth * clip.height * 4;
        assert.ok(glow.sample(0));
        const initial = Buffer.from(pixels);
        assert.ok(initial.some((value, i) => i % 4 === 3 && value > 128));
        assert.ok(!glow.sample(0));
        assert.ok(!glow.sample(.99 * duration / frames));
        assert.ok(glow.sample(duration * .5));
        assert.equal(glow.index, frames / 2);
        assert.equal(glow.brush.pixels, pixels);
        assert.equal(initial.equals(Buffer.from(pixels.buffer)), false);
        assert.ok(glow.sample(duration));
        assert.equal(glow.index, 0);
        assert.ok(initial.equals(Buffer.from(pixels.buffer)));
    }
    assert.ok(bytes < 8 * 1024 * 1024, '2K halo and detail textures must stay under 8 MiB');
});

test('the blue reflection travels up the right bevel, goes dark and restarts without a stale glint', () => {
    const { RewardGlow } = source('presentation/effects/RewardGlow');
    const glow = new RewardGlow('rare');
    const { width, height, pixels } = glow.brush;
    const location = t => {
        glow.sample(t);
        let sum = 0, peak = 0;
        for (let i = 3; i < pixels.length; i += 4) {
            if (!pixels[i]) continue;
            const pixel = (i - 3) / 4;
            assert.ok(pixel % width > width / 2);
            peak += Math.floor(pixel / width) * pixels[i];
            sum += pixels[i];
        }
        return sum ? peak / sum : null;
    };
    assert.ok(location(0) > height / 2);
    assert.ok(location(1.4) < height / 3);
    assert.equal(location(2.2), null);
    assert.equal(location(3), location(0));
});

test('travel bag animation preserves both full-resolution poses and clear frame edges', () => {
    const { readFileSync } = require('node:fs');
    const { PNG } = require('../tools/spine/bestiary-assets.cjs');
    const { rewardClips, rewardImages, clipIndex } = source('presentation/effects/RewardArt');
    const read = name => PNG.sync.read(readFileSync(path.join(__dirname, '../assets/resources/art/scavenge', name + '.png')));
    const { name, frames, columns, duration, raster } = rewardClips.pack;
    const { width, height, cellWidth: w, cellHeight: h } = raster;
    const sheet = read(name);
    assert.deepEqual([width, height, frames, duration], [1000, 800, 24, 0.75]);
    assert.deepEqual([sheet.width, sheet.height], [columns * w, Math.ceil(frames / columns) * h]);
    for (let i = 0; i < frames; i++) {
        assert.equal(clipIndex('pack', duration * i / (frames - 1)), i);
        const x = (i % columns) * w, y = Math.floor(i / columns) * h;
        const alpha = (u, v) => sheet.data[4 * ((y + v) * sheet.width + x + u) + 3];
        for (let u = 0; u < w; u++) assert.equal(alpha(u, 0) + alpha(u, h - 1), 0);
        for (let v = 0; v < h; v++) assert.equal(alpha(0, v) + alpha(w - 1, v), 0);
        assert.ok(alpha(w / 2, h * 2 / 3) > 200, 'missing bag in frame ' + i);
        if (i !== 0 && i !== frames - 1) continue;
        const pose = read(i === 0 ? rewardImages.closed : rewardImages.opened);
        assert.deepEqual([pose.width, pose.height], [width, height]);
        const restored = Buffer.alloc(width * height * 4);
        for (let v = 0; v < h; v++) {
            const from = 4 * ((y + v) * sheet.width + x);
            const to = 4 * ((v + (height - h) / 2) * width + (width - w) / 2);
            sheet.data.copy(restored, to, from, from + w * 4);
        }
        assert.ok(restored.equals(pose.data), 'pose does not match frame ' + i);
    }
});

test('Loot starts at the top, and the board and proceed button keep their size even when empty', () => {
    const two = lootLayout(2, settings),
        one = lootLayout(1, settings);
    assert.deepEqual(lootLayout(0, settings).rows, []);
    assert.deepEqual(one.rows, [two.rows[0]]);
    assert.ok(two.rows[0] - two.rows[1] > lootRow.height);
    for (const [w, h] of [[1408,880], [672,1454], [1192,1000], [1024,1300]]) {
        const { scale, next, x, y } = boardLayout(w, h);
        assert.ok(board.width * scale < w && board.height * scale < h);
        assert.ok(x - next * board.nextWidth / 2 > board.width * scale / 2 ||
            -y - next * board.nextHeight / 2 > board.height * scale / 2);
    }
    assert.equal(lootPose(0, settings).opacity, 0);
    assert.deepEqual(lootPose(1, settings), lootPose(10, settings));
    const hover = lootFocus(0, true, Infinity, settings);
    assert.equal(hover.iconScale, settings.listIconZoom);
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
        click: (id, payload = '') => router.handle({ id, payload }),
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
test('Battle list has no claim on open, collapse, inspect or back', () => {
    const { g, click, ui, acts, offers } = won();
    const before = g.exportState();
    assert.deepEqual(offers(), ['battle', 'supply']);
    const chest = g.extractionMap.map.nodes.find((n) => n.role === 'chest');
    assert.equal(isVictory({ ...before, rewards: { ...before.rewards, source: chest.id } }), false);
    for (const id of ['reward-select-1', 'discover-confirm', 'rewards-done']) click(id);
    assert.equal(ui.rewardSelection, -1);
    click('victory-battle');
    click('victory-hide');
    click('reward-select-1');
    click('discover-confirm');
    click('rewards-done');
    click('bag');
    assert.equal(ui.bagFilter, 'all');
    click('modal-close');
    click('victory-resume');
    assert.equal(ui.rewardSelection, -1);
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
        const offered = first.g.rewards.cards[0];
        first.click('reward-select-0');
        assert.equal(first.ui.rewardPicker, false);
        assert.deepEqual(first.offers(), [other]);
        first.click('reward-select-0');
        first.click('discover-confirm');
        assert.deepEqual(first.acts, [{ type: 'discover', kind: offered, position: 0 }]);
        assert.equal(first.g.supplies, supplies);
        const end = restore(first.g);
        assert.deepEqual(end.offers(), [other]);
        end.click('victory-' + other);
        end.click('reward-select-0');
        assert.equal(end.g.phase, 'rewards');
        assert.deepEqual(end.offers(), []);
        const empty = restore(end.g);
        assert.deepEqual(empty.offers(), []);
        empty.click('reward-select-0');
        assert.deepEqual(empty.acts, []);
        empty.click('victory-continue');
        assert.equal(empty.g.phase, 'map');
        assert.equal(empty.g.extractionMap.deferredRewards, undefined);
        end.click('victory-continue');
        assert.equal(end.g.phase, 'map');
        assert.equal(end.g.usableCards.length, deck + 1);
        assert.equal(end.g.supplySlots.base.filter(Boolean).length, base + 1);
        assert.equal(end.g.supplies, supplies);
        assert.equal(end.g.rewards, null);
    });
function fieldOffer() {
    const { seed, discovery } = require('../tools/qa/plateau-opening.cjs');
    const session = new GameSession(seed);
    assert.ok(session.execute({ type: 'start', tier: 'standard' }).ok);
    assert.ok(session.execute({ type: 'enter-node', id: discovery }).ok);
    assert.equal(isVictory(session.game), false);
    assert.equal(isScavenge(session.game), true);
    assert.equal(session.game.rewards.cards.length, 3);
    return play(session);
}
function openField() {
    const run = fieldOffer();
    for (const id of ['victory-supply', 'victory-continue', 'rewards-done', 'reward-select-1']) run.click(id);
    assert.deepEqual(run.acts, []);
    run.click('victory-pack');
    run.click('victory-pack');
    assert.deepEqual(run.acts, [{ type: 'open-scavenge-pack' }]);
    assert.deepEqual(run.offers(), ['supply']);
    const back = restore(run.g);
    assert.equal(back.g.rewards.packOpened, true);
    back.click('victory-supply');
    assert.equal(back.ui.rewardPicker, true);
    return back;
}
test('opening a field reward preserves the clicked foil when the same card repeats', () => {
    const { g, click, ui, acts, offers } = openField();
    const kind = g.rewards.cards[0];
    g.rewards.cards.fill(kind);
    g.rewards.supplyFoils = [false, true, false];
    const before = g.exportState();
    click('victory-hide');
    assert.equal(ui.rewardCollapsed, true);
    click('reward-select-0');
    click('rewards-done');
    click('victory-resume');
    click('supply-bag');
    click('reward-select-0');
    click('modal-close');
    for (const id of ['victory-continue', 'reward-select-', 'reward-select-3', 'reward-select-1.5', 'discover-confirm']) click(id);
    assert.deepEqual(g.exportState(), before);
    click('reward-select-1');
    click('reward-select-1');
    assert.deepEqual(acts, [{ type: 'discover', kind, position: 1 }]);
    assert.equal(g.cards.at(-1).kind, kind);
    assert.equal(g.cards.at(-1).foil, true);
    assert.deepEqual(offers(), []);
    assert.equal(g.phase, 'rewards');
    assert.deepEqual(restore(g).offers(), []);
    click('victory-continue');
    assert.equal(g.phase, 'map');
});
test('a full bag never consumes a reward; freeing space lets the same card be claimed', () => {
    const { g, click, acts } = openField();
    const { SLOT_COUNT } = source('core/queries/SupplySlots');
    const filler = 'supply_mosaic';
    for (const zone of ['base', 'overflow'])
        for (let i = 0; i < SLOT_COUNT[zone]; i += g.content.cards[filler].weight)
            g.inventoryRules.addDiscovery(filler, zone);
    assert.ok(g.rewardCardBlocked(g.rewards.cards[0]));
    const before = g.exportState();
    click('reward-select-0');
    assert.deepEqual(g.exportState(), before);
    assert.deepEqual(acts, []);
    const item = g.cards.find((card) => card.kind === filler && card.zone === 'base');
    click('supply-bag');
    click('supply-inspect', item.id);
    click('supply-discard', item.id);
    click('modal-confirm');
    click('modal-close');
    assert.deepEqual(acts, [{ type: 'discard-card', id: item.id }]);
    assert.deepEqual(g.rewards, before.rewards);
    click('reward-select-0');
    assert.equal(g.cards.at(-1).kind, before.rewards.cards[0]);
    click('victory-continue');
    assert.equal(g.phase, 'map');
});
test('skip returns to the same field offer, even after continuing and reloading on the node', () => {
    const { g, click, acts, ui } = openField();
    const before = g.exportState();
    click('rewards-done');
    assert.equal(ui.rewardPicker, false);
    assert.deepEqual(acts, []);
    assert.deepEqual(g.exportState(), before);
    click('victory-supply');
    assert.deepEqual(g.rewards, before.rewards);
    click('rewards-done');
    click('victory-continue');
    assert.equal(g.phase, 'map');
    assert.equal(g.cards.length, before.cards.length);
    const back = restore(g);
    back.click('enter-' + before.rewards.source);
    assert.deepEqual(back.g.rewards, before.rewards);
    back.click('victory-supply');
    assert.equal(back.ui.rewardPicker, true);
});
test('Continue stores all remaining drops on this map node without a modal or reroll', () => {
    const { buildParchmentMapView } = source('presentation/map/ExtractionMapViewModel');
    for (const skip of [false, true]) {
        let run = won();
        if (skip) run.click('victory-supply');
        const r = structuredClone(run.g.rewards),
            supplies = run.g.supplies,
            deck = run.g.cards.length;
        if (skip) {
            run.click('rewards-done');
            assert.equal(run.g.phase, 'rewards');
            assert.equal(run.ui.rewardPicker, false);
            assert.deepEqual(run.g.rewards, r);
        }
        run.click('victory-continue');
        assert.equal(run.ui.overlay, null);
        assert.equal(run.g.phase, 'map');
        assert.deepEqual(run.g.extractionMap.deferredRewards, r);
        assert.equal(run.g.enterNode('invalid-destination').ok, false);
        run = restore(run.g);
        const current = (readonly) =>
            buildParchmentMapView(run.g, 1440, 900, readonly).nodes.find((n) => n.current);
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
        run.click('victory-continue');
        run = restore(run.g);
        run.click('enter-' + r.source);
        assert.deepEqual(run.offers(), ['supply']);
        run.click('victory-supply');
        run.click('reward-select-0');
        run.click('victory-continue');
        assert.equal(run.g.phase, 'map');
        assert.equal(run.g.cards.length, deck + 2);
        assert.equal(run.g.supplies, supplies);
        assert.equal(current(false).actionId, '');
        assert.equal(run.g.extractionMap.deferredRewards, undefined);
    }
});
test('invalid empty claims, false pack flags and opened combat packs are rejected on restore', () => {
    const { SurvivalGame } = source('core/SurvivalGame');
    for (const run of [won(), fieldOffer()]) {
        const state = run.g.exportState();
        state.rewards.cardTaken = true;
        assert.throws(() => SurvivalGame.fromState(state));
        state.rewards.cardTaken = false;
        state.rewards.packOpened = isVictory(run.g);
        assert.throws(() => SurvivalGame.fromState(state));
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
test('A5 keeps the hovered card clear of its neighbour and snaps on reduced motion', () => {
    const layout = victoryLayout(1408, 880, 3, settings);
    const pose = (i, h) => cardPose(i, 3, layout, 2, true, h, 0, settings);
    const a = pose(0, 0),
        b = pose(1, 1);
    assert.ok(a.x + 140 * a.scale < b.x - 140 * b.scale);
    assert.equal(b.y, settings.center + settings.lift);
    assert.equal(b.opacity, 1);
    assert.equal(advanceHighlight(0, 1, Infinity, settings), 1);
});
