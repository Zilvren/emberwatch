const { test } = require('node:test'),
    assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
const root = path.resolve(__dirname, '..'),
    load = require('./fixtures/archived-cards.cjs').createGameLoader();
const catalog = load(path.join(root, 'assets/game/core/content/CardCatalog.ts'));
const source = JSON.parse(
    fs.readFileSync(path.join(root, 'assets/resources/data/cards.json'), 'utf8')
);
catalog.installCatalog(source);
const { cardViewModel, cardReferenceViewModel } = load(
    path.join(root, 'assets/game/presentation/cards/CardViewModel.ts')
);
const { SurvivalGame } = load(path.join(root, 'assets/game/core/SurvivalGame.ts'));
const { GameSession } = load(path.join(root, 'assets/game/application/GameSession.ts'));
const { SaveRepository } = load(path.join(root, 'assets/game/infrastructure/SaveRepository.ts'));
const { ASHEN_LABYRINTH_SCENARIO } = load(path.join(root, 'assets/game/core/content/GameScenario.ts'));
const { enterEncounterPreview } = load(path.join(root, 'assets/game/presentation/dev/EncounterPreview.ts'));
test('authored card summaries and detailed descriptions are independent and retain their text', () => {
    const summary = '这是一段超过二十四个字符的卡面简述，直到最后一个字符都保留。';
    const def = {
        ...catalog.CARD.attack,
        summary,
        text: '这是一段用于验证较长卡牌说明的文字。完整内容不能因为卡面空间有限而丢失。'.repeat(4),
    };
    const vm = cardViewModel(def);
    assert.equal(vm.description, summary);
    assert.ok(vm.fullDescription.includes(def.text));
    assert.ok(!vm.fullDescription.includes(summary));
    assert.equal(cardViewModel({ ...def, summary: undefined }).description, def.text);
    assert.equal(vm.cost, String(def.cost));
    assert.equal(vm.weight, '');
});
test('a supply face keeps the complete name and description with its unit value and carried weight', () => {
    const item = { ...catalog.CARD.cash, role: 'supply', name: '门前守门人签发的封章补给证明',
        text: '补给证明的背面压着迷宫封章的印记，旁边还有前任持有者按下的一枚手印。', weight: 30, supplyValue: 999 };
    const preview = cardViewModel(item);
    assert.equal(preview.displayTitle, item.name);
    assert.equal(preview.description, item.text);
    assert.equal(preview.effect, '价值 999 物资点');
    assert.equal(preview.supplyWeight, 30);
    assert.equal(cardViewModel(item, catalog.CARD, '体力', { packedWeight: 1 }).supplyWeight, 1);
    assert.equal(cardViewModel(catalog.CARD.attack).supplyWeight, undefined);
});
test('reward rules keep the complete condition without repeating the base shield-spear effect', () => {
    const vm = cardViewModel(catalog.CARD.shield_spear_guard, catalog.CARD, '体力', { labyrinth: true });
    assert.equal(vm.description, '满蓄势时复制防御效果 3 次');
    assert.equal(vm.fullDescription, '造成 1 点伤害，获得 5 点格挡\n\n满蓄势时，复制本回合最近一次防御牌的完整效果3次。');
});
test('adding card summaries is compatible with an earlier catalog save', () => {
    const data = new Map();
    const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
    catalog.installCatalog({ ...source, cards: source.cards.map(({ summary, ...card }) => card) });
    try {
        const earlier = new GameSession(17, new SaveRepository(storage));
        assert.ok(earlier.execute({ type: 'start', tier: 'standard' }).ok);
        catalog.installCatalog(source);
        const resumed = new GameSession(17, new SaveRepository(storage));
        assert.ok(resumed.restored, resumed.startupMessage);
        assert.deepEqual(resumed.game.exportState(), earlier.game.exportState());
        assert.equal(resumed.view.content.cards.shield_spear_guard.summary, '满蓄势时复制防御效果 3 次');
    } finally {
        catalog.installCatalog(source);
    }
});
test('equipment presents generated card separately from its start timing', () => {
    const vm = cardViewModel(catalog.CARD.knife);
    assert.equal(vm.effect, '生成「' + catalog.CARD.slash.name + '」');
    assert.match(vm.description, /下回合/);
    assert.match(vm.fullDescription, /下回合/);
    assert.match(vm.fullDescription, /武器槽/);
});
test('temporary cards and art fallback retain the correct semantic display', () => {
    const vm = cardViewModel({ ...catalog.CARD.slash, art: 'unknown' });
    assert.equal(vm.weight, '本场临时');
    assert.equal(vm.temporary, true);
    assert.equal(vm.art, 'knife');
    assert.equal(vm.artIndex, 2);
});
test('formal workbook cards use stamina and keep noncombat or unconfigured costs distinct from zero', () => {
    const cards = JSON.parse(
        fs.readFileSync(path.join(root, 'assets/resources/ui/card-reference.json'), 'utf8')
    ).cards;
    const heavy = cardReferenceViewModel(cards.find((c) => c.id === 'heavy_hit'));
    assert.equal(heavy.effect, '造成 5 点伤害');
    assert.equal(heavy.cost, '1');
    assert.equal(heavy.costUnit, '体力');
    const rope = cardReferenceViewModel(cards.find((c) => c.id === 'rope'));
    assert.equal(rope.showCost, false);
    assert.equal(rope.cost, '—');
    assert.match(rope.fullDescription, /兑换物资点/);
    const battery = cardReferenceViewModel(cards.find((c) => c.id === 'battery'));
    assert.equal(battery.cost, '—');
    assert.ok(battery.keywords.includes('消耗品'));
    assert.match(battery.fullDescription, /待配置/);
    assert.equal(cardViewModel(catalog.CARD.attack).costUnit, '体力');
});
test('an active run and its saves keep a frozen content snapshot when the editor installs another catalog', () => {
    const data = new Map(),
        storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
    const saves = new SaveRepository(storage),
        session = new GameSession(17, saves),
        name = session.game.content.cards.lab_throw_stone.name;
    const changed = JSON.parse(JSON.stringify(source));
    changed.cards.find((c) => c.id === 'lab_throw_stone').name = '另一个配置中的投石';
    catalog.installCatalog(changed);
    try {
        assert.equal(session.game.content.cards.lab_throw_stone.name, name);
        assert.equal(Object.isFrozen(session.game.content.cards.lab_throw_stone.effect), true);
        session.execute({ type: 'start', tier: 'emergency' });
        assert.equal(session.saveStatus, '进度已保存');
        const continued = new GameSession(1, saves);
        assert.equal(continued.restored, true);
        assert.equal(continued.game.content.cards.lab_throw_stone.name, name);
        assert.equal(new GameSession(1, new SaveRepository(storage)).restored, false);
    } finally {
        catalog.installCatalog(source);
    }
});

test('conditional cards expose unmet/ready prerequisite states while normal cards remain none', () => {
    const nonConditional = ['lab_throw_stone', 'lab_guard_vitals', 'lab_blood_erosion', 'knife', 'sealed_battery'];
    for (const id of nonConditional) {
        assert.equal(catalog.hasCardCondition(catalog.CARD[id]), false, id);
        assert.equal(cardViewModel(catalog.CARD[id]).conditionState, 'none', id);
    }

    const conditional = [
        'follow_up', 'shield_push', 'shield_spear_charge', 'shield_spear_guard',
        'lab_crust', 'lab_relief', 'lab_opening', 'lab_steady', 'lab_return_shield',
        'lab_loop_box', 'lab_clip', 'fist_left_hook', 'fist_stance', 'fist_follow',
    ];
    for (const id of conditional) {
        assert.equal(catalog.hasCardCondition(catalog.CARD[id]), true, id);
        assert.equal(cardViewModel(catalog.CARD[id]).conditionState, 'unmet', id);
        assert.equal(cardViewModel(catalog.CARD[id], catalog.CARD, '体力', { conditionState: 'ready' }).conditionState, 'ready', id);
    }
});

test('in-battle cardConditionState tracks live attack, block, rage, calm, and fist prerequisites', () => {
    const data = new Map();
    const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
    const session = new GameSession(17, new SaveRepository(storage), ASHEN_LABYRINTH_SCENARIO);
    enterEncounterPreview(session);
    const game = session.game;
    const battle = game.battle;
    assert.ok(battle, 'battle started');

    const cardOf = (kind, temporary = false) => ({ id: `test_${kind}_${temporary ? 't' : 'n'}`, kind, temporary });

    // Normal cards always report 'none'
    assert.equal(game.cardConditionState(cardOf('lab_throw_stone')), 'none');
    assert.equal(game.cardConditionState(cardOf('lab_guard_vitals')), 'none');

    // follow_up (after-attack) & shield_push (behind-cover)
    battle.attackedThisTurn = false;
    battle.block = 0;
    assert.equal(game.cardConditionState(cardOf('follow_up')), 'unmet');
    assert.equal(game.cardConditionState(cardOf('shield_push')), 'unmet');
    battle.attackedThisTurn = true;
    battle.block = 4;
    assert.equal(game.cardConditionState(cardOf('follow_up')), 'ready');
    assert.equal(game.cardConditionState(cardOf('shield_push')), 'ready');

    // shield_spear_charge & shield_spear_guard (rage >= 5 + two-handed weapon + lastDefenseCardKind)
    assert.equal(game.cardConditionState(cardOf('shield_spear_charge')), 'unmet');
    assert.equal(game.cardConditionState(cardOf('shield_spear_guard')), 'unmet');
    battle.weapons = [cardOf('shield_spear')];
    battle.rage = 5;
    delete battle.lastDefenseCardKind;
    assert.equal(game.cardConditionState(cardOf('shield_spear_charge')), 'ready');
    assert.equal(game.cardConditionState(cardOf('shield_spear_guard')), 'unmet');
    battle.lastDefenseCardKind = 'lab_guard_vitals';
    assert.equal(game.cardConditionState(cardOf('shield_spear_guard')), 'ready');

    // Ashen Labyrinth calm & pile prerequisites
    battle.calm = { persistent: 1, temporary: 0, deferred: false, calibrated: false, discounted: false, retained: null, reducedDraw: 0 };
    battle.discard = [];
    battle.hand = [cardOf('lab_clip')];
    assert.equal(game.cardConditionState(cardOf('lab_crust')), 'unmet');
    assert.equal(game.cardConditionState(cardOf('lab_relief')), 'unmet');
    assert.equal(game.cardConditionState(cardOf('lab_opening')), 'unmet');
    assert.equal(game.cardConditionState(cardOf('lab_steady')), 'unmet');
    assert.equal(game.cardConditionState(cardOf('lab_return_shield')), 'unmet');
    assert.equal(game.cardConditionState(cardOf('lab_loop_box')), 'unmet');
    assert.equal(game.cardConditionState(cardOf('lab_clip')), 'unmet');

    battle.calm.temporary = 1;
    battle.discard = [cardOf('lab_throw_stone')];
    battle.hand = [cardOf('lab_clip'), cardOf('lab_throw_stone')];
    assert.equal(game.cardConditionState(cardOf('lab_crust')), 'ready');
    assert.equal(game.cardConditionState(cardOf('lab_relief')), 'ready');
    assert.equal(game.cardConditionState(cardOf('lab_loop_box')), 'ready');
    assert.equal(game.cardConditionState(cardOf('lab_clip')), 'ready');

    battle.calm.deferred = true;
    assert.equal(game.cardConditionState(cardOf('lab_relief')), 'unmet');
    assert.equal(game.cardConditionState(cardOf('lab_opening')), 'ready');
    assert.equal(game.cardConditionState(cardOf('lab_steady')), 'ready');
    assert.equal(game.cardConditionState(cardOf('lab_return_shield')), 'ready');

    // Fist move combo discovery + finisher completion + support after-finisher
    battle.fist = { moves: [], unlockedHere: [], damageBonus: 0, blockBonus: 0, counters: [], recoveredStamina: false };
    assert.equal(game.cardConditionState(cardOf('fist_left_hook', false)), 'unmet');
    assert.equal(game.cardConditionState(cardOf('fist_left_hook', true)), 'unmet');
    assert.equal(game.cardConditionState(cardOf('fist_follow', false)), 'unmet');

    battle.fist.lastPlayed = { kind: 'fist_right_hook', temporary: false };
    battle.fist.moves = ['right-hook', 'uppercut'];
    assert.equal(game.cardConditionState(cardOf('fist_left_hook', false)), 'ready');
    assert.equal(game.cardConditionState(cardOf('fist_left_hook', true)), 'ready');

    battle.fist.lastPlayed = { kind: 'fist_one_two_temp', temporary: true };
    assert.equal(game.cardConditionState(cardOf('fist_follow', false)), 'ready');
});

test('Scheme 2 hover tooltip stack always includes full-text main box and splits derivatives and keywords cleanly', () => {
    // Simple starter cards produce ONLY the single full-text main box (no noisy basic keyword box)
    const stone = cardViewModel(catalog.CARD.lab_throw_stone);
    assert.equal(stone.tooltips.length, 1);
    assert.equal(stone.tooltips[0].kind, 'detail');
    assert.equal(stone.tooltips[0].title, '投石');
    assert.equal(stone.tooltips[0].meta, '1 体力 · 攻击');
    assert.equal(stone.tooltips[0].body, '造成 3 点伤害');

    const guard = cardViewModel(catalog.CARD.lab_guard_vitals);
    assert.equal(guard.tooltips.length, 1);
    assert.equal(guard.tooltips[0].title, '护住要害');

    // Blood erosion produces 2 split boxes: main full rule (including additional clause!) + keyword glossary
    const erosion = cardViewModel(catalog.CARD.lab_blood_erosion);
    assert.equal(erosion.tooltips.length, 2);
    assert.equal(erosion.tooltips[0].kind, 'detail');
    assert.equal(erosion.tooltips[0].meta, '2 体力 · 攻击');
    assert.equal(erosion.tooltips[0].body, '造成 2 点伤害，施加 2 蚀血');
    assert.equal(erosion.tooltips[1].kind, 'keyword');
    assert.equal(erosion.tooltips[1].title, '蚀血');

    // Weapons produce main full rule + derivative card preview boxes + weapon keyword (capped at 4)
    const knife = cardViewModel(catalog.CARD.knife);
    assert.equal(knife.tooltips[0].kind, 'detail');
    assert.ok(knife.tooltips.some((t) => t.kind === 'generated' && t.title === '衍生牌 · 挥砍'));
    assert.ok(knife.tooltips.some((t) => t.kind === 'keyword' && t.title === '武器'));

    const spear = cardViewModel(catalog.CARD.shield_spear);
    assert.equal(spear.tooltips.length, 4);
    assert.equal(spear.tooltips[0].kind, 'detail');
    assert.deepEqual(
        spear.tooltips.slice(1).map((t) => t.title),
        ['衍生牌 · 挥砍', '衍生牌 · 棍击', '衍生牌 · 刺击']
    );

    // Conditional cards surface live unmet vs ready status on the main box
    const unmet = cardViewModel(catalog.CARD.shield_spear_guard, catalog.CARD, '体力', {
        labyrinth: true,
        conditionState: 'unmet',
    });
    const ready = cardViewModel(catalog.CARD.shield_spear_guard, catalog.CARD, '体力', {
        labyrinth: true,
        conditionState: 'ready',
    });
    assert.equal(unmet.tooltips[0].status, '前置条件：未触发');
    assert.equal(unmet.tooltips[0].statusTone, 'unmet');
    assert.equal(ready.tooltips[0].status, '前置条件：已就绪');
    assert.equal(ready.tooltips[0].statusTone, 'ready');
});
