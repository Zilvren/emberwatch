const assert = require('node:assert/strict');

// Follow reachable choices until combat begins (supports both new extractionMap and legacy expeditionMap).
function enterOfferedBattle(session) {
    const take = (command) => {
        const result = session.execute(command);
        assert.ok(result.ok, result.message);
    };
    if (session.view.extractionMap) {
        const ext = session.view.extractionMap;
        const map = ext.map;
        const startSector = map.startSectorId;
        const startId = ext.currentNodeId;
        const target = map.nodes.find(
            (n) =>
                n.sectorId === startSector &&
                n.role === 'monster' &&
                !ext.clearedNodeIds.includes(n.id)
        );
        assert.ok(target, 'expected a monster node in starting outer sector');
        const queue = [startId];
        const parent = new Map([[startId, null]]);
        while (queue.length) {
            const cur = queue.shift();
            if (cur === target.id) break;
            for (const edge of map.edges) {
                if (edge.from !== cur && edge.to !== cur) continue;
                const next = edge.from === cur ? edge.to : edge.from;
                if (parent.has(next)) continue;
                const node = map.nodes.find((n) => n.id === next);
                if (!node || node.sectorId !== startSector) continue;
                parent.set(next, cur);
                queue.push(next);
            }
        }
        const steps = [];
        for (let cur = target.id; cur && cur !== startId; cur = parent.get(cur)) steps.push(cur);
        steps.reverse();
        for (const id of steps) {
            take({ type: 'enter-node', id });
            while (session.view.rewards) take({ type: 'discover', kind: null });
            if (session.view.phase === 'rest') take({ type: 'finish-rest' });
            if (session.view.phase === 'battle') break;
        }
        assert.equal(session.view.phase, 'battle');
        return;
    }
    while (session.view.phase === 'map') {
        const { expeditionMap: map, visited, scenario } = session.view;
        const here = map.points.find(point => point.id === visited.at(-1));
        const exits = here ? here.next : [scenario.fixedNodeId];
        const site = id => scenario.nodes[map.points.find(point => point.id === id)?.room ?? id];
        const id = exits.find(id => site(id).type === 'battle') ?? exits[0];
        assert.ok(id, 'expected a reachable room before the end of the expedition');
        take({ type: 'enter-node', id });
        if (session.view.rewards) take({ type: 'discover', kind: null });
        if (session.view.phase === 'rest') take({ type: 'finish-rest' });
    }
    assert.equal(session.view.phase, 'battle');
}
module.exports = { enterOfferedBattle };
