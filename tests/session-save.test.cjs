const { test } = require('node:test'),
    assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
const load = require('./fixtures/archived-cards.cjs').createGameLoader(),
    root = path.resolve(__dirname, '..');
const catalog = load(path.join(root, 'assets/game/core/content/CardCatalog.ts'));
const original = JSON.parse(
    fs.readFileSync(path.join(root, 'assets/resources/data/cards.json'), 'utf8')
);
catalog.installCatalog(original);
const { SurvivalGame } = load(path.join(root, 'assets/game/core/SurvivalGame.ts'));
const { GameSession } = load(path.join(root, 'assets/game/application/GameSession.ts'));
const { ASHEN_LABYRINTH_SCENARIO } = load(path.join(root, 'assets/game/core/content/GameScenario.ts'));
const { SaveRepository } = load(path.join(root, 'assets/game/infrastructure/SaveRepository.ts'));
const memory = () => ({
    data: new Map(),
    getItem(key) {
        return this.data.get(key) ?? null;
    },
    setItem(key, value) {
        this.data.set(key, value);
    },
});
const ok = (result) => assert.equal(result.ok, true, result.message);
const restore = (g) => SurvivalGame.fromState(JSON.parse(JSON.stringify(g.exportState())));
function battle(seed = 17) {
    const g = new SurvivalGame(seed);
    ok(g.start('standard'));
    g.expeditionMap = null;
    g.extractionMap = null;
    g.fixedDone = true;
    g.route = 'A';
    ok(g.enterNode());
    return g;
}
function enterFirstFeature(session) {
    const ext = session.game.extractionMap;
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
    return chest.id;
}

test('commands persist progress and another session continues without replaying a node cost', () => {
    const storage = memory(),
        s = new GameSession(17, new SaveRepository(storage));
    ok(s.execute({ type: 'start', tier: 'standard' }));
    const chestId = enterFirstFeature(s);
    const before = s.game.supplies;
    ok(s.execute({ type: 'enter-node', id: chestId }));
    const loaded = new GameSession(42, new SaveRepository(storage));
    assert.equal(loaded.restored, true);
    assert.deepEqual(loaded.game.exportState(), s.game.exportState());
    assert.ok(loaded.game.supplies >= before + 2 && loaded.game.supplies <= before + 3);
    assert.equal(loaded.game.phase, 'rewards');
    ok(loaded.execute({ type: 'discover', kind: null }));
    assert.equal(new GameSession(1, new SaveRepository(storage)).game.phase, 'map');
});
test('battle roundtrip preserves random generator, piles, equipment and future draws', () => {
    const g = battle(17);
    for (let turn = 0; turn < 4 && g.phase === 'battle'; turn++) {
        const loaded = restore(g);
        assert.deepEqual(loaded.exportState(), g.exportState());
        ok(g.endTurn());
        ok(loaded.endTurn());
        assert.deepEqual(loaded.exportState(), g.exportState());
    }
});
test('older battle checkpoints discard unknown fields while retaining the deck and campaign progress', () => {
    const game = battle(17);
    const base = game.exportState();
    const resumed = SurvivalGame.fromState({ ...base, logs: ['先出闪避，再出攻击。'] });
    assert.deepEqual(resumed.exportState(), base);
    assert.ok(!Object.hasOwn(resumed, 'logs'));
    ok(game.endTurn());
    ok(resumed.endTurn());
    assert.deepEqual(resumed.exportState(), game.exportState());
});
test('a saved four-card turn resumes exactly and the next turn draws five without losing cards', () => {
    const state = battle(17).exportState();
    assert.equal(state.battle.hand.length, 5);
    // Reconstruct a first turn saved under the previous four-card draw rule.
    state.battle.draw.unshift(state.battle.hand.pop());
    const resumed = SurvivalGame.fromState(state);
    assert.deepEqual(resumed.exportState(), state);
    assert.equal(resumed.battle.hand.length, 4);
    const ids = [...state.battle.hand, ...state.battle.draw, ...state.battle.discard]
        .map((card) => card.id)
        .sort();
    ok(resumed.endTurn());
    assert.equal(resumed.battle.hand.length, 5);
    assert.deepEqual(
        [...resumed.battle.hand, ...resumed.battle.draw, ...resumed.battle.discard]
            .map((card) => card.id)
            .sort(),
        ids
    );
    const draw = resumed.lastCombatEvents.find((event) => event.type === 'draw-cards');
    assert.equal(draw.requested, 5);
    assert.equal(draw.drawn, 5);
    assert.equal(draw.reshuffled, state.battle.draw.length < 5);
});
test('equipped weapons and generated temporary card ids survive restore without duplicates', () => {
    const g = battle(17);
    const ownedKnife = g.inventoryRules.addDiscovery('knife');
    g.battle.hand.push({ id: ownedKnife.id, kind: 'knife', origin: ownedKnife.id, temporary: false });
    ok(g.play(ownedKnife.id));
    ok(g.endTurn());
    const loaded = restore(g);
    assert.equal(loaded.battle.weapon.kind, 'knife');
    ok(g.endTurn());
    ok(loaded.endTurn());
    assert.deepEqual(loaded.exportState(), g.exportState());
    const cards = [
        ...loaded.battle.hand,
        ...loaded.battle.draw,
        ...loaded.battle.discard,
        loaded.battle.weapon,
    ];
    assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
});
test('restoration makes independent copies of inventory and battle state', () => {
    const g = battle(),
        state = g.exportState(),
        loaded = SurvivalGame.fromState(state);
    state.cards[0].selected = false;
    state.battle.hand.length = 0;
    assert.ok(loaded.battle.hand.length > 0);
    assert.equal(loaded.cards[0].selected, true);
});
test('return to shelter survives reload without a daily payment', () => {
    const g = new SurvivalGame(2);
    ok(g.start('emergency'));
    g.expeditionMap = null;
    g.extractionMap = null;
    g.fixedDone = true;
    g.route = 'A';
    g.pathIndex = g.scenario.routes.A.length;
    g.phase = 'map';
    g.supplies = 5;
    g.health = 20;
    g.advanceTime(1);
    const loaded = restore(g);
    assert.equal(loaded.phase, 'shelter');
    assert.equal(loaded.mapClears[ASHEN_LABYRINTH_SCENARIO.id], 1);
    assert.equal(loaded.supplies, 5);
    assert.equal(loaded.day, 2);
    assert.equal('dailySpent' in loaded.settlement, false);
    assert.deepEqual(restore(loaded).exportState(), loaded.exportState());
});
test('automatic return-to-shelter transition is saved by the application session', () => {
    const storage = memory(),
        s = new GameSession(2, new SaveRepository(storage));
    ok(s.execute({ type: 'start', tier: 'emergency' }));
    s.game.expeditionMap = null;
    s.game.extractionMap = null;
    s.game.fixedDone = true;
    s.game.route = 'A';
    s.game.pathIndex = s.game.scenario.routes.A.length;
    s.advanceTime(1);
    const loaded = new GameSession(99, new SaveRepository(storage));
    assert.equal(loaded.game.phase, 'shelter');
    assert.equal(loaded.game.mapClears[ASHEN_LABYRINTH_SCENARIO.id], 1);
    assert.deepEqual(loaded.game.exportState(), s.game.exportState());
});
test('a damaged primary save recovers its previous valid checkpoint and retains that backup', () => {
    const storage = memory(),
        repo = new SaveRepository(storage),
        s = new GameSession(2, repo);
    ok(s.execute({ type: 'start', tier: 'emergency' }));
    const chestId = enterFirstFeature(s);
    const checkpoint = storage.getItem(repo.key);
    ok(s.execute({ type: 'enter-node', id: chestId }));
    storage.setItem(repo.key, 'damaged');
    const loaded = new GameSession(99, new SaveRepository(storage));
    assert.equal(loaded.game.phase, 'map');
    assert.match(loaded.startupMessage, /备份/);
    const resumedChest = enterFirstFeature(loaded);
    ok(loaded.execute({ type: 'enter-node', id: resumedChest }));
    assert.equal(storage.getItem(repo.key + '.backup'), checkpoint);
    assert.equal(new GameSession(3, new SaveRepository(storage)).game.phase, 'rewards');
});
test('unsupported save versions are preserved until the player explicitly starts a new game', () => {
    const storage = memory(),
        repo = new SaveRepository(storage),
        s = new GameSession(2, repo);
    ok(s.execute({ type: 'start', tier: 'emergency' }));
    const envelope = JSON.parse(storage.getItem(repo.key));
    envelope.version = 99;
    const future = JSON.stringify(envelope);
    storage.setItem(repo.key, future);
    const loaded = new GameSession(99, new SaveRepository(storage));
    assert.equal(loaded.restored, false);
    assert.match(loaded.startupMessage, /版本/);
    loaded.execute({ type: 'start', tier: 'emergency' });
    assert.equal(storage.getItem(repo.key), future);
    ok(loaded.execute({ type: 'new-game' }));
    assert.notEqual(storage.getItem(repo.key), future);
    assert.equal(new GameSession(3, new SaveRepository(storage)).game.phase, 'shelter');
});
test('changed card definitions block overwrite instead of silently dropping owned cards', () => {
    const storage = memory(),
        repo = new SaveRepository(storage),
        s = new GameSession(2, repo);
    ok(s.execute({ type: 'start', tier: 'emergency' }));
    const before = storage.getItem(repo.key);
    const changed = JSON.parse(JSON.stringify(original));
    changed.cards.find((card) => card.id === 'lab_throw_stone').name += '（测试）';
    catalog.installCatalog(changed);
    try {
        const loaded = new GameSession(3, new SaveRepository(storage));
        assert.equal(loaded.restored, false);
        assert.match(loaded.startupMessage, /卡牌配置/);
        loaded.execute({ type: 'start', tier: 'emergency' });
        assert.equal(storage.getItem(repo.key), before);
    } finally {
        catalog.installCatalog(original);
    }
});
test('storage quota failure does not crash gameplay or replace the last valid save', () => {
    const storage = memory(),
        repo = new SaveRepository(storage),
        s = new GameSession(2, repo);
    ok(s.execute({ type: 'start', tier: 'emergency' }));
    const chestId = enterFirstFeature(s);
    const before = storage.getItem(repo.key);
    storage.setItem = () => {
        throw Error('quota');
    };
    ok(s.execute({ type: 'enter-node', id: chestId }));
    assert.equal(s.game.phase, 'rewards');
    assert.equal(storage.getItem(repo.key), before);
    assert.match(s.saveStatus, /保存失败/);
});
test('invalid or unknown input commands do not mutate progress or write a new save', () => {
    const storage = memory(),
        repo = new SaveRepository(storage),
        s = new GameSession(2, repo);
    ok(s.execute({ type: 'start', tier: 'emergency' }));
    const before = storage.getItem(repo.key),
        state = s.game.exportState();
    assert.equal(s.execute({ type: 'choose-route', route: 'C' }).ok, false);
    assert.equal(s.execute({ type: 'unknown' }).ok, false);
    assert.deepEqual(s.game.exportState(), state);
    assert.equal(storage.getItem(repo.key), before);
});
test('saved state validation rejects broken phase relationships, missing cards, duplicate ids and non-finite numbers', () => {
    const g = battle(),
        good = g.exportState();
    for (const mutate of [
        (s) => (s.battle = null),
        (s) => (s.cards[0].kind = 'missing'),
        (s) => (s.cards[1].id = s.cards[0].id),
        (s) => (s.supplies = NaN),
        (s) => (s.nextId = 0),
        (s) => (s.randomState = 0),
        (s) => s.battle.hand.push(s.battle.hand[0]),
    ]) {
        const bad = JSON.parse(JSON.stringify(good));
        mutate(bad);
        assert.throws(() => SurvivalGame.fromState(bad), /存档/);
    }
});
test('scenario enemy definitions are copied per game instance without mutating the base scenario', () => {
    const definition = {
        ...structuredClone(ASHEN_LABYRINTH_SCENARIO),
        enemies: {
            ...structuredClone(ASHEN_LABYRINTH_SCENARIO.enemies),
            'ash-moth': { ...ASHEN_LABYRINTH_SCENARIO.enemies['ash-moth'], hp: 8, attack: 1, strongAttack: 3 },
        },
    };
    const g = new SurvivalGame(3, definition);
    ok(g.start('emergency'));
    g.expeditionMap = null;
    g.extractionMap = null;
    g.fixedDone = true;
    g.route = 'A';
    ok(g.enterNode());
    assert.equal(g.battle.hp, 8);
    assert.equal(g.content.enemies.plans['ash-moth'].hp, 20);
    assert.equal(new SurvivalGame(3).scenario.enemies['ash-moth'].hp, undefined);
});
