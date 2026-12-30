const { test } = require('node:test');
const assert = require('node:assert/strict');
const file = require.resolve('../assets/config/gameplay/four-suit-cards.json');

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

test('build card drafts use current parameters without replacing unrelated edits', () => {
    const { upgradeWording } = require('../tools/card-editor/auto-links.mjs');
    const current = { 'four-suit-cards': require(file) };
    const draft = structuredClone(current);
    const get = (code, data = draft) => data['four-suit-cards'].find(row => row.code === code);
    delete get('40').block;
    Object.assign(get('40'), { draw: 2, dye: [1, 2], text: '抽{draw}张，再选{dye}张。', ruleFontSize: 10.5 });
    delete get('46').block;
    Object.assign(get('46'), { draw: 1, boost: [0, 1], text: '抽{draw}张牌。', upText: '再抽{boost}张。' });
    delete get('48').chips;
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
    delete get('48').chips;
    get('49').cost = [3, 1];
    upgradeWording(draft, current);
    assert.deepEqual(get('49').cost, [3, 1]);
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
