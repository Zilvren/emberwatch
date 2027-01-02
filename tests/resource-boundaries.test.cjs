const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createGameLoader } = require('../tools/load-ts.cjs');
const { canReadTable } = require('../tools/check-architecture.cjs');
const source = require('../assets/resources/data/cards.json');
const original = fs.readFileSync(path.join(__dirname, 'fixtures/classic-v1-save.json'), 'utf8').trim();

function gameWith(change, archived = false) {
    const cards = structuredClone(source);
    change?.(cards.cards.find(card => card.id === 'knife'));
    const loader = archived ? require('./fixtures/archived-cards.cjs').createGameLoader : createGameLoader;
    const load = loader({ cards });
    const get = file => load(path.join(__dirname, '../assets/game', file + '.ts'));
    const content = get('core/content/ContentRegistry').createGameContent();
    const { RunSaveCodec } = get('infrastructure/RunSaveCodec');
    return {
        codec: new RunSaveCodec(content),
        ...get('infrastructure/FourSuitSaves'),
        ...get('core/SurvivalGame'),
        ...get('core/content/GameScenario'),
    };
}

test('configuration is read only by its owning layers', () => {
    for (const layer of ['core', 'application', 'infrastructure', 'presentation']) {
        assert.equal(canReadTable(layer, 'gameplay'), true);
        assert.equal(canReadTable(layer, 'presentation'), layer === 'presentation');
        assert.equal(canReadTable(layer, 'catalogs'), layer === 'presentation');
        assert.equal(canReadTable(layer, 'loading'), layer === 'infrastructure');
        assert.equal(canReadTable(layer, 'compatibility'), layer === 'infrastructure');
        assert.equal(canReadTable(layer, '..'), false);
    }
});

test('repainting preserves current saves while the live slot removes old campaign progress', () => {
    const a = gameWith();
    const b = gameWith(c => Object.assign(c, { color: '#123456', art: 'attack', artKey: 'attack' }));
    const changed = gameWith(c => c.cost++);
    assert.deepEqual(b.codec.decode(original), a.codec.decode(original));
    assert.throws(() => changed.codec.decode(original), /配置已改变/);
    const memory = new Map([['the-end.run.v1', original]]);
    const fresh = new b.FourSuitSaves({
        getItem: k => memory.get(k) ?? null, setItem: (k,v) => memory.set(k,v),
        removeItem: k => memory.delete(k),
    }).load();
    assert.equal(fresh.state, null);
    assert.equal(fresh.warning, '');
    assert.equal(memory.has('the-end.run.v1'), false);
    for (const archived of [true,false]) {
        const a = gameWith(null,archived);
        const b = gameWith(c => Object.assign(c, { color: '#123456', art: 'attack', artKey: 'attack' }),archived);
        const changed = gameWith(c => c.cost++,archived);
        const scenario = archived ? a.ASHEN_LABYRINTH_SCENARIO : a.FOUR_SUIT_SCENARIO;
        const game = new a.SurvivalGame(17, scenario);
        for (const phase of ['shelter','map']) {
            if (phase === 'map') assert.ok(game.start('standard').ok);
            const saved = a.codec.encode(game.exportState(), '2026-12-25T00:00:00.000Z');
            assert.deepEqual(b.codec.decode(saved), a.codec.decode(saved));
            const repainted = b.codec.encode(b.codec.decode(saved), '2026-12-25T00:00:00.000Z');
            assert.deepEqual(a.codec.decode(repainted), a.codec.decode(saved));
            if (scenario.version === 1) assert.throws(() => changed.codec.decode(saved), /配置已改变/);
        }
    }
});

test('dynamic audit catches a missing startup dependency even when its meta is also absent', () => {
    const { checkDynamicAssets } = require('../tools/check-dynamic-assets.cjs');
    const root = path.resolve(__dirname, '..');
    const read = f => JSON.parse(fs.readFileSync(path.resolve(root, f), 'utf8'));
    const illustrations = createGameLoader()(path.resolve(root, 'assets/game/presentation/IllustrationCatalog.ts'));
    const rewards = createGameLoader()(path.resolve(root, 'assets/game/presentation/effects/RewardArt.ts'));
    const { paintings, divider } = read('assets/config/catalogs/card-atlases.json');
    const actors = read('assets/config/catalogs/actor-atlases.json');
    const hidden = new Set([
        ...paintings.sheets.map(sheet => paintings.directory + '/' + sheet.name + '.png'),
        divider.resource + '.png', 'art/battle-hud.png', 'art/onion-map/fog-wisp.png',
        read('assets/config/presentation/battle-hud.json').navigation.stoneRail + '.png',
        read('assets/config/presentation/terrace.json').relicSheet.resource + '.png',
        read('assets/config/presentation/terrace.json').forest.atlas + '.png',
        'art/shoulder/surface-light.effect', 'art/shoulder/portrait-light.effect',
        'art/onion-map/terrace-detail.effect',
        'art/scavenge/' + rewards.rewardImages.meadow + '.png', 'art/scavenge/' + rewards.rewardClips.pack.name + '.png',
        ...Object.values(rewards.rewardClips).filter(clip => clip.halo).map(clip => `art/scavenge/${clip.halo}.png`),
        read('assets/config/presentation/battle-breeze.json').scavenge.atlas + '.png',
        'audio/campfire.wav', 'audio/labyrinth-battle.ogg', 'data/cards.json', 'data/enemies.json',
        ...[actors.player, ...Object.values(actors.tiles).map(t => t[0])].map(n => actors.directory + '/' + n + '.png'),
    ].map(name => 'assets/resources/' + name));
    const failures = [];
    const indexed = { has: f => !hidden.has(f.replace(/\.meta$/, '')) && fs.existsSync(path.join(root, f)) };
    const magicianTiles = createGameLoader()(path.resolve(root,'assets/game/presentation/ui/MagicianReadoutModel.ts')).tiles;
    checkDynamicAssets({ read, indexed, illustrations, magicianTiles, rewards, fail: message => failures.push(message) });
    assert.deepEqual(new Set(failures.map(m => m.split(':')[0])), hidden);
});

test('two physical files form one workshop revision, backup and rollback unit', t => {
    const { createCatalogStore } = require('../tools/card-editor/catalog-store.cjs');
    const { files, appearanceFiles } = require('../tools/config-paths.cjs');
    const { compileTables, readTables } = require('../tools/check-content.cjs');
    const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'the-end-style-'));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const resources = {};
    for (const name of ['cards', 'rewards']) {
        const file = path.join(tmp, name + '.json');
        const appearance = path.join(tmp, name + '-styles.json');
        fs.copyFileSync(files[name], file);
        fs.copyFileSync(appearanceFiles[name], appearance);
        resources[name] = { file, appearance };
    }
    let failFile;
    const io = Object.create(fs);
    io.renameSync = (from, to) => {
        if (to === failFile) throw new Error('simulated locked rules file');
        return fs.renameSync(from, to);
    };
    const defaults = readTables();
    const store = createCatalogStore(resources, path.join(tmp, 'backups'), io, input => {
        const { failures, catalogs } = compileTables({ ...structuredClone(defaults), ...input });
        assert.deepEqual(failures, []);
        return catalogs;
    });
    const text = file => fs.readFileSync(file, 'utf8');
    const before = store.snapshot();
    const cardFile = resources.cards.file;
    const styleFile = resources.cards.appearance;
    const original = text(cardFile);
    const draft = structuredClone(before);
    const knife = row => row.catalog.cards.find(card => card.id === 'knife');
    knife(draft.cards).color = '#234567';
    draft.rewards.catalog.spareParts.color = '#789abc';
    const saved = store.write(draft);
    assert.equal(text(cardFile), original);
    assert.equal(text(resources.rewards.file), text(files.rewards));
    assert.equal(JSON.parse(text(styleFile)).knife.color, '#234567');
    assert.equal(store.read('cards').revision, saved.cards.revision);
    assert.equal(store.read('rewards').catalog.spareParts.color, '#789abc');
    const backup = store.backup(store.history()[0].id);
    assert.equal(backup.cards.cards.find(c => c.id === 'knife').color, knife(before.cards).color);
    assert.equal(backup.rewards.spareParts.color, before.rewards.catalog.spareParts.color);
    assert.throws(() => store.write(before), { status: 409 });
    const previous = text(styleFile);
    const both = structuredClone(store.read('cards'));
    knife(both).cost++;
    knife(both).color = '#abcdef';
    failFile = cardFile;
    assert.throws(() => store.write({ cards: both }), /locked rules/);
    assert.equal(text(styleFile), previous);
    assert.equal(text(cardFile), original);
    failFile = null;
    store.write({ cards: both });
    assert.equal(knife(store.read('cards')).color, '#abcdef');
    assert.equal(knife(store.read('cards')).cost, knife(before.cards).cost + 1);
    assert.ok(JSON.parse(text(cardFile)).cards.every(c => !('art' in c || 'color' in c || 'artKey' in c)));
});

test('earlier workshop exports retain custom colors and gain the new component palettes', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = require('../tools/check-content.cjs').readTables();
    const old = { theme: structuredClone(current.theme) };
    delete old.theme.layers.SuitCards;
    delete old.theme.layers.BattleControls.numberStroke;
    old.theme.layers.CardPresentation.title = '#123456';
    upgradeWording(old, current);
    assert.equal(old.theme.layers.CardPresentation.title, '#123456');
    assert.deepEqual(old.theme.layers.SuitCards, current.theme.layers.SuitCards);
    assert.equal(old.theme.layers.BattleControls.numberStroke, current.theme.layers.BattleControls.numberStroke);
});
