const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const from = (file) => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
const { generateExtractionMap, extractionStageSeed } = from('core/content/ExtractionMap');
const { FOUR_SUIT_SCENARIO } = from('core/content/GameScenario');
const { createExtractionProgress } = from('core/systems/ExtractionMapState');
const { buildParchmentMapView } = from('presentation/map/ExtractionMapViewModel');

function sample(seed) {
    const map = generateExtractionMap(extractionStageSeed(seed, 1, 1));
    return {
        scenario: FOUR_SUIT_SCENARIO,
        phase: 'map',
        extractionMap: createExtractionProgress(map),
    };
}
const { mistPixels } = from('presentation/map/TerraceLayout');

function cell(view, zone, p) {
    const x = Math.floor((0.5 + (0.5 * p.x) / view.worldHalfWidth) * zone.columns);
    const y = Math.floor((0.5 - (0.5 * p.y) / view.worldHalfHeight) * zone.rows);
    return y * zone.columns + x;
}

test('M3 shows the entire tree through fog without allowing direct movement across a sealed gate', () => {
    const game = sample(17),
        p = game.extractionMap;
    const snapshot = JSON.stringify(p);
    const view = buildParchmentMapView(game, '', 1440, 900);
    assert.equal(view.nodes.length, 60);
    assert.equal(view.edges.length, 59);
    assert.deepEqual(new Set(view.edges.map((e) => e.id)), new Set(p.map.edges.map((e) => e.id)));
    assert.ok(view.edges.some((e) => e.state === 'fog'));
    assert.ok(view.nodes.every((n) => n.revealed || !n.actionId));
    assert.equal(JSON.stringify(p), snapshot);
    const gate = view.gates[0];
    const wire = view.edges.find((e) => e.id === gate.edgeId);
    assert.equal(wire.state, 'gate');
    assert.equal((wire.x1 + wire.x2) / 2, gate.x);
    assert.equal((wire.y1 + wire.y2) / 2, gate.y);
    const start = view.nodes.find((n) => n.x === wire.x1 && n.y === wire.y1);
    p.currentNodeId = start.id;
    const near = buildParchmentMapView(game, gate.edgeId, 1440, 900);
    assert.equal(near.previewPopup.confirmActionId, 'gate-breach-' + gate.edgeId);
    assert.ok(near.nodes.every((n) => n.revealed || !n.reachable));
    const read = buildParchmentMapView(game, '', 844, 390, true);
    assert.ok(read.nodes.every((n) => !n.actionId));
    assert.ok(read.gates.every((n) => !n.actionId));
    p.revealedSectors = p.map.sectors.map((s) => s.id);
    const clear = buildParchmentMapView(game, '', 1440, 900);
    assert.equal(clear.gates.length, 0);
    assert.equal(clear.fogClouds.length, 0);
    assert.equal(clear.edges.length, 59);
    assert.ok(clear.edges.every((e) => e.state !== 'fog' && e.state !== 'gate'));
    assert.deepEqual(clear.zones, view.zones);
});

test('M3 uses rose only for hidden high-value sectors, keeps known ground clear and avoids the lakes', () => {
    for (let seed = 1; seed <= 80; seed++) {
        const game = sample(seed);
        const [w, h] = seed % 2 ? [1440, 900] : [844, 390];
        const view = buildParchmentMapView(game, '', w, h);
        assert.equal(Math.round(view.overviewZoom * 100), 67);
        assert.ok(Math.abs(view.scrollWidth * view.fitScale - w) < 0.01);
        const pixels = mistPixels(view.zones, new Set(view.fogClouds.map((c) => c.sectorId)));
        assert.equal(view.zones.length, game.extractionMap.map.sectors.length);
        for (const node of view.nodes) {
            const at = 4 * cell(view, view.zones[0], node);
            if (node.revealed) assert.equal(pixels[at + 3], 0);
            else {
                assert.ok(pixels[at + 3] > 150);
                assert.equal(
                    pixels[at] > pixels[at + 2],
                    node.danger === 'high',
                    seed + ' ' + node.id
                );
            }
            // Both lakes lie outside the same convex strip, so straight segments stay out too.
            const sum =
                1 + node.x / (view.worldHalfWidth * 2) - node.y / (view.worldHalfHeight * 2);
            assert.ok(sum > 0.42 && sum < 1.58, seed + ' ' + node.id);
        }
    }
});

test('a revealed sector clears its own mist without lifting neighboring fog', () => {
    const game = sample(17);
    const view = buildParchmentMapView(game, '', 1440, 900);
    const hidden = new Set(view.fogClouds.map((c) => c.sectorId));
    const before = mistPixels(view.zones, hidden);
    const sector = view.gates[0].targetSectorId;
    assert.ok(hidden.delete(sector));
    const after = mistPixels(view.zones, hidden);
    for (const n of view.nodes) {
        const alpha = cell(view, view.zones[0], n) * 4 + 3;
        if (n.sectorId === sector) {
            assert.ok(before[alpha] > 120);
            assert.equal(after[alpha], 0);
        } else {
            assert.equal(after[alpha], before[alpha]);
            if (n.revealed) assert.equal(after[alpha], 0);
        }
    }
    assert.ok(mistPixels(view.zones, new Set()).every((n) => n === 0));
});

test('unexplored fog is continuous at sector boundaries, value can only affect color', () => {
    const view = buildParchmentMapView(sample(17), '', 1440, 900);
    const hidden = new Set(view.zones.map((z) => z.id));
    const pixels = mistPixels(view.zones, hidden);
    const plain = mistPixels(
        view.zones.map((zone) => ({ ...zone, danger: 'low' })),
        hidden
    );
    for (let i = 3; i < pixels.length; i += 4) {
        assert.ok(pixels[i] > 150);
        assert.equal(pixels[i], plain[i]);
    }
});
