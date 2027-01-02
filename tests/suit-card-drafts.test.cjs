const { test } = require('node:test');
const assert = require('node:assert/strict');
const file = require.resolve('../assets/config/gameplay/four-suit-cards.json');

test('58 and 66 update only former stock descriptions in saved drafts and imports', () => {
    const { upgradeSuitDraft, upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file) };
    const find = (data, code) => data['four-suit-cards'].find(c => c.code === code);
    for (const migrate of [upgradeSuitDraft, upgradeWording]) {
        const draft = structuredClone(current);
        const trick = find(draft, '58'), wash = find(draft, '66');
        trick.text = '选择1种花色，\n将{dye}张手牌染成该花色。\n当令：抽{draw}张牌。\n消耗';
        trick.upText = '选择1种花色，\n将{dye}张手牌都染成该花色。\n当令：抽{draw}张牌。\n消耗';
        wash.text = '每回合发完牌后，随机将\n{dye}张与骰面花色不同的手牌\n染成骰面花色。无花色的牌\n也能被选中。';
        trick.draw = 2;
        wash.dye = [1, 4];
        wash.upText = '手写的升级文案';
        migrate(draft, current);
        assert.deepEqual(trick, { ...find(current, '58'), draw: 2 });
        assert.deepEqual(wash, { ...find(current, '66'), dye: [1,4], upText: '手写的升级文案' });
        trick.text = '自定义选色说明';
        const copy = structuredClone(draft);
        migrate(draft, current);
        assert.deepEqual(draft, copy);
    }
});

test('matching-hand drafts upgrade former stock values and preserve authored costs, draw counts and wording', () => {
    const { upgradeSuitDraft, upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file) };
    const find = (data, code) => data['four-suit-cards'].find(c => c.code === code);
    for (const migrate of [upgradeSuitDraft, upgradeWording]) {
        const draft = structuredClone(current);
        const wall = find(draft, '26'), borrow = find(draft, '45');
        Object.assign(wall, { cost: 2, block: [10,14] });
        delete borrow.matchThreshold;
        delete borrow.matchDiscount;
        borrow.energy = 1;
        borrow.text = '抽{draw}张牌。\n抽完后，若至少有3张手牌\n与骰面同色，回复{energy}点体力。';
        migrate(draft, current);
        assert.deepEqual(wall, find(current, '26'));
        assert.deepEqual(borrow, find(current, '45'));
        Object.assign(wall, { cost: [2,1], block: [11,15], next: [3,4] });
        Object.assign(borrow, { draw: [2,3], energy: [1,2], upText: '作者的升级说明' });
        delete borrow.matchThreshold;
        delete borrow.matchDiscount;
        migrate(draft, current);
        assert.deepEqual(wall, { ...find(current, '26'), cost: [2,1], block: [11,15], next: [3,4] });
        assert.deepEqual(borrow, { ...find(current, '45'), draw: [2,3], matchDiscount: [1,2], upText: '作者的升级说明' });
        wall.cost = 2;
        wall.block = [10,14];
        borrow.matchThreshold = 3;
        const edited = structuredClone(draft);
        migrate(draft, current);
        assert.deepEqual(draft, edited);
    }
});

test('13 and 50 adopt forward and first-skill copy on draft reload without losing authored values', () => {
    const { upgradeSuitDraft, upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file) };
    const find = (data, code) => data['four-suit-cards'].find(c => c.code === code);
    const oldBeat = '打出当令牌时，若它和本回合\n上一张当令牌花色不同，\n生命最低的敌人受到{damage}点伤害。\n满轮时所有敌人受到{boost}点伤害。';
    const oldChase = '每主动打出1张当令牌，\n生命最低的敌人受到{damage}点伤害。\n若打出的是技能牌，抽{draw}张牌。';
    for (const migrate of [upgradeSuitDraft, upgradeWording]) {
        const draft = structuredClone(current);
        const beat = find(draft, '13'), chase = find(draft, '50');
        Object.assign(beat, { cost: 2, damage: [3,5], boost: [5,8], text: oldBeat });
        chase.text = oldChase;
        migrate(draft, current);
        assert.deepEqual(beat, find(current, '13'));
        assert.deepEqual(chase, find(current, '50'));
        Object.assign(beat, { cost: 1, damage: [3,7], boost: 10, text: oldBeat, upText: '自定义满轮提示' });
        Object.assign(chase, { draw: 2, text: '自定义追击提示', upText: oldChase });
        migrate(draft, current);
        assert.deepEqual(beat, { ...find(current, '13'), cost: 1, damage: [3,7], boost: 10, upText: '自定义满轮提示' });
        assert.deepEqual(chase, { ...find(current, '50'), draw: 2, text: '自定义追击提示', upText: find(current, '50').text });
        Object.assign(beat, { cost: 2, damage: [3,5], boost: [5,8] });
        const edited = structuredClone(draft);
        migrate(draft, current);
        assert.deepEqual(draft, edited);
    }
});

test('16 and 17 migrate only the old finisher defaults on recovery and import', () => {
    const { upgradeSuitDraft, upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file) };
    const find = (data, code) => data['four-suit-cards'].find(c => c.code === code);
    for (const migrate of [upgradeSuitDraft, upgradeWording]) {
        const draft = structuredClone(current);
        const a = find(draft, '16'), b = find(draft, '17');
        delete a.onSuitPlaysPerHit;
        a.hits = 2;
        a.text = '造成{damage}点伤害{hits}次。\n本场战斗已主动打出的\n每张当令牌让你额外攻击1次。';
        b.damage = [6, 8];
        migrate(draft, current);
        assert.deepEqual(a, find(current, '16'));
        assert.deepEqual(b, find(current, '17'));
        delete a.onSuitPlaysPerHit;
        a.hits = [4, 5];
        a.upText = '作者自己的升级说明';
        b.damage = [7, 10];
        migrate(draft, current);
        assert.deepEqual(a, { ...find(current, '16'), hits: [4, 5], upText: '作者自己的升级说明' });
        assert.deepEqual(b.damage, [7, 10]);
        a.onSuitPlaysPerHit = [3, 4];
        a.hits = 2;
        b.damage = [6, 8];
        const edited = structuredClone(draft);
        migrate(draft, current);
        assert.deepEqual(draft, edited);
    }
});

test('old 守本 and 止损保险 drafts adopt the loss rules without overwriting author edits', () => {
    const { upgradeChipCards } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file) };
    const draft = structuredClone(current);
    const find = (code, data = draft) => data['four-suit-cards'].find(c => c.code === code);
    const guard = find('20'), policy = find('27');
    delete guard.lossStep;
    delete guard.lossLimit;
    delete policy.lossStep;
    guard.chips = [3, 4];
    guard.text = '获得{block}点格挡。\n若本回合受到攻击且未因此\n失去生命，敌人行动结束时\n获得{chips}枚筹码。';
    guard.block = [6, 9];
    policy.text = '开奖时每输1枚筹码，\n获得{block}点格挡。';
    policy.upText = '作者自定的升级描述';
    upgradeChipCards(draft, current);
    assert.deepEqual(guard, { ...find('20', current), block: [6, 9] });
    assert.deepEqual(policy, { ...find('27', current), upText: '作者自定的升级描述' });
    guard.lossLimit = [12, 18];
    policy.lossStep = 6;
    policy.text = policy.upText = '每累计消耗{lossStep}枚亏损筹码，\n获得{block}点格挡。';
    upgradeChipCards(draft, current);
    assert.equal(policy.lossStep, 6);
    assert.equal(policy.text, find('27', current).text);
    assert.equal(policy.upText, policy.text);
    policy.text = '自定义保险说明';
    const edited = structuredClone(draft);
    upgradeChipCards(draft, current);
    assert.deepEqual(draft, edited);
});

test('pre-exchange drafts keep authored values and atlas assignments when gaining 03 cap, 73 and 74', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file), 'card-atlases': require('../assets/config/catalogs/card-atlases.json') };
    const draft = structuredClone(current);
    draft['four-suit-cards'].splice(-2);
    const shot = draft['four-suit-cards'].find(c => c.code === '03');
    delete shot.cashLimit;
    shot.boost = [2, 3];
    shot.text = '造成{damage}点伤害。\n兑现全部筹码。\n每兑现1枚，伤害增加{boost}点。';
    shot.upText = '保留我的升级描述';
    const sheets = draft['card-atlases'].paintings.sheets;
    sheets.splice(-2);
    sheets[0].codes.reverse();
    upgradeWording(draft, current);
    assert.deepEqual(shot, { ...current['four-suit-cards'].find(c => c.code === '03'),
        boost: [2, 3], upText: '保留我的升级描述' });
    assert.deepEqual(draft['four-suit-cards'].slice(-2), current['four-suit-cards'].slice(-2));
    assert.deepEqual(sheets.slice(-2).map(s => s.codes), [['73'], ['74']]);
    assert.equal(sheets[0].codes[0], 'B4');
    const once = structuredClone(draft);
    upgradeWording(draft, current);
    assert.deepEqual(draft, once);
});

test('an exchange-era draft adds 74 while preserving an edit on 73', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file), 'card-atlases': require('../assets/config/catalogs/card-atlases.json') };
    const draft = structuredClone(current);
    draft['four-suit-cards'].pop();
    draft['four-suit-cards'].at(-1).cashLimit = 6;
    draft['card-atlases'].paintings.sheets.pop();
    upgradeWording(draft, current);
    assert.equal(draft['four-suit-cards'].at(-2).cashLimit, 6);
    assert.deepEqual(draft['four-suit-cards'].at(-1), current['four-suit-cards'].at(-1));
    assert.deepEqual(draft['card-atlases'], current['card-atlases']);
});

test('former dye gates in workshop exports follow the printed on-suit rules without replacing authored fields', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file), texts: require('../assets/config/text/texts.json') };
    const draft = structuredClone(current);
    const at = (code, data = draft) => data['four-suit-cards'].find(row => row.code === code);
    Object.assign(at('12'), { name: '染色齐射', text: "对所有敌人造成{damage}点伤害。\n本回合你主动打出的牌中，\n每有1张已染色且当令，\n伤害增加{boost}点。" });
    Object.assign(at('16'), { name: '染色绝杀', text: "造成{damage}点伤害{hits}次。\n本场战斗你主动打出的牌中，\n每有1张已染色且当令，\n额外攻击1次。" });
    Object.assign(at('21'), { name: '定盘盾', text: "获得{block}点格挡。\n若这张牌已染色，\n额外获得{boost}点格挡。" });
    Object.assign(at('31'), { name: '染色固守', text: "每主动打出1张\n已染色且当令的牌，\n获得{block}点格挡。" });
    Object.assign(at('50'), { name: '染色追击', text: "每主动打出1张\n已染色且当令的牌，\n生命最低的敌人受到{damage}点伤害。\n若打出的是技能牌，抽{draw}张牌。" });
    at('21').upText = '自定义升级说明';
    at('31').ruleFontSize = 10.5;
    at('50').name = '自定义追击';
    at('50').draw = 2;
    draft.texts.groups.SuitCombat.dye = '把牌染成与原来不同的花色，才算已染色。染回原色或回合结束时，染色消失。';
    draft.texts.groups.PopupPresenter.fourSuitHelp = draft.texts.groups.PopupPresenter.fourSuitHelp
        .replace('染色可改变牌的花色，持续到回合结束。', '只有花色变了才算已染色，持续到回合结束。');
    upgradeWording(draft, current);
    for (const code of ['12', '16', '21', '31', '50']) {
        assert.equal(at(code).text, at(code, current).text);
        if (code !== '50') assert.equal(at(code).name, at(code, current).name);
    }
    assert.equal(at('50').name, '自定义追击');
    assert.equal(at('50').draw, 2);
    assert.equal(at('21').upText, '自定义升级说明');
    assert.equal(at('31').ruleFontSize, 10.5);
    assert.equal(draft.texts.groups.SuitCombat.dye, current.texts.groups.SuitCombat.dye);
    assert.equal(draft.texts.groups.PopupPresenter.fourSuitHelp, current.texts.groups.PopupPresenter.fourSuitHelp);
    const once = structuredClone(draft);
    upgradeWording(draft, current);
    assert.deepEqual(draft, once);
});

test('only stock suit names and descriptions migrate on import, leaving custom prints and the compass intact', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = {
        'four-suit-cards': require(file), texts: require('../assets/config/text/texts.json'),
        'camp-presentation': require('../assets/config/presentation/camp-presentation.json'),
        'starting-relics': require('../assets/config/gameplay/starting-relics.json'),
    };
    const draft = structuredClone(current);
    draft['camp-presentation'].magician.relicSummary = "每回合掷骰定花色。\n同花色的牌可触发当令效果。";
    draft['starting-relics'].fourSuit.four_suit_die.effect = '保留自定义骰子说明';
    const get = (code, data = draft) => data['four-suit-cards'].find(c => c.code === code);
    Object.assign(get('31'), { name: '同色固守', text: "每当你主动打出1张\n已染色的当令牌，\n获得{block}点格挡。", block: [13, 22], ruleFontSize: 10.5 });
    Object.assign(get('45'), { name: '我改过的名字', text: "抽{draw}张牌。\n若抽牌后至少有3张手牌\n和骰面同花色，回复{energy}点体力。", upText: '自定义升级。' });
    Object.assign(get('12'), { name: '纯色齐射', text: '自定义正文。', upText: "对所有敌人造成{damage}点伤害。\n本回合每主动打出过1张\n已染色的当令牌，\n伤害增加{boost}点。" });
    get('B4').name = '自选拨骰';
    get('54').text = "本回合，每打出1张当令牌，\n骰子随机前进1次。\n消耗";
    const keywords = draft.texts.groups.SuitCombat;
    delete keywords.sameSuit;
    delete keywords.openingCompass;
    keywords.onSuit = '作者自己的当令说明。';
    keywords.dye = '染色会临时改变牌的花色。染回原来的花色，或本回合结束时，染色就消失。';
    upgradeWording(draft, current);
    assert.deepEqual(get('31'), { ...get('31', current), block: [13, 22], ruleFontSize: 10.5 });
    assert.deepEqual(get('45'), { ...get('45', current), name: '我改过的名字', upText: '自定义升级。' });
    assert.deepEqual(get('12'), { ...get('12', current), text: '自定义正文。', upText: get('12', current).text });
    assert.equal(get('B4').name, '自选拨骰');
    assert.equal(draft['camp-presentation'].magician.relicSummary, current['camp-presentation'].magician.relicSummary);
    assert.equal(draft['starting-relics'].fourSuit.four_suit_die.effect, '保留自定义骰子说明');
    assert.equal(get('54').text, get('54', current).text);
    assert.deepEqual(draft.texts.groups.SuitCombat, { ...current.texts.groups.SuitCombat, onSuit: keywords.onSuit });
    const after = structuredClone(draft);
    upgradeWording(draft, current);
    assert.deepEqual(draft, after);
});

test('48 removes the retired chip stat in imports and recovered drafts without resetting author changes', () => {
    const { upgradeWording, upgradeSuitDraft } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file) };
    const find = data => data['four-suit-cards'].find(c => c.code === '48');
    for (const migrate of [upgradeWording, upgradeSuitDraft]) {
        const draft = structuredClone(current);
        const row = find(draft);
        Object.assign(row, { cost: 1, draw: [1,2], chips: 2, text: '每次满轮时，\n额外抽{draw}张牌，获得{chips}枚筹码。' });
        migrate(draft, current);
        assert.deepEqual(row, find(current));
        Object.assign(row, { chips: 3, name: '自定义飞轮', cost: [2,1], draw: [3,4], upText: '保留升级说明' });
        migrate(draft, current);
        assert.deepEqual(row, { ...find(current), name: '自定义飞轮', cost: [2,1], draw: [3,4], upText: '保留升级说明' });
        row.cost = 1;
        row.draw = [1,2];
        const saved = structuredClone(row);
        migrate(draft, current);
        assert.deepEqual(row, saved);
    }
});

test('build card drafts use current parameters without replacing unrelated edits', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file) };
    const draft = structuredClone(current);
    const get = (code, data = draft) => data['four-suit-cards'].find(row => row.code === code);
    delete get('40').block;
    Object.assign(get('40'), { draw: 2, dye: [1, 2], text: '抽{draw}张，再选{dye}张。', ruleFontSize: 10.5 });
    delete get('46').block;
    Object.assign(get('46'), { draw: 1, boost: [0, 1], text: '抽{draw}张牌。', upText: '再抽{boost}张。' });
    Object.assign(get('48'), { name: '自定义飞轮', draw: [2, 3], text: '满轮时抽{draw}张牌。' });
    get('49').cost = [2, 1];
    upgradeWording(draft, current);
    assert.deepEqual(get('40'), { ...get('40', current), ruleFontSize: 10.5 });
    assert.deepEqual(get('46'), get('46', current));
    assert.deepEqual(get('48'), { ...get('48', current), name: '自定义飞轮', draw: [2, 3] });
    assert.deepEqual(get('49'), get('49', current));
    assert.notEqual(get('46').block, get('46', current).block);
    get('49').cost = [2, 1];
    get('40').text = '抽牌并染色。';
    const saved = structuredClone(draft);
    upgradeWording(draft, current);
    assert.deepEqual(draft, saved);
    get('49').cost = [3, 1];
    upgradeWording(draft, current);
    assert.deepEqual(get('49').cost, [3, 1]);
});

test('11 migrates the former per-turn wording on draft recovery without overwriting custom copy or stats', () => {
    const { upgradeChipCards } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file) };
    const draft = structuredClone(current);
    const card = draft['four-suit-cards'].find(c => c.code === '11');
    delete card.lostChipsPerDamage;
    card.text = '造成{damage}点伤害。\n本回合每输1枚筹码，\n伤害增加1点。';
    card.upText = '造成{damage}点伤害。\n每输1枚筹码，伤害增加1点。\n同名牌共享，跨回合保留。\n主动打出后清零。';
    const printed = current['four-suit-cards'].find(c => c.code === '11');
    upgradeChipCards(draft, current);
    assert.equal(card.text, printed.text);
    assert.equal(card.upText, printed.text);
    assert.equal(card.lostChipsPerDamage, 2);
    card.text = '造成{damage}点伤害。\n每输1枚筹码，伤害增加1点。\n打出后重置。';
    card.lostChipsPerDamage = [3, 2];
    card.upText = '自定义升级文案';
    card.damage = [10, 17];
    upgradeChipCards(draft, current);
    assert.deepEqual(card, { ...printed, lostChipsPerDamage: [3, 2], upText: '自定义升级文案', damage: [10, 17] });
    card.text = '造成{damage}点伤害。\n每输{lostChipsPerDamage}枚筹码，伤害增加1点。\n打出后重置。';
    upgradeChipCards(draft, current);
    assert.deepEqual(card, { ...printed, lostChipsPerDamage: [3, 2], upText: '自定义升级文案', damage: [10, 17] });
});

test('old workshop drafts keep edited stats and use current wording for retired 05, 11 and 54 conditions', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file), texts: require('../assets/config/text/texts.json') };
    const draft = structuredClone(current);
    const find = (data, code) => data['four-suit-cards'].find(c => c.code === code);
    Object.assign(find(draft, '05'), { text: '【当令】本回合需要其他花色的当令牌。', boost: [23, 29] });
    Object.assign(find(draft, '11'), { text: '兑现筹码，每枚增加{boost}点。', boost: 2, name: '测试反扑' });
    Object.assign(find(draft, '54'), { text: '先满轮，抽{draw}张。', draw: 1, cost: [3, 0] });
    Object.assign(find(draft, '01'), { text: '用{stake}枚押注', stake: 2 });
    Object.assign(find(draft, '60'), { text: '用{stake}枚押注', stake: 4 });
    find(draft, '59').text = '获得{chips}枚，可用任意数量下注。';
    draft.texts.groups.SuitCombat = { gamble: '自定义入局说明' };
    upgradeWording(draft, current);
    for (const id of ['01', '05', '11', '54', '59', '60']) assert.equal(find(draft, id).text, find(current, id).text);
    assert.ok(!('stake' in find(draft, '01')) && !('stake' in find(draft, '60')));
    assert.deepEqual(find(draft, '05').boost, [23, 29]);
    assert.equal(find(draft, '11').name, '测试反扑');
    assert.deepEqual(find(draft, '54').cost, [3, 0]);
    assert.ok(!('boost' in find(draft, '11')) && !('draw' in find(draft, '54')));
    assert.equal(draft.texts.groups.SuitCombat.gamble, undefined);
    assert.equal(draft.texts.groups.SuitCombat.advance, current.texts.groups.SuitCombat.advance);
    const copy = structuredClone(draft);
    upgradeWording(draft, current);
    assert.deepEqual(draft, copy);
});

test('workshop copies retire ordinary card wagers, preserving chip income and the hand size', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = {
        'four-suit-cards': require(file),
        texts: require('../assets/config/text/texts.json'),
        theme: require('../assets/config/presentation/theme.json'),
        'suit-expedition': require('../assets/config/gameplay/suit-expedition.json'),
    };
    const draft = structuredClone(current);
    const find = (data, code) => data['four-suit-cards'].find(row => row.code === code);
    delete draft.theme.card.suitHandSize;
    delete draft.theme.card.suitHandStep;
    delete draft.texts.groups.SuitCombat.manualWager;
    delete draft['suit-expedition'].wagerSingleOdds;
    delete draft['suit-expedition'].wagerDualOdds;
    draft.texts.groups.SuitCombat.betAll = '全部押上';
    draft.texts.groups.SuitCombat.skipBet = '不下注';
    Object.assign(find(draft, '01'), {
        chips: [3, 5], odds: 4, draw: 1,
        text: '造成{damage}点伤害。\n获得{chips}枚筹码。\n可押注，押中时抽{draw}张牌。',
    });
    Object.assign(find(draft, '59'), {
        odds: [5, 7],
        dualOdds: 3,
        text: '可以押上全部筹码。\n押1种花色，押中返还{odds}倍本金。\n押2种花色，押中返还{dualOdds}倍本金。',
    });
    find(draft, '53').text = '把全部筹码押在1种花色上。\n押中返还{odds}倍本金。\n消耗';
    find(draft, '60').text = '抽{draw}张牌。\n押注。';
    upgradeWording(draft, current);
    assert.equal(draft.theme.card.suitHandSize, 11);
    assert.equal(draft.theme.card.suitHandStep, 1);
    assert.equal(draft.texts.groups.SuitCombat.manualWager, current.texts.groups.SuitCombat.manualWager);
    assert.equal(draft['suit-expedition'].wagerSingleOdds, 4);
    assert.equal(draft['suit-expedition'].wagerDualOdds, 2);
    for (const code of ['01', '53', '59']) assert.equal(find(draft, code).text, find(current, code).text);
    assert.deepEqual(find(draft, '01').chips, [3, 5]);
    assert.ok(!('betAll' in draft.texts.groups.SuitCombat) && !('skipBet' in draft.texts.groups.SuitCombat));
    assert.equal(find(draft, '59').odds, undefined);
    assert.equal(find(draft, '59').dualOdds, undefined);
    assert.equal(find(draft, '01').draw, undefined);
    assert.equal(find(draft, '01').odds, undefined);
    draft['suit-expedition'].wagerSingleOdds = 5;
    draft['suit-expedition'].wagerDualOdds = 3;
    draft.theme.card.suitHandSize = 10.5;
    draft.theme.card.suitHandStep = 0;
    find(draft, '60').text = '自定义押注。';
    const saved = structuredClone(draft);
    upgradeWording(draft, current);
    assert.deepEqual(draft, saved);
});

test('older draft wagers switch to pending bonuses and keep names, sizes, draw and guard values', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file), texts: require('../assets/config/text/texts.json') };
    const draft = structuredClone(current);
    const find = (table, code) => table['four-suit-cards'].find(c => c.code === code);
    for (const code of ['53','60']) {
        const row = find(draft, code);
        delete row.returnBonusPercent;
        Object.assign(row, {odds: code === '53' ? 8 : [6,7], text: '押注。', ruleFontSize: 10.5});
    }
    find(draft, '60').draw = [2,3];
    Object.assign(find(draft, '10'), {text:'若已有待开奖赌单，押中再攻击。', name:'刃', boost:[9,12]});
    Object.assign(find(draft, '39'), {text:'若已押注，获得{block}点格挡。', block:[9,10]});
    for (const code of ['67','69']) find(draft, code).text = '进入赌局。\n' + find(draft, code).text;
    draft.texts.groups.SuitCombat.betSingle = '旧倍率';
    upgradeWording(draft, current);
    for (const code of ['10','39','53','60','67','69']) {
        assert.equal(find(draft, code).text, find(current, code).text);
        assert.equal(find(draft, code).odds, undefined);
    }
    assert(!Object.hasOwn(find(draft,'53'),'returnBonusPercent'));
    assert.deepEqual(find(draft,'60').returnBonusPercent,[50,75]);
    assert.equal(find(draft,'60').ruleFontSize,10.5);
    assert.equal(find(draft,'10').name,'刃');
    assert.deepEqual(find(draft,'10').boost,[9,12]);
    assert.deepEqual(find(draft,'39').block,[9,10]);
    assert.deepEqual(find(draft,'60').draw,[2,3]);
    assert.equal(draft.texts.groups.SuitCombat.betSingle,undefined);
    find(draft,'60').returnBonusPercent=[60,80];
    const next = structuredClone(draft);
    upgradeWording(draft,current);
    assert.deepEqual(draft,next);
});

test('53 upgrades old drafts to the new grant and costs without replacing authored values', () => {
    const { upgradeChipCards } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file) };
    const printed = current['four-suit-cards'].find(c => c.code === '53');
    for (const custom of [false, true]) {
        const draft = structuredClone(current);
        const card = draft['four-suit-cards'].find(c => c.code === '53');
        delete card.chips;
        card.text = '下次开奖若押中，\n净赚多少枚筹码，\n每个敌人就受到多少点伤害。\n消耗';
        card.cost = custom ? [4, 2] : [3, 2];
        if (custom) card.upText = '我的说明';
        upgradeChipCards(draft, current);
        assert.deepEqual(card, custom ? { ...printed, cost: [4, 2], upText: '我的说明' } : printed);
        card.chips = [5, 8];
        card.cost = [3, 2];
        upgradeChipCards(draft, current);
        assert.deepEqual(card.chips, [5, 8]);
        assert.deepEqual(card.cost, [3, 2]);
    }
});

test('53 drops its old bonus when importing a draft without changing 60 or custom print settings', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file), texts: require('../assets/config/text/texts.json') };
    const draft = structuredClone(current);
    const printed = current['four-suit-cards'].find(c => c.code === '53');
    const row = draft['four-suit-cards'].find(c => c.code === '53');
    const extra = draft['four-suit-cards'].find(c => c.code === '60');
    const edited = { name: '金牌', cost: [2, 1], ruleFontSize: 10.5, upRuleFontSize: 11 };
    Object.assign(row, edited, {
        text: '下次开奖若押中，返还的筹码增加{returnBonusPercent}%。',
        upText: '下次开奖若押中，返还翻倍。', returnBonusPercent: [100, 125]
    });
    extra.returnBonusPercent = [60, 90];
    delete draft.texts.groups.SuitCombat.netProfit;
    delete draft.texts.groups.BattleVitals.nextProfitHits;
    upgradeWording(draft, current);
    assert.deepEqual(row, { ...printed, ...edited });
    assert.deepEqual(extra.returnBonusPercent, [60, 90]);
    assert.equal(draft.texts.groups.SuitCombat.netProfit, current.texts.groups.SuitCombat.netProfit);
    assert.equal(draft.texts.groups.BattleVitals.nextProfitHits, current.texts.groups.BattleVitals.nextProfitHits);
    row.text = '按净赚的筹码数造成伤害。';
    const saved = structuredClone(draft);
    upgradeWording(draft, current);
    assert.deepEqual(draft, saved);
});

test('23 migrates the uncapped shield in recovered tabs without overwriting custom upgrades', () => {
    const { upgradeChipCards } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file) };
    const draft = structuredClone(current);
    const shield = draft['four-suit-cards'].find(c => c.code === '23');
    delete shield.cashLimit;
    shield.text = '获得{block}点格挡。\n兑现全部筹码。\n每兑现1枚，额外获得{boost}点格挡。';
    shield.block = [5, 9];
    shield.upText = '自定义升级说明';
    upgradeChipCards(draft, current);
    assert.deepEqual(shield, { ...current['four-suit-cards'].find(c => c.code === '23'),
        block: [5, 9], upText: '自定义升级说明' });
    shield.cashLimit = [4, 7];
    upgradeChipCards(draft, current);
    assert.deepEqual(shield.cashLimit, [4, 7]);
});

test('03 and 23 migrate former optional cash-out wording and retire choice phrases while keeping authored stats', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file), texts: require('../assets/config/text/texts.json') };
    const draft = structuredClone(current);
    const shotPrinted = current['four-suit-cards'].find(c => c.code === '03');
    const guardPrinted = current['four-suit-cards'].find(c => c.code === '23');
    const shot = draft['four-suit-cards'].find(c => c.code === '03');
    const guard = draft['four-suit-cards'].find(c => c.code === '23');
    Object.assign(shot, {
        damage: [7, 10],
        boost: 3,
        text: '造成{damage}点伤害。\n可兑现全部筹码。\n每兑现1枚，伤害增加{boost}点。',
        upText: '自定义升级说明',
    });
    Object.assign(guard, {
        block: [5, 8],
        text: '获得{block}点格挡。\n可兑现全部筹码。\n每兑现1枚，额外获得{boost}点格挡。',
    });
    Object.assign(draft.texts.groups.SuitCombat, {
        chipsAvailable: '{0} · 有{1}枚筹码',
        redeemAll: '全部兑现',
        keepChips: '不用筹码',
    });
    upgradeWording(draft, current);
    assert.equal(shot.text, shotPrinted.text);
    assert.equal(shot.upText, '自定义升级说明');
    assert.deepEqual(shot.damage, [7, 10]);
    assert.equal(shot.boost, 3);
    assert.equal(guard.text, guardPrinted.text);
    assert.deepEqual(guard.block, [5, 8]);
    for (const key of ['chipsAvailable', 'redeemAll', 'keepChips'])
        assert.equal(draft.texts.groups.SuitCombat[key], undefined);
    const once = structuredClone(draft);
    upgradeWording(draft, current);
    assert.deepEqual(draft, once);
});

test('all eleven on-suit cards migrate former 当令时 wording to 当令： across base and upgraded prints', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file), texts: require('../assets/config/text/texts.json') };
    const draft = structuredClone(current);
    const row = (code, data = draft) => data['four-suit-cards'].find(c => c.code === code);
    row('B3').text = '造成{damage}点伤害。\n当令时，改为造成{boost}点伤害。';
    row('B3').boost = [12, 16];
    row('38').text = '抽{draw}张牌。\n骰子随机前进一步。\n当令时，额外抽{boost}张牌。';
    row('38').upText = '抽{draw}张牌，骰子随机前进一步。\n当令时，改为先抽{bonus}张牌，\n再自选花色前进一步。';
    row('43').text = '骰子随机前进2次。\n如果打出这张牌时当令，\n前进后抽{draw}张牌。';
    row('57').text = '造成{damage}点伤害。\n骰子随机前进一步。\n若打出这张牌时当令，\n给予所有敌人{weak}层虚弱。';
    row('58').text = '选择1种花色，\n将{dye}张手牌染成该花色。\n当令时，抽{draw}张牌。\n消耗';
    row('58').upText = '自定义变色升级';
    upgradeWording(draft, current);
    for (const code of ['B3', '38', '43', '57', '58'])
        assert.equal(row(code).text, row(code, current).text);
    assert.equal(row('38').upText, row('38', current).upText);
    assert.equal(row('58').upText, '自定义变色升级');
    assert.deepEqual(row('B3').boost, [12, 16]);
    const once = structuredClone(draft);
    upgradeWording(draft, current);
    assert.deepEqual(draft, once);
});
