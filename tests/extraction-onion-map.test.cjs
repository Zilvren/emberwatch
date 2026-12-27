const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const load = require('./fixtures/archived-cards.cjs').createGameLoader();
const {
    DEFAULT_EXTRACTION_MAP_CONFIG,
    adjacentEdges,
    computeTreeDiameterAndCenter,
    extractionNodeById,
    extractionSectorById,
    extractionStageSeed,
    generateExtractionMap,
    minSectorCrossings,
    otherEndpoint,
} = load(path.join(root, 'assets/game/core/content/ExtractionMap.ts'));
const { availableSealedGates, canChallengeBossAtCurrentNode, canExtractAtCurrentNode,
    inspectSectorFog, isSectorRevealed, previewGateBreach,
} = load(path.join(root, 'assets/game/core/queries/ExplorationQueries.ts'));
const { breachGate, createExtractionProgress, moveToNode, resolveCurrentNode,
} = load(path.join(root, 'assets/game/core/systems/ExtractionMapState.ts'));
const {
    EARLY_ENCOUNTER_THRESHOLD,
    labyrinthProgressEncounters,
    labyrinthRoomEncounters,
} = load(path.join(root, 'assets/game/core/content/LabyrinthEnemies.ts'));

function shortestPath(map, fromId, toId, allowedSectors) {
    const queue = [fromId];
    const parent = new Map([[fromId, null]]);
    while (queue.length) {
        const current = queue.shift();
        if (current === toId) {
            const pathIds = [];
            for (let cursor = toId; cursor !== null; cursor = parent.get(cursor)) pathIds.push(cursor);
            return pathIds.reverse();
        }
        for (const edge of adjacentEdges(map, current)) {
            const next = otherEndpoint(edge, current);
            if (parent.has(next)) continue;
            const node = extractionNodeById(map, next);
            if (allowedSectors && !allowedSectors.has(node.sectorId)) continue;
            parent.set(next, current);
            queue.push(next);
        }
    }
    return null;
}

// Independent check on the final saved roles. Cross every gate and take the
// cheapest detour, including roads not present in the original spanning tree.
function relicRouteCosts(map, sites) {
    const neighbors = new Map(map.nodes.map(n => [n.id, []]));
    const fights = new Set(map.nodes.filter(n => ['monster', 'elite'].includes(n.role)).map(n => n.id));
    for (const { from, to } of map.edges) {
        neighbors.get(from).push(to);
        neighbors.get(to).push(from);
    }
    return origins => {
        const queue = origins.slice();
        const cost = new Map(origins.map(id => [id, 0]));
        while (queue.length) {
            const at = queue.shift();
            for (const next of neighbors.get(at)) {
                const value = cost.get(at) + Number(fights.has(next));
                if (value >= (cost.get(next) ?? Infinity)) continue;
                cost.set(next, value);
                if (fights.has(next)) queue.push(next);
                else queue.unshift(next);
            }
        }
        return sites.map(n => cost.get(n.id)).sort((a, b) => a - b);
    };
}

function assertMapInvariants(map) {
    const { config } = map;
    assert.equal(map.version, 4);
    const backbone = map.edges.filter(e => !e.innerLink);
    const passages = map.edges.filter(e => e.innerLink);
    assert.equal(passages.length, map.bossDegree);
    const borders = new Set();
    for (const edge of passages) {
        assert.ok(edge.crossSector);
        const adjacent = edge.sectors.map(id => extractionSectorById(map, id));
        assert.ok(adjacent.every(s => s.ring === 'middle'));
        const [a,b] = adjacent.map(s => s.branchIndex).sort((a,b)=>a-b);
        assert.ok(b - a === 1 || b - a === map.bossDegree - 1);
        borders.add(a + '/' + b);
        const u = extractionNodeById(map, edge.from);
        const v = extractionNodeById(map, edge.to);
        const turn = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
        for (const old of map.edges) {
            const c = extractionNodeById(map, old.from);
            const d = extractionNodeById(map, old.to);
            assert.ok(turn(u,v,c)*turn(u,v,d)>=0 || turn(c,d,u)*turn(c,d,v)>=0,
                'crossing links at seed ' + map.seed);
        }
    }
    assert.equal(borders.size, map.bossDegree);
    const treasure = map.nodes.filter(n => n.role === 'relicChest');
    const ordinary = map.nodes.filter(n => n.role === 'chest');
    assert.equal(treasure.length, 4);
    assert.equal(ordinary.length, 7);
    assert.equal(new Set(treasure.map(n => n.sectorId)).size, 4);
    assert.ok(treasure.every(n => n.sectorId !== map.startSectorId));
    assert.equal(treasure.filter(n => n.sectorId === map.startInnerSectorId).length, 1);
    assert.ok(treasure.some(n => n.ring === 'outer' && n.danger === 'high'));
    const costs = relicRouteCosts(map, treasure);
    const [nearest] = costs([map.startNodeId]);
    assert.ok(nearest >= 2 && nearest <= 3, 'early relic route at seed ' + map.seed);
    const spine = shortestPath(map, map.startNodeId, map.bossNodeId);
    const extra = costs(spine);
    assert.ok(extra[1] >= 1 && extra[3] >= 2, 'unguarded hub detours at seed ' + map.seed);
    for (const box of treasure) {
        assert.ok(costs([box.id])[1] > 0, 'free chain of relics at seed ' + map.seed);
    }
    assert.ok(ordinary.some(n => n.sectorId === map.startSectorId));
    const events = map.nodes.filter(n => n.role === 'unknown').length;
    const fights = map.nodes.filter(n => ['monster', 'elite', 'boss'].includes(n.role)).length;
    assert.ok(events >= 10 && events <= 16);
    assert.equal(fights, 51 - events);
    assert.equal(map.nodes.length, config.totalNodes, `seed ${map.seed}: wrong total node count`);
    assert.equal(
        backbone.length,
        config.totalNodes - 1,
        `seed ${map.seed}: underlying spanning tree must have V-1 edges`
    );
    assert.ok(
        map.bossDegree >= config.bossDegreeMin && map.bossDegree <= config.bossDegreeMax,
        `seed ${map.seed}: bossDegree=${map.bossDegree} outside ${config.bossDegreeMin}..${config.bossDegreeMax}`
    );

    // 1. The original tree is connected, and removing the boss keeps all other nodes reachable.
    const visited = new Set([map.startNodeId]);
    const queue = [map.startNodeId];
    while (queue.length) {
        const cur = queue.shift();
        for (const edge of adjacentEdges(map, cur)) {
            if (edge.innerLink) continue;
            const next = otherEndpoint(edge, cur);
            if (!visited.has(next)) {
                visited.add(next);
                queue.push(next);
            }
        }
    }
    assert.equal(visited.size, map.nodes.length, `seed ${map.seed}: disconnected spanning tree`);
    const noBoss = new Set(map.sectors.filter(s=>s.ring!=='core').map(s=>s.id));
    assert.ok(shortestPath(map, map.startNodeId, map.mainRiftNodeId, noBoss));

    // 2. Boss sits at the exact unique Jordan Center of the tree, and its degree matches bossDegree.
    const bossAdj = adjacentEdges(map, map.bossNodeId);
    assert.equal(bossAdj.length, map.bossDegree, `seed ${map.seed}: boss edge count mismatch`);
    const { end1, end2, centers, path: diamPath } = computeTreeDiameterAndCenter(map.nodes, backbone);
    assert.deepEqual(
        centers,
        [map.bossNodeId],
        `seed ${map.seed}: Jordan Center must uniquely be bossNodeId, got ${JSON.stringify(centers)}`
    );
    assert.deepEqual(
        new Set([end1, end2]),
        new Set([map.startNodeId, map.mainRiftNodeId]),
        `seed ${map.seed}: diameter endpoints must be [startNodeId, mainRiftNodeId]`
    );
    assert.equal(map.diameterNodeIds.length, diamPath.length);

    // 3. Cut A subregion partition: deg=3 -> 1 core + 3 inner + 6 outer = 10 sectors (9 playable subregions);
    //    deg=4 -> 1 core + 4 inner + 4 outer = 9 sectors (8 playable subregions).
    const innerSectors = map.sectors.filter((s) => s.ring === 'middle');
    const outerSectors = map.sectors.filter((s) => s.ring === 'outer');
    const coreSectors = map.sectors.filter((s) => s.ring === 'core');
    assert.equal(coreSectors.length, 1);
    assert.equal(innerSectors.length, map.bossDegree);
    assert.equal(outerSectors.length, map.bossDegree === 3 ? 6 : 4);

    // Every sector forms an internally connected subtree.
    for (const sector of map.sectors) {
        const nodeSet = new Set(sector.nodeIds);
        const internal = map.edges.filter(
            (e) => !e.crossSector && nodeSet.has(e.from) && nodeSet.has(e.to)
        );
        assert.equal(
            internal.length,
            sector.nodeIds.length - 1,
            `seed ${map.seed}: sector ${sector.id} must be a connected subtree`
        );
    }

    // 4. Start-Core physical separation: start outer -> start inner -> core Boss (>= 2 sector crossings).
    assert.equal(
        minSectorCrossings(map, map.startNodeId, map.bossNodeId),
        2,
        `seed ${map.seed}: start to boss must cross outer->inner->core`
    );

    // 5. Start & Main Rift sit on outer leaves; total rifts = 1 + extraRiftCount, none in startSector.
    const startNode = extractionNodeById(map, map.startNodeId);
    assert.equal(startNode.role, 'start');
    assert.equal(startNode.ring, 'outer');
    assert.equal(startNode.isLeaf, true);
    const startSector = extractionSectorById(map, map.startSectorId);
    assert.equal(startSector.danger, 'low', `seed ${map.seed}: start outer sector must be low danger`);

    const rifts = map.nodes.filter((n) => n.role === 'rift');
    assert.equal(rifts.length, 1 + config.extraRiftCount);
    assert.ok(rifts.some((r) => r.id === map.mainRiftNodeId));
    for (const rift of rifts) {
        assert.equal(rift.ring, 'outer');
        assert.notEqual(rift.sectorId, map.startSectorId);
        assert.equal(rift.isLeaf, true);
    }

    // 6. High-Danger & Low-Danger distribution: at least 1 High-Danger in Inner AND 1 in Outer;
    //    High-Danger has 0 campfires and >= 1 elite; global campfire count <= campfireBudget.
    assert.ok(innerSectors.some((s) => s.danger === 'high'), `seed ${map.seed}: need >=1 inner high-danger`);
    assert.ok(outerSectors.some((s) => s.danger === 'high'), `seed ${map.seed}: need >=1 outer high-danger`);
    for (const sector of [...innerSectors, ...outerSectors]) {
        const nodes = sector.nodeIds.map((id) => extractionNodeById(map, id));
        if (sector.danger === 'high') {
            assert.equal(
                nodes.filter((n) => n.role === 'campfire').length,
                0,
                `seed ${map.seed}: high-danger ${sector.id} must have 0 campfires`
            );
            assert.ok(
                nodes.some((n) => n.role === 'elite'),
                `seed ${map.seed}: high-danger ${sector.id} must have an elite`
            );
        }
    }
    const fires = map.nodes.filter((n) => n.role === 'campfire');
    const totalCampfires = fires.length;
    assert.equal(totalCampfires, 4);
    for (const fire of fires) {
        assert.equal(fire.danger, 'low');
        assert.equal(adjacentEdges(map, fire.id).length, 1, 'through fire at seed ' + map.seed);
    }
    assert.ok(
        totalCampfires <= config.campfireBudget,
        `seed ${map.seed}: campfires=${totalCampfires} exceeded budget ${config.campfireBudget}`
    );

    // 7. World-space edge spacing (RADIUS_X=680, RADIUS_Y=530) keeps trails generous & readable.
    const edgeLengths = map.edges.map((e) => {
        const a = extractionNodeById(map, e.from);
        const b = extractionNodeById(map, e.to);
        return Math.hypot((b.x - a.x) * 680, (b.y - a.y) * 530);
    });
    edgeLengths.sort((a, b) => a - b);
    const medianEdge = edgeLengths[Math.floor(edgeLengths.length / 2)];
    assert.ok(
        medianEdge >= 95,
        `seed ${map.seed}: median world edge length ${medianEdge.toFixed(1)}px too short`
    );
}

test('500 seeds keep seven ordinary and four relic chests, all events, the original spine and a full ring of passages', () => {
    const degreeCounts = new Map([[3, 0], [4, 0]]);
    for (let seed = 1; seed <= 500; seed++) {
        const map = generateExtractionMap(seed);
        assertMapInvariants(map);
        degreeCounts.set(map.bossDegree, (degreeCounts.get(map.bossDegree) ?? 0) + 1);
    }
    // Boss degree must genuinely fluctuate between 3 and 4 across seeds.
    assert.ok(degreeCounts.get(3) > 150, `expected substantial deg=3 seeds, got ${degreeCounts.get(3)}`);
    assert.ok(degreeCounts.get(4) > 150, `expected substantial deg=4 seeds, got ${degreeCounts.get(4)}`);

    // Strict determinism for identical seed.
    const a = generateExtractionMap(33);
    const b = generateExtractionMap(33);
    assert.deepEqual(a, b);
    assert.deepEqual(a.config, DEFAULT_EXTRACTION_MAP_CONFIG);
});

test('small workshop floors use spare low-risk endpoints before leaving a fire on a through route', () => {
    for (const [seed, totalNodes, branches] of [[5, 48, 3], [35, 48, 4], [41, 50, 3], [17, 50, 4]]) {
        const map = generateExtractionMap(extractionStageSeed(seed, 1, 4), {
            totalNodes, bossDegreeMin: branches, bossDegreeMax: branches, campfireBudget: 5,
        });
        const fires = map.nodes.filter(n => n.role === 'campfire');
        assert.equal(fires.length, 5);
        assert.ok(fires.every(n => n.danger === 'low'));
        assert.equal(map.nodes.filter(n => n.role === 'chest').length, Math.round(totalNodes * 0.10));
        assert.equal(map.nodes.filter(n => n.role === 'relicChest').length, Math.round(totalNodes * 0.05));
        assert.ok(fires.every(n => n.isLeaf) || !map.nodes.some(n => n.isLeaf &&
            n.danger === 'low' && ['monster', 'unknown'].includes(n.role)));
    }
});

test('raising ordinary salvage to 10% preserves every question mark and relic chest', () => {
    for (const seed of [1, 2, 5, 6, 17, 35, 197]) {
        const old = generateExtractionMap(seed, { chestPercent: 5 });
        const current = generateExtractionMap(seed);
        const changed = current.nodes.filter((node, i) => node.role !== old.nodes[i].role);
        assert.equal(changed.length, 3);
        assert.ok(changed.every(node => node.role === 'chest' && extractionNodeById(old, node.id).role === 'monster'));
        assert.deepEqual(current.edges, old.edges);
    }
});

test('chest budgets only exchange places with ordinary combat, even with no preset chest slots', () => {
    const defaults = require('../assets/config/gameplay/extraction.json').placement;
    const combat = pool => pool.map(role => role === 'chest' ? 'monster' : role);
    const few = {
        ...defaults,
        startChests: 0,
        startSide: combat(defaults.startSide),
        lowPattern: combat(defaults.lowPattern),
        highLeaves: combat(defaults.highLeaves),
    };
    for (const placement of [defaults, few]) {
        for (const totalNodes of [48, 50, 60, 70, 72]) {
            const map = generateExtractionMap(17, {totalNodes}, placement);
            const none = generateExtractionMap(17, {totalNodes, chestPercent: 0, relicChestPercent: 0}, placement);
            assert.deepEqual(map.edges, none.edges);
            assert.equal(map.nodes.filter(n => n.role === 'chest').length, Math.round(totalNodes * 0.10));
            assert.equal(map.nodes.filter(n => n.role === 'relicChest').length, Math.round(totalNodes * 0.05));
            const replaced = map.nodes.map(n => ['chest','relicChest'].includes(n.role) ? {...n, role:'monster'} : n);
            assert.deepEqual(replaced, none.nodes);
        }
    }
});

test('stone gates disclose danger tier with zero erosion, reveal core Boss via start inner, and allow pass-through Boss', () => {
    const map = generateExtractionMap(33);
    const progress = createExtractionProgress(map);

    // Turn 1: only start outer sector revealed; zero erosion; Boss & other sectors hidden in fog.
    assert.deepEqual(progress.revealedSectors, [map.startSectorId]);
    assert.equal('erodedNodeIds' in progress, false);
    const otherOuter = map.sectors.find((s) => s.ring === 'outer' && s.id !== map.startSectorId);
    const fogBefore = inspectSectorFog(progress, otherOuter.id);
    assert.equal(fogBefore.revealed, false);
    assert.equal(fogBefore.danger, otherOuter.danger);

    // Walk inside start outer sector to the 1st stone gate leading to startInnerSectorId.
    const firstGate = map.edges.find(
        (e) =>
            e.crossSector &&
            e.sectors.includes(map.startSectorId) &&
            e.sectors.includes(map.startInnerSectorId)
    );
    assert.ok(firstGate, 'start outer must have stone gate to start inner');
    const startGateNode =
        extractionNodeById(map, firstGate.from).sectorId === map.startSectorId
            ? firstGate.from
            : firstGate.to;
    const innerGateNode = otherEndpoint(firstGate, startGateNode);

    const pathToGate = shortestPath(map, progress.currentNodeId, startGateNode, new Set([map.startSectorId]));
    for (const step of pathToGate.slice(1)) {
        const res = moveToNode(progress, step);
        assert.equal(res.ok, true, res.message);
        resolveCurrentNode(progress);
    }

    // Direct entry before opening gate is rejected.
    assert.equal(moveToNode(progress, innerGateNode).ok, false);
    assert.ok(availableSealedGates(progress).some((e) => e.id === firstGate.id));

    // Preview discloses danger tier and guarantees ZERO erosion targets.
    const preview = previewGateBreach(progress, firstGate.id);
    assert.equal(preview.ok, true);
    assert.equal('erodeTargets' in preview, false);
    const beforeOpening = structuredClone(progress);
    assert.equal(preview.targetSectorId, map.startInnerSectorId);
    assert.equal(preview.targetDanger, extractionSectorById(map, map.startInnerSectorId).danger);

    // Opening start inner gate reveals BOTH startInnerSectorId AND coreSectorId with zero erosion and no forced move.
    const breached = breachGate(progress, firstGate.id);
    assert.equal(breached.ok, true);
    assert.deepEqual(progress.clearedNodeIds, beforeOpening.clearedNodeIds);
    assert.deepEqual(progress.map, beforeOpening.map);
    assert.equal(progress.currentNodeId, startGateNode);
    assert.equal('erodedNodeIds' in progress, false);
    assert.equal(isSectorRevealed(progress, map.startInnerSectorId), true);
    assert.equal(isSectorRevealed(progress, map.coreSectorId), true);

    // Walk straight into center Boss: MUST be pass-through (combatRequired=false, outcome='boss-hub')!
    const pathToBoss = shortestPath(
        map,
        progress.currentNodeId,
        map.bossNodeId,
        new Set(progress.revealedSectors)
    );
    assert.ok(pathToBoss);
    for (const step of pathToBoss.slice(1)) {
        const res = moveToNode(progress, step);
        assert.equal(res.ok, true, res.message);
        if (step === map.bossNodeId) {
            assert.equal(res.outcome, 'boss-hub');
            assert.equal(res.combatRequired, false);
            assert.equal(progress.bossDefeated, false);
            assert.equal(canChallengeBossAtCurrentNode(progress), true);
            assert.equal(canExtractAtCurrentNode(progress), false);
        } else {
            resolveCurrentNode(progress);
        }
    }

    // Standing on un-defeated Boss exposes the remaining (bossDegree - 1) sealed Boss-ring stone gates!
    const bossGates = availableSealedGates(progress);
    assert.equal(bossGates.length, map.bossDegree - 1);

    // Open one Boss-ring gate and walk PAST Boss into the other branch without fighting Boss!
    const nextBranchGate = bossGates[0];
    assert.equal(breachGate(progress, nextBranchGate.id).ok, true);
    const otherBranchRoot = otherEndpoint(nextBranchGate, map.bossNodeId);
    const passThrough = moveToNode(progress, otherBranchRoot);
    assert.equal(passThrough.ok, true);
    assert.equal(progress.bossDefeated, false);
    assert.equal('erodedNodeIds' in progress, false);

    // Free backtracking across Boss still works with zero respawns.
    resolveCurrentNode(progress);
    const backToBoss = moveToNode(progress, map.bossNodeId);
    assert.equal(backToBoss.ok, true);
    assert.equal(backToBoss.outcome, 'boss-hub');
    assert.equal(backToBoss.combatRequired, false);
    assert.equal(canChallengeBossAtCurrentNode(progress), true);
});

test('STS2 progress-scaled encounter pool switches from early single-enemy pool to hard/paired pool after 3 battles', () => {
    const allRegular = new Set(
        labyrinthRoomEncounters('lightCut', false).map((f) => f.join('+'))
    );
    const earlyPool = labyrinthProgressEncounters('lightCut', false, 0);
    const earlyAt2 = labyrinthProgressEncounters('lightCut', false, EARLY_ENCOUNTER_THRESHOLD - 1);
    const hardPool = labyrinthProgressEncounters('lightCut', false, EARLY_ENCOUNTER_THRESHOLD);

    assert.deepEqual(earlyPool, earlyAt2);
    assert.ok(earlyPool.length > 0 && hardPool.length > 0);
    for (const formation of earlyPool) {
        assert.equal(formation.length, 1, 'early encounter pool must only contain single-enemy formations');
        assert.ok(allRegular.has(formation.join('+')), 'early pool must be a subset of valid regular encounters');
    }
    assert.ok(
        hardPool.some((formation) => formation.length > 1),
        'hard encounter pool must include paired formations'
    );
    for (const formation of hardPool) {
        assert.ok(allRegular.has(formation.join('+')), 'hard pool must be a subset of valid regular encounters');
    }
    assert.deepEqual(
        labyrinthProgressEncounters('lampCourt', false, 0),
        labyrinthRoomEncounters('lampCourt', false)
    );
    assert.deepEqual(
        labyrinthProgressEncounters('sealedGuard', true, 0),
        labyrinthRoomEncounters('sealedGuard', true)
    );
});

test('GameSession end-to-end: v4 70-node map persists, pass-through Boss challenges on demand, and rifts extract cleanly', () => {
    const catalog = load(path.join(root, 'assets/game/core/content/CardCatalog.ts'));
    catalog.installCatalog(require('../assets/resources/data/cards.json'));
    const { GameSession } = load(path.join(root, 'assets/game/application/GameSession.ts'));
    const { SaveRepository } = load(path.join(root, 'assets/game/infrastructure/SaveRepository.ts'));
    const { buildParchmentMapView } = load(
        path.join(root, 'assets/game/presentation/map/ExtractionMapViewModel.ts')
    );

    const disk = new Map();
    const storage = {
        getItem: (k) => disk.get(k) ?? null,
        setItem: (k, v) => disk.set(k, v),
    };
    const open = () => new GameSession(33, new SaveRepository(storage));
    let session = open();
    assert.equal(session.execute({ type: 'start', tier: 'standard' }).ok, true);

    const finishNodeInteraction = () => {
        const offer = session.view.extractionMap.relicOffer;
        if (offer) assert.ok(session.execute({ type: 'choose-relic', id: offer[0] }).ok);
        if (session.view.phase === 'battle') {
            session.game.battle.hp = 1;
            if (session.game.battle.companions) {
                for (const c of session.game.battle.companions) c.hp = 0;
            }
            const atk = session.game.battle.hand.find(
                (c) => session.view.content.cards[c.kind].effect.type === 'damage'
            );
            assert.equal(session.execute({ type: 'play-card', id: atk.id }).ok, true);
        }
        while (session.view.rewards) assert.equal(session.execute({ type: 'discover', kind: null }).ok, true);
        if (session.view.phase === 'rest') assert.equal(session.execute({ type: 'finish-rest' }).ok, true);
    };

    // Walk inside starting outer sector to the gate to startInnerSectorId.
    const ext = session.view.extractionMap;
    assert.equal(ext.map.version, 4);
    assert.equal(ext.map.nodes.length, 70);
    const gate = ext.map.edges.find(
        (e) =>
            e.crossSector &&
            e.sectors.includes(ext.map.startSectorId) &&
            e.sectors.includes(ext.map.startInnerSectorId)
    );
    const startGateNode =
        extractionNodeById(ext.map, gate.from).sectorId === ext.map.startSectorId
            ? gate.from
            : gate.to;
    for (const step of shortestPath(ext.map, ext.currentNodeId, startGateNode, new Set([ext.map.startSectorId])).slice(1)) {
        assert.equal(session.execute({ type: 'enter-node', id: step }).ok, true);
        finishNodeInteraction();
    }
    assert.ok(session.view.extractionMap.battlesCompleted >= 2, 'start diameter spine should include >=2 battles');

    // ViewModel shows zero-erosion danger-tier preview popup before opening the gate.
    const previewView = buildParchmentMapView(session.view, gate.id, 1440, 900, false);
    assert.ok(previewView.previewPopup);
    assert.equal(previewView.previewPopup.title, '开启区域石门');
    assert.equal(previewView.previewPopup.confirmActionId, `gate-breach-${gate.id}`);

    // Open gate, reload from SaveRepository and verify progress and battlesCompleted persist identically.
    assert.equal(session.execute({ type: 'breach-gate', edgeId: gate.id }).ok, true);
    const savedAfterBreach = session.game.exportState();
    session = open();
    assert.equal(session.restored, true);
    assert.deepEqual(session.game.exportState(), savedAfterBreach);
    assert.equal(session.view.extractionMap.breachCount, 1);
    assert.equal('pendingErodedBattle' in session.view.extractionMap, false);

    // Walk into Boss: stays in 'map' phase, exposes canChallengeBoss=true, canExtract=false.
    const map = session.view.extractionMap.map;
    const bossPath = shortestPath(
        map,
        session.view.extractionMap.currentNodeId,
        map.bossNodeId,
        new Set(session.view.extractionMap.revealedSectors)
    );
    for (const step of bossPath.slice(1)) {
        assert.equal(session.execute({ type: 'enter-node', id: step }).ok, true);
        finishNodeInteraction();
    }
    assert.equal(session.view.phase, 'map');
    assert.equal(session.view.extractionMap.currentNodeId, map.bossNodeId);
    assert.equal(session.view.canChallengeBoss, true);
    assert.equal(session.view.canChooseMapExit, false);

    // ViewModel exposes canChallengeBoss button.
    const bossHubView = buildParchmentMapView(session.view, '', 1440, 900, false);
    assert.equal(bossHubView.canChallengeBoss, true);

    // Explicitly challenge Boss and defeat it -> unlocks return-to-camp & descend deeper!
    assert.equal(session.execute({ type: 'challenge-boss' }).ok, true);
    assert.equal(session.view.phase, 'battle');
    assert.equal(session.view.battle.enemy, 'lamp-court-warden');
    finishNodeInteraction();
    assert.equal(session.view.phase, 'map');
    assert.equal(session.view.extractionMap.bossDefeated, true);
    assert.equal(session.view.canChallengeBoss, false);
    assert.equal(session.view.canChooseMapExit, true);
    assert.equal(session.view.canDescendDeeper, true);

    // Also verify high-count backtracking (>100 visited entries) round-trips save validation cleanly.
    const neighbor = otherEndpoint(adjacentEdges(map, map.bossNodeId)[0], map.bossNodeId);
    for (let i = 0; i < 60; i++) {
        assert.equal(session.execute({ type: 'enter-node', id: neighbor }).ok, true);
        assert.equal(session.execute({ type: 'enter-node', id: map.bossNodeId }).ok, true);
    }
    assert.ok(session.view.visited.length > 110);
    session = open();
    assert.equal(session.restored, true);
    assert.ok(session.view.visited.length > 110);

    // Extract safely from mainRiftNodeId with a supply card in backpack.
    session.game.inventoryRules.addDiscovery('salvage_rope', 'base');
    const rift = extractionNodeById(map, map.mainRiftNodeId);
    if (!session.game.extractionMap.revealedSectors.includes(rift.sectorId)) {
        session.game.extractionMap.revealedSectors.push(rift.sectorId);
    }
    const riftNeighbor = otherEndpoint(adjacentEdges(map, rift.id)[0], rift.id);
    session.game.extractionMap.currentNodeId = riftNeighbor;
    assert.equal(session.execute({ type: 'enter-node', id: rift.id }).ok, true);
    assert.equal(session.view.canChooseMapExit, true);
    assert.equal(session.view.canDescendDeeper, false);
    assert.equal(session.execute({ type: 'choose-map-exit', destination: 'camp' }).ok, true);
    assert.equal(session.view.phase, 'shelter');
    assert.ok((session.view.storedSupplies?.salvage_rope ?? 0) >= 1);
    // Verify save reloads cleanly at camp after extraction.
    const reloadedAtCamp = open();
    assert.equal(reloadedAtCamp.restored, true);
    assert.equal(reloadedAtCamp.view.phase, 'shelter');
    assert.equal(reloadedAtCamp.view.visited.length, 0);
});
