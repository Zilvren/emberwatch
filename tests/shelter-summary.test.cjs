const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const load = require('./fixtures/archived-cards.cjs').createGameLoader();
const catalog = load(path.join(root, 'assets/game/core/content/CardCatalog.ts'));
const source = structuredClone(require('../assets/resources/data/cards.json'));
source.cards.push({
    id: 'shelter_supply',
    name: '营地测试物资',
    tag: '物资',
    cost: 0,
    weight: 1,
    text: '',
    color: '#9aaf8c',
    art: 'cash',
    role: 'supply',
    initialCount: 0,
    reward: true,
    supplyValue: 4,
    effect: { type: 'none', amount: 0 },
});
catalog.installCatalog(source);
const { GameSession } = load(path.join(root, 'assets/game/application/GameSession.ts'));
const { shelterSummary } = load(
    path.join(root, 'assets/game/presentation/ui/ShelterSummaryModel.ts')
);
function returned({ supplies, health = 20, storedSupplies }) {
    const session = new GameSession(17),
        game = session.game;
    assert.equal(session.execute({ type: 'start', tier: 'emergency' }).ok, true);
    Object.assign(game, {
        expeditionMap: null,
        extractionMap: null,
        fixedDone: true,
        route: 'A',
        pathIndex: game.scenario.routes.A.length,
        supplies,
        health,
        storedSupplies,
    });
    session.advanceTime(1);
    assert.equal(game.phase, 'shelter');
    return session;
}
test('shelter summary has no repair or daily payment and starts a fresh run at full health', () => {
    const session = returned({ supplies: 8, health: 12 }),
        before = shelterSummary(session.view);
    assert.equal(before.repairVisible, false);
    assert.equal(session.game.day, 2);
    assert.equal(before.doneCaption, '开始下一局');
    assert.match(before.values['shelter/repair-hint'], /暂无/);
    assert.match(before.values['shelter/progress-summary'], /已通关 1 次/);
    assert.equal(session.execute({ type: 'start', tier: 'emergency' }).ok, true);
    assert.equal(session.game.phase, 'map');
    assert.equal(session.game.day, 2);
    assert.equal(session.game.supplies, 8);
    assert.equal(session.game.health, 50);
    const starter = Object.entries(source.labyrinth.starter).flatMap(([kind, count]) =>
        Array(count).fill(kind)
    );
    assert.deepEqual(session.game.cards.map((card) => card.kind), starter);
});
test('stored supply cards can be exchanged at any time in the shelter', () => {
    const session = returned({ supplies: 2, storedSupplies: { shelter_supply: 2 } });
    const before = shelterSummary(session.view);
    assert.equal(before.repairVisible, true);
    assert.equal(before.repairCaption, '兑换全部物资卡 · +8 物资');
    assert.equal(session.execute({ type: 'redeem-supplies' }).ok, true);
    assert.equal(session.game.supplies, 10);
    assert.deepEqual(session.game.storedSupplies, {});
    const after = shelterSummary(session.view);
    assert.equal(after.repairVisible, false);
    assert.match(after.values['shelter/repair-hint'], /暂无/);
    assert.equal(session.execute({ type: 'start', tier: 'emergency' }).ok, true);
    assert.equal(session.game.supplies, 10);
});
test('shelter projection shows exploration progress and leaves supplies untouched', () => {
    const session = returned({ supplies: 8, health: 50 }),
        before = session.game.exportState();
    const summary = shelterSummary(session.view);
    assert.equal(summary.repairVisible, false);
    assert.equal(summary.doneCaption, '开始下一局');
    assert.match(summary.values['shelter/progress-summary'], /已通关 1 次/);
    assert.equal(Object.keys(summary.values).some((key) => key.includes('daily')), false);
    assert.deepEqual(session.game.exportState(), before);
    session.advanceTime(100);
    assert.equal(session.game.supplies, 8);
    assert.equal(session.game.day, 2);
});
