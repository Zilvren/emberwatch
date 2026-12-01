const assert = require('node:assert/strict');

// Some seeds offer only scavenging first. Follow reachable choices until combat begins.
function enterOfferedBattle(session) {
    while (session.view.phase === 'map') {
        const { expeditionMap: map, visited, scenario } = session.view;
        const here = map.points.find(point => point.id === visited.at(-1));
        const exits = here ? here.next : [scenario.fixedNodeId];
        const site = id => scenario.nodes[map.points.find(point => point.id === id)?.room ?? id];
        const id = exits.find(id => site(id).type === 'battle') ?? exits[0];
        assert.ok(id, 'expected a reachable room before the end of the expedition');
        const take = command => {
            const result = session.execute(command);
            assert.ok(result.ok, result.message);
        };
        take({ type: 'enter-node', id });
        if (session.view.rewards) take({ type: 'discover', kind: null });
        if (session.view.phase === 'rest') take({ type: 'finish-rest' });
    }
    assert.equal(session.view.phase, 'battle');
}
module.exports = { enterOfferedBattle };
