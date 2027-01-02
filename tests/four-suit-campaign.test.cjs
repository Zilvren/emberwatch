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
        while (g.phase === 'rewards') ok(g.rewards.cardTaken ? g.finishRewards() : g.discover(g.rewards.cards[0]));
    }
    assert.equal(g.phase, 'rest');
    return g;
}

test('old expeditions keep the original 72 or 73 rewards and new trips can save both new cards', () => {
    const { RunSaveCodec, IncompatibleSave } = game('infrastructure/RunSaveCodec');
    const g = start();
    const codec = new RunSaveCodec(g.content);
    for (const [edition, count] of [['before-exchange', 72], ['before-hot-streak', 73], ['before-hot-streak', 72]]) {
        const previous = new RunSaveCodec(g.content, false, undefined, edition);
        const old = g.exportState();
        old.discoveryPool = old.discoveryPool.slice(0, count);
        const resumed = codec.decode(previous.encode(old, '2026-12-30'));
        assert.deepEqual(SurvivalGame.fromState(resumed).discoveryPool, old.discoveryPool);
        assert.deepEqual(codec.decode(codec.encode(resumed, '2027-01-01')), resumed);
        assert.throws(() => codec.decode(previous.encode(g.exportState(), '2026-12-30')), IncompatibleSave);
        assert.throws(() => SurvivalGame.fromState({
            ...old, discoveryPool: old.discoveryPool.filter(id => id !== 'suit_03')
        }), /profession printed rewards/);
    }
    for (const kind of ['suit_73', 'suit_74']) {
        assert.ok(g.discoveryPool.includes(kind));
        assert.ok(!g.discoveryPool.includes(kind + '_plus'));
        for (const id of [kind, kind + '_plus']) {
            g.cards[0].kind = id;
            assert.equal(reopen(g).cards[0].kind, id);
        }
    }
});

test('11 persists until claimed across saves, and loading after a claim cannot restore the bonus', () => {
    const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
    const g = start(11);
    const codec = new RunSaveCodec(g.content);
    const restore = run => SurvivalGame.fromState(codec.decode(codec.encode(run.exportState(), '2027-01-01')));
    const names = ['suit_46', 'suit_11_plus', 'suit_11'];
    names.forEach((id, i) => g.cards[i].kind = id);
    ok(g.startPreviewEncounter('s05'));
    const b = g.battle, cards = [...b.hand, ...b.draw];
    const [roll, plus, normal] = names.map(id => cards.splice(cards.findIndex(c => c.kind === id), 1)[0]);
    b.hand = [roll];
    b.draw = [plus, normal, ...cards];
    b.suit.pot = 5;
    ok(g.wager());
    ok(g.resolveCombatChoice('colors:♥'));
    b.suit.rng.roll = 1;
    ok(g.play(roll.id));
    assert.equal(b.suit.pendingLoss, 5);
    const legacy = g.exportState();
    delete legacy.battle.suit.pendingLoss;
    assert.equal(SurvivalGame.fromState(legacy).battle.suit.pendingLoss, 5);
    for (const invalid of [-1, 1.5, '5', null]) {
        const bad = g.exportState();
        bad.battle.suit.pendingLoss = invalid;
        assert.throws(() => SurvivalGame.fromState(bad));
    }
    const resumed = restore(g);
    resumed.battle.suit.pot = 3;
    ok(resumed.wager());
    ok(resumed.resolveCombatChoice('colors:♥'));
    resumed.battle.suit.rng.roll = 1;
    ok(resumed.endTurn());
    const next = restore(resumed);
    assert.equal(next.battle.suit.pendingLoss, 8);
    const hp = next.battle.hp;
    ok(next.play(plus.id));
    assert.equal(next.battle.hp, hp - 20);
    const after = restore(next);
    assert.equal(after.battle.suit.turn.loss, 3);
    assert.equal(after.battle.suit.pendingLoss, 0);
});

test('27 carries newly lost chips across saves and pays at the next natural loss before 11', () => {
    const g = start(18);
    const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
    const codec = new RunSaveCodec(g.content);
    const restore = run => SurvivalGame.fromState(codec.decode(codec.encode(run.exportState(), '2027-01-01')));
    const kinds = ['suit_27_plus', 'suit_20', 'suit_11_plus', 'suit_46'];
    kinds.forEach((id, i) => g.cards[i].kind = id);
    ok(g.startPreviewEncounter('s05'));
    const b = g.battle, cards = [...b.hand, ...b.draw];
    const [policy, guard, counter, early] = kinds.map(k => cards.splice(cards.findIndex(c => c.kind === k), 1)[0]);
    b.hand = [policy, guard, early];
    b.draw = [counter, ...cards];
    b.suit.pendingLoss = 1;
    b.suit.pot = 6;
    ok(g.play(policy.id));
    ok(g.wager());
    ok(g.resolveCombatChoice('colors:♥'));
    b.suit.rng.roll = 1;
    ok(g.play(early.id));
    assert.equal(b.block, 6 + 2);
    assert.equal(b.suit.pendingLoss, 7);
    ok(g.play(guard.id));
    assert.equal(b.block, 6 + 2 + 5 + 3);
    assert.equal(b.suit.pendingLoss, 1);
    const next = restore(g);
    assert.deepEqual(next.battle.suit.insuranceProgress, [2]);
    next.battle.suit.pot = 3;
    ok(next.wager());
    ok(next.resolveCombatChoice('colors:♥'));
    next.battle.suit.rng.roll = 1;
    ok(next.endTurn());
    const restored = restore(next);
    assert.equal(restored.battle.suit.pendingLoss, 4);
    assert.equal(restored.battle.block, 2);
    assert.deepEqual(restored.battle.suit.insuranceProgress, [1]);
    ok(restored.play(counter.id));
    assert.equal(restored.battle.block, 2);
    assert.equal(restored.battle.suit.pendingLoss, 0);
    assert.deepEqual(restore(restored).battle.suit.insuranceProgress, [1]);
});

test('pre-tuning trips keep dealt hands and pending rescues, then use the new 39+ and 15 values', () => {
    const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
    const g = start();
    const kinds = ['suit_39_plus', 'suit_15'];
    kinds.forEach((kind, i) => g.cards[i].kind = kind);
    ok(g.startPreviewEncounter('s05'));
    const b = g.battle, cards = [...b.hand, ...b.draw];
    b.hand = kinds.map(kind => cards.splice(cards.findIndex(c => c.kind === kind), 1)[0]);
    b.draw = cards;
    b.suit.pot = 8;
    b.suit.preparedWager = { riders: [], rescues: 1 };
    const previous = new RunSaveCodec(g.content, false, undefined, 'before-15-39-tuning');
    const current = new RunSaveCodec(g.content);
    const resumed = SurvivalGame.fromState(current.decode(previous.encode(g.exportState(), '2027-01-01')));
    const battle = resumed.battle;
    assert.deepEqual(battle.hand, b.hand);
    assert.equal(battle.suit.preparedWager.rescues, 1);
    ok(resumed.play(battle.hand[0].id));
    assert.equal(battle.hand.length, 2);
    assert.equal(battle.block, 6);
    assert.equal(battle.suit.preparedWager.rescues, 2);
    const hp = battle.hp;
    ok(resumed.play(battle.hand[0].id));
    assert.equal(battle.hp, hp - 22);
    assert.equal(battle.suit.pot, 0);
    assert.deepEqual(current.decode(current.encode(resumed.exportState(), '2027-01-02')).battle.hand, battle.hand);
});

test('pre-finisher saves keep raw manual plays, round counters and the dealt cards without a payout on load', () => {
    const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
    const g = start();
    const kinds = ['suit_16', 'suit_17_plus'];
    kinds.forEach((kind, i) => g.cards[i].kind = kind);
    ok(g.startPreviewEncounter('s05'));
    const b = g.battle, cards = [...b.hand, ...b.draw];
    b.hand = kinds.map(k => cards.splice(cards.findIndex(c => c.kind === k), 1)[0]);
    b.draw = cards;
    b.suit.onSuitPlays = 5;
    b.suit.rounds = 2;
    b.suit.turn.rounds = 1;
    const previous = new RunSaveCodec(g.content, false, undefined, 'before-finishers');
    const current = new RunSaveCodec(g.content);
    const resumed = SurvivalGame.fromState(current.decode(previous.encode(g.exportState(), '2027-01-02')));
    assert.deepEqual(resumed.battle.hand, b.hand);
    assert.equal(resumed.battle.hp, b.hp);
    const [a, w] = resumed.battle.hand.map(c => resumed.suitPreview(c));
    assert.deepEqual([a.hits, a.totalDamage, w.cost, w.totalDamage], [5, 20, 2, 45]);
    const again = current.decode(current.encode(resumed.exportState(), '2027-01-02'));
    assert.equal(again.battle.suit.onSuitPlays, 5);
    assert.equal(again.battle.suit.rounds, 2);
    assert.equal(again.battle.suit.turn.rounds, 1);
});

test('50 keeps the first matched skill across a save and resets on the next turn; older 13 saves resume', () => {
    const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
    const g = start(23);
    const kinds = ['suit_50_plus', 'suit_21', 'suit_21_plus', 'suit_13_plus'];
    kinds.forEach((kind,i) => g.cards[i].kind = kind);
    ok(g.startPreviewEncounter('s05'));
    const b = g.battle, cards = [...b.hand, ...b.draw];
    b.hand = kinds.map(k => cards.splice(cards.findIndex(c => c.kind === k), 1)[0]);
    b.draw = cards;
    Object.assign(b.suit, { face: '♦', lit: ['♦'] });
    const old = new RunSaveCodec(g.content, false, undefined, 'before-wheel-beat');
    const current = new RunSaveCodec(g.content);
    const resumed = SurvivalGame.fromState(current.decode(old.encode(g.exportState(), '2027-01-02')));
    const combat = resumed.battle;
    assert.equal(resumed.suitPreview(combat.hand[3]).cost, 1);
    ok(resumed.play(combat.hand[0].id));
    ok(resumed.play(combat.hand[0].id));
    assert.equal(combat.hand.length, 3);
    const after = SurvivalGame.fromState(current.decode(current.encode(resumed.exportState(), '2027-01-02')));
    assert.equal(after.battle.suit.turn.playedOnSuitSkill, true);
    const hp = after.battle.hp;
    ok(after.play(after.battle.hand[0].id));
    assert.equal(after.battle.hand.length, 2);
    assert.equal(after.battle.hp, hp - 3);
    ok(after.endTurn());
    assert.ok(!after.battle.suit.turn.playedOnSuitSkill);
});

test('pre-matching-hand saves resume mid-dye and preserve earned guard while new plays use the discounted cost', () => {
    const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
    const g = start(23);
    const kinds = ['suit_56', 'suit_45', 'suit_26', 'suit_b1', 'suit_b2'];
    kinds.forEach((kind, i) => g.cards[i].kind = kind);
    ok(g.startPreviewEncounter('s05'));
    const b = g.battle, pile = [...b.hand, ...b.draw];
    b.hand = kinds.map(k => pile.splice(pile.findIndex(c => c.kind === k), 1)[0]);
    b.draw = pile;
    Object.assign(b.suit, { face: '♠', lit: ['♠'], nextBlock: 3 });
    const [ink, borrow, guard, attack, defend] = b.hand;
    ok(g.play(ink.id, 0));
    ok(g.resolveCombatChoice(attack.id));
    const old = new RunSaveCodec(g.content, false, undefined, 'before-matching-hand');
    const codec = new RunSaveCodec(g.content);
    const next = SurvivalGame.fromState(codec.decode(old.encode(g.exportState(), '2027-01-02')));
    const live = next.battle;
    assert.equal(next.suitPreview(live.hand.find(c => c.id === borrow.id)).cost, 2);
    ok(next.resolveCombatChoice(defend.id));
    assert.equal(next.suitPreview(live.hand.find(c => c.id === borrow.id)).cost, 1);
    assert.equal(live.suit.nextBlock, 3);
    ok(next.play(borrow.id));
    assert.equal(live.stamina, 1);
    const extra = next.suitPreview(live.hand.find(c => c.id === guard.id)).nextBlock;
    ok(next.play(guard.id));
    assert.equal(live.block, 6);
    assert.equal(live.stamina, 0);
    const saved = codec.decode(codec.encode(next.exportState(), '2027-01-02'));
    assert.equal(saved.battle.suit.nextBlock, 3 + extra);
});

test('pre-guard saves preserve awarded block and the previous suit but use new values on the next play', () => {
    const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
    const g = start(23);
    const kinds = ['suit_b3', 'suit_22_plus', 'suit_21'];
    kinds.forEach((kind, i) => g.cards[i].kind = kind);
    ok(g.startPreviewEncounter('s05'));
    const b = g.battle, pile = [...b.hand, ...b.draw];
    b.hand = kinds.map(k => pile.splice(pile.findIndex(c => c.kind === k), 1)[0]);
    b.draw = pile;
    Object.assign(b.suit, { face: '♠', lit: ['♠'] });
    ok(g.play(b.hand[0].id, 0));
    b.block = 13;
    const old = new RunSaveCodec(g.content, false, undefined, 'before-white-guards');
    const codec = new RunSaveCodec(g.content);
    const next = SurvivalGame.fromState(codec.decode(old.encode(g.exportState(), '2027-01-02')));
    const live = next.battle;
    assert.equal(live.block, 13);
    assert.deepEqual(live.suit.turn.colors, ['♠']);
    assert.equal(next.suitPreview(live.hand[0]).block, 14);
    assert.equal(next.suitPreview(live.hand[1]).block, 6);
    ok(next.play(live.hand[0].id));
    assert.equal(live.block, 27);
    const saved = codec.decode(codec.encode(next.exportState(), '2027-01-02'));
    assert.equal(saved.battle.block, 27);
});

test('48 keeps chips already earned in old saves and never re-grants the first wheel after loading', () => {
    const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
    const g = start(23);
    const kinds = ['suit_48_plus', 'suit_46', 'suit_46'];
    kinds.forEach((kind,i) => g.cards[i].kind = kind);
    ok(g.startPreviewEncounter('s05'));
    const b = g.battle, pile = [...b.hand, ...b.draw];
    b.hand = kinds.map(k => pile.splice(pile.findIndex(c => c.kind === k), 1)[0]);
    b.draw = pile;
    b.suit.lit = ['♠','♦','♣','♥'];
    b.suit.pot = 2;
    const old = new RunSaveCodec(g.content, false, undefined, 'before-flywheel');
    const codec = new RunSaveCodec(g.content);
    const restore = (game, from) => SurvivalGame.fromState(codec.decode(from.encode(game.exportState(), '2027-01-02')));
    const resumed = restore(g, old);
    assert.equal(resumed.suitPreview(resumed.battle.hand[0]).cost, 0);
    ok(resumed.play(resumed.battle.hand[0].id));
    ok(resumed.play(resumed.battle.hand[0].id));
    assert.equal(resumed.battle.hand.length, 3);
    assert.equal(resumed.battle.suit.pot, 2);
    resumed.battle.suit.lit = ['♠','♦','♣','♥'];
    for (const from of [old, codec]) {
        const next = restore(resumed, from);
        assert.equal(next.battle.suit.turn.rounds, 1);
        ok(next.play(next.battle.hand[0].id));
        assert.equal(next.battle.suit.turn.rounds, 2);
        assert.equal(next.battle.hand.length, 3);
        assert.equal(next.battle.suit.pot, 2);
    }
});

test('a pre-cap save keeps its chips and uses the new shield limit only on play', () => {
    const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
    const g = start();
    g.cards[0].kind = 'suit_23_plus';
    ok(g.startPreviewEncounter('s05'));
    const b = g.battle;
    const cards = [...b.hand, ...b.draw];
    const shield = cards.find(c => c.kind === 'suit_23_plus');
    b.hand = [shield];
    b.draw = cards.filter(c => c !== shield);
    b.suit.pot = 12;
    const previous = new RunSaveCodec(g.content, false, undefined, 'before-shield-cap');
    const saved = previous.encode(g.exportState(), '2027-01-01');
    const codec = new RunSaveCodec(g.content);
    const resumed = SurvivalGame.fromState(codec.decode(saved));
    assert.equal(resumed.battle.suit.pot, 12);
    ok(resumed.play(shield.id));
    assert.equal(resumed.battle.block, 19);
    assert.equal(resumed.battle.suit.pot, 6);
    assert.equal(codec.decode(codec.encode(resumed.exportState(), '2027-01-01')).battle.suit.pot, 6);
});

test('the four-suit expedition has ten neutral starters, two profession starters and 39 suited rewards', () => {
    const g = start();
    assert.equal(g.maxHealth, 64);
    assert.equal(g.cards.length, 12);
    assert.equal(g.discoveryPool.length, 74);
    assert.equal(new Set(g.cards.map((c) => c.id)).size, 12);
    assert.deepEqual(g.discoveryPool, SUIT_POOL);
    assert.equal(g.cards.filter((c) => suitCard(c.kind).suit === null).length, 10);
    const distribution = [[2, 4, 3], [2, 5, 1], [3, 6, 3], [3, 4, 3], [14, 15, 6]];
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

test('all legacy entrances now use the same stamina and preserve the die bonus', () => {
    for (const tier of ['emergency', 'low', 'standard', 'high']) {
        const values = [3, 3, 3];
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

test('a profit hit prepared in an older save does not grant six more chips when loading or settling', () => {
    const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
    const g = start(47);
    g.cards[0].kind = 'suit_53_plus';
    ok(g.startPreviewEncounter('s05'));
    const b = g.battle;
    const pile = [...b.hand, ...b.draw];
    const card = pile.find(c => c.kind === 'suit_53_plus');
    b.hand = [card];
    b.draw = pile.filter(c => c !== card);
    b.suit.pot = 4;
    ok(g.wager());
    ok(g.resolveCombatChoice('colors:♠'));
    ok(g.play(card.id));
    // Before the update the skill cost two and left no new balance behind.
    b.stamina = 1;
    b.suit.turn.paid = 2;
    b.suit.pot = 0;
    b.suit.rng.roll = 1;
    const old = new RunSaveCodec(g.content, false, undefined, 'before-profit-chips');
    const current = new RunSaveCodec(g.content);
    const resumed = SurvivalGame.fromState(current.decode(old.encode(g.exportState(), '2027-01-01')));
    assert.equal(resumed.battle.stamina, 1);
    assert.equal(resumed.battle.suit.pot, 0);
    const hp = resumed.battle.hp;
    ok(resumed.endTurn());
    assert.equal(resumed.battle.suit.pot, 16);
    assert.equal(resumed.battle.hp, hp - 12);
});

test('53 grants chips once across reload, a cancelled picker and the first stake without changing the die',()=>{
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
    assert.equal(next.battle.suit.pot,6);
    play(next,ids[4]);
    assert.equal(next.battle.suit.pot,8);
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
    assert.equal(active.ticket.entries[0].amount,8);
    assert.deepEqual(active.ticket.profitHits,['suit_53_plus']);
    assert.equal(active.ticket.rescues,1);
    assert.equal(active.ticket.riders.length,1);
    assert.equal(active.face,b.suit.face);
    assert.deepEqual(active.lit,b.suit.lit);
});

test('74 remembers a first win through a real save, then resets before the next natural draw', () => {
    const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
    const g = start(47);
    const codec = new RunSaveCodec(g.content);
    const restore = run => SurvivalGame.fromState(codec.decode(codec.encode(run.exportState(), '2027-01-01')));
    const names = ['suit_74_plus', 'suit_46', 'suit_46'];
    names.forEach((kind, i) => g.cards[i].kind = kind);
    ok(g.startPreviewEncounter('s05'));
    const b = g.battle, pile = [...b.hand, ...b.draw];
    b.hand = pile.filter(c => names.includes(c.kind));
    b.draw = pile.filter(c => !names.includes(c.kind));
    const play = (run, kind) => ok(run.play(run.battle.hand.find(c => c.kind === kind).id));
    const stake = run => {
        ok(run.wager());
        ok(run.resolveCombatChoice('colors:♠'));
        run.battle.suit.rng.roll = 1;
    };
    play(g, 'suit_74_plus');
    assert.equal(b.suit.pot, 4);
    stake(g);
    play(g, 'suit_46');
    assert.equal(b.stamina, 3);
    const resumed = restore(g);
    assert.equal(resumed.battle.suit.turn.wonWager, true);
    assert.equal(resumed.battle.suit.pot, 16);
    stake(resumed);
    play(resumed, 'suit_46');
    assert.equal(resumed.battle.stamina, 2);
    assert.equal(resumed.battle.suit.pot, 64);
    stake(resumed);
    const next = restore(resumed);
    ok(next.endTurn());
    assert.equal(next.battle.stamina, 5);
    assert.equal(next.battle.suit.pot, 256);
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
