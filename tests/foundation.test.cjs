const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createGameLoader } = require('./fixtures/archived-cards.cjs');
const { readTables, validateTables } = require('../tools/check-content.cjs');
const { validateGraph } = require('../tools/check-assets.cjs');
const { inspect, dependencyViolation } = require('../tools/check-architecture.cjs');
const { createCatalogStore } = require('../tools/card-editor/catalog-store.cjs');
const root = path.resolve(__dirname, '..');
const load = createGameLoader();
const from = (name) => load(path.join(root, 'assets/game', name + '.ts'));

function sandbox(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'the-end-test-'));
    t.after(() => {
        assert.equal(path.dirname(dir), path.resolve(os.tmpdir()));
        assert.ok(path.basename(dir).startsWith('the-end-test-'));
        fs.rmSync(dir, { recursive: true, force: true });
    });
    return dir;
}

test('architecture rejects rule-to-rule calls, state -> execution, UI -> rules and type-only cycles', (t) => {
    const dir = sandbox(t);
    const file = (name) => path.join(dir, 'assets/game', name + '.ts');
    for (const [source, target] of [
        ['core/systems/ExplorationRules', 'core/systems/CombatRules'],
        ['core/state/GameState', 'core/systems/RewardRules'],
        ['core/queries/Inventory', 'core/systems/InventoryRules'],
        ['core/content/EntryTiers', 'core/systems/ShelterRules'],
        ['presentation/ui/Journal', 'core/systems/TaskRules'],
        ['application/GameSession', 'core/systems/CombatRules'],
        ['infrastructure/SaveRepository', 'presentation/GameRenderer'],
    ])
        assert.ok(dependencyViolation(file(source), file(target)));
    const put = (name, source) => {
        fs.mkdirSync(path.dirname(file(name)), { recursive: true });
        fs.writeFileSync(file(name), source);
    };
    put('core/clock', 'export const pick = () => Math.random() + Date.now();');
    put('core/bridge', "export type { B } from './systems/BagRules';");
    put('core/systems/BagRules', 'export type B = number;');
    put('core/A', "import type { B } from './B'; export type A = { b: B };");
    put('core/B', "export type { A } from './A'; export type B = import('cc').Node;");
    put('application/Route', "export const load = () => import('../missing');");
    const report = inspect(dir);
    assert.equal(report.runtimeEdges, 0);
    assert.match(report.failures.join('\n'), /Math\.random/);
    assert.match(report.failures.join('\n'), /Date\.now/);
    assert.match(report.failures.join('\n'), /bridge.*via ports/);
    assert.match(report.failures.join('\n'), /source cycle.*A\.ts.*B\.ts/);
    assert.match(report.failures.join('\n'), /engine\/external import cc/);
    assert.match(report.failures.join('\n'), /unresolved.*missing/);
});

test('asset gate catches broken local IDs, subasset UUIDs and component bindings in one pass', () => {
    const issues = [];
    validateGraph(
        'fixture.prefab',
        [
            { __type__: 'cc.Node', ref: { __id__: 1 }, frame: { __uuid__: 'ok@frame' } },
            { __type__: 'unregistered', ref: { __id__: 2 }, frame: { __uuid__: 'ok@wrong' } },
        ],
        new Set(['ok', 'ok@frame']),
        new Set(),
        (msg) => issues.push(msg)
    );
    assert.equal(issues.length, 3);
    assert.match(issues.join('\n'), /local object 2/);
    assert.match(issues.join('\n'), /ok@wrong/);
    assert.match(issues.join('\n'), /unregistered/);
});

test('table gate rejects dangling references across content families and invalid limits together', () => {
    const tables = readTables();
    tables.camp.skills[0].requires = tables.camp.skills[1].id;
    tables.encounters.early.push(['not-an-enemy']);
    tables.extraction.battleRooms.push('missing-room');
    tables.rewards.depth.high = 2;
    tables.limits.combat.drawPerTurn = tables.limits.combat.handLimit + 1;
    const failures = validateTables(tables).join('\n');
    for (const marker of [
        'camp.skills',
        'encounters.early',
        'extraction.battleRooms',
        'rewards.depth.high',
        'limits.combat',
    ])
        assert.ok(failures.includes(marker), failures);
});

test('invalid resource pairs do not publish a half-updated registry, including after a valid install', () => {
    const { installGameContent, createGameContent } = from('core/content/ContentRegistry');
    const { cards, enemies } = readTables();
    const original = createGameContent();
    const modified = structuredClone(cards);
    modified.cards[0].name += ' (fixture)';
    const corruptEnemies = structuredClone(enemies);
    corruptEnemies.plans['ash-moth'].actions = [];
    assert.throws(() => installGameContent(modified, corruptEnemies));
    assert.equal(createGameContent(), original);
    assert.throws(() => installGameContent({ ...cards, cards: [] }, enemies));
    assert.equal(createGameContent(), original);
    try {
        installGameContent(modified, enemies);
        const current = createGameContent();
        assert.notEqual(current, original);
        assert.equal(createGameContent(), current);
        assert.notEqual(current.catalog.cards[0].name, original.catalog.cards[0].name);
        const before = current.catalog.cards[0].name;
        modified.cards[0].name = 'external edit';
        enemies.plans['ash-moth'].attack++;
        assert.equal(current.catalog.cards[0].name, before);
        assert.equal(
            current.enemies.plans['ash-moth'].attack,
            original.enemies.plans['ash-moth'].attack
        );
        const checkFrozen = (value) => {
            if (!value || typeof value !== 'object') return;
            assert.ok(Object.isFrozen(value));
            Object.values(value).forEach(checkFrozen);
        };
        checkFrozen(current);
    } finally {
        const fresh = readTables();
        installGameContent(fresh.cards, fresh.enemies);
    }
});

test('enemy data rejects unknown actions, stray fields, missing species, invalid loops and broken pairs', () => {
    const { validateEnemyCatalog } = from('core/content/EnemyCatalog');
    const { enemies } = readTables();
    for (const mutate of [
        (t) => {
            t.plans['ash-moth'].hp = 0;
        },
        (t) => {
            t.plans['ash-moth'].override.actions = ['invalid'];
        },
        (t) => {
            t.plans['ash-moth'].loopStart = t.plans['ash-moth'].actions.length;
        },
        (t) => {
            t.plans['ash-moth'].overide = {};
        },
        (t) => {
            t.plans.extra = t.plans['ash-moth'];
        },
        (t) => {
            delete t.plans['ember-newt'];
        },
        (t) => {
            t.formationHealth[Object.keys(t.formationHealth)[0]] = [1];
        },
    ]) {
        const invalid = structuredClone(enemies);
        mutate(invalid);
        assert.throws(() => validateEnemyCatalog(invalid), { name: 'EnemyCatalogError' });
    }
});

test('workshop checks every revision before writing and restores file one if file two fails', (t) => {
    const dir = sandbox(t),
        backups = path.join(dir, 'backups');
    const files = { cards: path.join(dir, 'cards.json'), enemies: path.join(dir, 'enemies.json') };
    const { validateCatalog } = from('core/content/CardCatalog');
    const { validateEnemyCatalog } = from('core/content/EnemyCatalog');
    const tables = readTables();
    const resources = {
        cards: { file: files.cards, validate: validateCatalog },
        enemies: { file: files.enemies, validate: validateEnemyCatalog },
    };
    for (const key of Object.keys(files)) fs.writeFileSync(files[key], JSON.stringify(tables[key]));
    const store = createCatalogStore(resources, backups, {
        ...fs,
        renameSync(src, dst) {
            if (dst === files.enemies) throw new Error('test file in use');
            fs.renameSync(src, dst);
        },
    });
    const pair = { cards: store.read('cards'), enemies: structuredClone(store.read('enemies')) };
    pair.cards.catalog.cards[0].name += ' (fixture)';
    pair.enemies.catalog.plans['ash-moth'].hp++;
    const unmodified = () => {
        for (const key of Object.keys(files))
            assert.equal(fs.readFileSync(files[key], 'utf8'), JSON.stringify(tables[key]));
        assert.ok(!fs.readdirSync(dir).some((name) => name.endsWith('.tmp')));
    };
    assert.throws(() => store.write({ ...pair, enemies: { ...pair.enemies, revision: 'stale' } }), {
        status: 409,
    });
    unmodified();
    assert.throws(
        () => store.write({ ...pair, enemies: { ...pair.enemies, catalog: null } }),
        /怪物表/
    );
    unmodified();
    assert.throws(() => store.write(pair), /test file in use/);
    unmodified();
    assert.equal(fs.readdirSync(backups).length, 2);
});

test('ordinary URLs have no QA handles and destroying one session cannot detach another', () => {
    const { exposeSessionDiagnostics } = from('presentation/dev/SessionDiagnostics');
    const env = {},
        a = {},
        b = {};
    assert.equal(
        exposeSessionDiagnostics(new URLSearchParams(''), a, () => ({}), env),
        undefined
    );
    assert.deepEqual(env, {});
    const disposeA = exposeSessionDiagnostics(new URLSearchParams('save=off'), a, () => ({}), env);
    const disposeB = exposeSessionDiagnostics(new URLSearchParams('seed=17'), b, () => ({}), env);
    disposeA();
    assert.equal(env.__survivalGame, b);
    disposeB();
    assert.deepEqual(env, {});
});

test('sessions share immutable authored tables but own their state and isolate custom scenario drafts', () => {
    const { GameSession } = from('application/GameSession');
    const { ASHEN_LABYRINTH_SCENARIO } = from('core/content/GameScenario');
    const a = new GameSession(17),
        b = new GameSession(17);
    assert.equal(a.view.content, b.view.content);
    assert.equal(a.view.scenario, b.view.scenario);
    assert.ok(Object.isFrozen(a.view.scenario.nodes) && Object.isFrozen(a.view.scenario.routes.A));
    assert.notEqual(a.view.taskRewards, b.view.taskRewards);
    assert.notEqual(a.view.cards, b.view.cards);
    assert.ok(a.execute({ type: 'start', tier: 'standard' }).ok);
    assert.equal(b.view.phase, 'shelter');
    assert.deepEqual(b.view.taskRewards, {});
    const custom = structuredClone(ASHEN_LABYRINTH_SCENARIO);
    const c = new GameSession(42, undefined, custom);
    custom.nodes.threshold.title = 'external edit';
    assert.ok(c.execute({ type: 'new-game' }).ok);
    assert.equal(c.view.scenario.nodes.threshold.title, b.view.scenario.nodes.threshold.title);
});
