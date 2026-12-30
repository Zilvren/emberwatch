const { test } = require('node:test');
const assert = require('node:assert/strict');
const { openEngine, recordCampaign } = require('./fixtures/campaign.cjs');
const engine = openEngine();

function saveDisk() {
    const data = new Map();
    return {
        data,
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, val) => data.set(key, val),
    };
}

for (const [seed, destination] of [
    [17, 'boss'],
    [8, 'rift'], // This route reaches two living enemies and saves between their actions.
    [19, 'loss'],
]) {
    test('saved campaign matches uninterrupted commands · ' + destination, () => {
        const reference = recordCampaign(engine, seed, destination);
        assert.equal(reference.outcome, destination === 'loss' ? 'failure' : 'shelter');
        const disk = saveDisk();
        const open = () => new engine.GameSession(seed, new engine.SaveRepository(disk));
        const control = new engine.GameSession(seed);
        let actual = open(),
            groupCheckpoint = false;
        for (const command of reference.commands) {
            const previousEvents = control.view.lastCombatEvents;
            const expected = control.execute(command);
            assert.deepEqual(actual.execute(command), expected);
            // Non-combat commands leave the last presentation batch untouched. Loading must never replay it.
            const emitted = control.view.lastCombatEvents;
            assert.deepEqual(
                actual.view.lastCombatEvents,
                previousEvents === emitted ? [] : emitted,
                command.type
            );
            assert.equal(actual.saveWarning, '', command.type);
            if (actual.view.battle?.pendingEnemy !== undefined) groupCheckpoint = true;
            actual = open();
            assert.ok(actual.restored, actual.startupMessage);
            assert.deepEqual(actual.view.lastCombatEvents, []);
            assert.deepEqual(actual.game.exportState(), control.game.exportState(), command.type);
        }
        if (destination === 'rift')
            assert.ok(groupCheckpoint, 'restore after first of two enemy actions');
        assert.equal(actual.view.day, 2);
        assert.equal(actual.view.phase, 'shelter');
        assert.equal(actual.view.mapClears['ashen-labyrinth'] ?? 0, destination === 'boss' ? 1 : 0);
        assert.deepEqual(actual.game.exportState(), reference.state);
    });
}

test('v6 disk keeps old-reader compatibility fields, while deleted flags cannot suppress battle rewards', () => {
    const disk = saveDisk(),
        repo = new engine.SaveRepository(disk);
    const session = new engine.GameSession(17, repo);
    assert.ok(session.execute({ type: 'start', tier: 'standard' }).ok);
    const wire = JSON.parse(disk.getItem(repo.key)).state;
    assert.equal(wire.extractionMap.pendingErodedBattle, false);
    assert.deepEqual(wire.extractionMap.erodedNodeIds, []);
    const loaded = repo.load().state;
    assert.equal('pendingErodedBattle' in loaded.extractionMap, false);
    assert.equal('erodedNodeIds' in loaded.extractionMap, false);
    assert.deepEqual(loaded, session.game.exportState());
});

test('broken topology, progress and room linkage are rejected before replacing a good save', () => {
    const disk = saveDisk(),
        repo = new engine.SaveRepository(disk);
    const session = new engine.GameSession(17, repo);
    session.execute({ type: 'start', tier: 'standard' });
    const bytes = disk.getItem(repo.key);
    for (const corrupt of [
        (ext) => ext.map.edges.pop(),
        (ext) => {
            ext.map.edges[0] = ext.map.edges[1];
        },
        (ext) => {
            ext.map.edges[0].to = ext.map.edges[0].from;
        },
        (ext) => {
            ext.map.edges[1].crossSector = !ext.map.edges[1].crossSector;
        },
        (ext) => ext.map.sectors[0].nodeIds.push(ext.map.startNodeId),
        (ext) => {
            ext.map.nodes[0].x = Infinity;
        },
        (ext) => {
            ext.bossDefeated = true;
        },
        (ext) => ext.exploredNodeIds.push(ext.currentNodeId),
        (ext) => ext.clearedNodeIds.push(ext.map.mainRiftNodeId),
        (ext) => {
            ext.currentNodeId = ext.map.mainRiftNodeId;
        },
        (ext) => {
            ext.activeNode = ext.currentNodeId;
        },
    ]) {
        const state = session.game.exportState();
        corrupt(state.extractionMap);
        repo.save(state);
        assert.match(repo.warning, /存档字段无效/);
        assert.equal(disk.getItem(repo.key), bytes);
        assert.equal(disk.getItem(repo.key + '.backup'), null);
    }
});

test('backup eligibility is not cached across changed bytes from another writer', () => {
    const disk = saveDisk(),
        repo = new engine.SaveRepository(disk);
    const session = new engine.GameSession(33, repo);
    session.execute({ type: 'start', tier: 'standard' });
    const first = disk.getItem(repo.key);
    repo.save(session.game.exportState());
    assert.equal(disk.getItem(repo.key + '.backup'), first);
    disk.setItem(repo.key, '{broken');
    repo.save(session.game.exportState());
    assert.equal(disk.getItem(repo.key + '.backup'), first);
    assert.equal(repo.warning, '');
});

test('a long backtrack keeps all visits without exceeding the previous v6 window', () => {
    const session = new engine.GameSession(17);
    for (const command of recordCampaign(engine, 17, 'boss').commands) {
        assert.ok(session.execute(command).ok);
        const map = session.view.extractionMap;
        if (session.view.phase === 'map' && map.currentNodeId !== map.map.startNodeId) break;
    }
    const progress = session.view.extractionMap;
    const from = progress.currentNodeId,
        to = progress.map.startNodeId;
    const supplies = session.view.supplies;
    for (let i = 0; i < 2020; i++)
        assert.ok(session.execute({ type: 'enter-node', id: i % 2 ? from : to }).ok);
    assert.equal(session.view.supplies, supplies);
    const disk = saveDisk(),
        repo = new engine.SaveRepository(disk);
    const state = session.game.exportState();
    repo.save(state);
    assert.equal(repo.warning, '');
    const body = JSON.parse(disk.getItem(repo.key));
    assert.equal(body.state.visited.length, 2000);
    assert.deepEqual(body.state.visited, state.visited.slice(-2000));
    assert.equal(body.earlierVisits.length + 2000, state.visited.length);
    const reopened = new engine.GameSession(99, new engine.SaveRepository(disk));
    assert.ok(reopened.restored, reopened.startupMessage);
    assert.deepEqual(reopened.game.exportState(), state);
    assert.ok(reopened.execute({ type: 'enter-node', id: to }).ok);
    assert.equal(reopened.saveWarning, '');
    assert.deepEqual(repo.load().state.visited, state.visited.concat(to));
});
