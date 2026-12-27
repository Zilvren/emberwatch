const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const game = (file) => load(path.join(__dirname, '../assets/game/', file + '.ts'));
const { SurvivalGame } = game('core/SurvivalGame');
const { FOUR_SUIT_SCENARIO: campaign } = game(
    'core/content/GameScenario'
);
const { GameSession } = game('application/GameSession');
const { SaveRepository } = game('infrastructure/SaveRepository');
const { FourSuitSaves } = game('infrastructure/FourSuitSaves');
const { SUIT_POOL, SUIT_STARTER, suitCard, upgradedKind } = game('core/content/SuitCards');
const { expedition, fight, route } = require('../tools/balance/four-suit.cjs');

function store() {
    const data = new Map();
    return {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    };
}
const ok = (result) => assert.equal(result.ok, true, result.message);
const reopen = (g) => SurvivalGame.fromState(JSON.parse(JSON.stringify(g.exportState())));

function start(seed = 17, tier = 'standard') {
    const g = new SurvivalGame(seed, campaign);
    ok(g.start(tier));
    return g;
}

function atFire() {
    const { seed, discovery, battle, fire } = require('../tools/qa/campfire-route.cjs');
    const g = start(seed);
    for (const id of [discovery, battle, fire]) {
        ok(g.enterNode(id));
        if (g.battle) fight(g);
        while (g.phase === 'rewards') ok(g.discover(g.rewards.cards[0]));
    }
    assert.equal(g.phase, 'rest');
    return g;
}

test('the four-suit expedition has ten neutral starters, two profession starters and 39 suited rewards', () => {
    const g = start();
    assert.equal(g.maxHealth, 64);
    assert.equal(g.cards.length, 12);
    assert.equal(g.discoveryPool.length, 72);
    assert.equal(new Set(g.cards.map((c) => c.id)).size, 12);
    assert.deepEqual(g.discoveryPool, SUIT_POOL);
    assert.equal(g.cards.filter((c) => suitCard(c.kind).suit === null).length, 10);
    const distribution = [[2, 4, 3], [2, 5, 1], [3, 6, 3], [3, 4, 3], [14, 13, 6]];
    for (const [index, suit] of ['♠', '♦', '♣', '♥', null].entries()) {
        const picks = SUIT_POOL.map(suitCard).filter((d) => d.suit === suit);
        assert.equal(g.cards.filter((c) => suitCard(c.kind).suit === suit).length, suit === null ? 10 : suit === '♠' || suit === '♣' ? 1 : 0);
        assert.deepEqual(
            ['common', 'rare', 'scarce'].map((r) => picks.filter((c) => c.rarity === r).length),
            distribution[index]
        );
    }
    for (const k of [...SUIT_POOL, ...Object.keys(SUIT_STARTER)]) {
        assert.ok(g.content.cards[k] && g.content.cards[upgradedKind(k)]);
        assert.ok(!g.content.cards[k].fist);
    }
    ok(g.startPreviewEncounter('s03'));
    assert.equal(g.battle.hand.length, 6);
    assert.equal(g.battle.stamina, 3);
    const face = g.battle.suit.face;
    assert.equal(suitCard(g.battle.hand[0].kind).suit, face === '♠' || face === '♣' ? face : null);
    assert.equal(g.battle.suit.lit.length, 1);
});

test('all four tiers deal the documented opening and never use unspent stamina in later rounds', () => {
    for (const [tier, values] of Object.entries({
        emergency: [2, 2, 2],
        low: [3, 2, 3],
        standard: [3, 3, 3],
        high: [4, 4, 4],
    })) {
        const g = new SurvivalGame(19, campaign);
        g.supplies = 20;
        ok(g.start(tier));
        ok(g.startPreviewEncounter('s01'));
        for (const expected of values) {
            assert.equal(g.battle.stamina, expected);
            ok(g.endTurn());
        }
        assert.ok(g.battle.suit.lit.length >= 1 && g.battle.suit.lit.length <= 4);
        assert.equal(g.battle.suit.rounds, 0);
        // A natural roll may repeat; only a genuinely ready wheel settles on the next turn.
        g.battle.suit.lit = ['♠','♦','♣','♥'];
        ok(g.endTurn());
        assert.equal(g.battle.suit.rounds, 1);
        assert.equal(g.battle.hand.length, 6);
        assert.equal(g.battle.stamina, values[0] + 1);
        reopen(g);
    }
});

test('a pending forward choice resumes identically, without drawing, paying or resolving twice', () => {
    const g = start();
    ok(g.startPreviewEncounter('s03'));
    while (!g.battle.hand.some((c) => c.kind === 'suit_b4')) ok(g.endTurn());
    const card = g.battle.hand.find((c) => c.kind === 'suit_b4');
    ok(g.play(card.id));
    assert.ok(g.battle.suit.choice);
    const fork = reopen(g),
        before = fork.exportState();
    assert.equal(fork.endTurn().ok, false);
    assert.equal(fork.resolveCombatChoice('not-an-option').ok, false);
    assert.deepEqual(fork.exportState(), before);
    const option = g.battle.suit.choice.options[0].id;
    ok(g.resolveCombatChoice(option));
    ok(fork.resolveCombatChoice(option));
    assert.deepEqual(g.exportState(), fork.exportState());
    assert.equal(fork.resolveCombatChoice(option).ok, false);
});

test('double encounter can be saved exactly between enemy actions, but cannot skip a living slot', () => {
    const g = start();
    ok(g.startPreviewEncounter('s04', 's05'));
    const direct = reopen(g);
    ok(direct.endTurn());
    ok(g.endTurn(0, 1));
    assert.equal(g.battle.pendingEnemy, 1);
    const restored = reopen(g);
    assert.equal(restored.endTurn(0, 1).ok, false);
    ok(restored.endTurn(1, 1));
    assert.deepEqual(restored.battle, direct.battle);
    assert.equal(restored.health, direct.health);
    const tampered = g.exportState();
    tampered.battle.encounter.acted = false;
    assert.throws(() => SurvivalGame.fromState(tampered));
});

test('neither profession can settle at a fresh, spent, reloaded or cleared campfire', () => {
    for (const profession of ['magician', 'warrior']) {
        const g = new SurvivalGame(17, campaign);
        ok(g.start('standard', undefined, profession));
        const e = g.extractionMap;
        const fire = e.map.nodes.find((n) => n.role === 'campfire');
        const edge = e.map.edges.find(
            (l) => !l.crossSector && (l.from === fire.id || l.to === fire.id)
        );
        const from = edge.from === fire.id ? edge.to : edge.from;
        e.currentNodeId = from;
        if (!e.exploredNodeIds.includes(from)) e.exploredNodeIds.push(from);
        e.revealedSectors = e.map.sectors.map((s) => s.id);
        g.health -= 12;
        ok(g.enterNode(fire.id));
        const repo = new FourSuitSaves(store());
        repo.save(g.exportState());
        assert.equal(repo.warning, '');
        const open = () => new GameSession(17, repo);
        for (const phase of ['rest', 'rest', 'map']) {
            const session = open();
            assert.ok(session.restored, session.startupMessage);
            assert.equal(session.view.phase, phase);
            const before = session.game.exportState();
            for (const command of [
                ...(!session.view.extractionMap.restAction ? [{ type: 'finish-rest' }] : []),
                { type: 'campfire', action: 'remove', id: g.usableCards[0].id },
                { type: 'extract-at-rest' },
                { type: 'choose-map-exit', destination: 'camp' },
                { type: 'choose-map-exit', destination: 'continue' },
            ]) {
                assert.equal(session.execute(command).ok, false);
                assert.deepEqual(session.game.exportState(), before);
            }
            assert.deepEqual(open().game.exportState(), before);
            if (phase === 'rest')
                ok(
                    session.execute({
                        type: session.view.extractionMap.restAction ? 'finish-rest' : 'rest',
                    })
                );
        }
        const after = open().view;
        assert.equal(after.health, g.maxHealth);
        assert.equal(after.day, 1);
        assert.ok(after.extractionMap.clearedNodeIds.includes(fire.id));
    }
});

test('the fire action is durable, cannot be doubled, and supplies survive a successful extraction', () => {
    const g = atFire(),
        item = g.usableCards[0],
        old = item.kind;
    ok(g.useCampfire('upgrade', item.id));
    const r = reopen(g);
    assert.equal(r.cards.find((c) => c.id === item.id).kind, upgradedKind(old));
    assert.equal(r.rest().ok, false);
    assert.equal(r.useCampfire('remove', item.id).ok, false);
    assert.ok(r.carriedCards.length);
    const stock = r.carriedCards.length;
    assert.equal(r.chooseMapExit('camp').ok, false);
    ok(r.finishRest());
    assert.equal(r.phase, 'map');
    assert.equal(r.day, 1);
    assert.equal(r.carriedCards.length, stock);
    assert.equal(r.chooseMapExit('camp').ok, false);
    const m = r.extractionMap.map;
    for (const {edge, next} of require('../tools/qa/campfire-route.cjs').onward(m)) {
        const node = m.nodes.find(n => n.id === next);
        if (!r.extractionMap.revealedSectors.includes(node.sectorId)) ok(r.breachGate(edge.id));
        ok(r.enterNode(next));
        if (r.battle) fight(r);
        if (r.extractionMap.relicOffer) ok(r.chooseRelic(r.extractionMap.relicOffer[0]));
        while (r.phase === 'rewards') ok(r.discover(null));
    }
    ok(r.chooseMapExit('camp'));
    assert.equal(r.phase, 'shelter');
    assert.equal(r.day, 2);
    assert.equal(r.mapClears[campaign.id], undefined);
    assert.equal(r.settlement.returnedCards, stock);
    assert.equal(
        Object.values(r.storedSupplies).reduce((a, b) => a + b),
        stock
    );
    ok(r.start('emergency'));
    assert.equal(r.cards.length, 12);
    assert.equal(
        r.cards.some((c) => suitCard(c.kind).upgraded),
        false
    );
    const cut = atFire();
    const card = cut.usableCards[1];
    assert.equal(cut.useCampfire('remove', card.id).ok, false);
    assert.equal(cut.finishRest().ok, false);
    // A pre-change save may already have consumed its action before returning to the map.
    const previous = cut.exportState();
    previous.extractionMap.restAction = 'remove';
    const resumed = SurvivalGame.fromState(previous);
    assert.equal(resumed.useCampfire('upgrade', card.id).ok, false);
    assert.equal(resumed.rest().ok, false);
    ok(resumed.finishRest());
    assert.equal(resumed.extractionMap.restAction, undefined);
    reopen(resumed);
});

test('v5 reads settled persistent progress from the classic slot, leaving live and previous bytes intact', () => {
    const archived = require('./fixtures/archived-cards.cjs').createGameLoader();
    const oldGame = name => archived(path.resolve(__dirname,'../assets/game',name+'.ts'));
    const { GameSession: SavedSession } = oldGame('application/GameSession');
    const { SaveRepository: SavedRepository } = oldGame('infrastructure/SaveRepository');
    const storage = store();
    const old = new SavedRepository(storage);
    const v1 = new SavedSession(88, old);
    ok(v1.execute({ type: 'learn-camp-skill', id: 'footing' }));
    const prior = storage.getItem(old.key);
    const slot = new FourSuitSaves(storage);
    const session = new GameSession(29, slot, campaign);
    assert.ok(session.restored);
    assert.equal(session.view.scenario.version, 5);
    assert.deepEqual(session.view.campSkills, ['footing']);
    assert.equal(session.view.supplies, v1.view.supplies);
    assert.equal(session.view.health, campaign.maxHealth);
    ok(session.execute({ type: 'start', tier: 'emergency' }));
    assert.equal(session.execute({ type: 'preview-enemy', enemy: 'b01' }).ok, false);
    assert.equal(new GameSession(4, new FourSuitSaves(storage), campaign).view.phase, 'map');
    assert.equal(storage.getItem(old.key), prior);
    const mid = store();
    const v1run = new SavedSession(88, new SavedRepository(mid));
    ok(v1run.execute({ type: 'start', tier: 'standard' }));
    const v2 = new GameSession(5, new FourSuitSaves(mid), campaign);
    assert.equal(v2.restored, false);
    assert.equal(v2.view.phase, 'shelter');
    assert.equal(new SavedSession(42, new SavedRepository(mid)).view.phase, 'map');
});

test('real commands on generated maps cover success, failure, supply loss, retry, descent and deterministic continuation', () => {
    let wins = 0,
        losses = 0,
        descent = false;
    for (let seed = 1; seed <= 16; seed++) {
        let final;
        const result = expedition(seed, seed % 2 ? 'rush' : 'balanced', 'standard', 'boss', {
            record(current, name) {
                final = current;
                if (
                    name === 'breachGate' ||
                    name === 'challengeBoss' ||
                    current.battle?.suit?.choice ||
                    ['shelter', 'failure'].includes(current.phase)
                )
                    reopen(current);
                if (name === 'discover' && current.phase === 'map' && current.canDescendDeeper) {
                    const deeper = reopen(current);
                    ok(deeper.chooseMapExit('continue'));
                    assert.equal(deeper.extractionMap.stage, 2);
                    assert.equal(deeper.day, 1);
                    assert.equal(deeper.usableCards.length, current.usableCards.length);
                    reopen(deeper);
                    descent = true;
                }
            },
        });
        if (result.returned) {
            wins++;
            assert.equal(final.mapClears[campaign.id], 1);
        } else {
            losses++;
            assert.equal(final.phase, 'failure');
            ok(final.retry());
        }
        assert.equal(final.day, 2);
        assert.equal(final.phase, 'shelter');
        assert.equal(final.cards.length, 0);
        ok(final.start('emergency'));
        assert.equal(final.usableCards.length, 12);
        assert.ok(
            route(
                final.extractionMap.map,
                final.extractionMap.currentNodeId,
                final.extractionMap.map.bossNodeId
            ).length > 0
        );
    }
    assert.ok(wins && losses && descent);
    assert.ok(expedition(17, 'guard', 'standard', 'rift').returned);
});

test('failure keeps only packed safe items and the next departure starts clean', () => {
    const g = atFire();
    const item = g.carriedCards.find((c) => c.zone === 'base');
    assert.ok(item);
    ok(g.moveSupply(item.id, 'overflow'));
    assert.equal(g.finishRest().ok, false);
    ok(g.useCampfire('upgrade', g.usableCards[0].id));
    ok(g.finishRest());
    ok(g.startPreviewEncounter('b07'));
    while (g.phase === 'battle') ok(g.endTurn());
    assert.equal(g.phase, 'failure');
    assert.equal(g.storedSupplies[item.kind], 1);
    assert.equal(
        Object.values(g.storedSupplies).reduce((a, b) => a + b, 0),
        1
    );
    assert.equal(g.day, 2);
    const recovered = reopen(g);
    ok(recovered.retry());
    ok(recovered.start('standard'));
    assert.equal(recovered.usableCards.length, 12);
    assert.equal(recovered.health, recovered.maxHealth);
    assert.deepEqual(recovered.taskRewards, g.taskRewards);
});

test('known supply-free backtracking advice does not reveal or route through unknown enemies', () => {
    const { nearestSafeFire } = game('core/queries/ExplorationQueries');
    const progress = {
        currentNodeId: 'a',
        clearedNodeIds: ['a'],
        revealedSectors: ['start'],
        map: {
            nodes: [
                { id: 'a', role: 'boss', sectorId: 'start' },
                { id: 'b', role: 'monster', sectorId: 'start' },
                { id: 'c', role: 'campfire', sectorId: 'start' },
                { id: 'd', role: 'campfire', sectorId: 'secret' },
            ],
            edges: [
                { from: 'a', to: 'd' },
                { from: 'a', to: 'b' },
                { from: 'b', to: 'c' },
            ],
        },
    };
    assert.equal(nearestSafeFire(progress), undefined);
    progress.clearedNodeIds.push('b');
    assert.deepEqual(nearestSafeFire(progress), { id: 'c', steps: 2 });
    progress.clearedNodeIds.push('c');
    assert.equal(nearestSafeFire(progress), undefined);
    progress.revealedSectors.push('secret');
    assert.deepEqual(nearestSafeFire(progress), { id: 'd', steps: 1 });
});

test('a real guardian reward offers exactly one gold option and otherwise stays in the current pool', () => {
    let count = 0;
    for (let seed = 1; seed <= 12; seed++)
        expedition(seed, 'careful', 'standard', 'boss', {
            record(g) {
                const r = g.rewards;
                if (!r || r.source !== g.extractionMap?.map.bossNodeId || !suitCard(r.cards[0]))
                    return;
                assert.equal(r.cards.length, 3);
                assert.equal(
                    r.cards.filter((kind) => suitCard(kind).rarity === 'scarce').length,
                    1
                );
                assert.ok(r.cards.every((kind) => SUIT_POOL.includes(kind)));
                count++;
            },
        });
    assert.ok(count > 0);
});

test('the trial loadout is a separate content snapshot and never replaces the twelve starters', () => {
    const { previewSuitCard } = game('presentation/dev/EncounterPreview');
    const draft = new GameSession(8, undefined, campaign, false, previewSuitCard('suit_14_plus'));
    ok(draft.execute({ type: 'start' }));
    ok(draft.execute({ type: 'preview-enemy', enemy: 'e01' }));
    assert.equal(draft.view.battle.hand.length, 6);
    assert.equal(draft.view.battle.hand.filter((c) => c.kind === 'suit_14_plus').length, 1);
    const standard = start(8);
    assert.equal(standard.cards.length, 12);
    assert.equal(
        standard.cards.some((c) => c.kind === 'suit_14_plus'),
        false
    );
    assert.throws(() => previewSuitCard('missing-kind'));
});

test('Version 5 migrates the latest previous camp while preserving older active trip bytes', () => {
    const hash = (value, seed = 2166136261) => {
        let n = seed;
        for (let i = 0; i < value.length; i++) n = Math.imul(n ^ value.charCodeAt(i), 16777619);
        return (n >>> 0).toString(16);
    };
    for (const version of [2, 3, 4]) {
        const key = 'the-end.run.four-suit.v' + (version - 1);
        const storage = store(), codec = new SaveRepository(storage, key);
        const g = new GameSession(88, codec, campaign);
        ok(g.execute({ type: 'learn-camp-skill', id: 'footing' }));
        const { checksum, ...body } = JSON.parse(storage.getItem(key));
        body.state.scenarioVersion = version;
        body.rulesHash = body.catalogHash = hash('[]', version);
        const old = JSON.stringify({ ...body, checksum: hash(JSON.stringify(body)) });
        storage.setItem(key, old);
        const restored = new GameSession(19, new FourSuitSaves(storage), campaign);
        assert.ok(restored.restored);
        assert.equal(restored.view.scenario.version, 5);
        assert.deepEqual(restored.view.campSkills, ['footing']);
        assert.equal(storage.getItem(key), old);

        const live = store(), oldRepo = new SaveRepository(live, key);
        const run = new GameSession(88, oldRepo, campaign);
        ok(run.execute({ type: 'start', tier: 'standard' }));
        const { checksum: ignored, ...trip } = JSON.parse(live.getItem(key));
        trip.state.scenarioVersion = version;
        trip.state.cards[0].kind = 'suit_b1_s';
        const preserved = JSON.stringify({ ...trip, checksum: hash(JSON.stringify(trip)) });
        live.setItem(key, preserved);
        if (version === 3) live.setItem('the-end.run.four-suit.v1', old);
        const fresh = new GameSession(19, new FourSuitSaves(live), campaign);
        assert.equal(fresh.restored, false);
        assert.equal(live.getItem(key), preserved);
    }
});

test('A saved 59 amount prompt and a natural-round 39 rescue resume with one receipt, payment and reveal',()=>{
    const g=start(47);
    ['59_plus','39_plus','10_plus','03'].forEach((code,i)=>g.cards[i].kind='suit_'+code);
    ok(g.startPreviewEncounter('s01'));
    const b=g.battle;
    const wanted=['suit_59_plus','suit_39_plus','suit_10_plus','suit_03'];
    const pile=[...b.hand,...b.draw,...b.discard];
    b.hand=wanted.map(kind=>pile.find(c=>c.kind===kind));b.draw=pile.filter(c=>!b.hand.includes(c));b.discard=[];
    ok(g.play(b.hand[0].id));assert.equal(b.suit.pot,2);assert.equal(b.suit.choice.amount.max,2);
    const first=reopen(g);
    ok(first.resolveCombatChoice('amount:2'));ok(first.resolveCombatChoice('colors:♠♦'));
    const firstBattle=first.battle;
    assert.equal(firstBattle.suit.pot,0);assert.equal(firstBattle.suit.ticket.entries[0].amount,2);
    ok(first.play(firstBattle.hand.find(c=>c.kind==='suit_39_plus').id));
    ok(first.play(firstBattle.hand.find(c=>c.kind==='suit_10_plus').id));
    assert.equal(firstBattle.suit.ticket.rescues,1);assert.equal(firstBattle.suit.ticket.riders.length,1);
    const {Random}=game('core/Random');
    const seedFor=face=>{for(let seed=1;seed<0xffffffff;seed+=9973)if(new Random(seed).int(0,3)===face)return seed;throw Error('roll seed');};
    firstBattle.suit.rng.roll=seedFor(2);firstBattle.suit.rng.rescue=seedFor(0);
    ok(first.endTurn());assert.equal(first.battle.turn,2);
    assert.match(first.battle.suit.choice.title,/落空/);assert.equal(first.battle.suit.face,'♣');
    assert.ok(first.battle.suit.stack.some(t=>t.step==='dawn'));
    const again=reopen(first);
    ok(first.resolveCombatChoice('rescue'));ok(again.resolveCombatChoice('rescue'));
    assert.deepEqual(first.exportState(),again.exportState());
    assert.equal(again.battle.suit.pot,2);assert.equal(again.battle.suit.lastWager.outcome,'refund');
    assert.equal(again.battle.suit.ticket,undefined);assert.equal(again.battle.hand.length,5);
    assert.equal(again.resolveCombatChoice('rescue').ok,false);
});
