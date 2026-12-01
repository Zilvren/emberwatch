const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../../tools/load-ts.cjs').createLoader();
const from = file => load(path.join(__dirname, '../../assets/game', file + '.ts'));
from('core/content/CardCatalog').installCatalog(require('../../assets/resources/data/cards.json'));
const { GameSession } = from('application/GameSession');
const { SaveRepository } = from('infrastructure/SaveRepository');
const { nextMapNodes, expeditionRoomId } = from('core/content/ExpeditionMap');
const { enterMapRoom } = from('core/content/ExplorationTrail');
const { completeExplorationNode } = from('core/systems/RuleContext');

// Start at the last map decision before the first fire in a real generated expedition.
function restCheckpoint({ cargo = true, materials = true } = {}) {
    const seed = 17;
    const fresh = new GameSession(seed);
    assert.ok(fresh.execute({ type: 'start', tier: 'emergency' }).ok);
    const state = fresh.game.exportState(), scenario = fresh.view.scenario;
    let node = nextMapNodes(state.expeditionMap)[0];
    while (scenario.nodes[expeditionRoomId(state.expeditionMap, node)].type !== 'rest') {
        state.expeditionMap = enterMapRoom(state.expeditionMap, node, scenario.nodes);
        completeExplorationNode(state, node, scenario.fixedNodeId);
        node = nextMapNodes(state.expeditionMap, node)[0];
        assert.ok(node, 'The expedition should reach a rest stop');
    }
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
module.exports = { restCheckpoint };
