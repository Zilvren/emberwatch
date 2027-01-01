const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('./fixtures/archived-cards.cjs').createGameLoader();
const from = file => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
const source = require('./fixtures/archived-cards.cjs').archivedCatalog();
const { installCatalog, validateCatalog } = from('core/content/CardCatalog');
const { createGameContent } = from('core/content/ContentRegistry');
const { ASHEN_LABYRINTH_SCENARIO } = from('core/content/GameScenario');
const { generateAshenLabyrinthMap } = from('core/content/ExpeditionMap');
const { Random } = from('core/Random');
const { RuleFeedback } = from('core/systems/RuleContext');
const { RewardRules } = from('core/systems/RewardRules');
const { GameSession } = from('application/GameSession');
const { SaveRepository } = from('infrastructure/SaveRepository');
const { cardViewModel } = from('presentation/cards/CardViewModel');

const content = createGameContent(validateCatalog(source));

test('card faces resolve authored grades, legacy defaults and starter or generated cards', () => {
    const rarity = kind => cardViewModel(content.cards[kind], content.cards, '体力', {
        labyrinth: true,
        labyrinthCatalog: content.catalog.labyrinth,
    }).rarity;
    assert.equal(rarity('ration_voucher'), 'scarce');
    assert.equal(rarity('sealed_battery'), 'rare');
    assert.equal(rarity('shield_spear'), 'rare');
    assert.equal(rarity('knife'), 'common');
    assert.equal(rarity('lab_step'), undefined);
    assert.equal(rarity('fist_uppercut_temp'), undefined);
    const invalid = structuredClone(source);
    invalid.cards.find(card => card.id === 'slash').rarity = 'scarce';
    assert.throws(() => validateCatalog(invalid), /稀有度/);
});

function rolls(layer, sample, set = content, pool = set.catalog.labyrinth.discoveryPool) {
    const state = {
        discoveryPool: pool,
        pathIndex: 0,
        visited: [],
        supplies: 0,
        expeditionMap: { points: ['fallenShelves', 'serviceDuct', 'lightCut'].map(id => ({ id, layer })) },
    };
    const random = new Random(1);
    random.next = () => sample;
    const rules = new RewardRules(state, new RuleFeedback(state), set, random, {
        depth: () => Math.min(1, layer / from('core/content/ExpeditionMap').ASHEN_MAP_LAST_LAYER),
        finish: () => {},
    });
    return { state, rules };
}

test('battle offers take one gold roll and make room for an unlocked finisher', () => {
    const scarce = cards => cards.filter(kind => content.cards[kind].rarity === 'scarce');
    const early = rolls(1, .04), late = rolls(16, .04);
    for (const { state, rules } of [early, late]) {
        rules.collectBattleRewards('lightCut', 0, 3, []);
        assert.equal(state.rewards.nextCards.length, 1);
        assert.equal(content.cards[state.rewards.nextCards[0]].role, 'supply');
        assert.equal(state.rewards.cards.length, 3);
        assert.equal(new Set(state.rewards.cards).size, 3);
        assert.ok(state.rewards.cards.every(kind => content.cards[kind].fist?.type !== 'finisher'));
    }
    assert.equal(scarce(early.state.rewards.cards).length, 0);
    assert.equal(scarce(late.state.rewards.cards).length, 1);
    late.rules.collectBattleRewards('lightCut', 1, 3, ['fist_straight_four']);
    assert.equal(late.state.rewards.guaranteedFinisher, 'fist_straight_four');
    assert.equal(late.state.rewards.cards.length, 3);
    assert.equal(scarce(late.state.rewards.cards).length, 1);

    const smallScarcePool = rolls(16, .04, content, ['evade', 'knife', 'dragon_slayer']);
    smallScarcePool.rules.collectBattleRewards('lightCut', 0, 3, []);
    assert.deepEqual(scarce(smallScarcePool.state.rewards.cards), ['dragon_slayer']);
    const withoutScarce = rolls(16, .04, content, ['evade', 'knife']);
    withoutScarce.rules.collectBattleRewards('lightCut', 0, 3, []);
    assert.deepEqual(withoutScarce.state.rewards.cards.sort(), ['evade', 'knife']);
});

test('supply offers use their own grades and sample only within the selected grade', () => {
    const draft = structuredClone(source);
    draft.cards.find(card => card.id === 'salvage_rope').rewardWeight = .01;
    draft.cards.find(card => card.id === 'supply_1').rewardWeight = 100;
    const set = createGameContent(validateCatalog(draft));
    const early = rolls(1, .04, set), late = rolls(16, .04, set);
    early.rules.collectFieldSupplies('serviceDuct');
    late.rules.collectFieldSupplies('serviceDuct');
    assert.deepEqual(early.state.rewards.cards, ['supply_1']);
    assert.deepEqual(late.state.rewards.cards, early.state.rewards.cards);
    const scarce = rolls(16, .999, set);
    scarce.rules.collectFieldSupplies('serviceDuct');
    assert.deepEqual(scarce.state.rewards.cards, ['ration_voucher']);
    assert.equal(late.state.supplies, 0);
});

test('changing rarity and same-grade weights preserves an already displayed offer on reload', () => {
    installCatalog(source);
    const data = new Map();
    const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
    const session = new GameSession(71, new SaveRepository(storage));
    // This saved encounter and card roll belong to the historical authored route.
    assert.ok(session.execute({ type: 'start', tier: 'standard' }).ok);
    session.game.extractionMap = null;
    session.game.expeditionMap = generateAshenLabyrinthMap(71, 1, ASHEN_LABYRINTH_SCENARIO.nodes);
    for (const command of [
        { type: 'enter-node', id: 'threshold' },
    ]) {
        const result = session.execute(command);
        assert.ok(result.ok, result.message);
    }
    const pending = session.game.exportState();
    const offered = pending.rewards.cards[0];
    assert.equal(session.view.content.cards[offered].role, 'supply');
    const rarity = session.view.content.cards[offered].rarity === 'rare' ? 'scarce' : 'rare';
    const draft = structuredClone(source);
    Object.assign(draft.cards.find(card => card.id === offered), { rarity, rewardWeight: 2.5 });
    installCatalog(draft);
    const resumed = new GameSession(1, new SaveRepository(storage));
    assert.ok(resumed.restored, resumed.startupMessage);
    assert.deepEqual(resumed.game.exportState(), pending);
    assert.equal(resumed.view.content.cards[offered].rarity, rarity);
    assert.equal(resumed.view.content.cards[offered].rewardWeight, 2.5);
});
