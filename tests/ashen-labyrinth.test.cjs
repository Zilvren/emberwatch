const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const load = require('../tools/load-ts.cjs').createLoader();
const from = (file) => load(path.join(root, 'assets/game', file + '.ts'));
const catalog = from('core/content/CardCatalog');
const { ASHEN_LABYRINTH_SCENARIO, MAX_HEALTH, nodeTitle } = from('core/content/GameScenario');
const { GameSession } = from('application/GameSession');
const { SurvivalGame } = from('core/SurvivalGame');
const { enterEncounterPreview } = from('presentation/dev/EncounterPreview');
const { SaveRepository } = from('infrastructure/SaveRepository');
const { ASHEN_ROOM_TARGETS, generateAshenLabyrinthMap, nextMapNodes, pointRoomId } = from('core/content/ExpeditionMap');
const { labyrinthRoomEncounters } = from('core/content/LabyrinthEnemies');
const { createExplorationTrail, enterMapRoom, siteProfile } = from('core/content/ExplorationTrail');
const { routeMapModel } = from('presentation/map/RouteMapModel');
const source = require('../assets/resources/data/cards.json');
const { enterOfferedBattle } = require('./fixtures/offered-battle.cjs');
const ok = (value) => assert.ok(value.ok, value.message);

function install(discoveryPool) {
    const next = catalog.validateCatalog(source);
    if (discoveryPool) next.labyrinth.discoveryPool = [...discoveryPool];
    return catalog.installCatalog(next);
}
function startSavedRoute(s, tier = 'standard') {
    ok(s.execute({ type: 'start', tier }));
    s.game.expeditionMap = generateAshenLabyrinthMap(s.game.seed, s.view.day, s.view.scenario.nodes);
    ok(s.execute({ type: 'enter-node' }));
    ok(s.execute({ type: 'discover', kind: null }));
    return s;
}
function enter(s, kind) {
    if (kind === 'battle' && s.view.expeditionMap?.mode) return enterOfferedBattle(s);
    const target = routeMapModel(s.view).points.find(point =>
        point.state === 'available' && s.view.scenario.nodes[point.kind]?.type === kind);
    assert.ok(target, `Expected a reachable ${kind} from ${s.view.currentNode}`);
    ok(s.execute({ type: 'enter-node', id: target.id }));
}
function encounter(discoveryPool) {
    install(discoveryPool);
    const s = startSavedRoute(new GameSession(17));
    enter(s, 'battle');
    return s;
}

test('the temporary encounter preview reaches the generated map opening through normal commands', () => {
    install();
    for (const seed of [1, 17, 19, 127]) {
        const session = new GameSession(seed);
        enterEncounterPreview(session);
        assert.equal(session.view.phase, 'battle');
        const path = session.view.expeditionMap.points;
        assert.equal(path.at(-1).id, session.view.expeditionMap.activeNode);
        assert.equal(session.view.scenario.nodes[path.at(-1).id].type, 'battle');
        assert.deepEqual(session.view.visited, path.slice(0, -1).map(p => p.id));
    }
});
function finishBattle(s) {
    for (let i = 0; i < 30 && s.view.battle; i++) {
        const g = s.game;
        while (g.battle) {
            if (g.battle.cardChoice) ok(s.execute({ type: 'resolve-combat-choice', id: null }));
            const legal = g.battle.hand.filter((card) => !g.cardBlocked(card));
            const attacks = legal.filter(c => g.content.cards[c.kind].effect.type === 'damage')
                .sort((a, b) => g.attackDamage(b.kind) - g.attackDamage(a.kind));
            const selected = attacks.find(c => g.attackDamage(c.kind) >= g.battle.hp) ??
                legal.find((c) => g.content.cards[c.kind].effect.labyrinth?.rule === 'gain-stamina')
                ?? (g.incomingDamage > g.battle.block ? legal.find((c) => g.content.cards[c.kind].effect.type === 'block') : undefined)
                ?? (!g.battle.bloodErosionTurns ? attacks.find(c => c.kind === 'lab_blood_erosion') : undefined)
                ?? attacks[0];
            if (!selected) break;
            ok(s.execute({ type: 'play-card', id: selected.id }));
        }
        if (g.battle) ok(s.execute({ type: 'end-turn' }));
    }
    assert.ok(!s.view.battle);
    assert.notEqual(s.view.phase, 'failure', s.view.failureReason);
}
const card = (kind, id = 'slash-100') => ({ id, kind: 'lab_' + kind, temporary: false });
let fixtureId = 400;
function play(s, kind) {
    const b = s.game.battle;
    const entry = card(kind, 'slash-' + ++fixtureId);
    b.hand.push(entry);
    ok(s.execute({ type: 'play-card', id: entry.id }));
}
function store() {
    const disk = new Map();
    return { getItem: (key) => disk.get(key) ?? null, setItem: (key, value) => disk.set(key, value) };
}

function walkablePaths(map, id = map.points[0].id) {
    const next = nextMapNodes(map, id);
    return next.length ? next.flatMap(child => walkablePaths(map, child).map(path => [id, ...path])) : [[id]];
}

function resolveRoom(s) {
    if (s.view.battle) finishBattle(s);
    while (s.view.phase === 'rewards') {
        const kind = s.view.rewards.cards.find(kind => !s.view.rewardCardBlocked(kind));
        ok(s.execute({ type: 'discover', kind: kind ?? null }));
    }
    if (s.view.phase === 'rest') {
        while (s.view.health < MAX_HEALTH) ok(s.execute({ type: 'rest' }));
        ok(s.execute({ type: 'finish-rest' }));
    }
}

function enterBirdPair() {
    install();
    for (let seed = 1; seed <= 512; seed++) {
        const disk = store();
        const session = startSavedRoute(new GameSession(seed, new SaveRepository(disk)));
        enter(session, 'battle');
        if (session.view.battle.enemy === 'stymphalian-bird' &&
            session.view.battle.companions?.length === 1 &&
            session.view.battle.companions[0].enemy === 'stymphalian-bird') {
            return { session, disk };
        }
    }
    assert.fail('Expected to find a seed that rolls the paired stymphalian-bird encounter');
}

test('both targets have independent health, survive reload and grant a single room reward', () => {
    for (const slot of [0, 1]) {
        const { session, disk } = enterBirdPair(), game = session.game;
        const battle = game.battle;
        const attack = battle.hand.find(card => game.content.cards[card.kind].effect.type === 'damage');
        assert.ok(attack);
        // A one-hit survivor fixture allows both target orders to exercise the ordinary play command.
        battle.hp = battle.companions[0].hp = 1;
        const before = game.exportState(), supplies = game.supplies;
        assert.equal(session.execute({ type: 'play-card', id: attack.id, target: 2 }).ok, false);
        assert.deepEqual(game.exportState(), before);
        ok(session.execute({ type: 'play-card', id: attack.id, target: slot }));
        assert.deepEqual([battle.hp,battle.companions[0].hp], slot === 0 ? [0,1] : [1,0]);
        assert.equal(game.rewards, null);
        const resumed = new GameSession(1, new SaveRepository(disk));
        assert.equal(resumed.restored, true, resumed.startupMessage);
        assert.deepEqual(resumed.game.exportState(), game.exportState());
        if (!resumed.view.battle.hand.some(card => !resumed.view.cardBlocked(card))) ok(resumed.execute({ type: 'end-turn' }));
        const saved = resumed.game.exportState();
        const another = resumed.view.battle.hand.find(card => !resumed.view.cardBlocked(card));
        assert.ok(another, 'a card whose only invalid input is the defeated target');
        assert.equal(resumed.execute({ type:'play-card', id:another.id, target:slot }).ok, false);
        assert.deepEqual(resumed.game.exportState(), saved);
        finishBattle(resumed);
        assert.equal(resumed.view.phase,'rewards');
        assert.equal(resumed.view.supplies, supplies + resumed.view.scenario.enemies['stymphalian-bird'].rewardSupplies);
    }
});

test('blood erosion follows the selected flock member through a save and an enemy turn', () => {
    const {session, disk} = enterBirdPair();
    const battle = session.game.battle, rear = battle.companions[0];
    battle.hp = battle.maxHp = 20;
    rear.hp = rear.maxHp = 32;
    const deck = [...battle.hand, ...battle.draw, ...battle.discard];
    const blood = deck.find(entry => entry.kind === 'lab_blood_erosion');
    const stones = deck.filter(entry => entry.kind === 'lab_throw_stone').slice(0, 2);
    battle.hand = [blood, ...stones];
    battle.draw = deck.filter(entry => !battle.hand.includes(entry));
    battle.discard = [];
    battle.stamina = 4;
    ok(session.execute({type:'play-card', id:blood.id, target:1}));
    assert.equal(session.saveWarning, '');
    const resumed = new GameSession(1, new SaveRepository(disk));
    assert.ok(resumed.restored, resumed.startupMessage);
    const fight = resumed.game.battle, other = fight.companions[0];
    assert.deepEqual([fight.bloodErosionTurns, other.bloodErosionTurns], [undefined, 2]);
    ok(resumed.execute({type:'play-card', id:stones[0].id, target:0}));
    ok(resumed.execute({type:'play-card', id:stones[1].id, target:1}));
    assert.deepEqual([fight.hp, other.hp], [17, 24]);
    ok(resumed.execute({type:'end-turn'}));
    assert.deepEqual([fight.bloodErosionTurns, other.bloodErosionTurns], [undefined, 1]);
});

test('a flock resolves each living intent once and resumes the next bird after an impact checkpoint', () => {
    const {session,disk} = enterBirdPair(), b = session.game.battle;
    assert.equal(b.enemy,'stymphalian-bird');
    assert.equal(b.companions[0].enemy,b.enemy);
    assert.deepEqual([b.intent,b.companions[0].intent],['attack','prepare']);
    const turn = b.turn, health = session.view.health, hit = b.attack;
    ok(session.execute({type:'enemy-action',slot:0,turn}));
    assert.equal(session.view.health,health-hit);
    assert.equal(b.pendingEnemy,1);
    const resumed = new GameSession(999,new SaveRepository(disk));
    assert.ok(resumed.restored, resumed.startupMessage);
    assert.deepEqual(resumed.game.exportState(),session.game.exportState());
    const unchanged = resumed.game.exportState();
    assert.equal(resumed.execute({type:'enemy-action',slot:0,turn}).ok,false);
    assert.deepEqual(resumed.game.exportState(),unchanged);
    ok(resumed.execute({type:'enemy-action',slot:1,turn}));
    assert.equal(resumed.view.health,health-hit);
    assert.equal(resumed.view.battle.turn,turn+1);
    assert.equal(resumed.view.battle.pendingEnemy,undefined);
    assert.equal(resumed.execute({type:'enemy-action',slot:1,turn}).ok,false);
    assert.deepEqual([resumed.view.battle.intent,resumed.view.battle.companions[0].boosted],['prepare',true]);
});

test('a deferred flock keeps both intents and spends the player guard only once across both hits', () => {
    const {session} = enterBirdPair();
    const b = session.game.battle, health = session.view.health;
    for (const bird of [b, ...b.companions]) {
        bird.attack = 2;
        bird.intent = 'attack';
        bird.boosted = false;
        bird.enemySequence = {actions:['attack','prepare'],index:0,loopStart:0};
    }
    b.calm.deferred = 'scheduled';
    ok(session.execute({type:'end-turn'}));
    assert.equal(session.view.health, health);
    assert.deepEqual([b.enemySequence.index,b.companions[0].enemySequence.index],[0,0]);
    assert.equal(session.view.incomingDamage,4);
    b.block = 3;
    ok(session.execute({type:'end-turn'}));
    assert.equal(session.view.health,health-1);
    assert.deepEqual([b.intent,b.companions[0].intent],['prepare','prepare']);
});

test('ordinary offers obey the chosen pace across rests, keep distinct profiles and use the weighted distribution', () => {
    const sites = ASHEN_LABYRINTH_SCENARIO.nodes;
    const pairs = [0, 0, 0], afterFight = [0, 0, 0];
    let bossException = 0;
    for (let seed = 0; seed < 2048; seed++) {
        let map = createExplorationTrail(seed, 1, sites);
        let streak = 0, fought = false;
        for (let layer = 1; layer <= 16; layer++) {
            const options = map.points.at(-1).next;
            const landmark = { 5: 'warmAlcove', 10: 'leeAlcove', 15: 'innerAlcove', 16: 'lampCourt' }[layer];
            const battles = options.filter(id => sites[id].type === 'battle');
            const scavenges = options.filter(id => sites[id].type === 'scavenge');
            let selected = options[0];
            if (landmark) assert.deepEqual(options, [landmark]);
            else {
                assert.equal(options.length, 2);
                assert.notEqual(siteProfile(sites[options[0]]), siteProfile(sites[options[1]]));
                assert.ok(options.every(id => !map.points.some(p => p.id === id)));
                if (layer === 1) pairs[battles.length]++;
                if (fought || layer === 14) {
                    assert.ok(scavenges.length >= 1);
                    if (fought && layer !== 14) afterFight[battles.length]++;
                    if (layer === 14 && streak === 3) bossException++;
                } else if (streak === 3) assert.equal(battles.length, 2);
                selected = (seed % 3 === 0 ? battles[0] : seed % 3 === 1 ? scavenges[0] : options[layer % 2]) ?? options[0];
                fought = sites[selected].type === 'battle';
                streak = fought ? 0 : streak + 1;
                assert.ok(streak <= (layer === 14 ? 4 : 3));
            }
            map = enterMapRoom(map, selected, sites);
            assert.equal(map.points.at(-1).layer, layer);
            assert.deepEqual(map.points.at(-2).next, [selected]);
        }
        assert.deepEqual(map.points.at(-1).next, []);
        assert.equal(new Set(map.points.map(p => p.id)).size, 17);
    }
    for (const [i, expected] of [0.2, 0.6, 0.2].entries()) assert.ok(Math.abs(pairs[i] / 2048 - expected) < .04);
    assert.ok(Math.abs(afterFight[1] / (afterFight[0] + afterFight[1]) - .75) < .04);
    assert.ok(bossException > 0);
});

test('new expeditions ink only the selected route, preserve pending offers and finish through normal commands', () => {
    install(['lab_probe', 'lab_bypass', 'lab_bracelet']);
    for (const preferred of ['battle', 'scavenge']) {
        const disk = store();
        let session = new GameSession(17, new SaveRepository(disk));
        ok(session.execute({ type: 'start', tier: 'standard' }));
        const initial = routeMapModel(session.view);
        assert.deepEqual(initial.points.map(p => p.id), ['threshold', 'warmAlcove', 'leeAlcove', 'innerAlcove', 'lampCourt']);
        assert.equal(initial.campfireSteps, 4);
        assert.equal(initial.edges.length, 0);
        const path = [];
        while (session.view.currentNode !== 'return') {
            const map = routeMapModel(session.view), saved = session.game.exportState();
            const options = map.choices;
            session = new GameSession(99, new SaveRepository(disk));
            assert.ok(session.restored, session.startupMessage);
            assert.deepEqual(session.game.exportState(), saved);
            assert.deepEqual(routeMapModel(session.view), map);
            const pick = options.find(p => session.view.scenario.nodes[p.action.slice(6)].type === preferred) ?? options[0];
            const id = pick.action.slice(6);
            if (options.length === 2) assert.ok(options.every(p => !map.points.some(point => point.id === p.action.slice(6))));
            assert.equal(session.execute({ type: 'enter-node', id: 'unoffered-room' }).ok, false);
            ok(session.execute({ type: 'enter-node', id }));
            path.push(id);
            const ink = routeMapModel(session.view);
            assert.deepEqual(ink.edges.map(e => [e.from, e.to]), path.slice(1).map((id, i) => [path[i], id]));
            assert.ok(!ink.edges.some(e => !e.visited));
            assert.equal(session.execute({ type: 'enter-node', id }).ok, false);
            assert.deepEqual(new GameSession(7, new SaveRepository(disk)).game.exportState(), session.game.exportState());
            if (session.view.phase === 'rest') {
                while (session.view.health < MAX_HEALTH) ok(session.execute({ type: 'rest' }));
            }
            resolveRoom(session);
        }
        assert.equal(path.length, 17);
        if (session.view.expeditionMap.deferredRewards) ok(session.execute({ type: 'enter-node', id: 'return' }));
        session.advanceTime(1);
        assert.equal(session.view.day, 2);
        assert.equal(session.view.phase, 'shelter');
        assert.equal(session.view.mapClears['ashen-labyrinth'], 1);
        assert.deepEqual(session.view.taskRewards, { 'enter-labyrinth': 3 });
    }
});

test('corrupt trail checkpoints cannot add unchosen branches, invalid pairs or early landmarks', () => {
    install();
    const session = new GameSession(17);
    ok(session.execute({ type: 'start' }));
    ok(session.execute({ type: 'enter-node' }));
    ok(session.execute({ type: 'finish-rewards' }));
    const offered = routeMapModel(session.view).choices;
    ok(session.execute({ type: 'enter-node', id: offered[0].action.slice(6) }));
    const saved = session.game.exportState();
    for (const tamper of [
        map => map.points[0].next.push(offered[1].action.slice(6)),
        map => { map.points[1].next = ['lampPassage', 'lightCut']; },
        map => { map.points[1].next = ['leeAlcove']; },
        map => { map.points[1].lane = 20; },
        map => { map.mode = 'unknown'; },
    ]) {
        const copy = structuredClone(saved);
        tamper(copy.expeditionMap);
        assert.throws(() => SurvivalGame.fromState(copy));
    }
    assert.deepEqual(SurvivalGame.fromState(saved).exportState(), saved);
});

function supplyFixture() {
    const data = structuredClone(source);
    const battery = { id: 'qa_battery', name: '测试电池', tag: '物资', role: 'supply',
        chapter: 'ashen-labyrinth', cost: 0, initialCount: 0, reward: true, weight: 6, supplyValue: 4,
        color: '#87a895', art: 'battery', text: '', effect: { type: 'none', amount: 0 } };
    data.cards = data.cards.filter(card => card.role !== 'supply').concat(battery,
        { ...battery, id: 'qa_voucher', name: '测试票券', art: 'cash', weight: 1, supplyValue: 6 });
    return data;
}

test('labyrinth stock has positive carry weight and stays outside the combat discovery decks', () => {
    const data = catalog.installCatalog(supplyFixture());
    const goods = data.cards.filter(card => card.role === 'supply');
    assert.ok(goods.every(card => card.weight > 0 && !catalog.REWARD_POOL.includes(card.id)));
    for (const invalid of [
        raw => { raw.cards.find(card => card.role === 'supply').weight = 0; },
        raw => { raw.labyrinth.discoveryPool.push(goods[0].id); },
    ]) {
        const raw = structuredClone(data);
        invalid(raw);
        assert.throws(() => catalog.validateCatalog(raw));
    }
});

test('a real labyrinth run banks loot once, keeps it through defeat, and redeems only the chosen copy', () => {
    catalog.installCatalog(supplyFixture());
    const disk = store();
    const resume = () => new GameSession(42, new SaveRepository(disk));
    let s = startSavedRoute(new GameSession(17, new SaveRepository(disk)));
    const sites = s.view.scenario.nodes;
    const byId = new Map(s.view.expeditionMap.points.map(point => [point.id, point]));
    const isScavenge = id => sites[pointRoomId(byId.get(id))].type === 'scavenge';
    const lootRooms = path => path.slice(1).filter(isScavenge).length;
    const plan = walkablePaths(s.view.expeditionMap)
        .sort((a, b) => lootRooms(b) - lootRooms(a))[0];
    const brought = {};
    for (const id of plan.slice(1)) {
        ok(s.execute({ type: 'enter-node', id }));
        if (!isScavenge(id)) {
            if (s.view.battle) finishBattle(s);
            while (s.view.phase === 'rewards') {
                const kind = s.view.rewards.cards.find(card =>
                    s.game.content.cards[card].role !== 'supply' && !s.view.rewardCardBlocked(card));
                ok(s.execute({ type: 'discover', kind: kind ?? null }));
            }
            if (s.view.phase === 'rest') {
                while (s.view.health < MAX_HEALTH) ok(s.execute({ type: 'rest' }));
                ok(s.execute({ type: 'finish-rest' }));
            }
            continue;
        }
        const offer = s.game.exportState();
        const kind = s.view.rewards.cards[0];
        assert.equal(s.game.content.cards[kind].role, 'supply');
        const weight = s.game.content.cards[kind].weight;
        const beforeWeight = s.game.baseWeight;
        const deck = s.view.usableCards;
        s = resume();
        assert.deepEqual(s.game.exportState(), offer);
        ok(s.execute({ type: 'discover', kind }));
        assert.equal(s.execute({ type: 'discover', kind }).ok, false);
        assert.equal(s.execute({ type: 'redeem-supply', kind }).ok, false);
        assert.equal(s.view.supplies, offer.supplies);
        assert.deepEqual(s.view.usableCards, deck);
        assert.deepEqual(resume().game.exportState(), s.game.exportState());
        if (s.view.carriedCards.at(-1).zone === 'base') {
            assert.equal(s.game.baseWeight, beforeWeight + weight);
        }
        brought[kind] = (brought[kind] ?? 0) + 1;
        while (s.view.phase === 'rewards') ok(s.execute({ type: 'discover', kind: null }));
    }
    const balance = s.view.supplies;
    assert.ok(Object.values(brought).reduce((sum, n) => sum + n, 0) >= 2);
    ok(s.execute({ type: 'choose-map-exit', destination: 'camp' }));
    assert.deepEqual(s.view.storedSupplies, brought);
    assert.equal(s.view.supplies, balance);
    assert.equal(s.view.carriedCards.length, 0);
    assert.equal(s.view.cards.length, 0);
    assert.equal(s.view.phase, 'shelter');
    const kind = Object.keys(brought)[0];
    const after = { ...brought };
    if (--after[kind] === 0) delete after[kind];
    s = resume();
    ok(s.execute({ type: 'redeem-supply', kind }));
    assert.equal(s.view.supplies, balance + s.game.content.cards[kind].supplyValue);
    assert.deepEqual(s.view.storedSupplies, after);
    assert.deepEqual(resume().game.exportState(), s.game.exportState());
    ok(s.execute({ type: 'start', tier: 'emergency' }));
    ok(s.execute({ type: 'enter-node' }));
    ok(s.execute({ type: 'discover', kind: s.view.rewards.cards[0] }));
    if (s.view.rewards) ok(s.execute({ type: 'discover', kind: null }));
    enter(s, 'battle');
    const battle = s.view.battle;
    assert.ok(battle);
    assert.ok([...battle.hand, ...battle.draw].every(card => s.game.content.cards[card.kind].role !== 'supply'));
    while (s.view.battle) ok(s.execute({ type: 'end-turn' }));
    assert.equal(s.view.phase, 'failure');
    assert.equal(s.view.carriedCards.length, 0);
    assert.deepEqual(resume().view.storedSupplies, after);
});

test('a full bag blocks pickup, freeing space keeps boxed cards protected, and a clear banks both zones', () => {
    const data = supplyFixture();
    const kind = 'qa_battery';
    for (const card of data.cards.filter(card => card.role === 'supply')) card.reward = card.id === kind;
    catalog.installCatalog(data);
    const disk = store(), repo = new SaveRepository(disk);
    const s = new GameSession(17, repo);
    ok(s.execute({ type: 'start', tier: 'standard' }));
    s.game.expeditionMap = generateAshenLabyrinthMap(s.game.seed, s.view.day, s.view.scenario.nodes);
    ok(s.execute({ type: 'enter-node', id: 'threshold' }));
    const state = s.game.exportState();
    for (let n = 0; n < 6; n++) {
        state.cards.push({ id: 'card-' + ++state.nextId, kind, found: true, selected: false, zone: n === 5 ? 'overflow' : 'base' });
    }
    repo.save(state);
    const loaded = new GameSession(1, new SaveRepository(disk));
    assert.deepEqual(loaded.game.exportState(), state);
    assert.equal(loaded.execute({ type: 'discover', kind }).ok, false);
    assert.deepEqual(loaded.game.exportState(), state);
    const carried = loaded.view.carriedCards;
    ok(loaded.execute({ type: 'discard-card', id: carried[0].id }));
    assert.equal(loaded.view.carriedCards.find(card => card.id === carried[5].id).zone, 'overflow');
    ok(loaded.execute({ type: 'move-supply', id: carried[5].id, to: 'base' }));
    ok(loaded.execute({ type: 'discover', kind }));
    assert.equal(loaded.view.carriedCards.at(-1).zone, 'overflow');
    assert.equal(loaded.view.overflowWeight, 6);
    assert.equal(loaded.view.baseWeight, 30);
    assert.deepEqual(new GameSession(1, new SaveRepository(disk)).game.exportState(), loaded.game.exportState());
    // Resume just before the automatic return to verify the boundary with a full bag.
    const returning = loaded.game.exportState();
    returning.visited = walkablePaths(returning.expeditionMap)[0];
    repo.save(returning);
    const home = new GameSession(1, new SaveRepository(disk));
    ok(home.execute({ type: 'choose-map-exit', destination: 'camp' }));
    assert.deepEqual(home.view.storedSupplies, { [kind]: 6 });
    assert.equal(home.view.settlement.returnedCards, 6);
    assert.deepEqual(home.view.settlement.lostOverflow, []);
    assert.equal(home.view.settlement.discoveredCards, 0);
    const retuned = structuredClone(data);
    retuned.cards.find(card => card.id === kind).supplyValue = 7;
    catalog.installCatalog(retuned);
    const retunedHome = new GameSession(1, new SaveRepository(disk));
    assert.deepEqual(retunedHome.view.storedSupplies, { [kind]: 6 });
    const balance = retunedHome.view.supplies;
    assert.equal(retunedHome.view.phase, 'shelter');
    ok(retunedHome.execute({ type: 'redeem-supply', kind }));
    assert.equal(retunedHome.view.supplies, balance + 7);
    const fullWallet = retunedHome.game.exportState();
    fullWallet.supplies = 1000000000;
    const treasuryStore = new SaveRepository(store());
    treasuryStore.save(fullWallet);
    const full = new GameSession(1, treasuryStore);
    assert.equal(full.execute({ type: 'redeem-supply', kind }).ok, false);
    assert.deepEqual(full.game.exportState(), fullWallet);
});

test('retuning or retiring loot preserves packed copies and pending offers across reloads', () => {
    const data = supplyFixture(), kind = 'qa_battery';
    data.cards.find(card => card.id === 'qa_voucher').reward = false;
    catalog.installCatalog(data);
    const disk = store(), s = new GameSession(17, new SaveRepository(disk));
    ok(s.execute({ type: 'start', tier: 'standard' }));
    ok(s.execute({ type: 'enter-node', id: 'threshold' }));
    const retired = structuredClone(data);
    retired.cards.find(card => card.id === kind).reward = false;
    catalog.installCatalog(retired);
    const offered = new GameSession(9, new SaveRepository(disk));
    assert.ok(offered.restored);
    ok(offered.execute({ type: 'discover', kind }));
    assert.equal(offered.view.baseWeight, 6);
    const tuned = structuredClone(retired);
    tuned.cards.find(card => card.id === kind).weight = 25;
    catalog.installCatalog(tuned);
    const carried = new GameSession(1, new SaveRepository(disk));
    assert.ok(carried.restored);
    assert.equal(carried.view.baseWeight, 6);
    assert.equal(carried.view.rewardZone(kind), 'overflow');
    const id = carried.view.carriedCards[0].id;
    ok(carried.execute({ type: 'move-supply', id, to: 'overflow' }));
    assert.equal(carried.view.overflowWeight, 6);
    assert.deepEqual(new GameSession(9, new SaveRepository(disk)).game.exportState(), carried.game.exportState());
    const empty = new GameSession(17);
    ok(empty.execute({ type: 'start', tier: 'standard' }));
    ok(empty.execute({ type: 'enter-node', id: 'threshold' }));
    assert.deepEqual(empty.view.rewards.cards, [catalog.LABYRINTH_SPARE_PARTS]);
    const removed = structuredClone(tuned);
    removed.cards = removed.cards.filter(card => card.id !== kind);
    catalog.installCatalog(removed);
    const saved = disk.getItem('the-end.run.v1');
    const blocked = new GameSession(1, new SaveRepository(disk));
    assert.equal(blocked.restored, false);
    assert.equal(disk.getItem('the-end.run.v1'), saved);
});

test('blood erosion applies after the hit, survives reload and expires after two player turns', () => {
    install();
    const disk = store();
    const session = startSavedRoute(new GameSession(22, new SaveRepository(disk)));
    enter(session, 'battle');
    session.game.battle.hp = session.game.battle.maxHp = 14;
    const blood = session.view.battle.hand.find(card => card.kind === 'lab_blood_erosion');
    ok(session.execute({ type: 'play-card', id: blood.id }));
    assert.equal(session.view.battle.hp, 12);
    assert.equal(session.view.battle.stamina, 1);
    assert.equal(session.view.battle.bloodErosionTurns, 2);

    const resumed = new GameSession(1, new SaveRepository(disk));
    assert.ok(resumed.restored, resumed.startupMessage);
    assert.equal(resumed.view.battle.bloodErosionTurns, 2);
    const stone = resumed.view.battle.hand.find(card => card.kind === 'lab_throw_stone');
    assert.equal(resumed.game.attackDamage(stone.kind), 5);
    ok(resumed.execute({ type: 'play-card', id: stone.id }));
    assert.equal(resumed.view.battle.hp, 7);
    ok(resumed.execute({ type: 'end-turn' }));
    assert.equal(resumed.view.battle.bloodErosionTurns, 1);
    assert.equal(resumed.game.attackDamage(stone.kind), 4);
    ok(resumed.execute({ type: 'end-turn' }));
    assert.equal(resumed.view.battle.bloodErosionTurns, 0);
    assert.equal(resumed.game.attackDamage(stone.kind), 3);
});

test('reapplying blood erosion adds turns and a multi-hit card gets one current-HP bonus', () => {
    const session = encounter();
    const battle = session.game.battle;
    battle.hp = battle.maxHp = 40;
    battle.hand = [];
    battle.stamina = 10;
    play(session, 'blood_erosion');
    play(session, 'blood_erosion');
    assert.equal(battle.hp, 32);
    assert.equal(battle.bloodErosionTurns, 4);
    const triple = { id: 'slash-' + ++fixtureId, kind: 'fist_triple', temporary: false };
    battle.hand.push(triple);
    assert.equal(session.game.attackDamage(triple.kind), 10);
    ok(session.execute({ type: 'play-card', id: triple.id }));
    assert.equal(battle.hp, 22);
    assert.equal(battle.bloodErosionTurns, 4);
});

test('counter cards trigger blood erosion on damage and a copied counter does not count as another play', () => {
    const session = encounter();
    const battle = session.game.battle;
    battle.hp = battle.maxHp = 80;
    battle.enemySequence = { actions:['attack'], index:0, loopStart:0 };
    battle.intent = 'attack';
    battle.boosted = false;
    battle.stamina = 30;
    battle.hand = [];
    const use = kind => {
        const entry = { id: 'slash-' + ++fixtureId, kind, temporary: false };
        battle.hand.push(entry);
        ok(session.execute({ type: 'play-card', id: entry.id }));
    };
    use('shield_spear');
    use('lab_blood_erosion');
    use('fist_chain_counter');
    battle.rage = 5;
    use('shield_spear_guard');
    assert.equal(battle.fist.counters.length, 4);
    const hp = battle.hp, incoming = session.game.incomingDamage;
    assert.ok(incoming > 0 && battle.block >= incoming);
    const counter = session.view.content.cards.fist_chain_counter.fist.counter;
    const counterDamage = (incoming + counter.extra) * 4;
    ok(session.execute({ type: 'end-turn' }));
    assert.equal(battle.hp, hp - counterDamage - Math.ceil(hp / 10));
});

test('saved lower-risk and combat-heavy routes clear all seventeen layers and a new day rolls a fresh map', () => {
    install(['lab_opening', 'lab_press', 'lab_screen']);
    const scores = [];
    for (const risk of [1, -1]) {
        const s = new GameSession(17);
        assert.equal(s.view.scenario.id, 'ashen-labyrinth');
        assert.equal(s.view.cards.length, 0);
        assert.equal(s.view.phase, 'shelter');
        assert.deepEqual(s.view.taskRewards, {});
        startSavedRoute(s);
        const graph = s.view.expeditionMap;
        const starter = s.view.cards.map(card => card.kind);
        assert.deepEqual(starter.filter(kind => kind === 'lab_throw_stone'), Array(5).fill('lab_throw_stone'));
        assert.deepEqual(starter.filter(kind => kind === 'lab_guard_vitals'), Array(4).fill('lab_guard_vitals'));
        assert.deepEqual(starter.filter(kind => kind === 'lab_blood_erosion'), ['lab_blood_erosion']);
        assert.equal(starter.length, 10);
        const rooms = new Map(graph.points.map(point => [point.id, s.view.scenario.nodes[pointRoomId(point)]]));
        const danger = path => path.reduce((sum, id) => sum +
            (rooms.get(id).icon === 'elite' ? 3 : Number(rooms.get(id).type === 'battle')), 0);
        const path = walkablePaths(graph).sort((a, b) => risk * (danger(a) - danger(b)))[0];
        scores.push(danger(path));
        assert.equal(path.length, 17);
        const model = routeMapModel(s.view);
        assert.equal(model.points.find(point => point.id === 'threshold').title, '门槛补给');
        assert.deepEqual(model.points.filter(point => point.state === 'current').map(point => point.id), ['threshold']);
        for (const point of model.points) {
            const room = rooms.get(point.id);
            assert.equal(point.icon, room.icon);
            const hiddenCache = room.type === 'scavenge' && !['current', 'visited'].includes(point.state);
            const expectedTitle = point.id === 'lampCourt'
                ? nodeTitle(s.view.scenario, point.id, graph) + ' · 首领'
                : hiddenCache ? '未知地点' : nodeTitle(s.view.scenario, point.id, graph);
            assert.equal(point.title, expectedTitle);
        }
        const positions = new Map(model.points.map(point => [point.id, point.y]));
        assert.ok(model.edges.every(edge => positions.get(edge.to) > positions.get(edge.from)));
        assert.equal(s.execute({ type: 'choose-route', route: 'A' }).ok, false);
        for (const id of path.slice(1, -1)) {
            ok(s.execute({ type: 'enter-node', id }));
            resolveRoom(s);
            assert.equal(s.execute({ type: 'enter-node', id: 'threshold' }).ok, false);
        }
        ok(s.execute({ type: 'enter-node', id: 'lampCourt' }));
        finishBattle(s);
        ok(s.execute({ type: 'discover', kind: null }));
        const bossSupplyReward = structuredClone(s.view.rewards);
        ok(s.execute({ type: 'discover', kind: null }));
        s.advanceTime(1);
        assert.equal(s.view.day, 1);
        assert.equal(s.view.phase, 'map');
        assert.ok(routeMapModel(s.view).points.find(point => point.id === 'lampCourt').resumeRewards);
        ok(s.execute({ type: 'enter-node', id: 'lampCourt' }));
        assert.deepEqual(s.view.rewards, bossSupplyReward);
        ok(s.execute({ type: 'discover', kind: null }));
        assert.deepEqual(s.view.visited, path);
        assert.equal(s.view.currentNode, 'return');
        ok(s.execute({ type: 'choose-map-exit', destination: 'camp' }));
        assert.equal(s.view.day, 2);
        assert.equal(s.view.mapClears['ashen-labyrinth'], 1);
        assert.deepEqual(s.view.taskRewards, { 'enter-labyrinth': 3 });
        assert.equal(s.view.cards.length, 0);
        assert.ok(s.view.settlement.discoveredCards > 0);
        assert.equal(s.view.phase, 'shelter');
        ok(s.execute({ type: 'start', tier: 'standard' }));
        assert.equal(s.view.health, MAX_HEALTH);
        assert.deepEqual(s.view.cards.map(card => card.kind), starter);
        assert.ok(s.view.cards.every(card => !card.found));
        assert.notEqual(s.view.expeditionMap.seed, graph.seed);
        assert.notDeepEqual(s.view.expeditionMap.points, graph.points);
        assert.deepEqual(s.view.visited, []);
    }
    assert.ok(scores[0] < scores[1]);
});

test('maps place room quotas across connected routes, with public room types on all seventeen floors', () => {
    const { nodes } = ASHEN_LABYRINTH_SCENARIO;
    const counts = new Set();
    for (let seed = 0; seed < 512; seed++) {
        const day = seed % 31 + 1;
        const map = generateAshenLabyrinthMap(seed, day, nodes);
        assert.deepEqual(generateAshenLabyrinthMap(seed, day, nodes), map);
        assert.equal(map.version, 2);
        const paths = walkablePaths(map);
        counts.add(paths.length);
        const model = routeMapModel({ scenario: ASHEN_LABYRINTH_SCENARIO, phase: 'map',
            visited: paths[0].slice(0, 6), expeditionMap: map });
        assert.equal(new Set(paths.flat()).size, map.points.length);
        const byId = new Map(map.points.map(point => [point.id, point]));
        const room = id => nodes[pointRoomId(byId.get(id))];
        for (const point of model.points) {
            const site = room(point.id);
            assert.equal(point.icon, site.icon);
            const hiddenCache = site.type === 'scavenge' && !['current', 'visited'].includes(point.state);
            const expectedTitle = point.id === 'lampCourt'
                ? nodeTitle(ASHEN_LABYRINTH_SCENARIO, point.id, map) + ' · 首领'
                : hiddenCache ? '未知地点' : nodeTitle(ASHEN_LABYRINTH_SCENARIO, point.id, map);
            assert.equal(point.title, expectedTitle);
        }
        assert.deepEqual(new Set(model.points.map(point => point.icon)), new Set(['scavenge', 'battle', 'elite', 'rest']));
        assert.equal(model.points.filter(p => p.icon === 'rest').length, ASHEN_ROOM_TARGETS.rest + 2);
        assert.equal(model.points.filter(p => p.icon === 'elite').length, ASHEN_ROOM_TARGETS.elite);
        assert.equal(room('lampCourt').icon, 'battle');
        assert.equal(model.points.filter(p => p.icon === 'scavenge').length, ASHEN_ROOM_TARGETS.salvage + 1);
        assert.ok(map.points.slice(1).filter(point => point.next.length > 1).length >= 2);
        assert.ok(map.points.filter(p => p.layer === 1).every(p => room(p.id).icon === 'battle'));
        assert.ok(map.points.filter(p => p.layer < 5).every(p => room(p.id).icon !== 'elite'));
        for (const { id, layer, next } of map.points) {
            assert.ok(next.every(id => byId.get(id).layer === layer + 1));
            const special = next.map(id => room(id).icon).filter(icon => icon !== 'battle');
            assert.equal(new Set(special).size, special.length);
            if (room(id).icon === 'rest' || room(id).icon === 'elite') assert.ok(!special.includes(room(id).icon));
        }
        for (const path of paths) {
            assert.equal(path.length, 17);
            assert.equal(path[10], 'leeAlcove');
            assert.equal(path[15], 'innerAlcove');
            assert.equal(path[16], 'lampCourt');
        }
    }
    assert.ok(counts.size > 1);
});

test('ordinary, elite and boss rooms draw strictly from their configured encounter pools', () => {
    install();
    const draws = Array.from({ length: 256 }, (_, i) => Math.imul(i + 1, 0x9e3779b1) >>> 0);
    const checkpoint = startSavedRoute(new GameSession(1)).game.exportState();
    const map = checkpoint.expeditionMap;
    const paths = walkablePaths(map);
    const nodes = ASHEN_LABYRINTH_SCENARIO.nodes;
    const middle = map.points.find(p => p.layer >= 6 && p.layer <= 12 && nodes[pointRoomId(p)].icon === 'battle');
    const elite = map.points.find(p => nodes[pointRoomId(p)].icon === 'elite');
    const expectedPool = (id) => new Set(
        labyrinthRoomEncounters(id, id === elite.id).map(group => group.join(','))
    );
    for (const id of ['lampPassage', middle.id, 'lampCourt', elite.id]) {
        const path = paths.find(route => route.includes(id));
        const encountered = new Set();
        for (const randomState of draws) {
            const before = structuredClone(checkpoint);
            before.visited = path.slice(0, path.indexOf(id));
            delete before.expeditionMap.deferredRewards;
            before.randomState = randomState;
            const game = SurvivalGame.fromState(before);
            ok(game.enterNode(id));
            const saved = game.exportState();
            const battle = saved.battle;
            encountered.add([battle.enemy, ...(battle.companions ?? []).map(bird => bird.enemy)].join(','));
            assert.deepEqual(SurvivalGame.fromState(saved).exportState(), saved);
            const invalid = structuredClone(saved);
            invalid.battle.enemy = id === elite.id ? 'stone-claw' : 'gate-warden';
            assert.throws(() => SurvivalGame.fromState(invalid), /active map battle/);
        }
        assert.deepEqual(encountered, expectedPool(id));
    }
});

test('labyrinth discovery pool validates configured combat cards and rejects duplicates or invalid entries', () => {
    const validated = catalog.validateCatalog(structuredClone(source));
    validated.labyrinth.discoveryPool = ['knife', 'dragon_slayer'];
    assert.deepEqual(catalog.validateCatalog(validated).labyrinth.discoveryPool, ['knife', 'dragon_slayer']);
    for (const invalid of [['lab_bypass', 'lab_bypass'], ['slash'], ['cash'], ['missing']]) {
        validated.labyrinth.discoveryPool = invalid;
        assert.throws(() => catalog.validateCatalog(validated), /焦土迷宫奖励池/);
    }
});

test('a battle always offers combat cards, using the configured pool when available', () => {
    for (const pool of [[], ['dragon_slayer'], ['lab_valve', 'lab_bracelet'], ['lab_bypass', 'lab_probe', 'lab_clip', 'lab_vent']]) {
        const s = encounter(pool);
        assert.equal(s.view.battle.discovery, undefined);
        finishBattle(s);
        const expected = pool.length ? pool : [s.game.content.catalog.fixedReward];
        const reward = s.view.rewards, before = s.view.cards.length;
        assert.ok(reward.discovery && reward.supplyTaken);
        assert.equal(reward.cards.length, Math.min(3, expected.length));
        assert.ok(reward.cards.every((id) => expected.includes(id)));
        const kind = reward.cards[0];
        assert.equal(s.execute({ type: 'discover', kind: 'lab_press' }).ok, false);
        ok(s.execute({ type: 'discover', kind }));
        assert.equal(s.execute({ type: 'discover', kind }).ok, false);
        assert.equal(s.view.cards.length, before + 1);
        if (s.view.rewards) assert.equal(s.view.content.cards[s.view.rewards.cards[0]].role, 'supply');
    }
});

test('salvage still offers a material card when every authored material is retired', () => {
    const data = supplyFixture();
    for (const card of data.cards) if (card.role === 'supply') card.reward = false;
    catalog.installCatalog(data);
    const repo = new SaveRepository(store());
    const s = new GameSession(17, repo);
    ok(s.execute({ type: 'start', tier: 'standard' }));
    ok(s.execute({ type: 'enter-node', id: 'threshold' }));
    assert.deepEqual(s.view.rewards.cards, [catalog.LABYRINTH_SPARE_PARTS]);
    assert.deepEqual(new GameSession(1, repo).view.rewards, s.view.rewards);
    ok(s.execute({ type: 'discover', kind: catalog.LABYRINTH_SPARE_PARTS }));
    assert.equal(s.view.carriedCards.at(-1).kind, catalog.LABYRINTH_SPARE_PARTS);
    assert.ok(new GameSession(1, repo).restored);
});

test('room offers can be switched, parked and reclaimed after reload without repeating the payout', () => {
    install(['lab_valve', 'lab_bracelet']);
    const repo = new SaveRepository(store());
    let s = startSavedRoute(new GameSession(17, repo));
    enter(s, 'battle');
    finishBattle(s);
    const original = structuredClone(s.view.rewards);
    const sourceRoom = original.source;
    assert.deepEqual(original.cards.slice().sort(), ['lab_bracelet', 'lab_valve']);
    assert.equal(s.view.content.cards[original.nextCards[0]].role, 'supply');
    const supplies = s.view.supplies;
    const random = s.game.exportState().randomState;
    ok(s.execute({ type: 'switch-room-reward' }));
    assert.deepEqual(s.view.rewards.cards, original.nextCards);
    assert.deepEqual(s.view.rewards.nextCards, original.cards);
    const switched = structuredClone(s.view.rewards);
    ok(s.execute({ type: 'discover', kind: null }));
    assert.equal(s.view.phase, 'map');
    assert.deepEqual(s.view.expeditionMap.deferredRewards, switched);
    assert.equal(s.execute({ type: 'enter-node', id: 'lampCourt' }).ok, false);
    assert.deepEqual(routeMapModel(s.view).points.filter(p => p.resumeRewards).map(p => p.id), [sourceRoom]);
    const parked = s.game.exportState();
    s = new GameSession(324, repo);
    assert.ok(s.restored, s.startupMessage);
    assert.deepEqual(s.game.exportState(), parked);
    ok(s.execute({ type: 'enter-node', id: sourceRoom }));
    assert.deepEqual(s.view.rewards, switched);
    assert.equal(s.view.supplies, supplies);
    assert.equal(s.game.exportState().randomState, random);
    const supplyChoice = switched.cards[0];
    ok(s.execute({ type: 'discover', kind: supplyChoice }));
    ok(s.execute({ type: 'discover', kind: null }));
    s = new GameSession(1, repo);
    ok(s.execute({ type: 'enter-node', id: sourceRoom }));
    assert.deepEqual(s.view.rewards.cards, original.cards);
    assert.equal(s.view.rewards.nextCards, undefined);
    const battleChoice = original.cards[0];
    ok(s.execute({ type: 'discover', kind: battleChoice }));
    assert.deepEqual(s.view.visited, ['threshold', sourceRoom]);
    assert.equal(s.view.cards.filter(card => card.found && card.kind === battleChoice).length, 1);
    assert.equal(s.view.carriedCards.filter(card => card.kind === supplyChoice).length, 1);
    assert.equal(s.view.supplies, supplies);
    assert.equal(s.execute({ type: 'enter-node', id: sourceRoom }).ok, false);
});

test('moving to a connected room leaves its predecessor’s deferred reward behind', () => {
    install();
    const s = startSavedRoute(new GameSession(1));
    assert.ok(s.view.expeditionMap.deferredRewards);
    const next = nextMapNodes(s.view.expeditionMap, 'threshold')[0];
    ok(s.execute({ type: 'enter-node', id: next }));
    assert.equal(s.view.expeditionMap.deferredRewards, undefined);
    assert.equal(s.execute({ type: 'enter-node', id: 'threshold' }).ok, false);
    finishBattle(s);
    const reward = s.view.rewards;
    assert.ok(reward.cards.length && reward.cards.every(kind => s.view.content.cards[kind].role !== 'supply'));
    assert.equal(reward.nextCards?.length, 1);
    assert.equal(s.view.content.cards[reward.nextCards[0]].role, 'supply');
});

test('migrated weapons can be discovered and resume from the Maze autosave', () => {
    const pool = ['knife', 'shield_spear', 'dragon_slayer'];
    install(pool);
    let s, disk;
    for (let seed = 1; seed <= 512; seed++) {
        disk = store();
        s = startSavedRoute(new GameSession(seed, new SaveRepository(disk)));
        enter(s, 'battle');
        finishBattle(s);
        if (s.view.rewards.cards.includes('dragon_slayer')) break;
    }
    assert.deepEqual(s.view.rewards.cards.slice().sort(), [...pool].sort());
    ok(s.execute({ type: 'discover', kind: 'dragon_slayer' }));
    const snapshot = s.game.exportState();
    assert.ok(snapshot.cards.some(card => card.kind === 'dragon_slayer' && card.found));
    const resumed = new GameSession(18, new SaveRepository(disk));
    assert.ok(resumed.restored, resumed.startupMessage);
    assert.deepEqual(resumed.game.exportState(), snapshot);
});

test('the Maze keeps two weapon slots and resumes a paid or cancelled replacement safely', () => {
    install();
    const disk = store();
    let s = startSavedRoute(new GameSession(17, new SaveRepository(disk)));
    enter(s, 'battle');
    const hand = (kind) => {
        const owned = s.game.inventoryRules.addDiscovery(kind);
        s.game.battle.hand.push(s.game.combatRules.combatCard(owned));
        return owned.id;
    };
    const equip = (kind) => {
        const id = hand(kind);
        ok(s.execute({ type: 'play-card', id }));
        return id;
    };
    s.game.battle.hand = [];
    s.game.battle.stamina = 20;
    const knife = equip('knife');
    const dragon = equip('dragon_slayer');
    assert.deepEqual(s.view.battle.weapons.map(card => card.kind), ['knife', 'dragon_slayer']);
    assert.equal(s.view.strength, 4);
    assert.equal(s.game.attackDamage('slash_dragon'), 24);
    const remaining = s.view.battle.stamina;
    const guard = equip('metal_guard');
    assert.deepEqual(s.view.battle.cardChoice.ids, [knife, dragon]);
    assert.equal(s.view.battle.stamina, remaining);
    ok(s.execute({ type: 'resolve-combat-choice', id: null }));
    assert.equal(s.view.battle.stamina, remaining);
    assert.ok(s.view.battle.hand.some(card => card.id === guard));
    ok(s.execute({ type: 'play-card', id: guard }));
    const pending = s.game.exportState();
    s = new GameSession(19, new SaveRepository(disk));
    assert.ok(s.restored, s.startupMessage);
    assert.deepEqual(s.game.exportState(), pending);
    ok(s.execute({ type: 'resolve-combat-choice', id: knife }));
    assert.deepEqual(s.view.battle.weapons.map(card => card.kind), ['dragon_slayer', 'metal_guard']);
    assert.equal(s.view.battle.stamina, remaining - s.view.content.cards.metal_guard.cost);
    ok(s.execute({ type: 'end-turn' }));
    assert.ok(s.view.battle.hand.some(card => card.kind === 'slash_dragon' && card.temporary));
    assert.ok(s.view.battle.hand.some(card => card.kind === 'cover' && card.temporary));
    assert.ok(s.view.battle.hand.length <= 6);
});

test('shield-spear rage works alongside the Maze turn and defense rules', () => {
    const s = encounter();
    const b = s.game.battle;
    b.hp = b.maxHp = 100;
    b.hand = [];
    b.stamina = 60;
    const use = (kind) => {
        const entry = { id: 'slash-' + ++fixtureId, kind, temporary: false };
        b.hand.push(entry);
        ok(s.execute({ type: 'play-card', id: entry.id }));
    };
    use('shield_spear');
    assert.deepEqual(b.weapons.map((item) => item.kind), ['shield_spear']);
    for (let index = 0; index < 5; index++) use('lab_press');
    assert.equal(b.rage, 5);
    const hp = b.hp;
    use('shield_spear_charge');
    assert.equal(b.hp, hp - 15);
    assert.equal(b.rage, 1);
    use('lab_step');
    assert.equal(b.lastDefenseCardKind, 'lab_step');
    b.rage = 5;
    const block = b.block;
    use('shield_spear_guard');
    assert.equal(b.block, block + 5 + 3 * s.view.content.cards.lab_step.effect.amount);
    ok(s.execute({ type: 'end-turn' }));
    assert.equal(b.lastDefenseCardKind, undefined);
});

test('an open offer and the in-progress pool resume when the editor selection changes', () => {
    install(['lab_valve', 'lab_bracelet']);
    const disk = store();
    const s = startSavedRoute(new GameSession(22, new SaveRepository(disk)));
    enter(s, 'battle');
    const battle = s.game.exportState();
    const restoredBattle = new GameSession(1, new SaveRepository(disk));
    assert.ok(restoredBattle.restored);
    assert.deepEqual(restoredBattle.game.exportState(), battle);
    finishBattle(s);
    const pending = s.game.exportState();
    install(['lab_vent', 'lab_clip']);
    const resumed = new GameSession(4, new SaveRepository(disk));
    assert.ok(resumed.restored);
    assert.deepEqual(resumed.game.exportState(), pending);
    ok(resumed.execute({ type: 'switch-room-reward' }));
    ok(resumed.execute({ type: 'discover', kind: null }));
    ok(resumed.execute({ type: 'enter-node', id: pending.rewards.source }));
    assert.deepEqual(resumed.view.rewards.nextCards.slice().sort(), pending.discoveryPool.slice().sort());
    ok(resumed.execute({ type: 'new-game' }));
    ok(resumed.execute({ type: 'start', tier: 'standard' }));
    assert.ok(resumed.game.discoveryPool.includes('lab_vent'));
    assert.ok(!resumed.game.discoveryPool.includes('lab_valve'));
});

test('each enemy uses its configured sequence and the current step survives deferral and catalog changes', () => {
    const configured = install();
    const plan = { attack: 1, strongAttack: 3, actions: ['heavy', 'prepare', 'prepare', 'attack'], loopStart: 1 };
    configured.labyrinth.enemyActions = { 'ash-moth': plan };
    catalog.installCatalog(configured);
    let disk, mothSeed, session;
    for (let seed = 1; seed <= 512; seed++) {
        disk = store();
        session = startSavedRoute(new GameSession(seed, new SaveRepository(disk)));
        enter(session, 'battle');
        if (session.view.battle.enemy === 'ash-moth') {
            mothSeed = seed;
            break;
        }
    }
    assert.ok(mothSeed, 'Expected a seed that rolls ash-moth');
    assert.equal(session.view.battle.enemy, 'ash-moth');
    assert.equal(session.view.incomingDamage, 3);
    session.game.battle.calm.deferred = 'scheduled';
    ok(session.execute({ type: 'end-turn' }));
    assert.equal(session.view.battle.enemySequence.index, 0);
    assert.equal(session.view.incomingDamage, 3);
    assert.equal(session.view.health, MAX_HEALTH);
    ok(session.execute({ type: 'end-turn' }));
    assert.equal(session.view.battle.enemySequence.index, 1);
    assert.equal(session.view.battle.intent, 'prepare');
    assert.equal(session.view.health, MAX_HEALTH - 3);
    const saved = session.game.exportState();

    configured.labyrinth.enemyActions['ash-moth'] = { attack: 2, strongAttack: 4, actions: ['attack'], loopStart: 0 };
    catalog.installCatalog(configured);
    const resumed = new GameSession(18, new SaveRepository(disk));
    assert.ok(resumed.restored, resumed.startupMessage);
    assert.deepEqual(resumed.game.exportState(), saved);
    ok(resumed.execute({ type: 'end-turn' }));
    assert.equal(resumed.view.battle.enemySequence.index, 2);
    assert.equal(resumed.view.battle.intent, 'prepare');
    ok(resumed.execute({ type: 'end-turn' }));
    assert.equal(resumed.view.incomingDamage, 1);
    ok(resumed.execute({ type: 'end-turn' }));
    assert.equal(resumed.view.incomingDamage, 0);
    assert.equal(resumed.view.battle.enemySequence.index, 1);

    const fresh = startSavedRoute(new GameSession(mothSeed));
    enter(fresh, 'battle');
    assert.equal(fresh.view.incomingDamage, 2);
    assert.deepEqual(fresh.view.battle.enemySequence.actions, ['attack']);
    configured.labyrinth.enemyActions['ash-moth'].actions = [];
    assert.throws(() => catalog.validateCatalog(configured), /动作或伤害数值无效/);
});

test('temporary and persistent calm share the cap, preserve the original intent and grant one extra turn', () => {
    const s = encounter();
    const b = s.game.battle;
    b.hp = b.maxHp = 80;
    b.strongAttack = 4;
    b.stamina = 30;
    play(s, 'reading');
    play(s, 'probe');
    play(s, 'pulse');
    assert.deepEqual([b.calm.persistent, b.calm.temporary, b.calm.applied], [2, 1, 3]);
    ok(s.game.endTurn());
    assert.equal(b.calm.temporary, 0);
    assert.equal(b.calm.persistent, 2);
    b.intent = 'attack';
    b.boosted = true;
    b.enemySequence = { actions: ['heavy', 'prepare'], index: 0, loopStart: 0 };
    b.stamina = 30;
    play(s, 'vent');
    assert.equal(b.calm.deferred, 'scheduled');
    assert.equal(s.game.attackDamage('lab_opening'), 7);
    const hp = s.view.health;
    ok(s.game.endTurn());
    assert.equal(b.calm.deferred, 'extra-turn');
    assert.equal(b.intent, 'attack');
    assert.equal(b.calm.persistent + b.calm.temporary + b.block, 0);
    assert.equal(s.view.health, hp);
    play(s, 'return_shield');
    const enemy = b.hp;
    ok(s.game.endTurn());
    assert.equal(b.intent, 'prepare');
    assert.equal(b.calm.deferred, null);
    assert.equal(b.hp, enemy - 3);
    assert.equal(s.view.health, hp);
});

test('capacity raises the threshold and calibration consumes only available layers; battery exhausts for the battle', () => {
    const s = encounter(), b = s.game.battle;
    b.hp = b.maxHp = 90;
    b.stamina = 30;
    play(s, 'valve');
    assert.equal(b.calm.limit, 6);
    b.calm.persistent = 3;
    play(s, 'test_hit');
    assert.equal(b.calm.persistent, 4);
    assert.equal(b.calm.deferred, null);
    play(s, 'bracelet');
    play(s, 'calibration');
    assert.equal(s.game.attackDamage('lab_press'), 16);
    const hp = b.hp;
    play(s, 'press');
    assert.equal(b.hp, hp - 16);
    assert.equal(b.calm.persistent, 0);
    assert.equal(b.block, 4);
    play(s, 'bypass');
    assert.equal(s.game.cardCost('lab_screen'), 0);
    assert.equal(s.game.cardCost('lab_anchor'), 2);
    const before = b.stamina;
    play(s, 'screen');
    assert.equal(b.stamina, before);
    assert.equal(s.game.cardCost('lab_screen'), 2);
    const use = b.stamina;
    play(s, 'cell');
    assert.equal(b.stamina, use + 2);
    assert.ok(!b.discard.some((c) => c.id === 'slash-' + fixtureId));
});

test('choice effects keep card instances intact and lock the turn until the choice is handled', () => {
    const s = encounter(), b = s.game.battle;
    b.hand = [card('press', 'slash-101'), card('step', 'slash-102')];
    b.draw = [];
    b.discard = [card('screen', 'slash-103')];
    play(s, 'loop_box');
    assert.deepEqual(b.cardChoice.ids, ['slash-103']);
    assert.equal(s.execute({ type: 'end-turn' }).ok, false);
    ok(s.execute({ type: 'resolve-combat-choice', id: 'slash-103' }));
    assert.equal(b.draw[0].id, 'slash-103');
    play(s, 'clip');
    ok(s.execute({ type: 'resolve-combat-choice', id: 'slash-101' }));
    ok(s.execute({ type: 'end-turn' }));
    assert.equal(b.hand[0].id, 'slash-101');
    assert.equal(b.hand[1].id, 'slash-103');
    assert.equal(b.hand.filter((c) => c.id === 'slash-101').length, 1);
    assert.equal(ASHEN_LABYRINTH_SCENARIO.enemies['veil-idol'].strongAttack, 8);
});
