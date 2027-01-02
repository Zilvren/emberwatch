'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { temporaryStudio } = require('../tools/qa/workshop-copy.cjs');
const { registry } = require('../tools/card-editor/registry.cjs');
const { createGameLoader } = require('../tools/load-ts.cjs');
const { inspect } = require('../tools/check-workshop.cjs');

test('the production graph offers a single game and recognizes both prints of every active card', () => {
    const load = createGameLoader();
    const game = (name) => load(path.resolve(__dirname, '../assets/game', name + '.ts'));
    const { GameSession } = game('application/GameSession');
    const { SurvivalGame } = game('core/SurvivalGame');
    const { FOUR_SUIT_SCENARIO, getScenario } = game('core/content/GameScenario');
    assert.throws(() => getScenario(FOUR_SUIT_SCENARIO.id, 1));
    assert.equal(new SurvivalGame(17).scenario, FOUR_SUIT_SCENARIO);
    const run = new GameSession(17);
    assert.equal(run.view.scenario, FOUR_SUIT_SCENARIO);
    assert.deepEqual(run.view.content.catalog.recipes, []);
    assert.equal(run.execute({ type: 'start', tier: 'standard' }).ok, true);
    assert.equal(run.execute({ type: 'open-recipes' }).ok, false);
    assert.ok(run.view.cards.every((c) => c.kind.startsWith('suit_')));
    const { SUIT_CARDS } = game('core/content/SuitCards');
    const { previewSuitCard } = game('presentation/dev/EncounterPreview');
    for (const c of SUIT_CARDS) assert.equal(previewSuitCard(c.id).initialDeck[0], c.id);
    assert.throws(() => previewSuitCard('suit_b1_s'));
    assert.throws(() => previewSuitCard('suit_b2_d'));
    const audit = inspect();
    assert.deepEqual(audit.failures, []);
    assert.ok(audit.fields > 0);
});
test('all studio edits are one coherent transaction with conflict detection and restorable hyphenated names', async (t) => {
    const { api, disk, close, read, files, origin } = await temporaryStudio();
    t.after(close);
    const initial = disk();
    const snapshot = await (await api('studio')).json();
    assert.deepEqual(await (await api('workshop')).json(), snapshot);
    assert.deepEqual(Object.keys(snapshot).sort(), Object.keys(registry().metadata).sort());
    assert.equal((await fetch(origin + '/classic')).status, 404);
    assert.equal((await fetch(origin + '/recipes')).status, 404);
    for (const key of ['classic-v1', 'previous-warrior-cards', 'bundled-tables', 'enemies', 'encounters']) {
        assert.equal(snapshot[key].readOnly, true);
        assert.equal((await api(key, 'PUT', snapshot[key])).status, 403);
    }
    const update = structuredClone(snapshot);
    const cards = update['four-suit-cards'].catalog;
    cards[0].starter = 4;
    cards[1].starter = 6;
    cards[2].starter = [0, 1, 0, 0];
    cards[4].name = '临时小注';
    cards[4].damage = [9, 13];
    cards[4].suit = '♥';
    cards[4].rarity = 'rare';
    cards[4].upText = '升级后造成 {damage} 点伤害。';
    update['suit-enemies'].catalog.enemies.s01.cycle[0] = [4, 3];
    const roster = update['suit-enemies'].catalog;
    const pair = ['s01', 's03'];
    roster.pairs.push(pair);
    roster.formations[pair.join('+')] = {
        hp: pair.map(id => roster.enemies[id].hp),
        cycle: pair.map(id => structuredClone(roster.enemies[id].cycle)),
        supplies: 2,
        rewardChoices: 3,
    };
    update['suit-traits'].catalog.traits.s01.shell++;
    update.motion.catalog.intent.reach = update.motion.catalog.intent.reach === 12 ? 11.5 : 12;
    update['camp-presentation'].catalog.magician.name = '牌手';
    update['starting-relics'].catalog.fourSuit.four_suit_die.name = '职业遗物';
    update['suit-expedition'].catalog.rareOffer[0] = 0.13;
    update['shoulder-composition'].catalog.single.x++;
    update['battle-hud'].catalog.topFade.opacity--;
    update['battle-hud'].catalog.vitals.statusGap++;
    update.texts.catalog.groups.BattleVitals.reductionTip = '这一轮每次少受到 {0} 点伤害。';
    update.terrace.catalog.title = '高台';
    const changes = Object.fromEntries(
        Object.entries(update).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(snapshot[k]))
    );
    const validate = await api('validate', 'POST', { changes });
    assert.equal(validate.status, 200, await validate.text());
    assert.deepEqual(disk(), initial);
    const saved = await api('studio', 'PUT', changes);
    assert.equal(saved.status, 200, await saved.text());
    const fresh = await (await api('studio')).json();
    for (const [key, row] of Object.entries(changes)) {
        assert.deepEqual(fresh[key].catalog, row.catalog, key);
        assert.deepEqual(read(key), row.catalog, key);
        assert.notEqual(fresh[key].revision, snapshot[key].revision);
    }
    assert.equal((await api('studio', 'PUT', changes)).status, 409);
    const [batch] = await (await api('backups')).json();
    assert.deepEqual(batch.names.sort(), Object.keys(changes).sort());
    const restore = await (await api('backups?batch=' + batch.id)).json();
    assert.deepEqual(restore['four-suit-cards'], snapshot['four-suit-cards'].catalog);
    const before = await (await api('studio/status')).json();
    fs.appendFileSync(files.terrace, '\n');
    assert.notEqual(
        (await (await api('studio/status')).json()).revisions.terrace,
        before.revisions.terrace
    );
    assert.equal((await api('studio', 'PUT', { terrace: fresh.terrace })).status, 409);
});
test('invalid roster, art, mechanism and template edits fail before touching any source', async (t) => {
    const { api, disk, close, backupDirectory } = await temporaryStudio();
    t.after(close);
    const before = disk();
    const data = await (await api('studio')).json();
    for (const [key, edit] of [
        ['four-suit-cards', (c) => (c[0].name = '')],
        ['four-suit-cards', (c) => (c[0].profession = '__proto__')],
        ['four-suit-cards', (c) => (c[4].profession = null)],
        ['cards', (t) => (t.cards[0].profession = 'unknown')],
        ['cards', (t) => Object.assign(t.cards[0], { profession: 'magician', suit: 'heart' })],
        ['cards', (t) => Object.assign(t.cards[0], { profession: 'warrior', suit: '♥' })],
        [
            'cards',
            (t) =>
                Object.assign(
                    t.cards.find((c) => c.role === 'supply'),
                    { profession: 'magician', suit: '♣' }
                ),
        ],
        ['cards', (t) => (t.cards.find((c) => c.role === 'supply').profession = '')],
        ['four-suit-cards', (c) => (c[0].starter = 7)],
        ['four-suit-cards', (c) => (c[0].starter = [5, 0, 0, 0])],
        ['four-suit-cards', (c) => (c[4].text = '错误 {missing}')],
        ['four-suit-cards', (c) => (c[0].code = '01')],
        ['four-suit-cards', (c) => (c[0].damage = [null, 7])],
        ['four-suit-cards', (c) => (c[2].starter = [1, 1, 0, 0])],
        ['four-suit-cards', (c) => (c[4].rank = {})],
        ['suit-enemies', (v) => v.pairs.push(['b01', 's01'])],
        ['suit-enemies', (v) => v.pairs.push(['s02', 's03'])],
        ['suit-enemies', (v) => v.pairs.push(['s01', 's02'])],
        ['suit-enemies', (v) => (v.enemies.s04.soloOnly = true)],
        ['suit-enemies', (v) => (v.enemies.s02.soloOnly = 'false')],
        ['suit-enemies', (v) => (v.enemies.s01.cycle[0] = [2, 0])],
        ['suit-traits', (v) => (v.traits.s01.rule = '没有参数')],
        ['suit-traits', (v) => (v.traits.s02.ability = '')],
        ['suit-expedition', (v) => (v.rareOffer = [0.8, 0.1])],
        ['actor-atlases', (v) => (v.tiles.s01[3] = 64000)],
        ['card-atlases', (v) => (v.paintings.sheets[0].codes[0] = 'B4')],
        ['card-atlases', (v) => (v.divider.frames = 11)],
        ['starting-relic-art', (v) => (v.four_suit_die.resource = '../missing')],
        ['starting-relic-art', (v) => (v.arsenal_heart.resource = '../missing')],
        ['camp-presentation', (v) => (v.magician.figure = '../../file.png')],
        ['camp-presentation', (v) => (v.warrior.actorId = 'missing')],
        ['camp-presentation', (v) => (v.warrior.name = v.magician.name)],
        ['theme', (v) => (v.warriorLayout.titleY = v.warriorLayout.typeY)],
        ['cards', (v) => (v.labyrinth.discoveryPool = [])],
        ['cards', (v) => (v.labyrinth.warriorExtras.suit_b1 = 1)],
        ['terrace', (v) => (v.fog.sampleStep = 0)],
        ['terrace', (v) => (v.ambience.speed = 2.01)],
        ['terrace', (v) => (v.ambience.grass = -0.01)],
        ['terrace', (v) => (v.ambience.trees = 1.1)],
        ['terrace', (v) => (v.ambience.water = 1.1)],
        ['terrace', (v) => (v.ambience.haze = 0.001)],
        ['terrace', (v) => delete v.ambience.motes],
        ['terrace', (v) => (v.relicSheet.frames.openedChest[0] = 5000)],
        ['extraction', (v) => (v.config.chestPercent = -1)],
        ['extraction', (v) => (v.config.relicChestPercent = 110)],
        ['extraction', (v) => Object.assign(v.config, {chestPercent: 45, relicChestPercent: 49})],
        ['extraction', (v) => (v.relicChest.pool = ['scale_shield','scale_shield','keeper_watch'])],
        ['extraction', (v) => (v.relicChest.pool = ['keeper_watch','survey_map','salvage_magnet'])],
        ['extraction', (v) => (v.relicChest.items.scale_shield.amount = 0)],
        ['extraction', (v) => (v.relicChest.items.scale_shield.effect = '固定数值')],
        ['artwork', (v) => (v.relicFrames.scale_shield = 'missing')],
        ['shoulder-lighting', (v) => (v.surface.shadow.layers = -1)],
        ['shoulder-lighting', (v) => (v.magician.effect = v.surface.effect)],
        ['shoulder-lighting', (v) => (v.magician.scenes.surface.openSky[0] = -0.1)],
        ['shoulder-lighting', (v) => (v.magician.scenes.surface.openSky[3] = -1.1)],
        ['shoulder-lighting', (v) => (v.magician.scenes.surface.reflected[3] = 1.1)],
        ['shoulder-lighting', (v) => v.magician.scenes.surface.keyLight.pop()],
        ['shoulder-lighting', (v) => delete v.magician.scenes.surface],
        ['battle-breeze', (v) => (v.scenes.surface.gustPeriod = 0)],
        ['battle-breeze', (v) => (v.scavenge.gustTravel = 0)],
        ['battle-breeze', (v) => (v.scavenge.atlas = v.scenes['风过花坡'].atlas)],
        ['terrace', (v) => (v.forest.atlas = v.atlas)],
        ['terrace', (v) => (v.forest.near = 1)],
        ['terrace', (v) => (v.interface.transparency = 101)],
        ['terrace', (v) => (v.interface.hiddenAlpha = -1)],
        ['terrace', (v) => (v.interface.mistAlpha = 256)],
        ['terrace', (v) => (v.interface.reachableScale = 0)],
        ['terrace', (v) => (v.interface.compactScale = 9)],
        ['battle-hud', (v) => (v.frames.turn[0] = -1)],
        ['battle-hud', (v) => (v.vitals.defenseOffset = 101)],
        ['battle-hud', (v) => (v.vitals.statusGap = 0)],
        ['battle-hud', (v) => (v.vitals.maxScale = 3)],
        ['battle-hud', (v) => (v.navigation.iconSize = 200)],
        ['battle-hud', (v) => (v.navigation.touchIconSize = -1)],
        ['battle-hud', (v) => (v.navigation.transparency = 101)],
        ['battle-hud', (v) => (v.navigation.stoneRail = 'art/battle-hud')],
        // Fits the raw PNG if interpreted as pixels, but not the scaled HUD rectangle.
        ['battle-hud', (v) => (v.frames.turn[0] = 400)],
        ['media-directories', (v) => (v.rooms = '../../other')],
    ]) {
        const change = structuredClone(data[key]);
        edit(change.catalog);
        const result = await api('studio', 'PUT', { [key]: change });
        assert.equal(result.status, 422, key + ' ' + edit);
    }
    assert.equal(fs.existsSync(backupDirectory), false);
    assert.deepEqual(disk(), before);
});
