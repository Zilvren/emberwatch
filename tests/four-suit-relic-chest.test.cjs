const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const from = (file) => load(path.join(__dirname, '../assets/game', file + '.ts'));
const { GameSession } = from('application/GameSession');
const { SurvivalGame } = from('core/SurvivalGame');
const { FOUR_SUIT_SCENARIO, nodeTitle } = from('core/content/GameScenario');
const { FourSuitSaves } = from('infrastructure/FourSuitSaves');
const { offerRelics, relicBonus, relicInfo, RELIC_CHEST } = from('core/content/ExpeditionRelics');
const { resolveCurrentNode } = from('core/systems/ExtractionMapState');
const { nearestSafeFire } = from('core/queries/ExplorationQueries');
const { buildParchmentMapView } = from('presentation/map/ExtractionMapViewModel');
const { campfireOptions } = from('presentation/ui/CampfireMenuModel');
const { MAX_SUPPLY_POINTS } = from('core/RulesTypes');
const { fight, expedition, route, reward } = require('../tools/balance/four-suit.cjs');
const { fieldSupplies } = require('../assets/config/gameplay/rewards.json');
const { recovery } = require('../assets/config/gameplay/suit-expedition.json');
const { relics } = require('../assets/config/gameplay/camp.json');
const { config } = require('../assets/config/gameplay/extraction.json');
const chestCount = Math.round(config.totalNodes * config.relicChestPercent / 100);
const { enemies } = require('../assets/config/gameplay/suit-enemies.json');
const ok = (result) => assert.equal(result.ok, true, result.message);
const reopen = (g) => SurvivalGame.fromState(structuredClone(g.exportState()));
const saves = () => {
    const data = new Map();
    return new FourSuitSaves({
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    });
};
function start(profession = 'magician', carried = 'keeper_watch', seed = 35) {
    const g = new SurvivalGame(seed, FOUR_SUIT_SCENARIO);
    if (carried) g.storedRelics = { [carried]: 2 };
    ok(g.start('standard', carried || undefined, profession));
    return g;
}
function beside(g, role, throughGate = false) {
    const e = g.extractionMap,
        m = e.map;
    const linkTo = (target) =>
        m.edges.find(
            (l) =>
                (l.from === target.id || l.to === target.id) &&
                (throughGate ? l.innerLink : !l.crossSector) &&
                m.nodes.find((n) => n.id === (l.from === target.id ? l.to : l.from)).role !==
                    'relicChest'
        );
    const target = m.nodes.find((n) => n.role === role && linkTo(n));
    const edge = linkTo(target);
    const source = edge.from === target.id ? edge.to : edge.from;
    e.currentNodeId = source;
    e.exploredNodeIds.push(source);
    resolveCurrentNode(e);
    e.revealedSectors = m.sectors
        .filter((s) => !throughGate || s.id !== target.sectorId)
        .map((s) => s.id);
    return { id: target.id, sector: target.sectorId, source, edgeId: edge.id };
}
function held(g, items) {
    const e = g.extractionMap;
    e.stage = Object.values(items).reduce((n, k) => n + k, 1);
    e.relicCountAtEntry = e.stage - 1;
    e.foundRelics = items;
    return g;
}

test('inner gate, saved offer, action lock, backtracking and one claim use the real session', () => {
    const g = start('magician', 'keeper_watch', 29),
        repo = saves();
    const { id, sector, source, edgeId } = beside(g, 'relicChest', true);
    repo.save(g.exportState());
    let s = new GameSession(1, repo);
    assert.ok(s.restored);
    const scene = () => buildParchmentMapView(s.view, '', 1440, 900);
    const chest = () => scene().nodes.find((n) => n.id === id);
    assert.equal(chest().revealed, false);
    assert.equal(s.execute({ type: 'enter-node', id }).ok, false);
    assert.equal(scene().gates.find((n) => n.edgeId === edgeId).adjacent, true);
    ok(s.execute({ type: 'breach-gate', edgeId }));
    const ext = s.view.extractionMap;
    assert.equal(ext.currentNodeId, source);
    assert.equal(ext.bossDefeated, false);
    assert.ok(ext.revealedSectors.includes(sector));
    assert.equal(chest().reachable, true);
    assert.equal(nodeTitle(g.scenario, id, null, ext), RELIC_CHEST.title);
    ok(s.execute({ type: 'enter-node', id }));
    const offer = ext.relicOffer.slice();
    assert.equal(new Set(offer).size, 3);
    assert.ok(!offer.includes('keeper_watch'));
    assert.equal(
        scene().nodes.some((n) => n.reachable),
        false
    );
    assert.equal(s.saveWarning, '');
    s = new GameSession(23, repo);
    assert.deepEqual(s.view.extractionMap.relicOffer, offer);
    const before = s.game.exportState();
    for (const cmd of [
        { type: 'choose-relic', id: 'keeper_watch' },
        { type: 'choose-relic', id: '__proto__' },
        { type: 'enter-node', id: source },
        { type: 'breach-gate', edgeId },
        { type: 'choose-map-exit', destination: 'camp' },
        { type: 'challenge-boss' },
    ])
        assert.equal(s.execute(cmd).ok, false);
    assert.deepEqual(s.game.exportState(), before);
    const chosen = offer[2];
    ok(s.execute({ type: 'choose-relic', id: chosen }));
    s = new GameSession(49, repo);
    assert.deepEqual(s.view.carriedRelics, ['keeper_watch']);
    assert.deepEqual(s.view.storedRelics, { keeper_watch: 2 });
    ok(s.execute({ type: 'enter-node', id: source }));
    assert.equal(chest().cleared, true);
    ok(s.execute({ type: 'enter-node', id }));
    assert.equal(s.view.extractionMap.relicOffer, undefined);
    assert.equal(s.execute({ type: 'choose-relic', id: chosen }).ok, false);
    assert.deepEqual(s.view.extractionMap.foundRelics, { [chosen]: 1 });
    assert.equal(s.view.extractionMap.claimedNormalNodeIds.filter((n) => n === id).length, 1);
});
test('the pool exhausts unseen relics before repeating any numeric bonus', () => {
    const pool = RELIC_CHEST.pool;
    assert.equal(pool.length, 9);
    const seen = new Set();
    for (const carried of [...Object.keys(relics), undefined]) {
        for (let seed = 1; seed <= 96; seed++) {
            const stock = {};
            for (let floor = 1; floor <= 15; floor++) {
                const offer = offerRelics(seed * floor, carried, stock);
                assert.equal(offer.length, 3);
                assert.equal(new Set(offer).size, 3);
                assert.ok(!offer.includes(carried));
                const newItems = pool.filter((id) => id !== carried && !stock[id]);
                assert.equal(offer.filter((id) => !stock[id]).length, Math.min(3, newItems.length));
                for (const id of offer) {
                    seen.add(id);
                    if (stock[id]) assert.ok(RELIC_CHEST.items[id]);
                }
                stock[offer[0]] = (stock[offer[0]] ?? 0) + 1;
            }
        }
    }
    assert.deepEqual(seen, new Set(pool));
    const doubled = held(start(), { scale_shield: 2 });
    assert.equal(relicBonus(doubled, 'scale_shield'), 2 * RELIC_CHEST.items.scale_shield.amount);
    assert.match(relicInfo('scale_shield', 2).effect, /6 点格挡/);
});
// Adding a blue card shifts reward selections made by the fixed pilot. Replay the
// original route with a pre-73 save, and cover the same detour with the new pool.
function verifyChestRoute(seed, legacy) {
    let g = start('magician', 'keeper_watch', seed);
    if (legacy) {
        g.discoveryPool = g.discoveryPool.filter(id => id !== 'suit_73' && id !== 'suit_74');
        g = reopen(g);
    }
    const m = g.extractionMap.map;
    const remaining = new Set(m.nodes.filter((n) => n.role === 'relicChest').map((n) => n.id));
    const chosen = {};
    const finish = () => {
        if (g.phase === 'battle') fight(g);
        assert.notEqual(g.phase, 'failure');
        while (g.phase === 'rewards') ok(g.discover(reward(g)));
        if (g.phase === 'rest') {
            if (g.health < g.maxHealth) ok(g.rest());
            ok(g.finishRest());
        }
        if (!g.extractionMap.relicOffer) return;
        const { currentNodeId: id, relicOffer: offer } = g.extractionMap;
        assert.ok(remaining.delete(id), 'a cleared chest offered another choice');
        assert.equal(new Set(offer).size, 3);
        assert.ok(offer.every((key) => !chosen[key] && !g.carriedRelics.includes(key)));
        g = reopen(g);
        assert.deepEqual(g.extractionMap.relicOffer, offer);
        ok(g.chooseRelic(offer[0]));
        chosen[offer[0]] = 1;
        assert.equal(g.chooseRelic(offer[1]).ok, false);
        g = reopen(g);
        assert.deepEqual(g.extractionMap.foundRelics, chosen);
        assert.equal(
            g.extractionMap.claimedNormalNodeIds.filter((nodeId) =>
                m.nodes.some((n) => n.id === nodeId && n.role === 'relicChest')
            ).length,
            Object.keys(chosen).length
        );
    };
    const follow = (steps) => {
        for (const { edge, next } of steps) {
            const target = m.nodes.find((n) => n.id === next);
            if (!g.extractionMap.revealedSectors.includes(target.sectorId))
                ok(g.breachGate(edge.id));
            ok(g.enterNode(next));
            finish();
        }
    };
    while (remaining.size) {
        const paths = [...remaining].map((id) => route(m, g.extractionMap.currentNodeId, id));
        const nearest = paths.sort((a, b) => a.length - b.length)[0];
        assert.ok(nearest.length);
        follow(nearest);
    }
    assert.equal(Object.keys(chosen).length, chestCount);
    follow(route(m, g.extractionMap.currentNodeId, m.bossNodeId));
    // Rest before challenging the boss and check the detour does not advance the encounter pool.
    const fire = nearestSafeFire(g.extractionMap);
    assert.ok(fire);
    const before = { health: g.health, battles: g.extractionMap.battlesCompleted };
    follow(route(m, m.bossNodeId, fire.id));
    assert.ok(g.health > before.health);
    follow(route(m, fire.id, m.bossNodeId));
    assert.equal(g.extractionMap.battlesCompleted, before.battles);
    assert.deepEqual(g.extractionMap.foundRelics, chosen);
    ok(g.challengeBoss());
    finish();
    ok(g.chooseMapExit('continue'));
    g = reopen(g);
    assert.deepEqual(g.extractionMap.foundRelics, chosen);
    assert.equal(g.extractionMap.relicCountAtEntry, chestCount);
    assert.equal(g.discoveryPool.includes('suit_73'), !legacy);
    assert.equal(g.extractionMap.map.nodes.filter((n) => n.role === 'relicChest').length, chestCount);
    assert.deepEqual(g.carriedRelics, ['keeper_watch']);
    assert.deepEqual(g.extractionMap.claimedNormalNodeIds, []);
}
test('all distinct chests survive reloading and descent on the pre-73 route', () => verifyChestRoute(1, true));
test('all distinct chests survive reloading and descent on the current route', () => verifyChestRoute(25, false));
test('different chest locations have independent deterministic draws and partial claims cannot inflate stock', () => {
    const g = start();
    const map = g.extractionMap.map;
    const draws = map.nodes
        .filter((n) => n.role === 'relicChest')
        .map((n) => {
            const draw = offerRelics(map.seed, g.carriedRelics, {}, n.id);
            assert.deepEqual(draw, offerRelics(map.seed, g.carriedRelics, {}, n.id));
            return draw.join('/');
        });
    assert.equal(new Set(draws).size, chestCount);
    const { id } = beside(g, 'relicChest');
    ok(g.enterNode(id));
    ok(g.chooseRelic(g.extractionMap.relicOffer[0]));
    const tampered = g.exportState();
    tampered.extractionMap.foundRelics = { scale_shield: 2 };
    assert.throws(() => SurvivalGame.fromState(tampered));
    tampered.extractionMap.relicCountAtEntry = 1;
    assert.throws(() => SurvivalGame.fromState(tampered));
});
test('warrior and magician both apply opening relics once, keeping the carried watch', () => {
    for (const profession of ['warrior', 'magician']) {
        const baseline = start(profession);
        const enhanced = held(start(profession), { scale_shield: 1, quill_book: 1, wind_wheel: 1 });
        const watch = (g) => g.battle.suit?.turn.freeSkill ?? g.battle.calm.freeSkill;
        for (const g of [baseline, enhanced]) ok(g.startPreviewEncounter('s01'));
        const b = baseline.battle,
            t = enhanced.battle;
        assert.equal(t.hand.length, b.hand.length + 1);
        assert.equal(t.block, b.block + 3);
        assert.equal(t.stamina, b.stamina + 1);
        assert.equal(t.maxStamina, b.maxStamina);
        assert.ok(watch(enhanced));
        const continued = reopen(enhanced);
        assert.deepEqual(continued.battle, enhanced.battle);
        ok(continued.endTurn());
        assert.equal(continued.battle.stamina, b.maxStamina);
        assert.equal(continued.battle.block, 0);
        assert.equal(watch(continued), false);
        const found = held(start(profession, null), { keeper_watch: 1 });
        ok(found.startPreviewEncounter('s01'));
        assert.ok(watch(found));
    }
});
test('salvage grants supplies without a combat choice for both professions at zero percent', () => {
    for (const profession of ['warrior', 'magician']) {
        for (const role of ['unknown', 'chest']) {
            const g = start(profession);
            const { id } = beside(g, role);
            const before = g.supplies;
            ok(g.enterNode(id));
            assert.ok(g.supplies > before);
            assert.equal(g.phase, 'rewards');
            assert.ok(g.rewards.cards.length);
            assert.ok(g.rewards.cards.every(kind => g.content.cards[kind].role === 'supply'));
            assert.equal(g.rewards.nextCards, undefined);
            ok(g.discover(g.rewards.cards[0]));
            assert.equal(g.phase, 'map');
        }
    }
});
test('salvage chance rolls once per node and keeps the configured combat choice count', () => {
    const file = require.resolve('../assets/config/gameplay/rewards.json');
    const rewards = structuredClone(require(file));
    const loadTable = require('../tools/load-ts.cjs').createLoader(new Map([[file, rewards]]));
    const moduleAt = name => loadTable(path.join(__dirname, '../assets/game/core', name + '.ts'));
    moduleAt('content/ContentRegistry').installGameContent(
        require('../assets/resources/data/cards.json'), require('../assets/resources/data/enemies.json')
    );
    const { SurvivalGame: Game } = moduleAt('SurvivalGame');
    const scenario = moduleAt('content/GameScenario').FOUR_SUIT_SCENARIO;
    for (const [chance, roll, expected] of [[0, 1, 0], [37, 37, 3], [37, 38, 0], [100, 100, 3]]) {
        rewards.fieldBattlePercent = chance;
        const g = new Game(35, scenario);
        ok(g.start('standard', undefined, 'magician'));
        const { id } = beside(g, 'unknown');
        let rolls = 0;
        const int = g.random.int.bind(g.random);
        g.random.int = (min, max) => {
            if (min !== 1 || max !== 100) return int(min, max);
            rolls++;
            return roll;
        };
        ok(g.enterNode(id));
        assert.equal(rolls, chance === 37 ? 1 : 0);
        assert.equal(g.rewards.nextCards?.length ?? 0, expected);
        assert.ok(g.rewards.nextCards?.every(kind => g.content.cards[kind].role !== 'supply') ?? true);
    }
});
test('survey previews match salvage bonus and never reveal sealed or collected loot', () => {
    for (const role of ['unknown', 'chest']) {
        const g = held(start('warrior', 'survey_map'), { salvage_magnet: 1 });
        const { id, sector } = beside(g, role);
        const ext = g.extractionMap;
        const hint = () =>
            buildParchmentMapView(g, '', 1440, 900).nodes.find((n) => n.id === id).supplyHint;
        const [low, high] = fieldSupplies[role].map((n) => n + relics.salvage_magnet.bonusSupplies);
        assert.equal(hint(), low + '–' + high);
        const old = g.supplies;
        g.supplies = MAX_SUPPLY_POINTS - 1;
        assert.equal(hint(), '1');
        g.supplies = old;
        ext.revealedSectors = ext.revealedSectors.filter((s) => s !== sector);
        assert.equal(hint(), undefined);
        ext.revealedSectors.push(sector);
        const before = g.supplies;
        ok(g.enterNode(id));
        assert.ok(g.supplies - before >= low && g.supplies - before <= high);
        while (g.phase === 'rewards') ok(g.discover(null));
        assert.equal(hint(), undefined);
    }
});
test('incense, bell and bounty apply to the correct rest or victory with the actual payout', () => {
    const g = held(start(), { ember_censer: 1 });
    const { id } = beside(g, 'campfire');
    ok(g.enterNode(id));
    g.health = g.maxHealth - 1;
    assert.equal(campfireOptions(g).heal, 1);
    g.health = 10;
    const predicted = campfireOptions(g).heal;
    ok(g.rest());
    assert.equal(g.health, 10 + predicted);
    assert.equal(g.health, 10 + recovery + RELIC_CHEST.items.ember_censer.amount);
    assert.equal(g.rest().ok, false);
    for (const enemy of ['s01', 'e01', 'b01']) {
        // Compare identical encounters: faking two earlier chests also raises the floor difficulty.
        const run = new SurvivalGame(35, FOUR_SUIT_SCENARIO);
        run.relicSlots = 3;
        run.storedRelics = { keeper_watch: 2, victory_bell: 1, hunter_badge: 1 };
        ok(run.start(undefined, Object.keys(run.storedRelics)));
        const plain = start();
        for (const session of [run, plain]) {
            session.health -= 12;
            ok(session.startPreviewEncounter(enemy));
            fight(session);
            assert.equal(reopen(session).phase, 'rewards');
        }
        const bounty = enemy === 's01' ? 0 : RELIC_CHEST.items.hunter_badge.amount;
        assert.equal(run.supplies, plain.supplies + bounty);
        assert.equal(run.health, plain.health + RELIC_CHEST.items.victory_bell.amount);
        assert.equal(
            run.lastCombatEvents.find((e) => e.type === 'battle-won').rewardSupplies,
            enemies[enemy].supplies + bounty
        );
    }
});
test('a full run retains the chosen item on descent, then clears it on both return and defeat', () => {
    // Seed 7 takes 换防 in the 72- and 74-card pools, but 晕染 in the 73-card pool.
    for (const [seed, success, poolSize] of [[7, true, 72], [7, false, 73], [7, true], [25, true], [21, false]]) {
        let descended = false,
            chosen,
            final;
        expedition(seed, 'balanced', 'standard', 'boss', {
            record(g, command, args) {
                final = g;
                if (poolSize && command === 'start')
                    g.discoveryPool = g.discoveryPool.slice(0, poolSize);
                if (command === 'chooseRelic') chosen = args[0];
                if (chosen && g.extractionMap) assert.equal(g.extractionMap.foundRelics[chosen], 1);
                if (g.canDescendDeeper) {
                    const copy = reopen(g);
                    ok(copy.chooseMapExit('continue'));
                    const next = reopen(copy);
                    assert.equal(next.extractionMap.stage, 2);
                    assert.deepEqual(next.extractionMap.foundRelics, { [chosen]: 1 });
                    assert.equal(
                        next.extractionMap.map.nodes.filter((n) => n.role === 'relicChest').length,
                        chestCount
                    );
                    const { id } = beside(next, 'relicChest');
                    ok(next.enterNode(id));
                    assert.ok(!next.extractionMap.relicOffer.includes(chosen));
                    const second = next.extractionMap.relicOffer[0];
                    ok(next.chooseRelic(second));
                    assert.deepEqual(reopen(next).extractionMap.foundRelics, {
                        [chosen]: 1,
                        [second]: 1,
                    });
                    descended = true;
                }
            },
        });
        assert.ok(chosen);
        assert.equal(descended, success);
        assert.equal(final.phase, success ? 'shelter' : 'failure');
        if (final.phase === 'failure') ok(final.retry());
        assert.ok(!final.storedRelics?.[chosen]);
        ok(final.start('emergency'));
        assert.equal(final.extractionMap.foundRelics, undefined);
        assert.deepEqual(reopen(final).carriedRelics, []);
    }
});
test('rift return consumes only the carried copy and keeps shop inventory independent', () => {
    const g = held(start(), { survey_map: 1, ember_censer: 1 });
    const { id } = beside(g, 'rift');
    ok(g.enterNode(id));
    ok(g.chooseMapExit('camp'));
    assert.deepEqual(g.storedRelics, { keeper_watch: 1 });
    assert.deepEqual(g.carriedRelics, []);
    assert.equal(g.extractionMap, null);
    assert.equal(reopen(g).phase, 'shelter');
});
test('a saved V4 floor keeps its own relic locations and pending choice after placement changes', () => {
    const g = start();
    const { id } = beside(g, 'monster');
    const map = g.extractionMap.map;
    // Simulate an older layout with the same seed, version and counts.
    map.nodes.find(n => n.role === 'relicChest').role = 'monster';
    map.nodes.find(n => n.id === id).role = 'relicChest';
    ok(g.enterNode(id));
    const offer = g.extractionMap.relicOffer;
    const loaded = reopen(g);
    assert.deepEqual(loaded.extractionMap.map, map);
    assert.deepEqual(loaded.extractionMap.relicOffer, offer);
    ok(loaded.chooseRelic(offer[0]));
    assert.deepEqual(reopen(loaded).extractionMap.foundRelics, { [offer[0]]: 1 });
});
test('saved offers reject duplicates and corrupt links, while a legacy tree resumes without rerolling', () => {
    const g = start(),
        { id } = beside(g, 'relicChest');
    ok(g.enterNode(id));
    const pending = g.exportState();
    for (const tamper of [
        (e) => delete e.relicOffer,
        (e) => e.relicOffer.pop(),
        (e) => (e.relicOffer[0] = e.relicOffer[1]),
        (e) => (e.relicOffer[0] = 'keeper_watch'),
        (e) => (e.foundRelics = { scale_shield: 1 }),
        (e) => e.map.edges.pop(),
        (e) => delete e.map.edges.find((l) => l.innerLink).innerLink,
        (e) => (e.map.nodes.find((n) => n.role === 'chest').role = 'relicChest'),
    ]) {
        const bad = structuredClone(pending);
        tamper(bad.extractionMap);
        assert.throws(() => SurvivalGame.fromState(bad));
    }
    const old = start().exportState(),
        map = old.extractionMap.map;
    map.version = 2;
    for (const n of map.nodes) if (n.role === 'relicChest') n.role = 'chest';
    delete map.config.chestPercent;
    delete map.config.relicChestPercent;
    map.edges = map.edges.filter((l) => !l.innerLink);
    for (const node of map.nodes)
        node.isLeaf = map.edges.filter((l) => l.from === node.id || l.to === node.id).length === 1;
    const resumed = SurvivalGame.fromState(old);
    assert.deepEqual(resumed.extractionMap.map, map);
    const p = resumed.extractionMap;
    p.currentNodeId = map.bossNodeId;
    p.exploredNodeIds.push(map.bossNodeId);
    resolveCurrentNode(p);
    ok(resumed.chooseMapExit('continue'));
    assert.equal(reopen(resumed).extractionMap.map.version, 4);
});
test('a pending single-chest V3 floor resumes its own offer and transitions to V4 on descent', () => {
    const g = start();
    const { id } = beside(g, 'relicChest');
    ok(g.enterNode(id));
    const save = g.exportState(),
        floor = save.extractionMap,
        map = floor.map;
    map.version = 3;
    delete map.config.chestPercent;
    delete map.config.relicChestPercent;
    for (const n of map.nodes) {
        if (n.id !== id && n.role === 'relicChest') n.role = 'chest';
    }
    floor.relicOffer = offerRelics(map.seed, save.carriedRelics);
    const resumed = SurvivalGame.fromState(save);
    assert.deepEqual(resumed.extractionMap.relicOffer, floor.relicOffer);
    ok(resumed.chooseRelic(floor.relicOffer[0]));
    const before = reopen(resumed);
    const e = before.extractionMap;
    e.currentNodeId = map.bossNodeId;
    e.exploredNodeIds.push(e.currentNodeId);
    resolveCurrentNode(e);
    ok(before.chooseMapExit('continue'));
    const next = reopen(before).extractionMap;
    assert.equal(next.map.version, 4);
    assert.equal(next.map.nodes.filter((n) => n.role === 'relicChest').length, chestCount);
    assert.deepEqual(next.foundRelics, { [floor.relicOffer[0]]: 1 });
    assert.equal(next.relicCountAtEntry, 1);
});
