const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('./archived-cards.cjs').createGameLoader();
const from = file => load(path.join(__dirname, '../../assets/game', file + '.ts'));
from('core/content/CardCatalog').installCatalog(require('../../assets/resources/data/cards.json'));
const { GameSession } = from('application/GameSession');
const { SaveRepository } = from('infrastructure/SaveRepository');
const { nextMapNodes, expeditionRoomId } = from('core/content/ExpeditionMap');

// Start at the node immediately adjacent to the campfire in a real generated extraction expedition.
function restCheckpoint({ cargo = true, materials = true } = {}) {
    const { seed } = require('../../tools/qa/plateau-opening.cjs');
    const fresh = new GameSession(seed);
    assert.ok(fresh.execute({ type: 'start', tier: 'emergency' }).ok);
    const state = fresh.game.exportState();
    const ext = state.extractionMap;
    const startSector = ext.map.startSectorId;
    const campfire = ext.map.nodes.find((n) => n.sectorId === startSector && n.role === 'campfire');
    assert.ok(campfire, 'The starting sector should include a campfire rest stop');
    const queue = [ext.currentNodeId];
    const parent = new Map([[ext.currentNodeId, null]]);
    while (queue.length) {
        const cur = queue.shift();
        if (cur === campfire.id) break;
        for (const edge of ext.map.edges) {
            if (edge.from !== cur && edge.to !== cur) continue;
            const next = edge.from === cur ? edge.to : edge.from;
            if (parent.has(next)) continue;
            const node = ext.map.nodes.find((n) => n.id === next);
            if (!node || node.sectorId !== startSector) continue;
            parent.set(next, cur);
            queue.push(next);
        }
    }
    const pathToFire = [];
    for (let cur = campfire.id; cur !== null; cur = parent.get(cur)) pathToFire.push(cur);
    pathToFire.reverse();
    // Advance up to the node right before the campfire and mark intermediate nodes explored/cleared.
    for (const id of pathToFire.slice(0, -1)) {
        ext.currentNodeId = id;
        if (!ext.exploredNodeIds.includes(id)) ext.exploredNodeIds.push(id);
        if (!ext.clearedNodeIds.includes(id)) ext.clearedNodeIds.push(id);
        if (state.visited[state.visited.length - 1] !== id) state.visited.push(id);
    }
    const node = campfire.id;
    state.health = 5;
    state.storedSupplies = { salvage_rope: 2 };
    function add(kind, zone = 'base') {
        const definition = fresh.view.content.cards[kind], supply = definition.role === 'supply';
        state.cards.push({ kind, id: 'card-' + ++state.nextId, zone, selected: !supply,
            found: true, ...(supply ? { packedWeight: definition.weight } : {}) });
    }
    if (materials) for (let i = 0; i < 2; i++) { add('knife'); add('long_wood_stick'); }
    if (Array.isArray(cargo)) {
        for (const [kind, zone] of cargo) add(kind, zone);
    } else if (cargo) {
        for (let i = 0; i < 7; i++) add('salvage_rope');
        add('salvage_rope', 'overflow');
        add('salvage_rope', 'overflow');
    }
    const disk = new Map();
    const storage = { getItem: key => disk.get(key) ?? null, setItem: (key, value) => disk.set(key, value) };
    const repo = new SaveRepository(storage);
    repo.save(state);
    assert.ok(disk.get(repo.key), repo.warning);
    function resume() {
        const session = new GameSession(seed, new SaveRepository(storage));
        assert.ok(session.restored, session.startupMessage);
        return session;
    }
    function withState(before) {
        repo.save(before);
        assert.ok(!repo.warning, repo.warning);
        return { before, node: null, disk, key: repo.key, resume };
    }
    return { before: state, node, disk, key: repo.key, resume, withState };
}
// A second, independent checkpoint for verifying settlement without changing the
// cargo under test. Entering the rift and extracting still use real commands.
function beforeRift(state) {
    const copy = structuredClone(state);
    const e = copy.extractionMap;
    const rift = e.map.mainRiftNodeId;
    const edge = e.map.edges.find(l => l.from === rift || l.to === rift);
    const near = edge.from === rift ? edge.to : edge.from;
    e.currentNodeId = near;
    e.exploredNodeIds = [...new Set([...e.exploredNodeIds, near])];
    e.revealedSectors = e.map.sectors.map(s => s.id);
    return { state: copy, rift };
}
module.exports = { restCheckpoint, beforeRift };
