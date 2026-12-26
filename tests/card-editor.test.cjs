const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { createGameLoader } = require('./fixtures/archived-cards.cjs');
const { createEditorServer } = require('../tools/card-editor-server.cjs');
const root = path.resolve(__dirname, '..');
const base = () => JSON.parse(fs.readFileSync(path.join(root, 'assets/resources/data/cards.json'), 'utf8'));
const schema = createGameLoader()(path.join(root, 'assets/game/core/content/CardCatalog.ts'));
function gameWith(catalog) {
    const load = createGameLoader();
    load(path.join(root, 'assets/game/core/content/CardCatalog.ts')).installCatalog(catalog);
    return load(path.join(root, 'assets/game/core/SurvivalGame.ts'));
}
const newCard = (id = 'editor_test') => ({
    id,
    name: '编辑器测试卡',
    tag: '技能 · 攻击',
    cost: 2,
    weight: 0,
    text: '配置驱动',
    color: '#c29060',
    art: 'heavy',
    role: 'normal',
    initialCount: 0,
    reward: false,
    chapter: 'ashen-labyrinth',
    effect: { type: 'damage', amount: 8 },
});
function battle(Game) {
    const game = new Game(17);
    game.start('standard');
    game.expeditionMap = null;
    game.combatRules.startBattle('ash-moth');
    return game;
}

test('new IDs enter the starter deck and discovery pool and use configured cost and damage', () => {
    const catalog = base(),
        custom = newCard();
    catalog.cards.push(custom);
    catalog.labyrinth.starter[custom.id] = 1;
    catalog.labyrinth.discoveryPool.push(custom.id);
    const { SurvivalGame } = gameWith(catalog),
        game = new SurvivalGame(17);
    game.start('standard');
    assert.ok(game.cards.some((card) => card.kind === custom.id));
    assert.equal(game.baseWeight, 0);
    const combat = battle(SurvivalGame);
    combat.battle.hp = 20;
    combat.battle.hand = [{ id: 'new', kind: custom.id, temporary: false }];
    assert.equal(combat.play('new').ok, true);
    assert.equal(combat.battle.hp, 12);
    assert.equal(combat.battle.stamina, 1);
});
test('editing an existing card changes its actual damage, not only its displayed description', () => {
    const catalog = base();
    catalog.cards.find((card) => card.id === 'lab_throw_stone').effect.amount = 9;
    const { SurvivalGame, CARD } = gameWith(catalog),
        game = battle(SurvivalGame);
    game.battle.hp = 20;
    game.battle.hand = [{ id: 'edited', kind: 'lab_throw_stone', temporary: false }];
    game.play('edited');
    assert.equal(game.battle.hp, 11);
    assert.equal(schema.effectSummary(CARD.lab_throw_stone), '造成 9 点伤害');
});
test('custom block and healing retain block duration and the health cap', () => {
    const catalog = base();
    const guard = newCard('custom_guard'),
        heal = newCard('custom_heal');
    guard.cost = 1;
    heal.cost = 1;
    guard.effect = { type: 'block', amount: 7 };
    heal.effect = { type: 'heal', amount: 4 };
    catalog.cards.push(guard, heal);
    const { SurvivalGame } = gameWith(catalog),
        game = battle(SurvivalGame);
    game.battle.hand = [
        { id: 'guard', kind: guard.id, temporary: false },
        { id: 'heal', kind: heal.id, temporary: false },
    ];
    game.health = 48;
    assert.equal(game.play('guard').ok, true);
    assert.equal(game.battle.block, 7);
    assert.equal(game.play('heal').ok, true);
    assert.equal(game.health, 50);
    game.endTurn();
    assert.equal(game.battle.block, 0);
    assert.match(game.cardBlocked({ kind: heal.id }), /血量已满/);
});
test('weapons generate their configured temporary card next turn and respect weapon slots', () => {
    const catalog = base();
    const temporary = newCard('custom_slash');
    delete temporary.chapter;
    Object.assign(temporary, { role: 'temporary', initialCount: 0, reward: false, weight: 0 });
    temporary.effect.amount = 9;
    catalog.cards.push(temporary);
    catalog.cards.find((card) => card.id === 'knife').effect.generatedCard = temporary.id;
    const { SurvivalGame } = gameWith(catalog),
        game = battle(SurvivalGame);
    game.battle.hand = [{ id: 'weapon', kind: 'knife', temporary: false }];
    game.play('weapon');
    assert.equal(game.battle.hand.length, 0);
    game.endTurn();
    assert.ok(game.battle.hand.some((card) => card.kind === temporary.id && card.temporary));
    assert.equal(game.battle.weapons.length, 1);
});
test('deleting an ordinary definition removes it from discovery pools and catalog', () => {
    const catalog = base();
    catalog.cards = catalog.cards.filter((card) => card.id !== 'evade');
    catalog.labyrinth.discoveryPool = catalog.labyrinth.discoveryPool.filter((id) => id !== 'evade');
    const { SurvivalGame, CARD, REWARD_POOL } = gameWith(catalog),
        game = new SurvivalGame(1);
    game.start('emergency');
    assert.equal(CARD.evade, undefined);
    assert.ok(!REWARD_POOL.includes('evade'));
    assert.ok(!game.cards.some((card) => card.kind === 'evade'));
});
test('invalid definitions, dangling references and deleting system cards are rejected', () => {
    const changes = [
        (c) => c.cards.push({ ...c.cards[0] }),
        (c) => { c.cards[0].cost = -1; },
        (c) => { c.cards[0].name = 42; },
        (c) => { c.cards = c.cards.filter((card) => card.id !== 'attack'); },
        (c) => { c.cards.find((card) => card.id === 'knife').effect.generatedCard = 'missing'; },
        (c) => { c.fixedReward = 'missing'; },
        (c) => c.cards.forEach((card) => { card.reward = false; }),
        (c) => { c.cards.find((card) => card.id === 'knife').initialCount = 9; },
        (c) => { c.cards[0].id = 'constructor'; },
    ];
    for (const change of changes) {
        const catalog = base();
        change(catalog);
        assert.throws(() => schema.validateCatalog(catalog), schema.CatalogError);
    }
});
test('invalid install does not replace the last valid catalog', () => {
    const load = createGameLoader(),
        catalog = load(path.join(root, 'assets/game/core/content/CardCatalog.ts'));
    const valid = catalog.installCatalog(base());
    const expectedPoolLength = catalog.REWARD_POOL.length;
    const invalid = base();
    invalid.cards[0].cost = -1;
    assert.throws(() => catalog.installCatalog(invalid));
    assert.equal(catalog.CARD.attack.cost, 0);
    assert.equal(catalog.REWARD_POOL.length, expectedPoolLength);
    assert.equal(catalog.getCatalog().cards.length, valid.cards.length);
});
test('HTTP saves persist, retain a backup, reject conflicts and leave disk intact on invalid saves', async (t) => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'the-end-editor-'));
    const catalogFile = path.join(directory, 'cards.json'),
        backupDirectory = path.join(directory, 'backups');
    const original = JSON.stringify(base(), null, 2) + '\n';
    fs.writeFileSync(catalogFile, original);
    const server = createEditorServer({ catalogFile, backupDirectory });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(async () => {
        await new Promise((resolve) => server.close(resolve));
        const target = path.resolve(directory);
        assert.equal(path.dirname(target), path.resolve(os.tmpdir()));
        assert.ok(path.basename(target).startsWith('the-end-editor-'));
        fs.rmSync(target, { recursive: true });
    });
    const url = `http://127.0.0.1:${server.address().port}/api/cards`;
    const first = await (await fetch(url)).json();
    const added = {
        ...newCard(),
        summary: '简短效果',
        text: '用来确认工坊分别保存卡面简述和悬停时显示的详细说明。',
    };
    first.catalog.cards.push(added);
    first.catalog.labyrinth.starter[added.id] = 1;
    const put = (input, headers = {}) =>
        fetch(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify(input),
        });
    const savedResponse = await put(first);
    assert.equal(savedResponse.status, 200);
    const saved = await savedResponse.json();
    assert.notEqual(saved.revision, first.revision);
    assert.ok(JSON.parse(fs.readFileSync(catalogFile, 'utf8')).cards.some((card) => card.id === 'editor_test'));
    assert.equal(fs.readFileSync(path.join(backupDirectory, saved.backup), 'utf8'), original);
    assert.equal((await put(first)).status, 409);
    const before = fs.readFileSync(catalogFile, 'utf8');
    const invalid = JSON.parse(JSON.stringify(saved));
    invalid.catalog.cards[0].cost = -9;
    assert.equal((await put(invalid)).status, 422);
    assert.equal(fs.readFileSync(catalogFile, 'utf8'), before);
    assert.equal((await put(saved, { Origin: 'https://example.invalid' })).status, 403);
    const fresh = await (await fetch(url)).json();
    const { SurvivalGame } = gameWith(fresh.catalog);
    const stored = fresh.catalog.cards.find((card) => card.id === added.id);
    assert.equal(stored.summary, added.summary);
    assert.equal(stored.text, added.text);
    const game = new SurvivalGame(1);
    game.start('emergency');
    assert.ok(game.cards.some((card) => card.kind === 'editor_test'));
});
