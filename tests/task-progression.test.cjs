const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createLoader();
const source = (file) => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
source('core/content/CardCatalog').installCatalog(require('../assets/resources/data/cards.json'));
const { GameSession } = source('application/GameSession');
const { SurvivalGame, MAX_SUPPLY_POINTS } = source('core/SurvivalGame');
const { ASHEN_LABYRINTH_SCENARIO } = source('core/content/GameScenario');
const { SaveRepository } = source('infrastructure/SaveRepository');
const { campJournalPage } = source('presentation/ui/CampViewModel');
const { validateGameState } = source('core/state/GameState');
const { enterOfferedBattle } = require('./fixtures/offered-battle.cjs');
const ok = (result) => assert.ok(result.ok, result.message);
const receipt = { 'enter-labyrinth': 3 };

function memory() {
    const data = new Map();
    return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}
function enter(game, tier = 'emergency') {
    const result = game.start(tier);
    ok(result);
    return result;
}

test('the camp journal shows the goal before departure and pays only on the successful command', () => {
    const storage = memory(),
        open = () => new GameSession(17, new SaveRepository(storage));
    const session = open(),
        initial = session.game.exportState();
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
    const session = new GameSession(17);
    ok(session.execute({ type: 'start', tier: 'emergency' }));
    ok(session.execute({ type: 'enter-node' }));
    ok(session.execute({ type: 'discover', kind: null }));
    enterOfferedBattle(session);
    session.game.health = 1;
    session.game.battle.intent = 'attack';
    session.game.battle.attack = 10;
    ok(session.execute({ type: 'end-turn' }));
    assert.equal(session.view.phase, 'failure');
    const resumed = SurvivalGame.fromState(session.game.exportState());
    ok(resumed.retry());
    assert.equal(resumed.day, 2);
    assert.equal(resumed.supplies, session.view.scenario.initialSupplies);
    assert.equal(campJournalPage(resumed)['camp-journal/heading'], '已完成');
    assert.match(campJournalPage(resumed)['camp-journal/reward'], /已获得.*3 物资点/);
    enter(resumed);
    assert.equal(resumed.supplies, session.view.scenario.initialSupplies);
    assert.deepEqual(resumed.taskRewards, receipt);
});

test('task receipts record the actual payout near the wallet limit', () => {
    for (const room of [0, 1]) {
        const game = new SurvivalGame(1, ASHEN_LABYRINTH_SCENARIO);
        game.supplies = MAX_SUPPLY_POINTS - room;
        enter(game);
        assert.equal(game.supplies, MAX_SUPPLY_POINTS);
        assert.equal(game.taskRewards['enter-labyrinth'], room);
        assert.deepEqual(SurvivalGame.fromState(game.exportState()).taskRewards, game.taskRewards);
        assert.equal(campJournalPage(game)['camp-journal/heading'], '已完成');
    }
});

test('current saves require valid task receipts and exploration counts', () => {
    const game = new SurvivalGame(1, ASHEN_LABYRINTH_SCENARIO);
    for (const change of [
        (s) => { delete s.taskRewards; },
        (s) => { s.taskRewards = []; },
        (s) => { s.taskRewards.missing = 1; },
        (s) => { s.taskRewards['enter-labyrinth'] = -1; },
        (s) => { delete s.mapClears; },
        (s) => { s.mapClears['ashen-labyrinth'] = 0; },
        (s) => { s.phase = 'journal'; },
    ]) {
        const state = game.exportState();
        change(state);
        assert.throws(() => validateGameState(state), /存档字段无效/);
    }
});
