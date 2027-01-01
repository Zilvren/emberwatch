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
const warriorDeck = { suit_b1: 5, suit_b2: 4, lab_blood_erosion: 1 };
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
    const restored = SurvivalGame.fromState(new RunSaveCodec(content).decode(save), content);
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
    assert.deepEqual(w.startingRelics.map(r => r.id), ['arsenal_heart']);
    assert.deepEqual(
        m.startingRelics.map((r) => r.id),
        ['four_suit_die']
    );
    assert.equal(w.content.catalog.recipes.length, 13);
    assert.deepEqual(m.content.catalog.recipes, []);
    assert.equal(w.discoveryPool.length, 57);
    assert.deepEqual(w.content.supplyPool, m.content.supplyPool);
    for (const g of [m, w]) {
        const other = g === m ? w : m;
        const before = g.exportState();
        assert.equal(g.start('standard', undefined, other.profession).ok, false);
        assert.equal(g.profession, before.profession);
        assert.deepEqual(g.cards, before.cards);
        ok(g.enterNode(discovery));
        ok(g.openScavengePack());
        while (g.rewards && !g.rewards.cardTaken) {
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
        ok(g.finishRewards());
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
        w.cards.filter((c) => isSharedCard({ id: c.kind })).map((c) => c.kind),
        expected({ suit_b1: 5, suit_b2: 4 })
    );
    assert.deepEqual(
        expected(shared),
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
    withExtra.labyrinth.warriorSharedStarter = true;
    withExtra.labyrinth.warriorExtras = { knife: 1 };
    const custom = createGameContent(withExtra);
    assert.deepEqual(
        start('warrior', custom).cards.map((c) => c.kind),
        [...expected({ suit_b1: 5, suit_b2: 4 }), 'knife']
    );
    assert.deepEqual(
        start('magician', custom).cards.map((c) => c.kind),
        expected(SUIT_STARTER)
    );
});

test('shared effects apply to both professions while the warrior chooses its own quantities', () => {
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
    const common = structuredClone(require('../assets/resources/data/cards.json'));
    common.labyrinth.warriorSharedStarter = true;
    common.labyrinth.warriorExtras = {};
    registry.installGameContent(
        common,
        require('../assets/resources/data/enemies.json')
    );
    const Run = local(path.join(__dirname, '../assets/game/core/SurvivalGame.ts')).SurvivalGame;
    for (const profession of ['warrior', 'magician']) {
        const g = new Run(17);
        ok(g.start('standard', undefined, profession));
        assert.equal(g.cards.filter((c) => c.kind === 'suit_b1').length, profession === 'warrior' ? 5 : 4);
        assert.equal(g.cards.filter((c) => c.kind === 'suit_b2').length, profession === 'warrior' ? 4 : 6);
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

test('an invalid loadout leaves the active profile alone, and a later expedition may change it', () => {
    const g = new SurvivalGame(17);
    assert.equal(g.start('standard', undefined, '__proto__').ok, false);
    g.supplies = 0;
    assert.equal(g.start('standard', 'survey_map', 'warrior').ok, false);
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

test('a nine-card warrior battle resumes with its dealt cards without registering them in the new pool', () => {
    const { archivedCatalog } = require('./fixtures/archived-cards.cjs');
    const { validateCatalog } = game('core/content/CardCatalog');
    const previous = createGameContent(validateCatalog(archivedCatalog()));
    const g = start('warrior', previous);
    assert.equal(g.cards.length, 9);
    ok(g.startPreviewEncounter('s02'));
    g.battle.warrior.armor = 2;
    const state = g.exportState();
    const saved = new RunSaveCodec(previous).encode(state, '2026-12-27');
    const decoded = new RunSaveCodec(catalog).decode(saved);
    assert.deepEqual(decoded, state);
    const resumed = SurvivalGame.fromState(decoded, catalog);
    assert.equal(resumed.content.cards.lab_throw_stone.effect.amount, 5);
    assert.equal(catalog.cards.lab_throw_stone, undefined);
    assert.deepEqual(resumed.discoveryPool, labyrinth.discoveryPool);
    ok(resumed.endTurn());
    reopen(resumed);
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
    g.cards[1].kind = 'suit_b1';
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
    const draft = structuredClone(catalog.catalog);
    draft.cards.push(require('./fixtures/retired-chapter-cards.json').find((c) => c.id === 'lab_probe'));
    const content = createGameContent(draft);
    const g = start('warrior', content);
    for (const c of g.cards) c.kind = 'lab_probe';
    ok(g.startPreviewEncounter('s01'));
    ok(g.play(g.battle.hand[0].id));
    ok(g.endTurn());
    ok(g.play(g.battle.hand[0].id));
    assert.equal(g.battle.calm.deferred, 'scheduled');
    const hp = g.health,
        round = g.battle.encounter.round;
    ok(g.endTurn());
    const extra = reopen(g, content);
    assert.equal(extra.health, hp);
    assert.equal(extra.battle.encounter.round, round);
    assert.equal(extra.battle.calm.deferred, 'extra-turn');
    ok(extra.endTurn());
    assert.equal(reopen(extra, content).battle.encounter.round, round + 1);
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

// Keep the live hand and its card origins intact when arranging individual rule examples.
function warriorEncounter(...kinds) {
    const g = start();
    kinds.forEach((kind, index) => (g.cards[index].kind = kind));
    ok(g.startPreviewEncounter('s02'));
    const b = g.battle;
    b.hand.push(...b.draw.splice(0));
    return g;
}
function playKind(g, kind) {
    const card = g.battle.hand.find((c) => c.kind === kind);
    assert.ok(card, kind);
    ok(g.play(card.id));
}

test('the 75 warrior designs partition into starters, drops, unlocked finishers and crafted results', () => {
    const w = start(),
        m = start('magician');
    const finishers = cards.filter((c) => c.fist?.type === 'finisher').map((c) => c.id);
    const crafted = cards.filter((c) => c.synthesisOnly && c.role === 'normal').map((c) => c.id);
    const designs = new Set([
        ...Object.keys(warriorDeck),
        ...w.discoveryPool,
        ...finishers,
        ...crafted,
    ]);
    assert.deepEqual([finishers.length, crafted.length, designs.size], [7, 8, 75]);
    const formal = cards.filter((c) => c.role !== 'supply' && c.role !== 'temporary');
    assert.deepEqual(new Set([...Object.keys(shared), ...formal.map((c) => c.id)]), designs);
    assert.deepEqual(
        new Set(cards.filter((c) => c.role === 'temporary').map((c) => c.id)),
        new Set(formal.flatMap((c) => c.effect.generatedCards ?? []))
    );
    for (const id of designs) {
        assert.equal(w.content.cards[id].profession, shared[id] ? 'shared' : 'warrior', id);
        assert.equal(m.content.catalog.cards.some((c) => c.id === id), !!shared[id], id);
        assert.ok(!m.discoveryPool.includes(id), id);
        const view = cardViewModel(w.content.cards[id], w.content.cards, undefined, {
            profession: 'warrior',
        });
        assert.equal(view.template, 'standard');
        assert.doesNotMatch(view.fullDescription, /undefined|NaN|\{\w+\}/, id);
    }
    assert.equal(cardViewModel(w.content.cards.bastion, w.content.cards).art, 'test');
    assert.ok(!m.synthesis.craft('forge_bastion', false).ok);
});

test('arsenal heart grants health on each weapon acquisition, not equip, and expires with the trip', () => {
    const g = start();
    const base = g.maxHealth;
    assert.equal(g.weaponHealth, 0);
    g.health -= 9;
    for (const kind of ['knife', 'knife', 'regroup']) g.inventoryRules.addDiscovery(kind);
    assert.deepEqual([g.maxHealth, g.health], [base + 4, base - 5]);
    const restored = reopen(g);
    assert.deepEqual([restored.maxHealth, restored.health], [base + 4, base - 5]);
    ok(restored.startPreviewEncounter('s02'));
    restored.battle.hand.push(...restored.battle.draw.splice(0));
    playKind(restored, 'knife');
    assert.equal(restored.weaponHealth, 4);
    restored.fail('归营');
    ok(restored.retry());
    assert.equal(restored.maxHealth, base);
    assert.equal(restored.weaponHealth, 0);
});

test('crafting during a fight consumes the expedition materials, preserves the dealt cards and can be undone', () => {
    const { payableRecipes } = game('core/content/RecipeCatalog');
    const g = warriorEncounter(
        'metal_guard',
        'regroup',
        'urgent_guard',
        'layered_guard',
        'quiet_guard'
    );
    const before = structuredClone(g.cards),
        hand = structuredClone(g.battle.hand);
    const variants = () =>
        payableRecipes(g.content.catalog.recipes, g.cards, g.content.cards, warriorDeck);
    const recipe = variants().find(
        (r) =>
            r.id.startsWith('forge_shield/') &&
            r.id.includes('regroup') &&
            r.id.includes('urgent_guard')
    );
    assert.ok(recipe && variants().every((r) => !r.id.includes('suit_b2')));
    const base = g.maxHealth;
    ok(g.synthesis.craft(recipe.id, false));
    assert.deepEqual([g.health, g.maxHealth], [base + 2, base + 2]);
    assert.deepEqual(reopen(g).battle.hand, hand);
    assert.equal(g.cards.at(-1).kind, 'garrison_shield');
    ok(g.synthesis.undo(false));
    assert.deepEqual([g.health, g.maxHealth], [base, base]);
    assert.deepEqual(g.cards, before);
    ok(g.synthesis.craft(recipe.id, false));
    const second = variants().find(
        (r) => r.id.startsWith('forge_bastion/') && r.id.includes('layered_guard')
    );
    ok(g.synthesis.craft(second.id, false));
    assert.deepEqual([g.health, g.maxHealth], [base + 4, base + 4]);
    assert.equal(reopen(g).cards.at(-1).kind, 'bastion');
});

test('armor waits until the next turn and a charged bastion boosts two cards across turns', () => {
    let g = warriorEncounter('bastion', 'layered_guard', 'layered_guard', 'urgent_guard');
    playKind(g, 'bastion');
    assert.deepEqual(
        [g.battle.warrior.armor, g.battle.warrior.pendingArmor, g.battle.block],
        [0, 4, 0]
    );
    ok(g.endTurn());
    assert.deepEqual(
        [g.battle.warrior.armor, g.battle.block, g.battle.hand[0].kind],
        [4, 4, 'cover']
    );
    g.battle.hand.push(...g.battle.draw.splice(0));
    g.battle.stamina = 5;
    playKind(g, 'layered_guard');
    playKind(g, 'layered_guard');
    assert.equal(g.battle.warrior.charges, 2);
    playKind(g, 'urgent_guard');
    assert.equal(g.battle.block, 38);
    g = reopen(g);
    ok(g.endTurn());
    assert.equal(g.battle.warrior.charges, 1);
    playKind(g, 'cover');
    assert.deepEqual([g.battle.block, g.battle.rage, g.battle.warrior.charges], [10, 0, 0]);
});

test('royal wrath applies erosion before the first strike, bypasses armor and snapshots growth', () => {
    let g = warriorEncounter('ruined_king', 'weapon_echo');
    g.battle.stamina = 4;
    playKind(g, 'ruined_king');
    playKind(g, 'weapon_echo');
    ok(g.endTurn());
    g = reopen(g);
    const copies = g.battle.hand.filter((c) => c.kind === 'royal_wrath');
    assert.deepEqual(
        copies.map((c) => g.cardCost(c.kind, c.id)),
        [1, 0]
    );
    const b = g.battle;
    b.armor = 8;
    // Cross the 7% rounding threshold between strikes, independently of the enemy's starting HP.
    b.hp = 45;
    const hp = b.hp;
    const { handFaceOptions } = game('presentation/cards/SuitCardContext');
    const preview = handFaceOptions(g, copies[0], 0);
    assert.deepEqual([preview.damage, preview.bloodErosionDamage], [11, 7]);
    ok(g.play(copies[0].id));
    assert.deepEqual([hp - b.hp, b.armor, b.bloodErosionTurns], [7, 4, 1]);
    ok(g.play(copies[1].id));
    assert.deepEqual([hp - b.hp, b.armor, b.warrior.wrathBonus], [13, 0, 2]);
    ok(g.endTurn());
    assert.equal(g.battle.hand[0].damageBonus, 2);
});

test('a paid finale doubles dragon strength, while the automatic replay costs nothing and has no finale', () => {
    const g = warriorEncounter('dragon_slayer', 'lone_blade');
    g.battle.stamina = 5;
    playKind(g, 'dragon_slayer');
    playKind(g, 'lone_blade');
    ok(g.endTurn());
    const b = g.battle,
        hp = b.hp;
    b.stamina = 1;
    const slash = b.hand.find((c) => c.kind === 'slash_dragon');
    assert.equal(g.attackDamage(slash.kind, 0, slash.id), 28);
    ok(g.play(slash.id));
    assert.equal(hp - b.hp, 28);
    const restored = reopen(g);
    ok(restored.endTurn());
    assert.equal(hp - restored.battle.hp, 52);
});

test('a replay that kills the second enemy leaves no dead actor in the autosave', () => {
    const g = start();
    g.cards[0].kind = 'lone_blade';
    g.cards[1].kind = 'bloody_sweep';
    ok(g.startPreviewEncounter('s04', 's05'));
    const b = g.battle;
    b.hand.push(...b.draw.splice(0));
    b.companions[0].hp = 6;
    playKind(g, 'lone_blade');
    playKind(g, 'bloody_sweep');
    assert.equal(b.companions[0].hp, 2);
    const direct = reopen(g);
    ok(direct.endTurn());
    ok(g.endTurn(0, 1));
    assert.equal(b.companions[0].hp, 0);
    assert.equal(b.pendingEnemy, undefined);
    assert.equal(b.turn, 2);
    assert.deepEqual(reopen(g).battle, direct.battle);
    assert.equal(g.health, direct.health);
});

test('momentum starts on the following play and refunds once even on a free weapon', () => {
    const g = warriorEncounter('momentum', 'momentum', 'quick_arm', 'sleeve_needle');
    const b = g.battle;
    b.stamina = 3;
    playKind(g, 'momentum');
    assert.equal(b.stamina, 2);
    playKind(g, 'momentum');
    assert.equal(b.stamina, 2);
    playKind(g, 'quick_arm');
    assert.equal(b.stamina, 1);
    playKind(g, 'sleeve_needle');
    assert.equal(b.stamina, 2);
    assert.equal(reopen(g).battle.warrior.freeWeapons, 0);
});

test('two bound gloves remember different moves and grant a total of four strength until replacement', () => {
    const g = start();
    ['linked_glove', 'linked_glove', 'fist_left_hook', 'fist_parry', 'metal_guard'].forEach(
        (kind, i) => (g.cards[i].kind = kind)
    );
    ok(g.synthesis.craft('bind_fist_left_hook', false));
    ok(g.synthesis.craft('bind_fist_parry', false));
    ok(g.startPreviewEncounter('s02'));
    g.battle.hand.push(...g.battle.draw.splice(0));
    const guard = g.battle.hand.findIndex((c) => c.kind === 'metal_guard');
    g.battle.draw.push(...g.battle.hand.splice(guard, 1));
    playKind(g, 'linked_gauntlet');
    assert.equal(g.strength, 1);
    playKind(g, 'linked_gauntlet');
    assert.equal(g.strength, 4);
    const next = reopen(g);
    ok(next.endTurn());
    assert.deepEqual(
        next.battle.hand
            .filter((c) => c.temporary)
            .map((c) => c.kind)
            .sort(),
        ['fist_left_hook_temp', 'fist_parry_temp']
    );
    playKind(next, 'metal_guard');
    ok(next.resolveCombatChoice(next.battle.cardChoice.ids[0]));
    assert.equal(next.strength, 1);
});

test('surprise targets only newly drawn instances and a copied attack is playable after saving', () => {
    let g = warriorEncounter('surprise', 'rehearsal');
    const b = g.battle;
    b.draw = b.hand
        .filter((c) => c.kind === 'suit_b1' || c.kind === 'suit_b2')
        .sort((a, b) => b.kind.localeCompare(a.kind));
    b.hand = b.hand.filter((c) => !b.draw.includes(c));
    const offered = b.draw.slice(0, 3).map((c) => c.id);
    playKind(g, 'surprise');
    assert.deepEqual(b.cardChoice.ids, offered);
    g = reopen(g);
    ok(g.resolveCombatChoice(offered[0]));
    const free = g.battle.hand.find((c) => c.id === offered[0]);
    assert.equal(g.cardCost(free.kind, free.id), 0);
    const stamina = g.battle.stamina;
    playKind(g, 'rehearsal');
    ok(g.resolveCombatChoice(null));
    assert.equal(g.battle.stamina, stamina);
    playKind(g, 'rehearsal');
    ok(g.resolveCombatChoice(g.battle.cardChoice.ids[0]));
    g = reopen(g);
    const copy = g.battle.hand.find((c) => c.temporary);
    ok(g.play(copy.id));
    assert.equal(g.battle.warrior.temporaryPlays, 1);
});

test('a slash kill improves future copies across fights, while each tier keeps its own growth ceiling', () => {
    let g = warriorEncounter('knife', 'knife', 'sharpened_knife');
    for (const [edge, weapon, expected] of [
        [0, 'knife', 2],
        [2, 'knife', 4],
        [4, 'knife', 6],
        [6, 'knife', 6],
        [6, 'sharpened_knife', 8],
    ]) {
        g.battle.stamina = 5;
        playKind(g, weapon);
        playKind(g, 'knife');
        ok(g.endTurn());
        const [slash, other] = g.battle.hand;
        assert.equal(slash.damageBonus ?? 0, edge);
        const original = other.damageBonus ?? 0;
        g.battle.hp = 1;
        ok(g.play(slash.id));
        assert.equal(g.edgeBonus, expected);
        assert.equal(other.damageBonus ?? 0, original);
        while (g.rewards) ok(g.discover(null));
        g = reopen(g);
        assert.equal(g.edgeBonus, expected);
        ok(g.startPreviewEncounter('s02'));
        g.battle.hand.push(...g.battle.draw.splice(0));
    }
    g.fail('归营');
    ok(g.retry());
    ok(g.start('emergency', undefined, 'warrior'));
    assert.equal(g.edgeBonus ?? 0, 0);
});

test('each block gain triggers shock, generation three makes the attack free', () => {
    const g = warriorEncounter(
        'shock',
        'improvise_guard',
        'field_works',
        'field_works',
        'rehearsal',
        'arsenal_strike'
    );
    const b = g.battle;
    b.stamina = 7;
    b.draw.push(
        b.hand.splice(
            b.hand.findIndex((c) => c.kind === 'arsenal_strike'),
            1
        )[0]
    );
    const hp = b.hp;
    for (const id of ['shock', 'improvise_guard', 'field_works', 'field_works', 'rehearsal'])
        playKind(g, id);
    assert.equal(b.warrior.generated, 2);
    assert.equal(b.block, 10);
    assert.equal(hp - b.hp, 12);
    ok(g.resolveCombatChoice(b.cardChoice.ids[0]));
    assert.deepEqual([b.warrior.generated, b.block, hp - b.hp], [3, 12, 15]);
    const copy = b.hand.find((c) => c.kind === 'arsenal_strike');
    assert.ok(copy.temporary);
    assert.equal(g.cardCost(copy.kind, copy.id), 0);
    assert.equal(b.stamina, 0);
    ok(g.play(copy.id));
    assert.equal(hp - b.hp, 35);
});

test('a guaranteed opening discovery and a chain upgrade count only newly created cards', () => {
    let g = warriorEncounter(
        'opening_form',
        'chain_force',
        'fist_left_hook',
        'fist_straight',
        'fist_right_hook'
    );
    g.battle.stamina = 5;
    playKind(g, 'opening_form');
    playKind(g, 'chain_force');
    playKind(g, 'fist_left_hook');
    assert.equal(g.battle.cardChoice.mode, 'fist-discovery');
    ok(g.resolveCombatChoice(g.battle.cardChoice.ids[0]));
    playKind(g, 'fist_straight');
    ok(g.resolveCombatChoice(null));
    assert.equal(g.battle.warrior.generated, 2);
    playKind(g, 'fist_right_hook');
    ok(g.resolveCombatChoice(null));
    g = reopen(g);
    assert.equal(g.battle.warrior.generated, 3);
    assert.deepEqual(g.fistUnlocks, ['fist_one_two', 'fist_straight_three']);
    for (const id of g.fistUnlocks) {
        const token = g.battle.hand.find((c) => c.kind === id + '_temp');
        assert.equal(g.cardCost(token.kind, token.id), 0);
        assert.equal(g.content.cards[id].cost, 1);
    }
});

test('a fully charged sweep adds block once and applies erosion to both living enemies', () => {
    const g = start();
    ['garrison_shield', 'bloody_sweep'].forEach((kind, index) => (g.cards[index].kind = kind));
    ok(g.startPreviewEncounter('s04', 's05'));
    const b = g.battle;
    b.hand.push(...b.draw.splice(0));
    playKind(g, 'garrison_shield');
    b.block = 10;
    b.rage = 5;
    b.warrior.charges = 1;
    const other = b.companions[0],
        hp = b.hp,
        otherHp = other.hp;
    playKind(g, 'bloody_sweep');
    assert.deepEqual([hp - b.hp, otherHp - other.hp], [14, 4]);
    assert.deepEqual([b.bloodErosionTurns, other.bloodErosionTurns, b.rage], [1, 1, 0]);
});
