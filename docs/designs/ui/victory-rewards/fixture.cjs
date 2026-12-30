// Walk the final fight with the existing rules pilot. Only the starting map position is a fixture.
const path = require('node:path'),
    root = path.resolve(__dirname, '../../../..');
const load = require(path.join(root, 'tools/load-ts.cjs')).createGameLoader();
const { GameSession } = load(path.join(root, 'assets/game/application/GameSession.ts'));
const { decide } = require(path.join(root, 'tools/balance/four-suit.cjs'));
module.exports = (seed = 2, node = 'b0-n7') => {
    const session = new GameSession(seed);
    const g = session.game;
    session.execute({ type: 'start', tier: 'standard' });
    const m = g.extractionMap,
        edge = m.map.edges.find((e) => e.from === node || e.to === node);
    const from = edge.from === node ? edge.to : edge.from;
    m.currentNodeId = from;
    m.revealedSectors = m.map.sectors.map((s) => s.id);
    m.exploredNodeIds = [...new Set([m.map.startNodeId, from])];
    const enter = g.enterNode(node);
    if (!enter.ok || g.phase !== 'battle') throw Error(enter.message);
    const actions = [];
    while (g.phase === 'battle' && actions.length < 80) {
        const action = decide(g, 'balanced'),
            [name, ...args] = action;
        const result = g[name](...args);
        if (!result.ok) throw Error(result.message);
        actions.push(action.filter((v) => v !== undefined));
    }
    const [kind, id, target] = actions.pop();
    if (g.phase !== 'rewards' || kind !== 'play') throw Error('Expected a finishing card');
    return { seed, node, from, actions, id, target };
};
