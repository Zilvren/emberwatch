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
const { mistPixels, mistFront, terraceLegendLayout } = from('presentation/map/TerraceLayout');

test('the highlighted roads match the available moves, including opened gates but not parked loot', () => {
    for (const seed of [2, 17, 41, 78]) {
        const game = sample(seed), ext = game.extractionMap;
        const view = (readonly = false) => buildParchmentMapView(game, 1440, 900, readonly);
        const gate = view().gates[0];
        const edge = ext.map.edges.find(e => e.id === gate.edgeId);
        const seen = new Set(view().nodes.filter(n => n.revealed).map(n => n.id));
        ext.currentNodeId = seen.has(edge.from) ? edge.from : edge.to;
        const check = m => {
            assert.deepEqual(
                m.edges.filter(e => e.next && e.state !== 'gate').map(e => e.destination).sort(),
                m.nodes.filter(n => n.reachable && !n.current).map(n => n.id).sort()
            );
            assert.deepEqual(m.edges.filter(e => e.next && e.state === 'gate').map(e => e.id),
                m.gates.filter(g => g.adjacent).map(g => g.edgeId));
        };
        check(view());
        ext.deferredRewards = { source: ext.currentNodeId };
        const pending = view().nodes.filter(n => n.pendingLoot);
        assert.equal(pending.length, 1);
        assert.equal(pending[0].actionId, 'enter-' + ext.currentNodeId);
        check(view());
        assert.ok(view(true).edges.every(e => !e.next));
        ext.revealedSectors.push(gate.targetSectorId);
        check(view());
        assert.ok(view().edges.some(e => e.id === gate.edgeId && e.next && e.destination));
    }
});

test('mist opens outward from the confirmed gate and leaves unrelated pixels unchanged', () => {
    const from = Uint8Array.from({length: 32}, (_, i) => i%4 === 3 ? 180 : 50);
    const to = new Uint8Array(32);
    to.set(from.subarray(28), 28);
    const frame = mistFront(from, to, 8, 0, 0);
    assert.deepEqual(frame(0), from);
    assert.ok(frame(.34)[3] < frame(.34)[23]);
    let last = from.slice();
    for (let step=1; step<=30; step++) {
        const now = frame(step/30);
        for (let i=3; i<now.length; i+=4) assert(now[i] <= last[i]);
        assert.deepEqual(now.subarray(28),from.subarray(28));
        last = now.slice();
    }
    assert.deepEqual(last, to);
});

test('legend gives a phone in landscape a third column and clears the toolbar', () => {
    const large = terraceLegendLayout(1296,810,false);
    const small = terraceLegendLayout(1753,810,true);
    assert.equal(large.columns,2);
    assert.equal(small.columns,3);
    assert(small.font*small.scale*390/810 >= 14);
    for (const [w,h] of [[1753,810],[1296,810],[480,1038],[675,906]]) {
        const p = terraceLegendLayout(w,h,w===1753);
        assert(Math.abs(p.x)+p.w*p.scale/2 < w/2);
        assert(p.y+p.h*p.scale/2 <= h/2-68);
        assert(p.y-p.h*p.scale/2 >= -h/2+84);
    }
});
const { treeRigs, forestBands, forestCuts } = from('presentation/map/TerraceCanopy');
const { expeditionPainting, EXPEDITION_PAINTINGS, surfaceBattleTitle } = from('presentation/IllustrationCatalog');

test('M3 builds depth-sorted tree rigs with fixed trunks, separate crowns and opposing sprays', () => {
    assert.deepEqual([...forestBands], ['far', 'middle', 'near']);
    for (const band of forestBands) assert.ok(treeRigs.some(t => t.band === band));
    for (const [x,y,w,h,ax,ay] of forestCuts) {
        assert.ok(x >= 0 && y >= 0 && x+w <= 1792 && y+h <= 1920);
        assert.ok(ax > 0 && ax < w && ay > 0 && ay < h);
    }
    let previous = -Infinity;
    for (const t of treeRigs) {
        assert.ok(t.foot >= previous);
        previous = t.foot;
        assert.equal(t.trunk.response, 0);
        assert.equal(t.shadow.response, 0);
        assert.ok(t.crown.response > 0 && t.crown.response < 1);
        assert.ok(t.branches.some(b => b.response > 0) && t.branches.some(b => b.response < 0));
        assert.ok(new Set(t.branches.map(b => b.phase)).size > 1);
        for (const part of [t.shadow,t.trunk,t.crown,...t.branches])
            assert.ok(forestCuts[part.tile] && part.w > 0 && part.h > 0);
    }
    assert.ok(treeRigs.some(t=>t.x===139 && t.foot===1801), 'The first grove stays on the slope');
});

test('the M3 tree sprites use the packed transparent sources and a dedicated atlas', () => {
    const fs = require('node:fs');
    const { pack } = require('../tools/pack-terrace-forest.cjs');
    const { forest } = require('../assets/config/presentation/terrace.json');
    const file = path.resolve(__dirname, '../assets/resources', forest.atlas + '.png');
    assert.ok(pack().equals(fs.readFileSync(file)));
    const frame = JSON.parse(fs.readFileSync(file + '.meta','utf8')).subMetas.f9941.userData;
    assert.deepEqual([frame.width,frame.height,frame.trimType,frame.packable],[1792,1920,'none',false]);
});

test('M3 encounters and rewards use the same painted terrain, including both shorelines', () => {
    for (const [seed, id, expected] of [
        [17, 'b0-n7', 'surface'],
        [17, 'b1-n13', 'slate-shelf'],
        [17, 'b3-n11', '雾松北湖'],
        [4, 'b1-n9', 'reed-bank'],
        [2, 'b1-n12', '月白石滩'],
        [2, 'b3-n6', '风过花坡'],
        [2, 'b2-n4', '夹岩隘口'],
        [2, 'b0-n0', '环台石阶'],
    ]) {
        const game = sample(seed);
        const ext = game.extractionMap;
        assert.ok(ext.map.nodes.some(n => n.id === id && n.role === 'monster'));
        ext.currentNodeId = ext.activeNode = id;
        game.phase = 'battle';
        assert.equal(expeditionPainting(game), expected);
        game.phase = 'rewards';
        assert.equal(expeditionPainting(JSON.parse(JSON.stringify(game))), expected);
        ext.currentNodeId = ext.activeNode = ext.map.bossNodeId;
        assert.equal(expeditionPainting(game), '星辉台顶');
    }
});

test('one M3 floor reaches every surface painting without changing saved coordinates', () => {
    // Seed 4 has combat on both lakeshores with the current chest distribution.
    const game = sample(4);
    const ext = game.extractionMap;
    const before = JSON.stringify(ext.map);
    const found = new Set();
    for (const node of ext.map.nodes) {
        if (!['monster', 'elite', 'boss'].includes(node.role)) continue;
        ext.currentNodeId = node.id;
        found.add(expeditionPainting(game));
    }
    assert.deepEqual(found, new Set(EXPEDITION_PAINTINGS.filter(id => id !== 'depths')));
    assert.equal(found.size, 9);
    assert.equal(JSON.stringify(ext.map), before);
});

test('surface reward titles follow the same location without renaming non-combat rooms', () => {
    const game = sample(2);
    const ext = game.extractionMap;
    const aliases = {surface: '林间空地', 'slate-shelf': '断崖草甸', 'reed-bank': '星辉湖岸'};
    for (const node of ext.map.nodes) {
        ext.currentNodeId = node.id;
        const name = expeditionPainting(game);
        const combat = ['monster', 'elite', 'boss'].includes(node.role);
        assert.equal(surfaceBattleTitle(game, node.id), combat ? aliases[name] ?? name : undefined);
        assert.equal(surfaceBattleTitle(game, 'other'), undefined);
    }
    ext.stage = 2;
    ext.currentNodeId = ext.map.bossNodeId;
    assert.equal(surfaceBattleTitle(game, ext.currentNodeId), undefined);
});

test('terrain follows coordinates independently of node IDs, with forest and underground fallbacks', () => {
    const node = { id: 'same-node', x: 0, y: 0 };
    const ext = { stage: 1, currentNodeId: node.id, map: { nodes: [node] } };
    // Saved coordinates are centered, with positive Y pointing north.
    for (const [x, y, painting] of [
        [-0.60, 0.78, '雾松北湖'],
        [0.64, -0.80, 'reed-bank'],
        [0.68, -0.68, '月白石滩'],
        [-0.45, -0.45, '风过花坡'],
        [0.01, -0.36, '环台石阶'],
        [0.22, 0.45, '夹岩隘口'],
        [0.52, 0.70, 'slate-shelf'],
        [-0.74, 0.27, 'slate-shelf'],
        [-0.68, -0.32, 'surface'],
        [0, 0, '星辉台顶'],
    ]) {
        Object.assign(node, { x, y });
        assert.equal(expeditionPainting({ extractionMap: ext }), painting);
    }
    ext.stage = 2;
    node.x = 0.52;
    node.y = 0.70;
    assert.equal(expeditionPainting({ extractionMap: ext }), 'depths');
    assert.equal(expeditionPainting({ expeditionMap: { stage: 2 } }), 'depths');
    assert.equal(expeditionPainting({}), 'surface');
});

function cell(view, zone, p) {
    const x = Math.floor((0.5 + (0.5 * p.x) / view.worldHalfWidth) * zone.columns);
    const y = Math.floor((0.5 - (0.5 * p.y) / view.worldHalfHeight) * zone.rows);
    return y * zone.columns + x;
}

test('M3 shows all routes through fog without allowing direct movement across a sealed gate', () => {
    const game = sample(17),
        p = game.extractionMap;
    const snapshot = JSON.stringify(p);
    const view = buildParchmentMapView(game, 1440, 900);
    assert.equal(view.nodes.length, 70);
    assert.equal(view.edges.length, view.nodes.length - 1 + p.map.bossDegree);
    assert.equal(view.edges.filter(e=>e.innerLink).length, p.map.bossDegree);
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
    const near = buildParchmentMapView(game, 1440, 900);
    assert.equal(near.gates.find(g => g.edgeId === gate.edgeId).actionId, 'gate-breach-' + gate.edgeId);
    assert.equal('previewPopup' in near, false);
    assert.ok(near.gates.every(g => g.adjacent === !!g.actionId));
    assert.ok(near.nodes.every((n) => n.revealed || !n.reachable));
    const read = buildParchmentMapView(game, 844, 390, true);
    assert.ok(read.nodes.every((n) => !n.actionId));
    assert.ok(read.gates.every((n) => !n.actionId));
    p.revealedSectors = p.map.sectors.map((s) => s.id);
    const clear = buildParchmentMapView(game, 1440, 900);
    assert.equal(clear.gates.length, 0);
    assert.equal(clear.fogClouds.length, 0);
    assert.equal(clear.edges.length, view.edges.length);
    assert.ok(clear.edges.every((e) => e.state !== 'fog' && e.state !== 'gate'));
    assert.deepEqual(clear.zones, view.zones);
});

test('fog routes leave room for public landmarks without giving away hidden encounters', () => {
    const game = sample(17);
    const view = buildParchmentMapView(game, 1440, 900);
    const at = (x, y) => view.nodes.find(n => n.x === x && n.y === y);
    const hidden = new Set();
    const landmarks = new Set();
    for (const e of view.edges) {
        for (const [node, margin] of [
            [at(e.x1, e.y1), e.fromMargin],
            [at(e.x2, e.y2), e.toMargin],
        ]) {
            if (node.revealed) continue;
            if (node.role === 'boss' || node.role === 'rift') {
                assert.ok(margin >= (node.role === 'boss' ? 35 : 27));
                landmarks.add(node.role);
            } else hidden.add(margin);
        }
    }
    assert.deepEqual(landmarks, new Set(['boss', 'rift']));
    assert.equal(hidden.size, 1);
});

test('M3 uses rose only for hidden high-value sectors, keeps known ground clear and avoids the lakes', () => {
    for (let seed = 1; seed <= 80; seed++) {
        const game = sample(seed);
        const [w, h] = seed % 2 ? [1440, 900] : [844, 390];
        const view = buildParchmentMapView(game, w, h);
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
    const view = buildParchmentMapView(game, 1440, 900);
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
    const view = buildParchmentMapView(sample(17), 1440, 900);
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
