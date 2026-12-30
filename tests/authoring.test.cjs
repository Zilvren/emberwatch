// Exercise the same TypeScript modules as the game against independent workshop snapshots.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createLoader } = require('./fixtures/archived-cards.cjs');
const { readTables, tableNames, files, validateTables } = require('../tools/check-content.cjs');

function runtime(change) {
    const data = readTables();
    change?.(data);
    assert.deepEqual(validateTables(data), []);
    const load = createLoader(new Map(tableNames.map((k) => [files[k], structuredClone(data[k])])));
    const get = (file) => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
    const content = get('core/content/ContentRegistry');
    content.installGameContent(data.cards, data.enemies);
    return { data, get, content: content.createGameContent() };
}
function start(change) {
    const { get, data } = runtime((t) => {
        t.encounters.late.push(...t.encounters.early);
        t.encounters.early = [['ash-moth']];
        t.encounters.weights.early = {};
        t.enemies.plans['ash-moth'].hp = 55;
        t.camp.entryTiers.standard.stamina = 12;
        t.chapter.initialSupplies = 10;
        t.camp.autoEntry = ['standard', 'emergency'];
        t.camp.entryTiers.standard.cost = 8;
        change?.(t);
    });
    const { GameSession } = get('application/GameSession');
    const { SaveRepository } = get('infrastructure/SaveRepository');
    const saved = new Map(),
        storage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
    const load = () => new GameSession(17, new SaveRepository(storage));
    const s = load();
    get('presentation/dev/EncounterPreview').enterEncounterPreview(s);
    const command = (command) => {
        const result = s.execute(command);
        assert.ok(result.ok, result.message);
        assert.notEqual(s.saveIndicator, 'danger', s.saveWarning);
    };
    const add = (kind) => {
        const owned = s.game.inventoryRules.addDiscovery(kind);
        s.game.battle.hand.push(s.game.combatRules.combatCard(owned));
        return owned.id;
    };
    const play = (kind) => {
        const id = add(kind);
        command({ type: 'play-card', id });
        return id;
    };
    return { get, s, load, add, command, play, data };
}
test('three equipped weapons round-trip, a one-slot charge weapon and its two-turn cadence are independent', () => {
    const { s, play, command, load } = start((t) => {
        t.limits.combat.weaponCapacity = 3;
        Object.assign(
            t.cards.cards.find((c) => c.id === 'knife'),
            { generateEvery: 2, rageWeapon: true }
        );
    });
    const b = s.game.battle;
    b.hand = [];
    const id = play('knife');
    play('dragon_slayer');
    play('metal_guard');
    assert.deepEqual(
        b.weapons.map((c) => c.kind),
        ['knife', 'dragon_slayer', 'metal_guard']
    );
    play('lab_throw_stone');
    assert.ok(b.rage > 0);
    const restored = load();
    assert.ok(restored.restored, restored.startupMessage);
    assert.equal(restored.view.battle.weapons.length, 3);
    assert.equal(restored.view.battle.weaponTurns[id], b.turn);
    command({ type: 'end-turn' });
    assert.ok(!b.hand.some((c) => c.kind === 'slash'));
    assert.ok(b.hand.some((c) => c.kind === 'slash_dragon'));
    command({ type: 'end-turn' });
    assert.ok(b.hand.some((c) => c.kind === 'slash'));
    assert.deepEqual(load().view.battle.weaponTurns, b.weaponTurns);
});
test('battle reward with three distinct supplies can be saved, resumed and taken only once', () => {
    const { s, command, play, load } = start((t) => {
        t.rewards.supplyChoices.battle = 3;
        t.rewards.battleMinimum = 2;
        t.encounters.enemies['ash-moth'].rewardChoices = 1;
    });
    s.game.battle.hp = 1;
    play('lab_throw_stone');
    assert.equal(s.view.rewards.cards.length, 2);
    const choices = s.view.rewards.nextCards;
    assert.equal(choices.length, 3);
    assert.equal(new Set(choices).size, 3);
    assert.deepEqual(load().view.rewards.nextCards, choices);
    command({ type: 'discover', kind: null });
    assert.deepEqual(load().view.rewards.cards, choices);
    command({ type: 'discover', kind: choices[2] });
    assert.equal(s.view.phase, 'map');
    assert.equal(load().view.phase, 'map');
    assert.equal(s.execute({ type: 'discover', kind: choices[1] }).ok, false);
});
test('zero choices on either side of combat and field rewards cannot strand the player', () => {
    const { get, content } = runtime((t) => {
        t.rewards.supplyChoices = { field: 0, battle: 0 };
        t.rewards.battleMinimum = 0;
    });
    const { RewardRules } = get('core/systems/RewardRules'),
        { Random } = get('core/Random');
    const state = { supplies: 5, rewards: null, discoveryPool: [] },
        ended = [];
    const rules = new RewardRules(state, {}, content, new Random(23), {
        finish: (k) => ended.push(k),
        depth: () => 0,
    });
    rules.collectFieldSupplies('chest', 1);
    rules.collectBattleRewards('fight', 2, 0, []);
    assert.deepEqual(ended, ['chest', 'fight']);
    assert.equal(state.supplies, 8);
    assert.equal(state.rewards, null);
});
test('combo paths are order-independent, editable by move, with validated targets and pools', () => {
    const { get, content, data } = runtime((t) => {
        t.limits.fist.combos['left-hook+right-hook'] = 'hooks-three';
        t.limits.fist.fetch = ['uppercut', 'straight'];
        t.limits.fist.stance = ['left-hook', 'uppercut'];
    });
    const { fistFinisherFor, fistTargetMatches, FIST_HOOKS } = get('core/content/FistCards');
    assert.deepEqual(FIST_HOOKS, ['uppercut', 'straight']);
    for (const [route, expected] of Object.entries(data.limits.fist.combos)) {
        assert.equal(fistFinisherFor(route.split('+').reverse()), expected);
    }
    assert.equal(fistFinisherFor(['parry', 'straight']), undefined);
    assert.equal(fistFinisherFor(['left-hook', 'left-hook']), undefined);
    const card = (move) => content.cards[content.fist.moves[move]];
    assert.ok(fistTargetMatches('switch-stance', card('uppercut')));
    assert.ok(fistTargetMatches('switch-stance', card('parry')));
    assert.ok(!fistTargetMatches('switch-stance', content.cards.knife));
    for (const patch of [
        (x) => (x.discovery = []),
        (x) => (x.stance = ['straight', 'straight']),
        (x) => (x.fetch = ['bad']),
        (x) => (x.combos['left-hook+right-hook'] = 'bad'),
        (x) => delete x.combos['right-hook+parry'],
    ]) {
        const bad = structuredClone(data);
        patch(bad.limits.fist);
        assert.match(validateTables(bad).join('\n'), /limits\.fist/);
    }
});
test('encounter weights apply in the right pool without mutating the replay seed when weights are neutral', () => {
    const { get } = runtime((t) => {
        t.encounters.late.push(...t.encounters.early);
        t.encounters.early = [['ash-moth'], ['hydra']];
        t.encounters.weights.early = { 'ash-moth': 8 };
    });
    const { Random } = get('core/Random');
    const { labyrinthProgressEncounters: pool, pickEncounter } = get(
        'core/content/LabyrinthEnemies'
    );
    const early = pool('lightCut', false, 0, false),
        late = pool('lightCut', false, 500, false);
    const r = new Random(12345);
    const chosen = Array.from({ length: 600 }, () => pickEncounter(early, r)[0]).filter(
        (id) => id === 'ash-moth'
    );
    assert.ok(chosen.length > 480 && chosen.length < 590);
    const a = new Random(413),
        b = new Random(413);
    for (let i = 0; i < 40; i++)
        assert.deepEqual(pickEncounter(late, a), late[b.int(0, late.length - 1)]);
    assert.equal(a.state, b.state);
});
test('automatic entry, HUD breakpoints and warnings read independent authored data', () => {
    const { get } = runtime((t) => {
        t.camp.autoEntry = ['high', 'emergency'];
        t.camp.entryTiers.high.cost = 15;
        t.limits.warnings = { health: 9, supplies: 5 };
        t.theme.hud.wideMin = 1360;
        t.texts.groups.SaveRepository.failed = '未写入';
    });
    const { affordableEntryTier } = get('core/content/EntryTiers');
    assert.equal(affordableEntryTier(14), 'emergency');
    assert.equal(affordableEntryTier(15), 'high');
    const { statusBarView, defaultStatus } = get('presentation/ui/StatusBarModel');
    const { statusBarLayout } = get('presentation/ui/StatusBarLayout');
    const { SaveRepository } = get('infrastructure/SaveRepository');
    const store = new SaveRepository({
        getItem: () => null,
        setItem: () => {
            throw new Error('quota');
        },
    });
    const { GameSession } = get('application/GameSession');
    const session = new GameSession(17, store);
    session.execute({ type: 'start' });
    assert.equal(session.saveStatus, '未写入');
    const view = statusBarView({
        ...defaultStatus,
        health: 9,
        supplies: 5,
        saveStatus: store.status,
        saveIndicator: store.indicator,
    });
    assert.equal(view.healthTone, 'danger');
    assert.equal(view.suppliesTone, 'warning');
    assert.equal(view.saveSymbol, 'warning');
    assert.equal(statusBarLayout(1280).mode, 'compact');
});
test('typed intent formatters and conditional keys still validate the correct number of parameters', () => {
    const draft = readTables();
    const group = draft.texts.groups.EnemyIntent;
    for (const key of ['bellOrder', 'pawnOrder', 'actionOrder', 'whitePawn', 'pawnIncoming']) {
        group[key] += ' {9}';
    }
    const errors = validateTables(draft).join('\n');
    for (const key of ['bellOrder', 'pawnOrder', 'actionOrder', 'whitePawn', 'pawnIncoming']) {
        assert.ok(errors.includes('texts.groups.EnemyIntent.' + key), key);
    }
});
test('text substitutions stay literal, and incomplete native bindings are rejected', () => {
    const { get, data } = runtime((t) => (t.texts.groups.StatusBarModel.day = '生存日 {0}'));
    const { phrases, fixedLabels } = get('presentation/InterfaceText');
    assert.equal(phrases('StatusBarModel')('day', '$&{2}'), '生存日 $&{2}');
    assert.ok(
        fixedLabels('camp')['CampPainting/Inscriptions/camp-journal-sign/camp-journal-caption']
    );
    delete data.texts.labels.camp;
    assert.match(validateTables(data).join('\n'), /texts\.labels/);
});

test('legacy route anchors keep their saved IDs while start, fixed encounters and rest rooms follow the editor', () => {
    const { data, get } = runtime((t) => {
        const free = Object.keys(t.chapter.nodes).find(
            (key) =>
                key !== 'threshold' &&
                t.chapter.nodes[key].type === 'scavenge' &&
                !Object.values(t.chapter.routes).some((list) => list.includes(key))
        );
        assert.ok(free);
        t.chapter.fixedNodeId = free;
        Object.assign(t.extraction.legacy, {
            firstBattleRoom: 'hornCourt',
            bossRoom: 'quarryHall',
            midRestRoom: 'warmAlcove',
            lastRestRoom: 'warmAlcove',
        });
    });
    const { generateAshenLabyrinthMap, pointRoomId } = get('core/content/ExpeditionMap');
    const { validateExpeditionMap } = get('core/state/MapSaveValidation');
    const map = generateAshenLabyrinthMap(17, 1, data.chapter.nodes, 2);
    const room = (key) => pointRoomId(map.points.find((p) => p.id === key));
    assert.equal(map.points[0].id, data.chapter.fixedNodeId);
    assert.equal(room('lampPassage'), 'hornCourt');
    assert.equal(room('lampCourt'), 'quarryHall');
    assert.equal(room('leeAlcove'), 'warmAlcove');
    assert.equal(room('innerAlcove'), 'warmAlcove');
    validateExpeditionMap(
        {
            phase: 'map',
            expeditionMap: map,
            visited: [],
            fixedDone: false,
            route: null,
            pathIndex: 0,
        },
        data.chapter
    );
});
test('map generation and save validation agree across sparse and dense placement envelopes', () => {
    const { data, get } = runtime();
    const { generateExtractionMap } = get('core/content/ExtractionMap');
    const { validateExtractionMap } = get('core/state/MapSaveValidation');
    const { GameSession } = get('application/GameSession');
    const s = new GameSession(12);
    s.execute({ type: 'start' });
    const initial = s.game.exportState();
    const { parameters } = require('../tools/check-content.cjs');
    for (const totalNodes of [48, 72])
        for (const degree of [3, 4])
            for (const mode of ['min', 'max']) {
                const placement = Object.fromEntries(
                    Object.entries(data.extraction.placement).map(([k, v]) => [
                        k,
                        typeof v === 'number' ? parameters['extraction.placement.' + k][mode] : v,
                    ])
                );
                for (let seed = 1; seed < 7; seed++) {
                    const config = {
                        totalNodes,
                        bossDegreeMin: degree,
                        bossDegreeMax: degree,
                        campfireBudget: seed % 2 ? 1 : 8,
                        extraRiftCount: seed % 2 ? 1 : 2,
                    };
                    const map = generateExtractionMap(seed, config, placement);
                    for (const [role, percent] of [['chest', map.config.chestPercent], ['relicChest', map.config.relicChestPercent]]) {
                        assert.equal(map.nodes.filter(n => n.role === role).length, Math.round(totalNodes * percent / 100));
                    }
                    assert.equal(map.edges.filter(e=>e.innerLink).length,degree);
                    assert.equal(
                        map.nodes.filter((n) => n.role === 'rift').length,
                        1 + config.extraRiftCount
                    );
                    const { startNodeId: id, startSectorId: sector } = map;
                    assert.ok(map.nodes.some((n) => n.role === 'monster' && n.sectorId === sector));
                    const progress = {
                        ...initial.extractionMap,
                        map,
                        currentNodeId: id,
                        revealedSectors: [sector],
                        exploredNodeIds: [id],
                        clearedNodeIds: [id],
                        claimedNormalNodeIds: [],
                    };
                    validateExtractionMap({ ...initial, extractionMap: progress }, s.game.scenario);
                }
            }
});

test('page size is a display setting, independent across deck, piles, crafting, camp and shop', () => {
    const { get } = runtime((t) => {
        t.theme.pages = { choices: 1, shop: 1, recipes: 2, pile: 2, inventory: 4, columns: 3 };
        t.camp.shelfSize = 5;
    });
    const { pageSizes, pageOf } = get('presentation/ui/PageSettings');
    const { campShelfPage } = get('presentation/ui/CampViewModel');
    const { recipeBrowse, initialRecipeBrowse } = get('presentation/ui/RecipePanelModel');
    const { GameSession } = get('application/GameSession');
    const game = new GameSession(17).view;
    const entries = ['one', 'two', 'three', 'four', 'five', 'six'];
    assert.equal(get('presentation/cards/BattlePileModel').PILE_COLUMNS, 2);
    assert.equal(campShelfPage(entries, 0).items.length, 5);
    assert.deepEqual(campShelfPage(entries, 1, pageSizes.shop).items, ['two']);
    assert.deepEqual(pageOf(entries, 15, pageSizes.pile).items, ['five', 'six']);
    assert.equal(recipeBrowse(game, initialRecipeBrowse()).rows.length, 2);
    assert.equal(recipeBrowse(game, { ...initialRecipeBrowse(), page: 1 }).rows.length, 2);
});
test('non-painted controls require a real atlas frame and UI pagination stays within its native slots', () => {
    for (const [path, value] of [
        ['artwork.controls.unsaved', 'native'],
        ['artwork.controls.help', 'not-an-icon'],
        ['artwork.relicFrames.survey_map', 'face'],
        ['artwork.curtainShapes.weapon', 'not-a-curtain'],
        ['artwork.curtainAtlas.width', 1],
        ['theme.curtains.supply.brightness', 2],
        ['theme.curtains.weapon.shadowOpacity', 2],
        ['theme.pages.choices', 4],
        ['theme.pages.inventory', 7],
        ['motion.cards.dragThreshold', -1],
        ['motion.cards.dragPlayRise', 0],
        ['motion.cards.dragPlayRise', 161],
        ['motion.cards.dragTilt', 19],
        ['motion.cards.dragInertia', -1],
        ['motion.cards.dragRebound', 31],
        ['motion.cards.dragReturnTime', -0.1],
        ['motion.vitals.hitGap', 0],
        ['motion.vitals.shatterTime', -0.2],
        ['motion.vitals.comboLimit', 0.19],
        ['motion.numbers.number', 0],
        ['motion.numbers.life', 0.17],
        ['motion.numbers.inTime', 0.15],
        ['motion.status.slide', 0],
        ['motion.status.exit', -0.1],
        ['motion.status.trigger', 0],
        ['motion.status.split', 6],
        ['motion.status.angle', 29],
        ['motion.strike.width', 0],
        ['motion.breakthrough.gap', 0.01],
        ['motion.breakthrough.seriesGap', 0.001],
        ['motion.breakthrough.seriesTime', 0],
        ['motion.breakthrough.crossing', 0],
        ['motion.breakthrough.heavyWidth', 0.7],
        ['motion.breakthrough.lightWidth', 1.6],
        ['motion.breakthrough.lightTime', 1.3],
        ['motion.breakthrough.heavyTime', 0.7],
        ['motion.guard.reach', -1],
        ['motion.guard.arrival', 0.26],
        ['motion.guard.digitTime', 0.35],
        ['motion.guard.press', 0],
        ['motion.intent.openAngle', 40],
        ['motion.turnBanner.top', 0],
        ['motion.victory.veil', 1.5],
        ['motion.defeat.stackOffset',1],
        ['motion.defeat.lostOpacity',1.5],
        ['motion.victory.listGap', 48],
        ['motion.victory.listIntro', 0],
        ['motion.victory.listResponse', 0],
        ['motion.victory.listIconZoom', 2],
        ['motion.victory.zoom', 0.8],
        ['motion.turnBanner.playerIn', 0],
        ['motion.turnBanner.enemyOut', -1],
        ['motion.intent.exit', 0.1],
        ['motion.intent.flashTime', 0],
        ['motion.healing.arrival', 0.53],
        ['motion.healing.pulse', -0.01],
        ['motion.healing.edgeWidth', 5],
        ['motion.healing.numberPop', 0.3],
        ['motion.strike.tailStart', 0.014],
        ['motion.strike.life', 0.075],
        ['motion.strike.maxSize', 120],
        ['motion.strike.centerRadius', 0],
        ['motion.strike.centerRadius', 0.15],
        ['motion.cards.handFullScale', 1.1],
        ['motion.cards.handSingleScale', 0.7],
        ['theme.pages.shop', 0],
    ]) {
        const draft = readTables(),
            parts = path.split('.'),
            key = parts.pop();
        parts.reduce((v, k) => v[k], draft)[key] = value;
        assert.ok(
            validateTables(draft).some((issue) => issue.includes(path)),
            path
        );
    }
});
