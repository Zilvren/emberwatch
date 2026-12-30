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
        removeItem: (key) => data.delete(key),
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
    // B4 is the compass fallback when the starting deck has no card matching the roll.
    assert.equal(suitCard(g.battle.hand[0].kind).code, face === '♠' ? 'B3' : 'B4');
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

test('the live slot deletes earlier progress and backups without importing an old camp or touching workshop data', () => {
    const storage = store();
    const old = ['the-end.run.v1', ...[1, 2, 3, 4, 5].map(n => 'the-end.run.four-suit.v' + n)];
    for (const key of old) {
        const repo = new SaveRepository(storage, key);
        const earlier = new GameSession(88, repo, campaign);
        ok(earlier.execute({ type: 'learn-camp-skill', id: 'footing' }));
        ok(earlier.execute({ type: 'start', tier: 'emergency' }));
        assert.ok(storage.getItem(key) && storage.getItem(key + '.backup'));
    }
    const keep = ['workshop-draft', 'the-end.run.four-suit.v7', 'the-end.run.four-suit.v7.backup',
        'the-end.display.resolution', 'audio'];
    for (const key of keep) storage.setItem(key, 'untouched');
    const repo = new FourSuitSaves(storage);
    assert.equal(repo.key, 'the-end.run.four-suit.v6');
    const fresh = new GameSession(29, repo, campaign);
    assert.equal(fresh.restored, false);
    assert.equal(fresh.view.phase, 'shelter');
    assert.equal(fresh.view.campSkills?.length ?? 0, 0);
    for (const key of old) {
        assert.equal(storage.getItem(key), null);
        assert.equal(storage.getItem(key + '.backup'), null);
    }
    for (const key of keep)
        assert.equal(storage.getItem(key), 'untouched');
    ok(fresh.execute({ type: 'start', tier: 'emergency' }));
    assert.equal(new GameSession(4, new FourSuitSaves(storage), campaign).view.phase, 'map');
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

test('cleanup leaves the new primary and its backup available for normal recovery', () => {
    const storage = store();
    const repo = new FourSuitSaves(storage);
    const run = new GameSession(22, repo, campaign);
    ok(run.execute({ type: 'learn-camp-skill', id: 'footing' }));
    ok(run.execute({ type: 'start', tier: 'emergency' }));
    const primary = storage.getItem(repo.key);
    const backup = storage.getItem(repo.key + '.backup');
    assert.ok(primary && backup);
    storage.setItem('the-end.run.four-suit.v5', 'broken old data');
    storage.setItem('the-end.run.four-suit.v5.backup', primary);
    assert.equal(new FourSuitSaves(storage).load().state.phase, 'map');
    assert.equal(storage.getItem('the-end.run.four-suit.v5'), null);
    assert.equal(storage.getItem('the-end.run.four-suit.v5.backup'), null);
    assert.equal(storage.getItem(repo.key), primary);
    assert.equal(storage.getItem(repo.key + '.backup'), backup);
    storage.setItem(repo.key, 'broken current data');
    const restored = new FourSuitSaves(storage).load();
    assert.ok(restored.recovered);
    assert.deepEqual(restored.state.campSkills, ['footing']);
});

test('a failed deletion does not block the new slot or leave other retired backups behind', () => {
    const storage = store();
    const old = 'the-end.run.four-suit.v5';
    storage.setItem(old, 'old');
    storage.setItem(old + '.backup', 'backup');
    const repo = new FourSuitSaves({
        ...storage,
        removeItem(key) {
            if (key === old) throw new Error('storage busy');
            storage.removeItem(key);
        },
    });
    const fresh = new GameSession(17, repo, campaign);
    assert.equal(fresh.restored, false);
    assert.match(fresh.startupMessage, /清理失败/);
    assert.equal(storage.getItem(old), 'old');
    assert.equal(storage.getItem(old + '.backup'), null);
    ok(fresh.execute({ type: 'start', tier: 'standard', profession: 'warrior' }));
    const next = new GameSession(42, new FourSuitSaves(storage), campaign);
    assert.equal(storage.getItem(old), null);
    assert.equal(next.restored, true);
    assert.deepEqual(next.game.exportState(), fresh.game.exportState());
});

test('unfunded wager effects survive reload, a cancelled picker and the first stake without changing the die',()=>{
    const g=start(47);
    const ids=['suit_10','suit_39','suit_60_plus','suit_53_plus','suit_59_plus'];
    ids.forEach((id,i)=>g.cards[i].kind=id);
    ok(g.startPreviewEncounter('s01'));
    const b=g.battle, pool=[...b.hand,...b.draw,...b.discard];
    b.hand=ids.map(kind=>pool.splice(pool.findIndex(c=>c.kind===kind),1)[0]);
    b.draw=pool;b.discard=[];b.stamina=8;
    const play=(game,kind)=>ok(game.play(game.battle.hand.find(c=>c.kind===kind).id,0));
    for(const id of ids.slice(0,4)) play(g,id);
    assert.equal(b.suit.choice, undefined);
    const before=structuredClone(b.suit.preparedWager);
    assert.equal(before.returnBonusPercent,75);
    assert.deepEqual(before.profitHits,['suit_53_plus']);
    assert.equal(before.rescues,1);
    assert.equal(before.riders.length,1);
    const corrupt=structuredClone(g.exportState());
    corrupt.battle.suit.preparedWager.returnBonusPercent=-1;
    assert.throws(()=>SurvivalGame.fromState(corrupt));
    const wrongSource=structuredClone(g.exportState());
    wrongSource.battle.suit.preparedWager.profitHits=['suit_60'];
    assert.throws(()=>SurvivalGame.fromState(wrongSource));
    const next=reopen(g);
    play(next,ids[4]);
    assert.equal(next.battle.suit.pot,2);
    ok(next.wager());
    const offering=reopen(next);
    ok(offering.resolveCombatChoice('cancel'));
    assert.deepEqual(offering.battle.suit.preparedWager,before);
    ok(offering.wager());
    ok(offering.resolveCombatChoice('colors:♠♥'));
    const active=reopen(offering).battle.suit;
    assert.equal(active.pot,0);
    assert.equal(active.preparedWager,undefined);
    assert.equal(active.ticket.returnBonusPercent,75);
    assert.deepEqual(active.ticket.profitHits,['suit_53_plus']);
    assert.equal(active.ticket.rescues,1);
    assert.equal(active.ticket.riders.length,1);
    assert.equal(active.face,b.suit.face);
    assert.deepEqual(active.lit,b.suit.lit);
});

test('a saved manual bet and a natural-round 39 rescue resume without duplicate payment or refund',()=>{
    const g=start(47);
    ['59_plus','39_plus','10_plus','03'].forEach((code,i)=>g.cards[i].kind='suit_'+code);
    ok(g.startPreviewEncounter('s01'));
    const b=g.battle;
    const wanted=['suit_59_plus','suit_39_plus','suit_10_plus','suit_03'];
    const pile=[...b.hand,...b.draw,...b.discard];
    b.hand=wanted.map(kind=>pile.find(c=>c.kind===kind));b.draw=pile.filter(c=>!b.hand.includes(c));b.discard=[];
    b.suit.pot=5;
    ok(g.play(b.hand[0].id));assert.equal(b.suit.pot,7);
    assert.equal(b.suit.choice,undefined);
    const energy=b.stamina;
    ok(g.wager());
    assert.equal(b.suit.choice.options.length,11);
    assert.equal(b.suit.choice.options.at(-1).id,'cancel');
    const first=reopen(g);
    assert.equal(first.resolveCombatChoice('amount:1').ok,false);
    assert.equal(first.resolveCombatChoice('skip').ok,false);
    ok(first.resolveCombatChoice('colors:♠♦'));
    const firstBattle=first.battle;
    assert.equal(firstBattle.stamina,energy);
    assert.equal(firstBattle.suit.pot,0);assert.equal(firstBattle.suit.ticket.entries[0].amount,7);
    ok(first.play(firstBattle.hand.find(c=>c.kind==='suit_39_plus').id));
    ok(first.play(firstBattle.hand.find(c=>c.kind==='suit_10_plus').id));
    assert.equal(firstBattle.suit.ticket.rescues,1);assert.equal(firstBattle.suit.ticket.riders.length,1);
    const {Random}=game('core/Random');
    const seedFor=face=>{for(let seed=1;seed<0xffffffff;seed+=9973)if(new Random(seed).int(0,3)===face)return seed;throw Error('roll seed');};
    firstBattle.suit.rng.roll=seedFor(2);firstBattle.suit.rng.rescue=seedFor(0);
    const again=reopen(first);
    ok(first.endTurn());
    ok(again.endTurn());
    assert.equal(first.battle.turn,2);
    assert.equal(first.battle.suit.choice,undefined);
    assert.equal(first.battle.suit.face,'♣');
    assert.deepEqual(first.lastCombatEvents.filter(e=>e.type==='suit-rolled').map(e=>e.source),['natural','rescue']);
    assert.ok(!first.lastCombatEvents.some(e=>e.type==='card-choice-opened'));
    assert.equal(first.battle.suit.stack.length,0);
    assert.deepEqual(first.exportState(),again.exportState());
    assert.equal(again.battle.suit.pot,7);assert.equal(again.battle.suit.lastWager.outcome,'refund');
    assert.equal(again.battle.suit.preparedWager.riders.length,1);
    assert.equal(again.battle.suit.preparedWager.rescues,0);
    assert.equal(again.battle.suit.ticket,undefined);assert.equal(again.battle.hand.length,5);
    assert.equal(again.resolveCombatChoice('rescue').ok,false);
    assert.equal(again.resolveCombatChoice('lose').ok,false);
    assert.deepEqual(reopen(again).exportState(), again.exportState());
});
