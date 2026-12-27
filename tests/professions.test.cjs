const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const game = (name) => load(path.join(__dirname, '../assets/game', name + '.ts'));
const { SurvivalGame } = game('core/SurvivalGame');
const { GameSession } = game('application/GameSession');
const { FourSuitSaves } = game('infrastructure/FourSuitSaves');
const { RunSaveCodec } = game('infrastructure/RunSaveCodec');
const { createGameContent, fourSuitContent } = game('core/content/ContentRegistry');
const { SUIT_POOL, SUIT_STARTER, suitCard } = game('core/content/SuitCards');
const { SUIT_ENEMIES } = game('core/content/SuitEnemies');
const { cardProfession, cardTemplate, templateLayout, isSharedCard } = game(
    'core/content/Professions'
);
const { cardViewModel } = game('presentation/cards/CardViewModel');
const { campfireActions } = game('core/queries/CampfireActions');
const { labyrinth, cards } = require('../assets/resources/data/cards.json');
const theme = require('../assets/config/presentation/theme.json');
const catalog = createGameContent();
const shared = Object.fromEntries(
    Object.entries(SUIT_STARTER).filter(([id]) => isSharedCard({ id }))
);
const warriorDeck = { ...shared, ...labyrinth.warriorExtras };
const ok = (result) => assert.ok(result.ok, result.message);
const expected = (deck) => Object.entries(deck).flatMap(([kind, n]) => Array(n).fill(kind));
function start(profession = 'warrior', content = catalog, seed = 17) {
    const g = new SurvivalGame(seed, undefined, content);
    ok(g.start('standard', undefined, profession));
    return g;
}
function reopen(g, content = catalog) {
    const state = g.exportState();
    const save = new RunSaveCodec(content).encode(state, '2026-12-26');
    const restored = SurvivalGame.fromState(new RunSaveCodec(catalog).decode(save), content);
    assert.deepEqual(restored.exportState(), state);
    return restored;
}

test('both professions share a campaign and map but choose separate decks, rewards and relics', () => {
    const { seed, discovery, battle } = require('../tools/qa/plateau-opening.cjs');
    const w = start('warrior', catalog, seed),
        m = start('magician', catalog, seed);
    assert.equal(w.scenario.id, m.scenario.id);
    assert.equal(w.scenario.version, m.scenario.version);
    assert.deepEqual(w.extractionMap, m.extractionMap);
    assert.equal(w.supplies, m.supplies);
    assert.deepEqual(
        w.cards.map((c) => c.kind),
        expected(warriorDeck)
    );
    assert.deepEqual(
        m.cards.map((c) => c.kind),
        expected(SUIT_STARTER)
    );
    assert.deepEqual(w.discoveryPool, labyrinth.discoveryPool);
    assert.deepEqual(m.discoveryPool, SUIT_POOL);
    assert.deepEqual(w.startingRelics, []);
    assert.deepEqual(
        m.startingRelics.map((r) => r.id),
        ['four_suit_die']
    );
    assert.deepEqual(w.content.catalog.recipes, []);
    assert.deepEqual(w.content.supplyPool, m.content.supplyPool);
    for (const g of [m, w]) {
        const other = g === m ? w : m;
        const before = g.exportState();
        assert.equal(g.start('standard', undefined, other.profession).ok, false);
        assert.equal(g.profession, before.profession);
        assert.deepEqual(g.cards, before.cards);
        ok(g.enterNode(discovery));
        while (g.rewards) {
            const pool = g.rewards.cards;
            assert.ok(pool.length);
            for (const id of pool)
                assert.ok(
                    g.content.cards[id].role === 'supply' || g.discoveryPool.includes(id),
                    id
                );
            assert.equal(g.discover(other.discoveryPool[0]).ok, false);
            ok(g.discover(pool[0]));
        }
        ok(g.enterNode(battle));
        const next = reopen(g);
        assert.equal(!!next.battle.suit, g === m);
        assert.ok(
            next.battle.hand.every(
                (c) => isSharedCard({ id: c.kind }) || !!suitCard(c.kind) === (g === m)
            )
        );
    }
});

test('B1 and B2 are the exact same objects, including their upgrades, but render with different templates', () => {
    const m = start('magician'),
        w = start('warrior');
    assert.deepEqual(Object.keys(shared), ['suit_b1', 'suit_b2']);
    assert.deepEqual(
        w.cards.map((c) => c.kind),
        m.cards.filter((c) => isSharedCard({ id: c.kind })).map((c) => c.kind)
    );
    for (const id of ['suit_b1', 'suit_b2', 'suit_b1_plus', 'suit_b2_plus']) {
        const original = m.content.catalog.cards.find((c) => c.id === id);
        assert.equal(
            w.content.catalog.cards.find((c) => c.id === id),
            original
        );
        assert.equal(original, w.content.cards[id]);
        assert.equal(cardProfession(original), 'shared');
        const model = (profession) =>
            cardViewModel(original, w.content.cards, '体力', { profession });
        const die = model('magician'),
            standard = model('warrior');
        assert.equal(die.template, 'die');
        assert.equal(standard.template, 'standard');
        assert.equal(die.effect, standard.effect);
        assert.equal(die.title, standard.title);
        assert.equal(die.cost, standard.cost);
        assert.ok(die.suitMark);
        assert.equal(standard.suitMark, undefined);
        assert.doesNotMatch(standard.fullDescription, /花色|骰|当令/);
    }
    const withExtra = structuredClone(catalog.catalog);
    withExtra.labyrinth.warriorExtras = { knife: 1 };
    const custom = createGameContent(withExtra);
    assert.deepEqual(
        start('warrior', custom).cards.map((c) => c.kind),
        [...expected(shared), 'knife']
    );
    assert.deepEqual(
        start('magician', custom).cards.map((c) => c.kind),
        expected(SUIT_STARTER)
    );
});

test('one edited source changes the deck, actual damage and block for both professions', () => {
    const file = path.resolve(__dirname, '../assets/config/gameplay/four-suit-cards.json');
    const edited = structuredClone(require(file));
    const strike = edited.find((c) => c.code === 'B1'),
        guard = edited.find((c) => c.code === 'B2');
    strike.damage[0] = 8;
    guard.block[0] = 7;
    strike.starter = 4;
    guard.starter = 6;
    const local = require('../tools/load-ts.cjs').createLoader(new Map([[file, edited]]));
    const registry = local(path.join(__dirname, '../assets/game/core/content/ContentRegistry.ts'));
    registry.installGameContent(
        require('../assets/resources/data/cards.json'),
        require('../assets/resources/data/enemies.json')
    );
    const Run = local(path.join(__dirname, '../assets/game/core/SurvivalGame.ts')).SurvivalGame;
    for (const profession of ['warrior', 'magician']) {
        const g = new Run(17);
        ok(g.start('standard', undefined, profession));
        assert.equal(g.cards.filter((c) => c.kind === 'suit_b1').length, 4);
        assert.equal(g.cards.filter((c) => c.kind === 'suit_b2').length, 6);
        ok(g.startPreviewEncounter('s02'));
        const hp = g.battle.hp;
        const fromHand = (kind) => g.battle.hand.find((c) => c.kind === kind);
        ok(g.play(fromHand('suit_b1').id));
        assert.equal(hp - g.battle.hp, 8);
        ok(g.play(fromHand('suit_b2').id));
        assert.equal(g.battle.block, 7);
    }
});

test('no cross-profession card, combat state or reward can be imported, older v5 runs remain magician', () => {
    const w = start(),
        m = start('magician');
    const legacy = m.exportState();
    delete legacy.profession;
    assert.equal(SurvivalGame.fromState(legacy).profession, 'magician');
    for (const [g, foreign] of [
        [w, m],
        [m, w],
    ]) {
        const altered = (edit) => {
            const raw = g.exportState();
            edit(raw);
            assert.throws(() => SurvivalGame.fromState(raw));
        };
        altered((s) => (s.profession = 'unknown'));
        altered((s) => (s.profession = foreign.profession));
        altered((s) => (s.cards[0].kind = foreign.discoveryPool[0]));
        altered((s) => (s.discoveryPool[0] = foreign.discoveryPool[0]));
        ok(g.startPreviewEncounter('s01'));
        altered((s) => (s.battle.hand[0].kind = foreign.discoveryPool[0]));
    }
    const state = w.exportState();
    state.battle.suit = m.exportState().battle.suit;
    assert.throws(() => SurvivalGame.fromState(state));
});

test('an invalid or unaffordable selection leaves the active profile alone, and a later expedition may change it', () => {
    const g = new SurvivalGame(17);
    assert.equal(g.start('standard', undefined, '__proto__').ok, false);
    g.supplies = 0;
    assert.equal(g.start('standard', undefined, 'warrior').ok, false);
    assert.equal(g.profession, 'magician');
    assert.deepEqual(g.content.rewardPool, SUIT_POOL);
    ok(g.start('emergency', undefined, 'warrior'));
    const independent = reopen(g, g.content);
    g.fail('归营');
    ok(g.retry());
    assert.equal(g.profession, 'warrior');
    ok(g.start('emergency', undefined, 'magician'));
    assert.deepEqual(
        g.cards.map((c) => c.kind),
        expected(SUIT_STARTER)
    );
    assert.deepEqual(independent.content.rewardPool, labyrinth.discoveryPool);
    assert.deepEqual(
        independent.cards.map((c) => c.kind),
        expected(warriorDeck)
    );
    const w = start('warrior', fourSuitContent(catalog, { suit_b1: 2 }));
    assert.deepEqual(
        w.cards.map((c) => c.kind),
        expected(warriorDeck)
    );
});

test('the same autosave slot restores warrior between enemies, keeping turn order and all card identities', () => {
    const data = new Map();
    const storage = {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    };
    const make = () => new GameSession(17, new FourSuitSaves(storage));
    const session = make();
    ok(session.execute({ type: 'start', profession: 'warrior' }));
    const resume = make();
    assert.ok(resume.restored, resume.startupMessage);
    assert.equal(resume.view.profession, 'warrior');
    assert.deepEqual(resume.view.discoveryPool, labyrinth.discoveryPool);
    const g = resume.game;
    ok(g.startPreviewEncounter('s04', 's05'));
    const direct = reopen(g);
    ok(direct.endTurn());
    ok(g.endTurn(0, 1));
    const paused = reopen(g);
    assert.equal(paused.battle.pendingEnemy, 1);
    ok(paused.endTurn(1, 1));
    assert.deepEqual(paused.battle, direct.battle);
    assert.equal(paused.health, direct.health);
});

test('card views use the owning profession including generated and upgraded cards, with shared supplies', () => {
    let warriors = 0,
        supplies = 0;
    for (const card of cards) {
        const supply = card.role === 'supply';
        if (supply) supplies++;
        else warriors++;
        assert.equal(cardProfession(card), card.profession);
        const view = cardViewModel(catalog.cards[card.id], catalog.cards);
        const die = !supply && card.profession !== 'warrior';
        assert.equal(view.template, supply ? 'supply' : die ? 'die' : 'standard', card.id);
        assert.equal(!!view.suitMark, die, card.id);
        if (die) assert.equal(view.suitMark.original, card.suit ?? null);
        assert.equal(cardTemplate(card), view.template);
    }
    assert.ok(supplies && warriors);
    for (const d of Object.values(catalog.cards).filter((c) => suitCard(c.id))) {
        const view = cardViewModel(d, catalog.cards);
        assert.equal(view.template, d.profession === 'warrior' ? 'standard' : 'die', d.id);
        assert.equal(!!view.suitMark, d.profession !== 'warrior', d.id);
    }
    assert.notEqual(templateLayout('die'), templateLayout('standard'));
    assert.ok(theme[templateLayout('standard')].dividerY);
});

test('warrior weapons create standard temporary cards and only eligible cards appear for upgrade', () => {
    const g = start();
    g.cards[0].kind = 'knife';
    ok(g.startPreviewEncounter('s01'));
    if (!g.battle.hand.some((c) => c.kind === 'knife')) ok(g.endTurn());
    const knife = g.battle.hand.find((c) => c.kind === 'knife');
    ok(g.play(knife.id));
    ok(g.endTurn());
    const restored = reopen(g);
    const generated = restored.battle.hand.find((c) => c.temporary);
    assert.equal(generated.kind, 'slash');
    assert.equal(cardTemplate(restored.content.cards[generated.kind]), 'standard');
    const deck = restored.cards.filter((c) => c.kind === 'suit_b1');
    const weapon = restored.cards.find((c) => c.kind === 'knife');
    assert.ok(weapon && deck.length);
    assert.deepEqual(campfireActions([weapon, ...deck], 0), { deck, restOnly: false });
    assert.deepEqual(campfireActions([weapon], 0), { deck: [], restOnly: true });
    assert.deepEqual(campfireActions([weapon], 1), { deck: [], restOnly: false });
});

test('warrior extra turns preserve the enemy intent across a save without forging an enemy action', () => {
    const g = start();
    for (const c of g.cards) c.kind = 'lab_probe';
    ok(g.startPreviewEncounter('s01'));
    ok(g.play(g.battle.hand[0].id));
    ok(g.endTurn());
    ok(g.play(g.battle.hand[0].id));
    assert.equal(g.battle.calm.deferred, 'scheduled');
    const hp = g.health,
        round = g.battle.encounter.round;
    ok(g.endTurn());
    const extra = reopen(g);
    assert.equal(extra.health, hp);
    assert.equal(extra.battle.encounter.round, round);
    assert.equal(extra.battle.calm.deferred, 'extra-turn');
    ok(extra.endTurn());
    assert.equal(reopen(extra).battle.encounter.round, round + 1);
});

test('every current opponent can act and resume against the warrior without suit state', () => {
    for (const id of Object.keys(SUIT_ENEMIES)) {
        const g = start();
        ok(g.startPreviewEncounter(id));
        const card = g.battle.hand.find((c) => c.kind === 'suit_b1' && !g.cardBlocked(c));
        if (card) ok(g.play(card.id));
        ok(g.endTurn());
        const resumed = reopen(g);
        assert.equal(resumed.battle.suit, undefined, id);
        assert.equal(resumed.battle.turn, 2, id);
        assert.equal(resumed.battle.encounter.round, 2, id);
    }
});
