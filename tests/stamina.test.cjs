const { enterOfferedBattle } = require('./fixtures/offered-battle.cjs');
const { test } = require('node:test'),
    assert = require('node:assert/strict'),
    path = require('node:path'),
    fs = require('node:fs');
const root = path.resolve(__dirname, '..'),
    load = require('./fixtures/archived-cards.cjs').createGameLoader();
const catalog = load(path.join(root, 'assets/game/core/content/CardCatalog.ts'));
catalog.installCatalog(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/resources/data/cards.json'), 'utf8'))
);
const { GameSession } = load(path.join(root, 'assets/game/application/GameSession.ts'));
const { ENTRY_TIERS } = load(path.join(root, 'assets/game/core/content/EntryTiers.ts'));
const { SaveRepository } = load(path.join(root, 'assets/game/infrastructure/SaveRepository.ts'));
const { validateGameState } = load(path.join(root, 'assets/game/core/state/SaveValidation.ts'));
const ok = (result) => assert.equal(result.ok, true, result.message);
const storage = () => {
    const values = new Map();
    return {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
    };
};
function encounter(tier = 'standard', repo) {
    const session = new GameSession(17, repo);
    ok(session.execute({ type: 'start', tier }));
    enterOfferedBattle(session);
    return session;
}
function paidCard(session) {
    for (let turn = 0; turn < 5; turn++) {
        const card = session.game.battle.hand.find(
            (c) => session.game.content.cards[c.kind].cost > 0 && !session.game.cardBlocked(c)
        );
        if (card) return card;
        ok(session.execute({ type: 'end-turn' }));
    }
    throw Error('No paid card drawn');
}

test('new sessions use stamina and charge the selected tier once before exploration', () => {
    for (const id of ['emergency', 'low', 'standard', 'high']) {
        const session = new GameSession(127);
        session.game.supplies = 20;
        const tier = ENTRY_TIERS[id];
        ok(session.execute({ type: 'start', tier: id }));
        assert.equal(session.game.entryTier, id);
        assert.equal(session.game.supplies, 20 - tier.cost + 3);
        const before = session.game.exportState();
        assert.equal(session.execute({ type: 'start', tier: id }).ok, false);
        assert.deepEqual(session.game.exportState(), before);
        enterOfferedBattle(session);
        assert.equal(session.game.battle.stamina, tier.stamina);
        assert.equal(session.game.battle.maxStamina, tier.stamina);
    }
});
test('unaffordable and unknown tiers cannot partially charge or start', () => {
    const session = new GameSession(17),
        before = session.game.exportState();
    assert.equal(session.execute({ type: 'start', tier: 'high' }).ok, false);
    assert.deepEqual(session.game.exportState(), before);
    assert.equal(session.execute({ type: 'start', tier: '__proto__' }).ok, false);
    assert.deepEqual(session.game.exportState(), before);
});
test('zero supplies can use the emergency tier and do not cause in-map supply failure', () => {
    const session = new GameSession(17);
    session.game.supplies = 0;
    ok(session.execute({ type: 'start', tier: 'emergency' }));
    assert.equal(session.game.phase, 'map');
    assert.equal(session.game.supplies, 3);
    enterOfferedBattle(session);
    assert.equal(session.game.battle.maxStamina, 1);
});
test('paid cards consume stamina without spending supplies or freeing carry space', () => {
    const session = encounter(),
        card = paidCard(session),
        game = session.game,
        battle = game.battle;
    const points = game.supplies,
        weight = game.baseWeight,
        stamina = battle.stamina,
        cost = game.content.cards[card.kind].cost;
    ok(session.execute({ type: 'play-card', id: card.id }));
    assert.equal(battle.stamina, stamina - cost);
    assert.equal(game.supplies, points);
    assert.equal(game.baseWeight, weight);
});
test('insufficient stamina blocks the whole action while zero-cost cards remain usable', () => {
    const session = encounter(),
        game = session.game;
    game.battle.stamina = 0;
    const costly = game.battle.hand.find((c) => game.content.cards[c.kind].cost > 0),
        before = game.exportState();
    assert.equal(session.execute({ type: 'play-card', id: costly.id }).ok, false);
    assert.deepEqual(game.exportState(), before);
    const free = { id: 'card-999', kind: 'attack', temporary: false };
    game.battle.hand.push(free);
    ok(session.execute({ type: 'play-card', id: free.id }));
    assert.equal(game.battle.stamina, 0);
});
test('unused stamina never carries into the next turn', () => {
    const session = encounter('low');
    session.game.battle.stamina = 1;
    const supplies = session.game.supplies;
    ok(session.execute({ type: 'end-turn' }));
    assert.equal(session.game.battle.stamina, 2);
    assert.equal(session.game.battle.maxStamina, 2);
    assert.equal(session.game.supplies, supplies);
});
test('supply points have no exploration weight and are collected directly on scavenge', () => {
    const session = new GameSession(17),
        weight = session.game.baseWeight;
    session.game.supplies = 200;
    assert.equal(session.game.baseWeight, weight);
    ok(session.execute({ type: 'start', tier: 'standard' }));
    const ext = session.view.extractionMap;
    const chest = ext.map.nodes.find((n) => n.sectorId === ext.map.startSectorId && n.role === 'chest');
    const queue = [ext.currentNodeId], parent = new Map([[ext.currentNodeId, null]]);
    while (queue.length) {
        const cur = queue.shift();
        if (cur === chest.id) break;
        for (const e of ext.map.edges) {
            if (e.from !== cur && e.to !== cur) continue;
            const next = e.from === cur ? e.to : e.from;
            if (parent.has(next)) continue;
            if (ext.map.nodes.find((n) => n.id === next).sectorId !== ext.map.startSectorId) continue;
            parent.set(next, cur);
            queue.push(next);
        }
    }
    const steps = [];
    for (let c = chest.id; c && c !== ext.currentNodeId; c = parent.get(c)) steps.push(c);
    for (const step of steps.reverse().slice(0, -1)) {
        ext.currentNodeId = step;
        if (!ext.exploredNodeIds.includes(step)) ext.exploredNodeIds.push(step);
        if (!ext.clearedNodeIds.includes(step)) ext.clearedNodeIds.push(step);
    }
    const before = session.game.supplies;
    ok(session.execute({ type: 'enter-node', id: chest.id }));
    assert.ok(session.game.supplies >= before + 2 && session.game.supplies <= before + 3);
    assert.equal(session.game.baseWeight, weight);
});
test('reload preserves spent stamina and chosen tier instead of granting a fresh turn', () => {
    const store = storage(),
        repo = new SaveRepository(store),
        session = encounter('standard', repo),
        card = paidCard(session);
    ok(session.execute({ type: 'play-card', id: card.id }));
    const saved = session.game.exportState(),
        continued = new GameSession(99, new SaveRepository(store));
    assert.equal(continued.restored, true);
    assert.deepEqual(continued.game.exportState(), saved);
    assert.equal(continued.game.entryTier, 'standard');
});
test('invalid stamina budgets and missing active-run tiers are rejected', () => {
    const session = encounter(),
        bad = session.game.exportState();
    bad.battle.stamina = 100;
    assert.throws(() => validateGameState(bad), /stamina/);
    bad.battle.stamina = 1;
    bad.battle.maxStamina = 4;
    assert.throws(() => validateGameState(bad), /maxStamina/);
    bad.battle.maxStamina = 3;
    bad.entryTier = null;
    assert.throws(() => validateGameState(bad), /entry tier/);
});
