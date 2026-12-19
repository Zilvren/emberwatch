const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const game = (file) => load(path.join(__dirname, '../assets/game/', file + '.ts'));
const { SurvivalGame } = game('core/SurvivalGame');
const { FOUR_SUIT_SCENARIO: campaign, ASHEN_LABYRINTH_SCENARIO: previous } = game(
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
    const g = start();
    for (const id of ['b0-n7', 'b0-n6', 'b0-n13']) {
        ok(g.enterNode(id));
        if (g.battle) fight(g);
        while (g.phase === 'rewards') ok(g.discover(g.rewards.cards[0]));
    }
    assert.equal(g.phase, 'rest');
    return g;
}

test('the four-suit expedition has twelve balanced physical starters and four separate 6/8/4 rewards', () => {
    const g = start();
    assert.equal(g.maxHealth, 64);
    assert.equal(g.cards.length, 12);
    assert.equal(g.discoveryPool.length, 72);
    assert.equal(new Set(g.cards.map((c) => c.id)).size, 12);
    assert.deepEqual(g.discoveryPool, SUIT_POOL);
    for (const suit of ['♠', '♦', '♣', '♥']) {
        const picks = SUIT_POOL.map(suitCard).filter((d) => d.suit === suit);
        assert.equal(g.cards.filter((c) => suitCard(c.kind).suit === suit).length, 3);
        assert.deepEqual(
            ['common', 'rare', 'scarce'].map((r) => picks.filter((c) => c.rarity === r).length),
            [6, 8, 4]
        );
    }
    for (const k of [...SUIT_POOL, ...Object.keys(SUIT_STARTER)]) {
        assert.ok(g.content.cards[k] && g.content.cards[upgradedKind(k)]);
        assert.ok(!g.content.cards[k].fist);
    }
    ok(g.startPreviewEncounter('s03'));
    assert.equal(g.battle.hand.length, 6);
    assert.equal(g.battle.stamina, 3);
    assert.equal(suitCard(g.battle.hand[0].kind).suit, g.battle.suit.face);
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
        assert.equal(g.battle.suit.lit.length, 4);
        assert.equal(g.battle.suit.rounds, 0);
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
    ok(g.startPreviewEncounter('s01', 's02'));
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
    ok(r.extractAtRest());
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
    ok(cut.useCampfire('remove', card.id));
    assert.equal(
        cut.cards.some((c) => c.id === card.id),
        false
    );
    ok(cut.finishRest());
    assert.equal(cut.extractionMap.restAction, undefined);
    reopen(cut);
});

test('v2 reads only settled persistent progress from v1, leaving live and previous bytes intact', () => {
    const storage = store();
    const old = new SaveRepository(storage);
    const v1 = new GameSession(88, old, previous);
    ok(v1.execute({ type: 'learn-camp-skill', id: 'footing' }));
    const prior = storage.getItem(old.key);
    const slot = new FourSuitSaves(storage);
    const session = new GameSession(29, slot, campaign);
    assert.ok(session.restored);
    assert.equal(session.view.scenario.version, 2);
    assert.deepEqual(session.view.campSkills, ['footing']);
    assert.equal(session.view.supplies, v1.view.supplies);
    assert.equal(session.view.health, campaign.maxHealth);
    ok(session.execute({ type: 'start', tier: 'emergency' }));
    assert.equal(session.execute({ type: 'preview-enemy', enemy: 'b01' }).ok, false);
    assert.equal(new GameSession(4, new FourSuitSaves(storage), campaign).view.phase, 'map');
    assert.equal(storage.getItem(old.key), prior);
    const mid = store();
    const v1run = new GameSession(88, new SaveRepository(mid), previous);
    ok(v1run.execute({ type: 'start', tier: 'standard' }));
    const v2 = new GameSession(5, new FourSuitSaves(mid), campaign);
    assert.equal(v2.restored, false);
    assert.equal(v2.view.phase, 'shelter');
    assert.equal(new GameSession(42, new SaveRepository(mid), previous).view.phase, 'map');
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
