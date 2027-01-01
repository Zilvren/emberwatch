const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { createEditorServer } = require('../tools/card-editor-server.cjs');
const { files, tableNames, readTables, validateTables } = require('../tools/check-content.cjs');
const { createLoader, archivedTables } = require('./fixtures/archived-cards.cjs');
const { previewBundle } = require('../tools/card-editor/preview.cjs');
const { createCatalogStore } = require('../tools/card-editor/catalog-store.cjs');

test('old scavenging drafts retain both relics and art but cannot restore point payouts', async () => {
    const { work, upgradeScavenging } = await import('../tools/card-editor/workshop.js');
    const { camp, rewards, extraction, chapter, artwork, texts } = readTables();
    work.data = { camp, texts };
    const draft = structuredClone({ camp, rewards, extraction, chapter, artwork, texts });
    draft.camp.relics.survey_map.name = '旧底图';
    draft.camp.relics.survey_map.revealSupplies = true;
    Object.assign(draft.camp.relics.salvage_magnet, { bonusSupplies: 1, effect: '+{bonusSupplies}' });
    draft.extraction.relicChest.pool.push('survey_map', 'salvage_magnet');
    draft.chapter.nodes.threshold.supplies = [2, 2];
    draft.rewards.fieldBattlePercent = 100;
    draft.rewards.fieldChoices = { chest: 3 };
    draft.rewards.fieldSupplies = { chest: [2, 3] };
    draft.texts.groups.ExplorationRules.found = '{0} · 找到 {1} 物资';
    draft.texts.groups.GameRenderer.supplies = '{0} 物资';
    draft.texts.groups.RouteMapModel.points = '物资点';
    upgradeScavenging(draft);
    upgradeScavenging(draft);
    const expected = structuredClone({ camp, rewards, extraction, chapter, artwork, texts });
    expected.camp.relics.survey_map.name = '旧底图';
    assert.deepEqual(draft, expected);
});

function temporaryTables(t) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'the-end-tables-'));
    t.after(() => {
        assert.equal(path.dirname(root), path.resolve(os.tmpdir()));
        assert.match(path.basename(root), /^the-end-tables-/);
        fs.rmSync(root, { recursive: true, force: true });
    });
    const copy = {};
    for (const [name, file] of Object.entries(files)) {
        copy[name] = path.join(root, name + '.json');
        fs.copyFileSync(file, copy[name]);
    }
    const texts = () =>
        Object.fromEntries(Object.entries(copy).map(([k, v]) => [k, fs.readFileSync(v, 'utf8')]));
    return { files: copy, backupDirectory: path.join(root, 'backups'), texts };
}

async function editor(t, partial = false) {
    const temp = temporaryTables(t);
    const server = createEditorServer(
        partial ? { catalogFile: temp.files.cards, backupDirectory: temp.backupDirectory } : temp
    );
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const api = (route, method = 'GET', data) =>
        fetch(origin + '/api/' + route, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
    const snapshot = async () => {
        const r = await api('workshop');
        assert.equal(r.status, 200);
        const snapshot = await r.json();
        assert.equal(snapshot['four-suit-cards'].catalog.length,78);
        return Object.fromEntries(Object.keys(files).map(key=>[key,snapshot[key]]));
    };
    return { ...temp, api, snapshot };
}

test('all workshop resources support a coherent dry run, backup, save and clean re-read', async (t) => {
    const { api, snapshot, texts, backupDirectory } = await editor(t);
    const draft = await snapshot(),
        original = texts();
    assert.deepEqual(Object.keys(draft).sort(), Object.keys(files).sort());
    draft.cards.catalog.cards.find((c) => c.id === 'lab_blood_erosion').effect.labyrinth.amount = 7;
    draft.cards.catalog.cards.find((c) => c.role === 'supply').weight = 38;
    draft.limits.catalog.inventory.bagCapacity = 40;
    draft.camp.catalog.departure.stamina = 6;
    draft.rewards.catalog.spareParts.supplyValue = 9;
    draft.extraction.catalog.config.totalNodes = 54;
    draft.chapter.catalog.initialSupplies = 12;
    draft.texts.catalog.groups.CardViewModel.erosionTip = '命中前按 {0}% 结算，最多 {1} 点';
    draft.sound.catalog.mix.battle = 0.18;
    draft.artwork.catalog.firstLayer = 'surface';
    draft.motion.catalog.cards.tooltipDelay = 0.88;
    draft.theme.catalog.layers.CardPresentation.title = '#dfccac';
    assert.equal(draft.enemies.readOnly,true);
    assert.equal(draft.encounters.readOnly,true);
    assert.equal((await api('cards', 'PUT', draft.cards)).status, 422);
    assert.equal((await api('encounters', 'PUT', draft.encounters)).status, 403);
    delete draft.enemies;
    delete draft.encounters;
    const validation = await api('validate', 'POST', { changes: draft });
    assert.equal(validation.status, 200, await validation.text());
    assert.deepEqual(texts(), original);
    assert.equal(fs.existsSync(backupDirectory), false);
    const saved = await api('workshop', 'PUT', draft);
    assert.equal(saved.status, 200);
    const result = await saved.json();
    const fresh = await snapshot();
    for (const [key, old] of Object.entries(draft)) {
        assert.equal(
            fs.readFileSync(path.join(backupDirectory, result[key].backup), 'utf8'),
            original[key]
        );
        assert.notEqual(fresh[key].revision, old.revision, key);
        assert.deepEqual(fresh[key].catalog, old.catalog, key);
    }
    assert.equal((await api('workshop', 'PUT', draft)).status, 409);
    const changed = structuredClone(fresh.camp);
    changed.catalog.tasks['enter-labyrinth'].rewardSupplies++;
    const before = texts();
    assert.equal((await api('camp', 'PUT', changed)).status, 200);
    for (const [key, text] of Object.entries(texts()))
        if (key !== 'camp') assert.equal(text, before[key]);
});

test('invalid cross-table edits, missing native references and stale batches do not write anything', async (t) => {
    const { api, snapshot, texts, backupDirectory, files } = await editor(t);
    const draft = await snapshot(),
        original = texts();
    for (const edit of [
        (d) => (d.encounters.catalog.enemies.hydra.actorId = 'missing-native'),
        (d) => (d.cards.catalog.cards[0].artKey = 'unknown_frame'),
        (d) => (d.cards.catalog.cards[0].unknown = 1),
        (d) => (d.cards.catalog.cards.find((c) => c.effect.type === 'equip').generateEvery = 0),
        (d) => {
            d.cards.catalog.cards.find((c) => c.id === 'knife').weaponSlots = 2;
            d.limits.catalog.combat.weaponCapacity = 1;
        },
        (d) => (d.limits.catalog.warnings.health = -1),
        (d) => (d.limits.catalog.finishers['strike-two'] = 1000),
        (d) => (d.encounters.catalog.initialSteps.front = 0),
        (d) => (d.encounters.catalog.weights.early.ghost = 1),
        (d) => (d.camp.catalog.autoEntry = ['high', 'standard']),
        (d) => (d.camp.catalog.dialogue = []),
        (d) => (d.extraction.catalog.placement.lowPattern = []),
        (d) => (d.extraction.catalog.placement.startSide = ['boss']),
        (d) => (d.extraction.catalog.legacy.restRoom = 'missing'),
        (d) => (d.rewards.catalog.supplyChoices.battle = 4),
        (d) => (d.rewards.catalog.fieldBattlePercent = 100),
        (d) => (d.rewards.catalog.fieldSupplies = { chest: [2, 3], unknown: [1, 2] }),
        (d) => (d.camp.catalog.relics.salvage_magnet.bonusSupplies = 1),
        (d) => (d.camp.catalog.relics.survey_map.revealSupplies = true),
        (d) => (d.texts.catalog.groups.CardViewModel.erosionTip = 'missing token'),
        (d) => (d.texts.catalog.groups.CardViewModel.erosionTip = '{0}{1}{2}'),
        (d) => (d.theme.catalog.layers.CardPresentation.title = '#eeeeeeFF'),
        (d) => (d.motion.catalog.camera.zoom = 3),
        (d) => (d.motion.catalog.flight.drawTime = 0),
        (d) => (d.sound.catalog.files.draw = '../other-file.wav'),
        (d) => (d.sound.catalog.tones.tap.attack = 0.2),
        (d) => (d.artwork.catalog.rooms.lampCourt.surface = '../name'),
        (d) => (d.artwork.catalog.skillFrames.footing = 'missing'),
        (d) => (d.camp.catalog.skills[1].wrongName = 1),
        (d) => (d.limits.catalog.combat.comboChoices = 4),
        (d) => (d.rewards.catalog.synthesisBoost = 0),
        (d) => (d.chapter.catalog.nodes.threshold.supplies = [9, 2]),
        (d) => (d.chapter.catalog.surfaceTitles.unknown = '未定义'),
        (d) => (d.camp.catalog.skills[0].requires = 'initiative'),
        (d) => (d.extraction.catalog.rooms.campfire = 'lampCourt'),
        (d) => (d.extraction.catalog.config.totalNodes = 73),
        (d) => (d.limits.catalog.combat.drawPerTurn = 30),
        (d) => (d.limits.catalog.inventory.bagCapacity = 0),
        (d) => (d.rewards.catalog.grades.battle.scarce[0] = 4),
        (d) => (d.rewards.catalog.grades.supply.red.low = 1),
        (d) => (d.rewards.catalog.grades.supply.red.foil = 101),
        (d) => (d.rewards.catalog.grades.supply.rare.high = -1),
        (d) => (d.cards.catalog.cards.find((c) => c.role === 'normal').rarity = 'red'),
        (d) => (d.rewards.catalog.fieldChoices = { unknown: 3 }),
        (d) => (d.rewards.catalog.spareParts.weight = 0),
        (d) => (d.enemies.catalog.plans.hydra.hp = 0),
        (d) => (d.rewards.catalog = null),
    ]) {
        const bad = structuredClone(draft);
        edit(bad);
        assert.equal((await api('validate', 'POST', {changes:bad})).status, 422, String(edit));
        const editable=Object.fromEntries(Object.entries(bad).filter(([,row])=>!row.readOnly));
        if (JSON.stringify(bad.encounters)===JSON.stringify(draft.encounters) &&
            JSON.stringify(bad.enemies)===JSON.stringify(draft.enemies))
            assert.equal((await api('workshop','PUT',editable)).status,422,String(edit));
    }
    assert.equal((await api('workshop', 'PUT', { 'not-a-table': draft.camp })).status, 400);
    assert.deepEqual(texts(), original);
    fs.appendFileSync(files.rewards, '\n');
    assert.equal((await api('workshop', 'PUT', {rewards:draft.rewards})).status, 409);
    assert.equal(fs.existsSync(backupDirectory), false);
    assert.equal(texts().cards, original.cards);
});

test('temporary workspaces cannot fall through to writable project files', async (t) => {
    const { api, snapshot } = await editor(t, true);
    const draft = await snapshot();
    for (const key of [...tableNames, 'enemies']) {
        assert.equal(draft[key].readOnly, true);
        assert.equal((await api(key, 'PUT', draft[key])).status, 403);
    }
});

test('a late rename failure recovers every earlier resource in the batch', (t) => {
    const temp = temporaryTables(t),
        original = temp.texts();
    const items = Object.fromEntries(
        Object.entries(temp.files).map(([name, file]) => [
            name,
            { file, validate: (value) => value },
        ])
    );
    const store = createCatalogStore(items, temp.backupDirectory, {
        ...fs,
        renameSync(from, to) {
            if (to === temp.files.enemies) throw new Error('last table is locked');
            fs.renameSync(from, to);
        },
    });
    const changes = store.snapshot();
    for (const row of Object.values(changes)) row.catalog.example = 'temporary';
    assert.throws(() => store.write(changes), /last table is locked/);
    assert.deepEqual(temp.texts(), original);
    assert.equal(fs.readdirSync(temp.backupDirectory).length, Object.keys(files).length);
    assert.equal(
        fs.readdirSync(path.dirname(temp.files.cards)).filter((f) => f.endsWith('.tmp')).length,
        0
    );
});

test('preview binding requires exactly the expected named Pink table modules', () => {
    const source = tableNames
        .map((k) => 'System.register("chunks:///_virtual/' + k + '.json.js",[],function(old){});')
        .join('\n');
    const data = Object.fromEntries(
        tableNames.map((k) => [k, { catalog: { title: "引号 ' 和换行\n" + k } }])
    );
    const result = previewBundle(source, data);
    assert.equal(result.match(/JSON.parse\(/g).length, tableNames.length);
    assert.ok(!result.includes('function(old)'));
    assert.throws(() => previewBundle(source.split('\n').slice(1).join('\n'), data), {
        status: 503,
    });
    assert.throws(() => previewBundle(source + source, data), { status: 503 });
});

test('custom pictures survive card compilation, do not invalidate a run and remain distinct from weapon effects', () => {
    const load = createLoader();
    const core = (name) => load(path.resolve(__dirname, '../assets/game', name + '.ts'));
    const { cards, enemies } = readTables();
    const { installGameContent, createGameContent } = core('core/content/ContentRegistry');
    const { RunSaveCodec } = core('infrastructure/RunSaveCodec');
    const { SurvivalGame } = core('core/SurvivalGame');
    const { cardViewModel } = core('presentation/cards/CardViewModel');
    installGameContent(cards, enemies);
    const game = new SurvivalGame(17);
    const saved = new RunSaveCodec(createGameContent()).encode(
        game.exportState(),
        new Date().toISOString()
    );
    const row = cards.cards.find((c) => c.id === 'lab_blood_erosion');
    row.artKey = 'shield_spear';
    installGameContent(cards, enemies);
    const content = createGameContent();
    assert.equal(cardViewModel(content.cards.lab_blood_erosion).artKey, 'shield_spear');
    assert.equal(content.cards.lab_blood_erosion.effect.type, 'damage');
    assert.doesNotThrow(() => new RunSaveCodec(content).decode(saved));
});

test('tuning the map boss room preserves the boss encounter and save checks', () => {
    const tables = archivedTables();
    tables.extraction.rooms.boss = 'lightCut';
    assert.deepEqual(validateTables(tables), []);
    const load = createLoader(new Map(tableNames.map((k) => [files[k], tables[k]])));
    const core = (name) => load(path.resolve(__dirname, '../assets/game', name + '.ts'));
    core('core/content/ContentRegistry').installGameContent(tables.cards, tables.enemies);
    const { recordCampaign } = require('./fixtures/campaign.cjs');
    const { GameSession } = core('application/GameSession');
    const { RunSaveCodec } = core('infrastructure/RunSaveCodec');
    const session = new GameSession(17);
    const commands = recordCampaign({ GameSession }, 17, 'boss').commands;
    for (const command of commands) {
        assert.ok(session.execute(command).ok);
        if (command.type === 'challenge-boss') break;
    }
    assert.equal(session.view.battle.enemy, tables.encounters.boss[0][0]);
    const codec = new RunSaveCodec(session.view.content);
    const saved = codec.encode(session.game.exportState(), new Date().toISOString());
    assert.equal(codec.decode(saved).battle.enemy, session.view.battle.enemy);
    const { labyrinthRoomEncounters } = core('core/content/LabyrinthEnemies');
    assert.deepEqual(labyrinthRoomEncounters('lightCut', false, true), tables.encounters.boss);
});

test('backup selection is limited to known local batches and inspection never writes files', async (t) => {
    const { api, snapshot, texts, backupDirectory } = await editor(t);
    const draft = await snapshot();
    const old = structuredClone(draft.chapter.catalog);
    draft.chapter.catalog.title = '备份测试';
    assert.equal((await api('chapter', 'PUT', draft.chapter)).status, 200);
    const current = await snapshot(),
        before = texts();
    fs.writeFileSync(path.join(backupDirectory, 'unrelated.json'), '{}');
    const batches = await (await api('backups')).json();
    assert.equal(batches.length, 1);
    assert.deepEqual(batches[0].names, ['chapter']);
    const restored = await (await api('backups?batch=' + batches[0].id)).json();
    assert.deepEqual(restored, { chapter: old });
    assert.equal((await api('backups?batch=unrelated.json')).status, 404);
    const changes = { chapter: { ...current.chapter, catalog: old } };
    const verified = await api('inspect', 'POST', { changes });
    assert.equal(verified.status, 200);
    assert.deepEqual((await verified.json()).chapter.catalog, old);
    assert.deepEqual(texts(), before);
});

test('the temporary hand is isolated from installed content and cannot give a supply or token to a player', () => {
    const { cards, enemies } = archivedTables();
    const load = createLoader();
    const from = (name) => load(path.resolve(__dirname, '../assets/game', name + '.ts'));
    const { createGameContent, installGameContent } = from('core/content/ContentRegistry');
    installGameContent(cards, enemies);
    const { GameSession } = from('application/GameSession');
    const { trialContent, enterEncounterPreview } = from('presentation/dev/EncounterPreview');
    const base = createGameContent();
    const kinds = ['shield_spear', 'dodge', 'shield_spear_charge', 'dodge', 'attack'];
    const trial = trialContent(kinds);
    const game = new GameSession(17, undefined, undefined, false, trial);
    enterEncounterPreview(game);
    assert.deepEqual(game.view.battle.hand.map((c) => c.kind).sort(), kinds.sort());
    assert.equal(createGameContent(), base);
    assert.deepEqual(
        new GameSession(17).view.content.catalog.labyrinth.starter,
        cards.labyrinth.starter
    );
    assert.throws(() => trialContent(['slash']), /战斗卡/);
    assert.throws(() => trialContent(['supply_wind_lamp']), /战斗卡/);
    assert.throws(() => trialContent(['unknown-id']), /战斗卡/);
    assert.throws(() => trialContent(Array(6).fill('attack')), /战斗卡/);
});

test('staged attack thresholds, deferred draw cap and encounter settings use the proposed values', () => {
    const tables = archivedTables();
    Object.assign(tables.limits.combat, {
        coverBlock: 9,
        drawOnDeferLimit: 2,
        rageLimit: 8,
        ragePerAttack: 3,
    });
    const load = createLoader(new Map(tableNames.map((k) => [files[k], tables[k]])));
    const from = (name) => load(path.resolve(__dirname, '../assets/game', name + '.ts'));
    from('core/content/ContentRegistry').installGameContent(tables.cards, tables.enemies);
    const { calculateAttackDamage } = from('core/systems/DamagePipeline');
    const { applyLabyrinthEffect, initialCalm } = from('core/systems/LabyrinthCombat');
    const battle = { block: 8, hp: 20, maxHp: 20, calm: initialCalm() };
    const attack = {
        card: tables.cards.cards.find((c) => c.id === 'shield_push'),
        battle,
        strength: 0,
        playedCard: true,
    };
    assert.equal(calculateAttackDamage(attack).conditionalBonus, 0);
    battle.block++;
    assert.equal(calculateAttackDamage(attack).conditionalBonus, attack.card.effect.bonus);
    applyLabyrinthEffect(
        battle,
        { effect: { labyrinth: { rule: 'draw-on-defer', amount: 6 } } },
        () => {}
    );
    assert.equal(battle.calm.drawOnDefer, 2);
    const { trialContent, enterEncounterPreview } = from('presentation/dev/EncounterPreview');
    const { GameSession } = from('application/GameSession');
    const game = new GameSession(
        17,
        undefined,
        undefined,
        false,
        trialContent(['shield_spear', 'attack'])
    );
    enterEncounterPreview(game);
    for (const kind of ['shield_spear', 'attack']) {
        const id = game.view.battle.hand.find((c) => c.kind === kind).id;
        const result = game.execute({ type: 'play-card', id });
        assert.ok(result.ok, result.message);
    }
    assert.equal(game.view.battle.rage, 3);
});
