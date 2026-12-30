const { enterOfferedBattle } = require('./fixtures/offered-battle.cjs');
const { restCheckpoint } = require('./fixtures/rest-site.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('./fixtures/archived-cards.cjs').createGameLoader();
const from = file => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
const { GameSession } = from('application/GameSession');
const { SurvivalGame } = from('core/SurvivalGame');
const { visibleRouteMap } = from('presentation/map/RouteMapModel');
const { SaveRepository } = from('infrastructure/SaveRepository');
const ok = result => assert.ok(result.ok, result.message);
const learn = (session, id) => session.execute({ type: 'learn-camp-skill', id });
const buy = (session, id) => session.execute({ type: 'buy-camp-relic', id });

test('camp display pages cover every kind once and keep their boundary pages in range', () => {
    const { CAMP_SHELF_PAGE_SIZE, campShelfPage } = from('presentation/ui/CampViewModel');
    const kinds = Array.from({ length: CAMP_SHELF_PAGE_SIZE * 2 + 1 }, (_, index) => 'kind-' + index);
    const pages = [0, 1, 2].map(index => campShelfPage(kinds, index));
    assert.deepEqual(pages.flatMap(page => page.items), kinds);
    assert.deepEqual(pages.map(page => page.pages), [3, 3, 3]);
    assert.deepEqual(campShelfPage(kinds, -1), pages[0]);
    assert.deepEqual(campShelfPage(kinds, 3), pages[2]);
    assert.deepEqual(campShelfPage([], 7), { current: 0, pages: 1, items: [] });
});

test('camp actions learn only the inspected skill and sell only the inspected warehouse stack', () => {
    const { UiActionRouter } = from('presentation/ui/UiActionRouter');
    const { initialUiState } = from('presentation/ui/UiState');
    const { MAX_SUPPLY_POINTS } = from('core/RulesTypes');
    const session = new GameSession(17), ui = initialUiState();
    const results = [];
    const router = new UiActionRouter(session, ui, {
        refresh() {}, sound() {}, act(command) { results.push(session.execute(command)); }
    });
    const click = (id, payload = '') => router.handle({ id, payload });
    click('camp-skills');
    assert.equal(ui.campSkill, null);
    click('camp-learn', 'footing');
    click('camp-select-footing', 'footing');
    click('camp-learn', 'guard');
    click('camp-select-footing', 'footing');
    assert.equal(ui.campSkill, null);
    assert.equal(results.length, 0);
    click('camp-select-footing', 'footing');
    click('camp-learn', 'footing');
    assert.deepEqual(session.view.campSkills, ['footing']);
    click('camp-back');
    click('camp-skills');
    assert.equal(ui.campSkill, null);
    click('camp-back');

    const [first, second] = Object.values(session.game.content.cards).filter(card => card.role === 'supply');
    session.game.storedSupplies = { [first.id]:1, [second.id]:2 };
    click('camp-keeper');
    click('camp-trade');
    click('camp-stock-sell', first.id);
    assert.equal(ui.overlay, null);
    click('camp-back');
    click('camp-warehouse');
    click('camp-stock-sell', first.id);
    click('camp-stock-inspect', first.id);
    click('camp-stock-sell', second.id);
    assert.equal(results.length, 1);
    session.game.supplies = MAX_SUPPLY_POINTS;
    click('camp-stock-sell', first.id);
    assert.equal(results.at(-1).ok, false);
    assert.equal(session.game.storedSupplies[first.id], 1);
    session.game.supplies -= first.supplyValue;
    click('camp-stock-sell', first.id);
    assert.match(results.at(-1).message, /已售出/);
    assert.equal(session.game.supplies, MAX_SUPPLY_POINTS);
    click('camp-stock-sell', first.id);
    click('camp-stock-sell', second.id);
    assert.equal(results.length, 3);
    assert.deepEqual(session.view.storedSupplies, { [second.id]:2 });
    assert.deepEqual(SurvivalGame.fromState(session.game.exportState()).storedSupplies, { [second.id]:2 });
    session.game.storedRelics = { survey_map: 2 };
    click('camp-stock-relics');
    click('camp-stock-inspect', 'survey_map');
    assert.equal(ui.warehouseKind, 'survey_map');
    click('camp-stock-sell', 'survey_map');
    assert.equal(results.length, 3);
    click('camp-stock-supplies');
    assert.equal(ui.warehouseKind, '');
    click('camp-stock-inspect', first.id);
    assert.equal(ui.warehouseKind, '');
    click('camp-stock-inspect', second.id);
    assert.equal(ui.warehouseKind, second.id);
});

function battle(session, relic) {
    ok(session.execute({ type: 'start', tier: 'emergency', relic }));
    enterOfferedBattle(session);
}

test('gate departure starts a fresh healthy expedition with starter cards only', () => {
    const run = new GameSession(17);
    ok(run.execute({ type: 'start', tier: 'emergency' }));
    const checkpoint = new GameSession(17).game.exportState();
    checkpoint.health = 2;
    checkpoint.supplies = 0;
    const restored = SurvivalGame.fromState(checkpoint);
    assert.equal(restored.start(undefined, 'keeper_watch').ok, false);
    assert.equal(restored.health, 2);
    ok(restored.start('emergency'));
    assert.equal(restored.health, 50);
    assert.equal(restored.cards.length, run.view.cards.length);
    assert.deepEqual(restored.cards.filter(c => c.found), []);
});

test('camp skills spend supplies once, enforce prerequisites, and survive reload, defeat and retry', () => {
    const session = new GameSession(17);
    const initial = session.game.exportState();
    assert.equal(SurvivalGame.fromState(initial).campSkills, undefined);
    assert.equal(learn(session, 'guard').ok, false);
    assert.deepEqual(session.game.exportState(), initial);
    ok(learn(session, 'footing'));
    ok(learn(session, 'guard'));
    const checkpoint = session.game.exportState();
    assert.equal(checkpoint.supplies, 2);
    assert.equal(learn(session, 'guard').ok, false);
    assert.equal(learn(session, 'initiative').ok, false);
    assert.deepEqual(session.game.exportState(), checkpoint);
    const restored = SurvivalGame.fromState(checkpoint);
    assert.deepEqual(restored.campSkills, ['footing', 'guard']);
    assert.throws(() => SurvivalGame.fromState({ ...checkpoint, campSkills: ['guard'] }));
    assert.throws(() => SurvivalGame.fromState({ ...checkpoint, campSkills: ['footing', 'footing'] }));
    battle(session);
    assert.equal(session.view.battle.block, 3);
    assert.equal(session.view.battle.hand.length, 5);
    assert.equal(learn(session, 'initiative').ok, false);
    while (session.view.phase === 'battle') ok(session.execute({ type: 'end-turn' }));
    assert.equal(session.view.phase, 'failure');
    ok(session.execute({ type: 'retry' }));
    assert.deepEqual(session.view.campSkills, checkpoint.campSkills);
    assert.deepEqual(SurvivalGame.fromState(session.game.exportState()).campSkills, checkpoint.campSkills);
    ok(session.execute({ type: 'new-game' }));
    assert.equal(session.view.campSkills, undefined);
});

test('initiative adds one opening card on turn one', () => {
    const session = new GameSession(17);
    ok(learn(session, 'footing'));
    ok(learn(session, 'initiative'));
    battle(session);
    assert.equal(session.view.battle.hand.length, 6);
    assert.equal(session.view.battle.block, 1);
    ok(session.execute({ type: 'end-turn' }));
    assert.equal(session.view.battle.hand.length, 5);
});

test('three distinct one-off listings stack in storage and sold slots survive saves', () => {
    const { RELIC_POOL, campRelic } = from('core/content/GateCamp');
    const session = new GameSession(17);
    const ids = session.view.relicShop.items;
    assert.equal(new Set(ids).size, 3);
    assert.ok(ids.every(id => RELIC_POOL.includes(id)));
    session.game.supplies = ids.reduce((n, id) => n + campRelic(id).price, 0);
    session.game.storedRelics = { [ids[0]]: 2 };
    assert.equal(buy(session, 'lab_damper').ok, false);
    assert.equal(buy(session, RELIC_POOL.find(id => !ids.includes(id))).ok, false);
    for (const id of ids) {
        ok(buy(session, id));
        assert.equal(buy(session, id).ok, false);
    }
    const packed = session.game.exportState();
    assert.equal(packed.supplies, 0);
    assert.deepEqual(packed.cards, []);
    assert.deepEqual(packed.storedRelics, { [ids[0]]: 3, [ids[1]]: 1, [ids[2]]: 1 });
    assert.deepEqual(packed.relicShop.sold, ids);
    assert.equal(packed.storedSupplies, undefined);
    const soldOut = buy(session, ids[0]);
    assert.equal(soldOut.ok, false);
    assert.equal(soldOut.message, '已售罄');
    assert.deepEqual(session.game.exportState(), packed);
    const restored = SurvivalGame.fromState(packed);
    assert.deepEqual(restored.exportState(), packed);
    const {relicShop, relicSlots, carriedRelics, weaponHealth, ...legacy} = packed;
    const oldSave = SurvivalGame.fromState({ ...legacy, relicShopSales: {keeper_watch: 1} });
    assert.deepEqual(oldSave.relicShop.sold, []);
    assert.deepEqual(oldSave.storedRelics, packed.storedRelics);
    assert.throws(() => SurvivalGame.fromState({...packed, relicShop:{...relicShop, sold:[ids[0], ids[0]]}}));
    for (const invalid of [[], { absent: 1 }, { survey_map: 0 }, { survey_map: -1 }, { survey_map: 1.5 }, { survey_map: '2' }]) {
        assert.throws(() => SurvivalGame.fromState({ ...packed, storedRelics: invalid }));
        assert.throws(() => SurvivalGame.fromState({ ...packed, relicShopSales: invalid }));
    }
    assert.throws(() => SurvivalGame.fromState({ ...packed, carriedRelic: 'survey_map' }));
    ok(session.execute({type:'new-game'}));
    assert.equal(session.view.storedRelics, undefined);
    assert.deepEqual(session.view.relicShop.sold, []);
});

test('three slots unlock once in order, forbid duplicates, and persist through defeat and reload', () => {
    const { RELIC_SLOT_COSTS, RELIC_POOL } = from('core/content/GateCamp');
    const { relicBonus, offerRelics, RELIC_CHEST } = from('core/content/ExpeditionRelics');
    const session = new GameSession(17);
    const g = session.game;
    const unlock = slot => session.execute({type:'unlock-relic-slot', slot});
    const ids = ['scale_shield','keeper_watch','quill_book'];
    g.storedRelics = Object.fromEntries(ids.map(id => [id, 2]));
    g.supplies = RELIC_SLOT_COSTS[1] - 1;
    assert.equal(g.relicSlots, 1);
    assert.equal(unlock(2).ok, false);
    g.supplies = RELIC_SLOT_COSTS[1] + RELIC_SLOT_COSTS[2];
    assert.equal(unlock(3).ok, false);
    ok(unlock(2));
    assert.equal(unlock(2).ok, false);
    assert.equal(session.execute({type:'start', relics:ids}).ok, false);
    ok(unlock(3));
    assert.equal(unlock(4).ok, false);
    assert.equal(g.supplies, 0);
    const before = g.exportState();
    assert.equal(session.execute({type:'start', relics:[ids[0],ids[0]]}).ok, false);
    assert.deepEqual(g.exportState(), before);
    ok(session.execute({type:'start', relics:ids}));
    const resumed = SurvivalGame.fromState(g.exportState());
    assert.deepEqual(resumed.carriedRelics, ids);
    assert.equal(relicBonus(resumed, 'scale_shield'), RELIC_CHEST.items.scale_shield.amount);
    assert.ok(offerRelics(17, ids).every(id => RELIC_POOL.includes(id) && !ids.includes(id)));
    assert.throws(() => SurvivalGame.fromState({...g.exportState(), carriedRelics:[ids[0],ids[0]]}));
    resumed.fail('返营');
    ok(resumed.retry());
    assert.equal(resumed.relicSlots, 3);
    assert.deepEqual(resumed.carriedRelics, []);
    assert.deepEqual(resumed.storedRelics, Object.fromEntries(ids.map(id => [id, 1])));
    assert.ok(resumed.relicShop.items.every(id => !before.relicShop.items.includes(id)));
});

test('locked offers and sold places survive multiple trips; unlocking waits until the next settlement', () => {
    let g = new SurvivalGame(17);
    g.supplies = 100;
    ok(g.buyCampRelic(g.relicShop.items[1]));
    ok(g.setShopLock(true));
    const locked = g.exportState().relicShop;
    for (let i = 0; i < 2; ++i) {
        ok(g.start());
        assert.equal(g.setShopLock(false).ok, false);
        g.fail('返营');
        g = SurvivalGame.fromState(g.exportState());
        ok(g.retry());
        assert.deepEqual(g.relicShop, locked);
    }
    ok(g.setShopLock(false));
    assert.deepEqual(g.relicShop, {...locked, locked:false});
    ok(g.start());
    g.fail('返营');
    assert.deepEqual(g.relicShop.sold, []);
    assert.ok(g.relicShop.items.every(id => !locked.items.includes(id)));
});

test('old v6 trips retain the reserved warehouse copy until settlement', () => {
    const g = new SurvivalGame(17);
    g.storedRelics = {keeper_watch:2};
    ok(g.start(undefined, 'keeper_watch'));
    const {relicShop, relicSlots, carriedRelics, weaponHealth, ...legacy} = g.exportState();
    const restored = SurvivalGame.fromState({...legacy, carriedRelic:'keeper_watch', relicShopSales:{keeper_watch:2}});
    assert.deepEqual(restored.carriedRelics, ['keeper_watch']);
    assert.equal(restored.relicSlots, 1);
    restored.fail('返营');
    assert.deepEqual(restored.storedRelics, {keeper_watch:1});
});

test('entry selection is optional and cancelling or rejecting departure spends nothing', () => {
    const { UiActionRouter } = from('presentation/ui/UiActionRouter');
    const { initialUiState } = from('presentation/ui/UiState');
    const session = new GameSession(17), ui = initialUiState();
    const router = new UiActionRouter(session, ui, { refresh() {}, sound() {}, message() {} });
    const click = (id, payload = '') => router.handle({ id, payload });
    session.game.storedRelics = {survey_map: 1, salvage_magnet: 1};
    const camp = session.game.exportState();
    click('camp-gate');
    assert.deepEqual(ui.entryRelics, []);
    click('entry-relic', 'survey_map');
    click('entry-relic', 'keeper_watch');
    assert.deepEqual(ui.entryRelics, ['survey_map']);
    click('entry-relic', 'salvage_magnet');
    assert.deepEqual(ui.entryRelics, ['survey_map']);
    click('modal-close');
    assert.deepEqual(session.game.exportState(), camp);
    const start = (tier, relic) => session.execute({ type: 'start', tier, relic });
    assert.equal(start('emergency', 'keeper_watch').ok, false);
    assert.equal(start('emergency', ['survey_map', 'salvage_magnet']).ok, false);
    assert.deepEqual(session.game.exportState(), camp);
    click('camp-gate');
    assert.deepEqual(ui.entryRelics, []);
    click('entry-relic', 'survey_map');
    click('entry-relic', 'survey_map');
    click('entry-confirm');
    assert.equal(session.view.phase, 'map');
    assert.deepEqual(session.view.carriedRelics, []);
    assert.deepEqual(session.view.storedRelics, camp.storedRelics);
    assert.equal(start('emergency', 'survey_map').ok, false);
});

test('only the relic in the departure slot affects the map or scavenged supply gains', () => {
    const survey = new GameSession(17), magnet = new GameSession(17), plain = new GameSession(17);
    const { generateAshenLabyrinthMap } = from('core/content/ExpeditionMap');
    for (const [session, relic] of [[survey, 'survey_map'], [magnet, 'salvage_magnet'], [plain, undefined]]) {
        session.game.storedRelics = {survey_map: 1, salvage_magnet: 1};
        ok(session.execute({ type: 'start', tier: 'emergency', relic }));
        session.game.extractionMap = null;
        session.game.expeditionMap = generateAshenLabyrinthMap(17, 1, session.view.scenario.nodes, 1);
    }
    const choices = s => visibleRouteMap(s.view).choices;
    assert.equal(choices(plain)[0].supplyRange, undefined);
    assert.equal(choices(magnet)[0].supplyRange, undefined);
    assert.deepEqual(choices(survey)[0].supplyRange, [2, 2]);
    for (const s of [survey, magnet, plain]) {
        ok(s.execute({ type: 'enter-node', id: 'threshold' }));
        ok(s.execute({ type: 'discover', kind: null }));
    }
    assert.equal(survey.view.supplies, plain.view.supplies);
    assert.equal(magnet.view.supplies, plain.view.supplies + 1);
    ok(magnet.execute({ type: 'enter-node', id: 'threshold' }));
    assert.equal(magnet.view.phase, 'rewards');
    assert.equal(magnet.view.supplies, plain.view.supplies + 1);
    ok(magnet.execute({ type: 'discover', kind: null }));
    assert.deepEqual(choices(survey).map(c => c.action), choices(plain).map(c => c.action));
    assert.deepEqual(choices(survey).map(c => c.icon), choices(plain).map(c => c.icon));
    assert.ok(choices(survey).every(c => c.emblem === undefined));
    assert.ok(choices(plain).every(c => c.emblem === undefined && c.supplyRange === undefined));
    // Verify surveyRange on a pre-generated node whose exits include a scavenge room.
    const map = survey.view.expeditionMap;
    const byId = new Map(map.points.map(p => [p.id, p]));
    const scavengeParent = map.points.find(p => p.next.some(id => {
        const room = byId.get(id).room ?? id;
        return survey.view.scenario.nodes[room].type === 'scavenge';
    }));
    assert.ok(scavengeParent);
    for (const s of [survey, magnet, plain]) s.game.visited = [scavengeParent.id];
    const scavengeChoices = choices(survey).filter(c => c.icon === 'scavenge' || c.icon === 'supply');
    assert.ok(scavengeChoices.length > 0);
    assert.ok(scavengeChoices.every(c => c.supplyRange && c.supplyRange[0] <= c.supplyRange[1]));
    for (const s of [magnet, plain]) assert.ok(choices(s).every(c => c.supplyRange === undefined));
});

test('continuing after the boss retains the slot and returning to camp consumes exactly one copy', () => {
    const session = new GameSession(17);
    session.game.storedRelics = {survey_map: 2, salvage_magnet: 1};
    ok(session.execute({ type: 'start', tier: 'emergency', relic: 'survey_map' }));
    function finishExtractionBoss(state) {
        const ext = state.extractionMap;
        ext.currentNodeId = ext.map.bossNodeId;
        ext.activeNode = null;
        ext.bossDefeated = true;
        if (!ext.revealedSectors.includes(ext.map.coreSectorId)) ext.revealedSectors.push(ext.map.coreSectorId);
        if (!ext.exploredNodeIds.includes(ext.map.bossNodeId)) ext.exploredNodeIds.push(ext.map.bossNodeId);
        if (!ext.clearedNodeIds.includes(ext.map.bossNodeId)) ext.clearedNodeIds.push(ext.map.bossNodeId);
        state.fixedDone = true;
        return SurvivalGame.fromState(state);
    }
    const first = session.game.exportState();
    const deeper = finishExtractionBoss(first);
    assert.equal(deeper.canChooseMapExit, true);
    assert.equal(deeper.canDescendDeeper, true);
    ok(deeper.chooseMapExit('continue'));
    assert.equal(deeper.extractionMap.stage, 2);
    assert.deepEqual(deeper.carriedRelics, ['survey_map']);
    assert.deepEqual(deeper.relicShop, first.relicShop);
    assert.deepEqual(deeper.storedRelics, { survey_map: 2, salvage_magnet: 1 });
    const last = finishExtractionBoss(deeper.exportState());
    ok(last.chooseMapExit('camp'));
    assert.equal(last.chooseMapExit('camp').ok, false);
    const camp = SurvivalGame.fromState(last.exportState());
    assert.equal(camp.phase, 'shelter');
    assert.equal(camp.day, 2);
    assert.deepEqual(camp.carriedRelics, []);
    assert.deepEqual(camp.cards, []);
    assert.deepEqual(camp.storedRelics, { survey_map: 1, salvage_magnet: 1 });
    assert.ok(camp.relicShop.items.every(id => !first.relicShop.items.includes(id)));
    ok(camp.start('emergency'));
    assert.deepEqual(camp.cards.map(c => c.kind), first.cards.map(c => c.kind));
    assert.deepEqual(camp.carriedRelics, []);
});

test('extraction consumes the reserved relic even without a battle, with no repeat debit after reload', () => {
    const checkpoint = restCheckpoint({ cargo: false, materials: false });
    checkpoint.withState({ ...checkpoint.before, storedRelics: { keeper_watch: 1, survey_map: 2 }, carriedRelics: ['keeper_watch'] });
    const session = checkpoint.resume();
    assert.deepEqual(session.view.carriedRelics, ['keeper_watch']);
    ok(session.execute({ type: 'enter-node', id: checkpoint.node }));
    assert.equal(session.execute({ type: 'extract-at-rest' }).ok, false);
    ok(session.execute({ type: 'finish-rest' }));
    const afterFire = checkpoint.resume();
    assert.deepEqual(afterFire.view.carriedRelics, ['keeper_watch']);
    assert.deepEqual(afterFire.view.storedRelics, { keeper_watch: 1, survey_map: 2 });
    const { state, rift } = require('./fixtures/rest-site.cjs').beforeRift(afterFire.game.exportState());
    const exit = checkpoint.withState(state).resume();
    ok(exit.execute({ type: 'enter-node', id: rift }));
    ok(exit.execute({ type: 'choose-map-exit', destination: 'camp' }));
    assert.equal(exit.execute({ type: 'choose-map-exit', destination: 'camp' }).ok, false);
    const returned = checkpoint.resume();
    assert.deepEqual(returned.view.carriedRelics, []);
    assert.deepEqual(returned.view.storedRelics, { survey_map: 2 });
    assert.deepEqual(returned.view.storedSupplies, checkpoint.before.storedSupplies);
});

test('defeat consumes one selected copy before saving and retrying preserves the remaining stock', () => {
    const disk = new Map();
    const storage = { getItem: key => disk.get(key) ?? null, setItem: (key, value) => disk.set(key, value) };
    const open = () => new GameSession(17, new SaveRepository(storage));
    let session = open();
    session.game.storedRelics = {keeper_watch: 2, survey_map: 1};
    ok(session.execute({type:'lock-relic-shop', locked:true}));
    battle(session, 'keeper_watch');
    const active = session.game.exportState();
    assert.throws(() => SurvivalGame.fromState({ ...active, carriedRelics: ['salvage_magnet'] }));
    assert.throws(() => SurvivalGame.fromState({ ...active, carriedRelics: ['survey_map', 'keeper_watch'] }));
    session = open();
    assert.deepEqual(session.game.exportState(), active);
    assert.equal(buy(session, 'keeper_watch').ok, false);
    while (session.view.phase === 'battle') ok(session.execute({ type: 'end-turn' }));
    assert.equal(session.view.phase, 'failure');
    session = open();
    assert.deepEqual(session.view.carriedRelics, []);
    assert.deepEqual(session.view.storedRelics, { keeper_watch: 1, survey_map: 1 });
    assert.deepEqual(session.view.relicShop, active.relicShop);
    ok(session.execute({ type: 'retry' }));
    assert.deepEqual(open().view.storedRelics, { keeper_watch: 1, survey_map: 1 });
    assert.deepEqual(open().view.relicShop, active.relicShop);
});

test('the watch discounts the first skill for one turn, retaining its spent state on reload', () => {
    const session = new GameSession(17);
    session.game.supplies = 16;
    ok(buy(session, 'keeper_watch'));
    battle(session, 'keeper_watch');
    const g = session.game;
    assert.equal(g.cardCost('lab_step'), 0);
    assert.equal(g.cardCost('lab_anchor'), 2);
    const skill = g.battle.hand.find(c => g.content.cards[c.kind].effect.type === 'block');
    const before = g.battle.stamina;
    ok(session.execute({type:'play-card', id:skill.id}));
    assert.equal(g.battle.stamina, before);
    assert.equal(SurvivalGame.fromState(g.exportState()).cardCost('lab_step'), 1);
    ok(session.execute({type:'end-turn'}));
    assert.equal(g.cardCost('lab_step'), 1);
});

test('v5 permanent holdings migrate to one copy each without reserving a slot mid-battle', () => {
    const disk = new Map();
    const storage = { getItem: key => disk.get(key) ?? null, setItem: (key, value) => disk.set(key, value) };
    const repo = new SaveRepository(storage);
    const session = new GameSession(17);
    session.game.supplies = 16;
    ok(buy(session, 'keeper_watch'));
    battle(session, 'keeper_watch');
    repo.save(session.game.exportState());
    const { checksum, ...legacy } = JSON.parse(storage.getItem(repo.key));
    legacy.version = legacy.state.schemaVersion = 5;
    for (const key of ['carriedRelics','relicSlots','relicShop','weaponHealth']) delete legacy.state[key];
    delete legacy.state.storedRelics;
    delete legacy.state.relicShopSales;
    legacy.state.permanentRelics = ['survey_map', 'keeper_watch'];
    const text = JSON.stringify(legacy);
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    const encoded = JSON.stringify({ ...legacy, checksum: (hash >>> 0).toString(16) });
    storage.setItem(repo.key, encoded);
    const migrated = new GameSession(98, new SaveRepository(storage));
    assert.equal(migrated.restored, true, migrated.startupMessage);
    assert.deepEqual(migrated.view.carriedRelics, []);
    assert.deepEqual(migrated.view.storedRelics, { survey_map: 1, keeper_watch: 1 });
    assert.deepEqual(migrated.view.relicShop.sold, []);
    // The already-armed battle effect survives, then expires normally.
    assert.equal(migrated.view.cardCost('lab_step'), 0);
    ok(migrated.execute({ type: 'end-turn' }));
    assert.equal(storage.getItem(repo.key + '.backup'), encoded);
    assert.equal(JSON.parse(storage.getItem(repo.key)).version, 6);
    assert.equal(migrated.view.cardCost('lab_step'), 1);
    while (migrated.view.phase === 'battle') ok(migrated.execute({ type: 'end-turn' }));
    assert.deepEqual(migrated.view.storedRelics, { survey_map: 1, keeper_watch: 1 });
});
