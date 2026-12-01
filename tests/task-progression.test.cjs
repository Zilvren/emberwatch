const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createLoader();
const source = file => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
source('core/content/CardCatalog').installCatalog(require('../assets/resources/data/cards.json'));
const { GameSession } = source('application/GameSession');
const { SurvivalGame, MAX_SUPPLY_POINTS } = source('core/SurvivalGame');
const { ASHEN_LABYRINTH_SCENARIO, FIELD_SCENARIO, STAMINA_SCENARIO, TUTORIAL_SCENARIO } = source('core/content/GameScenario');
const { SaveRepository } = source('infrastructure/SaveRepository');
const { campJournalPage } = source('presentation/ui/CampViewModel');
const { validateGameState } = source('core/state/GameState');
const ok = result => assert.ok(result.ok, result.message);
const receipt = { 'enter-labyrinth': 3 };

function memory() {
    const data = new Map();
    return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}
function enter(game, tier = 'emergency') {
    const result = game.start(tier);
    ok(result);
    return result;
}
function oldState(game, phase, journals) {
    const state = game.exportState();
    const milestones = { 'campaign-started': 1 };
    for (const [id, count] of Object.entries(state.mapClears)) milestones['map-cleared:' + id] = count;
    delete state.mapClears;
    delete state.taskRewards;
    return { ...state, schemaVersion: 4, phase, milestones, journalEntries: journals };
}
function saveLegacy(repo, storage, game, version, state) {
    repo.save(game.exportState());
    const { checksum, ...body } = JSON.parse(storage.getItem(repo.key));
    Object.assign(body, { version, state });
    let hash = 2166136261;
    const text = JSON.stringify(body);
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    const encoded = JSON.stringify({ ...body, checksum: (hash >>> 0).toString(16) });
    storage.setItem(repo.key, encoded);
    return encoded;
}

test('the camp journal shows the goal before departure and pays only on the successful command', () => {
    const storage = memory(), open = () => new GameSession(17, new SaveRepository(storage));
    const session = open(), initial = session.game.exportState();
    const page = campJournalPage(session.view);
    assert.equal(page['camp-journal/title'], '进入迷宫');
    assert.match(page['camp-journal/reward'], /3 物资点/);
    assert.equal(session.execute({ type: 'start', tier: 'high' }).ok, false);
    assert.deepEqual(session.game.exportState(), initial);
    const result = session.execute({ type: 'start', tier: 'low' });
    ok(result);
    assert.match(result.message, /进入迷宫.*3 物资点/);
    assert.equal(session.view.phase, 'map');
    assert.equal(session.view.supplies, initial.supplies - 4 + 3);
    assert.equal(session.view.day, 1);
    assert.deepEqual(session.view.taskRewards, receipt);
    assert.deepEqual(open().game.exportState(), session.game.exportState());
    assert.equal(session.execute({ type: 'start' }).ok, false);
    assert.deepEqual(open().game.exportState(), session.game.exportState());
    ok(session.execute({ type: 'new-game' }));
    assert.equal(open().view.phase, 'shelter');
    assert.deepEqual(open().view.taskRewards, {});
});

test('a failed expedition keeps the receipt through recovery, another departure and reload', () => {
    const game = new SurvivalGame(17, ASHEN_LABYRINTH_SCENARIO);
    enter(game);
    const defeated = SurvivalGame.fromState({ ...game.exportState(), health: 0 });
    assert.equal(defeated.phase, 'failure');
    const resumed = SurvivalGame.fromState(defeated.exportState());
    ok(resumed.retry());
    assert.equal(resumed.day, 2);
    assert.equal(resumed.supplies, game.scenario.initialSupplies);
    assert.equal(campJournalPage(resumed)['camp-journal/heading'], '已完成');
    assert.match(campJournalPage(resumed)['camp-journal/reward'], /已获得.*3 物资点/);
    enter(resumed);
    assert.equal(resumed.supplies, game.scenario.initialSupplies);
    assert.deepEqual(resumed.taskRewards, receipt);
});

test('task receipts record the actual payout near the wallet limit and are restricted to the labyrinth', () => {
    for (const room of [0, 1]) {
        const game = new SurvivalGame(1, ASHEN_LABYRINTH_SCENARIO);
        game.supplies = MAX_SUPPLY_POINTS - room;
        enter(game);
        assert.equal(game.supplies, MAX_SUPPLY_POINTS);
        assert.equal(game.taskRewards['enter-labyrinth'], room);
        assert.deepEqual(SurvivalGame.fromState(game.exportState()).taskRewards, game.taskRewards);
        assert.equal(campJournalPage(game)['camp-journal/heading'], '已完成');
    }
    for (const scenario of [STAMINA_SCENARIO, TUTORIAL_SCENARIO]) {
        const game = new SurvivalGame(1, scenario);
        enter(game);
        assert.equal(game.supplies, scenario.initialSupplies);
        assert.deepEqual(game.taskRewards, {});
    }
});

test('v4 opening journal becomes camp, while a signed in-progress expedition is credited exactly once', () => {
    const game = new SurvivalGame(17, ASHEN_LABYRINTH_SCENARIO);
    const departure = { id: 'departure', day: 1, read: false };
    const camp = SurvivalGame.fromState(oldState(game, 'journal', [departure]));
    assert.equal(camp.phase, 'shelter');
    assert.deepEqual(camp.taskRewards, {});
    assert.equal(camp.supplies, 10);

    enter(game, 'standard');
    const state = oldState(game, 'map', [{ ...departure, read: true }]);
    state.supplies = 2; // Eight points paid under the old rules.
    const storage = memory(), repo = new SaveRepository(storage);
    const original = saveLegacy(repo, storage, game, 4, state);
    const open = () => new GameSession(99, new SaveRepository(storage));
    const loaded = open();
    assert.equal(loaded.restored, true);
    assert.deepEqual(loaded.game.exportState(), game.exportState());
    assert.deepEqual(open().game.exportState(), loaded.game.exportState());
    ok(loaded.execute({ type: 'enter-node', id: 'threshold' }));
    assert.equal(storage.getItem(repo.key + '.backup'), original);
    assert.equal(JSON.parse(storage.getItem(repo.key)).version, 5);
    assert.deepEqual(open().game.exportState(), loaded.game.exportState());
});

test('an unread post-clear journal migrates directly to camp, preserving loot and the return day', () => {
    const game = new SurvivalGame(17, ASHEN_LABYRINTH_SCENARIO);
    const old = oldState(game, 'journal', [
        { id: 'departure', day: 1, read: true }, { id: 'labyrinth-cleared', day: 2, read: false },
    ]);
    old.day = 2;
    old.supplies = 7;
    const supply = Object.values(game.content.cards).find(card => card.role === 'supply');
    old.storedSupplies = { [supply.id]: 2 };
    old.milestones['map-cleared:ashen-labyrinth'] = 1;
    const resumed = SurvivalGame.fromState(old);
    assert.equal(resumed.phase, 'shelter');
    assert.equal(resumed.day, 2);
    assert.equal(resumed.supplies, 10);
    assert.deepEqual(resumed.storedSupplies, old.storedSupplies);
    assert.deepEqual(resumed.mapClears, { 'ashen-labyrinth': 1 });
    assert.deepEqual(resumed.taskRewards, receipt);
    enter(resumed, 'standard');
    assert.equal(resumed.supplies, 2);
    assert.equal(resumed.day, 2);
});

test('legacy salt-field counters retain their map identity and repeat clears charge no daily supplies', () => {
    const game = new SurvivalGame(17, FIELD_SCENARIO);
    const raw = oldState(game, 'shelter', [{ id: 'departure', day: 1, read: true }]);
    raw.milestones['map-cleared:stamina-expedition'] = 2;
    raw.day = 4;
    const resumed = SurvivalGame.fromState(raw);
    enter(resumed);
    Object.assign(resumed, { fixedDone: true, route: 'A', pathIndex: resumed.scenario.routes.A.length });
    resumed.advanceTime(1);
    assert.equal(resumed.phase, 'shelter');
    assert.equal(resumed.day, 5);
    assert.equal(resumed.mapClears[FIELD_SCENARIO.id], 3);
    assert.equal(resumed.supplies, raw.supplies);
    assert.deepEqual(resumed.taskRewards, {});
});

test('paid and unpaid v1 tutorial returns convert the day once and unlock formal exploration', () => {
    const game = new SurvivalGame(17, TUTORIAL_SCENARIO);
    enter(game);
    Object.assign(game, { fixedDone: true, route: 'A', pathIndex: 4 });
    game.advanceTime(1);
    for (const phase of ['day2', 'shelter']) {
        const old = game.exportState();
        Object.assign(old, { phase, day: phase === 'day2' ? 2 : 1, supplies: 4,
            scenarioId: TUTORIAL_SCENARIO.id, scenarioVersion: TUTORIAL_SCENARIO.version });
        delete old.schemaVersion;
        delete old.mapClears;
        delete old.taskRewards;
        old.settlement.dailySpent = phase === 'day2' ? 1 : 0;
        const storage = memory(), repo = new SaveRepository(storage);
        const encoded = saveLegacy(repo, storage, game, 1, old);
        const session = new GameSession(99, repo);
        assert.ok(session.restored);
        assert.equal(session.view.scenario.id, STAMINA_SCENARIO.id);
        assert.equal(session.view.day, 2);
        assert.equal(session.view.phase, 'shelter');
        assert.equal(session.view.supplies, 4);
        assert.equal(session.view.mapClears[TUTORIAL_SCENARIO.id], 1);
        ok(session.execute({ type: 'start', tier: 'emergency' }));
        assert.equal(storage.getItem(repo.key + '.backup'), encoded);
        assert.equal(session.view.supplies, 4);
        assert.equal(session.view.day, 2);
    }
});

test('current saves require valid task receipts and exploration counts', () => {
    const game = new SurvivalGame(1, ASHEN_LABYRINTH_SCENARIO);
    for (const change of [
        s => { delete s.taskRewards; }, s => { s.taskRewards = []; },
        s => { s.taskRewards.missing = 1; }, s => { s.taskRewards['enter-labyrinth'] = -1; },
        s => { delete s.mapClears; }, s => { s.mapClears['ashen-labyrinth'] = 0; },
        s => { s.phase = 'journal'; },
    ]) {
        const state = game.exportState();
        change(state);
        assert.throws(() => validateGameState(state), /存档字段无效/);
    }
});
