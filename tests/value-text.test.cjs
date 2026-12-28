const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createLoader, archivedTables: readTables } = require('./fixtures/archived-cards.cjs');
const { files, tableNames, validateTables } = require('../tools/check-content.cjs');
const { upgradeCopy, upgradeWording, autoLink } = require('../tools/card-editor/auto-links.mjs');

const find = (data, id) => data.cards.cards.find((c) => c.id === id);
function setup(change) {
    const data = readTables();
    change?.(data);
    assert.deepEqual(validateTables(data), []);
    const load = createLoader(new Map(tableNames.map((k) => [files[k], structuredClone(data[k])])));
    const get = (file) => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
    const registry = get('core/content/ContentRegistry');
    registry.installGameContent(data.cards, data.enemies);
    const content = registry.createGameContent();
    const model = (id) =>
        get('presentation/cards/CardViewModel').cardViewModel(content.cards[id], content.cards);
    return { data, get, content, cards: content.cards, model };
}

test('one limit drives the face, tooltip, installed card, comparison and fresh drafts without replacing source text', () => {
    const a = setup((t) => (t.limits.combat.handLimit = 12));
    const b = setup((t) => (t.limits.combat.handLimit = 17));
    for (const [r, limit] of [
        [a, 12],
        [b, 17],
        [a, 12],
    ]) {
        const c = r.cards.rummage;
        const source = find(r.data, 'rummage');
        assert.ok(source.summary.includes('{handLimit}'));
        assert.ok(source.text.includes('{handLimit}'));
        assert.equal(c.summary, '手牌上限 ' + limit + ' 张');
        assert.ok(c.text.includes('最多持有 ' + limit + ' 张手牌'));
        assert.equal(r.model(c.id).description, c.summary);
        assert.ok(r.model(c.id).fullDescription.includes(c.text));
        assert.equal(r.get('core/content/CardCatalog').CARD.rummage.text, c.text);
        assert.equal(find({ cards: r.content.catalog }, c.id).text, source.text);
    }
    assert.deepEqual(a.data.cards, b.data.cards);
});

test('source bindings cover ordinary and charged hits, independent bonuses, slots, names, intervals and percentages', () => {
    const { cards, model } = setup((t) => {
        t.limits.combat.coverBlock = 7;
        t.limits.combat.rageLimit = 8;
        find(t, 'shield_push').effect.bonus = 9;
        find(t, 'follow_up').effect.bonus = 11;
        find(t, 'thrust').effect.amount = 13;
        find(t, 'thrust').effect.extraDraw = 4;
        find(t, 'cover').effect.amount = 17;
        find(t, 'cover').name = '测试掩护';
        const s = find(t, 'shield_spear');
        s.weaponSlots = 1;
        s.generateEvery = 3;
        find(t, 'sharpened_knife').effect.equippedStrength = 9;
        const charge = find(t, 'shield_spear_charge').effect;
        charge.amount = 6;
        Object.assign(charge.rage, { damage: 22, threshold: 4, damagePercentMaxHp: 0.075 });
        const guard = find(t, 'shield_spear_guard').effect;
        Object.assign(guard, { amount: 13, block: 15 });
        guard.rage.copyDefenseTimes = 6;
    });
    assert.match(cards.shield_push.summary, /达到 7 .* 9 点/);
    assert.match(cards.follow_up.text, /多造成 11 点/);
    assert.match(cards.thrust.text, /造成13点伤害，抽4张/);
    assert.match(cards.cover.text, /获得17点/);
    assert.match(cards.shield_spear.tag, /占用1格/);
    assert.match(cards.shield_spear.summary, /1 槽.*3 回合/);
    assert.match(cards.shield_spear.text, /每隔 3 回合.*测试掩护/);
    assert.match(cards.sharpened_knife.summary, /9 力量/);
    assert.match(cards.shield_spear_charge.text, /造成6点.*达到 4 层.*造成22点.*7\.5%/);
    assert.match(cards.shield_spear_guard.text, /造成13点.*获得15点.*效果6次/);
    assert.match(model('shield_spear_guard').description, /6 次/);
    assert.match(
        model('shield_spear').tooltips.find((x) => x.title.includes('刺击')).body,
        /13 点伤害.*4 张/
    );
    assert.equal((model('shield_spear').fullDescription.match(/测试掩护/g) ?? []).length, 1);
});

test('fist partial and extra counters, temporary copies, combo paths and distinct recovery rates use their own fields', () => {
    const { cards, model } = setup((t) => {
        const f = find(t, 'fist_parry_four').fist;
        Object.assign(f.counter, { partial: 3, extra: 7 });
        f.blockPerCard = 5;
        find(t, 'fist_straight_four').fist.damagePerHit = 8;
        find(t, 'fist_parry_counter').fist.counter.extra = 9;
        Object.assign(t.limits.combat, { fistRecovery: 2, temporaryFistRecovery: 4 });
        t.limits.fist.stance = ['left-hook', 'uppercut'];
        t.limits.fist.fetch = ['straight', 'parry'];
        t.limits.fist.combos['left-hook+right-hook'] = 'hooks-three';
    });
    assert.match(cards.fist_parry_four.text, /反击 3 点.*反击 7 点.*5 点格挡/);
    assert.equal(cards.fist_parry_four_temp.text, cards.fist_parry_four.text);
    assert.match(cards.fist_parry_counter.text, /随后再反击 9 点/);
    assert.match(cards.fist_straight_four.text, /\+8/);
    assert.match(cards.fist_breath.text, /回 2 体力.*回 4 体力/);
    assert.match(cards.fist_switch.text, /左勾拳或上勾拳/);
    assert.match(model('fist_switch').effect, /左勾拳和上勾拳/);
    assert.match(model('fist_stance').effect, /直拳或招架/);
    assert.match(cards.fist_triple.tag, /二\/三连收招/);
});

test('skills, parent, relic conditions, spare parts, route steps, tasks and game captions read the same proposal', () => {
    const { get, cards } = setup((t) => {
        Object.assign(t.camp.skills[0], { name: '第一课', openingBlock: 4 });
        t.camp.skills[1].openingBlock = 5;
        t.camp.skills[2].openingDraw = 3;
        t.camp.relics.salvage_magnet.bonusSupplies = 9;
        t.camp.relics.keeper_watch.freeSkill = false;
        t.camp.dialogue[0].line = '每页 {shelfSize} 件，标准档 {standardCost} 点。';
        t.camp.shelfSize = 4;
        t.camp.entryTiers.standard.cost = 7;
        Object.assign(t.camp.tasks['enter-labyrinth'], {
            instruction: '进门拿 {rewardSupplies} 点',
            rewardSupplies: 5,
        });
        t.rewards.spareParts.supplyValue = 19;
        t.chapter.routes.A = t.chapter.routes.A.slice(1);
        t.chapter.undergroundTitle = '下层';
        t.limits.combat.handLimit = 14;
        t.texts.groups.StatusBarModel.day = '第 {0} 天，上限 {handLimit}';
        t.texts.labels.entry.EntryTitle = '选择档位，初始 {initialSupplies}';
    });
    const { CAMP_SKILLS, campRelic } = get('core/content/GateCamp');
    assert.match(CAMP_SKILLS[0].effect, /4 点格挡/);
    assert.match(CAMP_SKILLS[1].effect, /5 点格挡.*第一课/);
    assert.match(CAMP_SKILLS[2].effect, /3 张牌/);
    assert.match(campRelic('salvage_magnet').effect, /9 物资点/);
    assert.match(campRelic('keeper_watch').effect, /已关闭/);
    assert.match(cards.lab_spare_parts.text, /19 点物资/);
    assert.match(get('core/content/CampTasks').ENTER_LABYRINTH.instruction, /5 点/);
    assert.equal(
        get('presentation/ui/CampViewModel').keeperDialogue(0).line,
        '每页 4 件，标准档 7 点。'
    );
    const scenario = get('core/content/GameScenario').ASHEN_LABYRINTH_SCENARIO;
    const fights = scenario.routes.A.filter((id) => scenario.nodes[id].type === 'battle').length;
    assert.ok(scenario.routeDescriptions.A.includes(fights + ' 场战斗'));
    const { phrases, fixedLabels } = get('presentation/InterfaceText');
    assert.equal(phrases('StatusBarModel')('day', 9), '第 9 天，上限 14');
    assert.match(phrases('RouteMap')('descend'), /下层/);
    assert.equal(fixedLabels('entry').EntryTitle, '选择档位，初始 ' + scenario.initialSupplies);
});

test('literal prose, positional parameters and named config fields can coexist without evaluating user input', () => {
    const { get } = setup();
    const { renderText, textIssues, textKeys } = get('core/content/RuleText');
    const fields = { handLimit: 13, custom: '$&{0}', zero: 0 };
    assert.equal(
        renderText('{0} · {handLimit}/{handLimit} · {custom} · {zero}', fields, ['{custom}']),
        '{custom} · 13/13 · $&{0} · 0'
    );
    assert.deepEqual(textKeys('第 {0} 天，{handLimit} 和 {handLimit}'), ['handLimit']);
    for (const invalid of [
        '{constructor}',
        '{__proto__}',
        '{handLimit + 1}',
        '{0}',
        '{bad}',
        '{{handLimit}}',
        '{handLimit',
    ])
        assert.ok(textIssues(invalid, fields).length, invalid);
    for (const alter of [
        (t) => (find(t, 'rummage').summary = '{missing}'),
        (t) => (find(t, 'rummage').text = '{weaponSlots}'),
        (t) => (t.camp.skills[1].effect = '{price}'),
        (t) => (t.camp.tasks['enter-labyrinth'].instruction = '{missing}'),
        (t) => (t.rewards.spareParts.text = '{openingBlock}'),
        (t) => (t.texts.groups.GameRenderer.endTurn = '{constructor}'),
        (t) => (t.chapter.routeDescriptions.A = '{rooms'),
        (t) => (t.texts.labels.entry.EntryTitle = '{0}'),
    ]) {
        const data = readTables();
        alter(data);
        assert.ok(validateTables(data).length);
    }
});

test('length checks use the displayed copy, detecting overflow after a rule change', () => {
    const data = readTables();
    data.limits.combat.handLimit = 55;
    find(data, 'rummage').text = '说'.repeat(78) + '{handLimit}';
    assert.deepEqual(validateTables(data), []);
    data.limits.combat.handLimit = 105;
    assert.match(validateTables(data).join('\n'), /显示长度超过 80/);
});

test('paste and import upgrade meaning-specific numbers, preserving unrelated quantities and repeat edits', () => {
    const data = readTables();
    const i = data.cards.cards.findIndex((c) => c.id === 'rummage');
    const original = structuredClone(data);
    assert.deepEqual(upgradeCopy(data), original);
    const c = data.cards.cards[i];
    c.summary = '手牌上限 6 张';
    c.text = '最多持有 6 张手牌。保留第 6 号提示。';
    data.rewards.spareParts.text = '回营可兑换 21 点物资。';
    data.camp.skills[0].effect = '获得 99 点格挡。';
    upgradeCopy(data);
    assert.equal(c.summary, '手牌上限 {handLimit} 张');
    assert.equal(c.text, '最多持有 {handLimit} 张手牌。保留第 6 号提示。');
    assert.equal(data.rewards.spareParts.text, '回营可兑换 {supplyValue} 点物资。');
    assert.equal(data.camp.skills[0].effect, '获得 {openingBlock} 点格挡。');
    assert.equal(
        autoLink('cards.cards.' + i + '.text', '最多持有 2 张门票', data),
        '最多持有 2 张门票'
    );
    assert.deepEqual(validateTables(data), []);
    const snapshot = structuredClone(data);
    assert.deepEqual(upgradeCopy(data), snapshot);
});

test('previous thirteen-table wording exports keep custom sentences when gaining dynamic parameters', () => {
    const current = readTables(),
        before = structuredClone(current),
        g = before.texts.groups;
    delete g.WorldText;
    delete g.CardText;
    delete g.GameRenderer.staminaHint;
    g.FistCombat.missingHook = '没找到勾拳';
    g.FistCombat.needPair = '需要直拳或招架';
    Object.assign(g.CardViewModel, {
        fetchHook: '补一张勾拳',
        switchStance: '互换直拳和招架',
        eachOne: '从下回合起，每回合 1 张。',
        eachMany: '从下回合起，每回合各 1 张。',
    });
    g.EntrySelection.relicSlot = '携带 {0} / 1';
    g.PopupPresenter.choice = '1 次选牌机会';
    upgradeWording(before, current);
    assert.deepEqual(validateTables(before), []);
    assert.equal(g.FistCombat.missingHook, '没找到{0}');
    assert.equal(g.EntrySelection.relicSlot, '携带 {0} / {1}');
    assert.equal(g.CardViewModel.eachMany, '从下回合起，每回合共 {0} 张。');
});

test('old workshop exports drop the retired campfire exit while preserving other copy', () => {
    const current = readTables();
    const old = structuredClone(current);
    const groups = old.texts.groups;
    delete groups.CampfireMenu;
    old.texts.labels.rest['RestControls/Choices/rest-synthesis/ButtonSurface/rest-synthesisCaption'] = '合成';
    groups.ShelterRules.restExit = '请在休息点撤离。';
    groups.GameRenderer.leave = '带回 {0} 张物资卡';
    groups.GameRenderer.lightedPath = '前往亮起的地点。休息点可以撤离返营。';
    groups.PopupPresenter.fourSuitHelp = '自定义文字。营火与裂隙也能撤离。';
    old.texts.labels.rest['RestControls/Choices/rest-extract/ButtonSurface/rest-extractCaption'] = '撤离';
    upgradeWording(old, current);
    assert.deepEqual(validateTables(old), []);
    assert.deepEqual(old.texts.labels.rest, current.texts.labels.rest);
    assert.deepEqual(groups.CampfireMenu, current.texts.groups.CampfireMenu);
    assert.equal(groups.GameRenderer.lightedPath, current.texts.groups.GameRenderer.lightedPath);
    assert.match(groups.PopupPresenter.fourSuitHelp,/^自定义文字。/);
    assert.doesNotMatch(groups.PopupPresenter.fourSuitHelp,/营火与裂隙也能撤离/);
});

test('old workshop text migrates the campfire to recovery and upgrade without overwriting custom copy', () => {
    const current = readTables();
    const draft = structuredClone(current);
    const g = draft.texts.groups;
    const prefix = 'RestControls/Choices/rest-synthesis/ButtonSurface/';
    g.CampfireMenu = {
        choice: '第 {0} 天 · 恢复、升级、移除三选一',
        removed: '第 {0} 天 · 已移除一张牌',
        spent: '这里已经休息过了',
    };
    g.PopupPresenter.fourSuitHelp = '旧说明。每处营火可恢复、升级或移除一张牌，三选一。';
    draft.texts.labels.rest[prefix + 'rest-synthesisCaption'] = '整理牌组';
    draft.texts.labels.rest[prefix + 'Description'] = '升级或移除一张牌';
    delete g.ExplorationRules.useFireFirst;
    delete g.SurvivalGame.upgraded;
    delete g.InventoryRules.keepDeck;
    upgradeWording(draft, current);
    assert.deepEqual(validateTables(draft), []);
    assert.deepEqual(draft.texts.labels.rest, current.texts.labels.rest);
    assert.deepEqual(g.CampfireMenu, { ...current.texts.groups.CampfireMenu, spent: '这里已经休息过了' });
    assert.match(g.PopupPresenter.fourSuitHelp, /^旧说明。营火可先绕开/);
    assert.doesNotMatch(g.PopupPresenter.fourSuitHelp, /移除/);
});

test('editing wording does not invalidate gameplay saves, but changing card damage still does', () => {
    const before = setup(),
        after = setup((t) => {
            find(t, 'rummage').text = '手中最多 {handLimit} 张。';
            find(t, 'knife').tag = '武器 · 占用{weaponSlots}槽';
            t.limits.combat.handLimit = 18;
        });
    const changed = setup((t) => find(t, 'lab_throw_stone').effect.amount++);
    const codec = (r) => new (r.get('infrastructure/RunSaveCodec').RunSaveCodec)(r.content);
    const game = new (before.get('application/GameSession').GameSession)(17);
    before.get('presentation/dev/EncounterPreview').enterEncounterPreview(game);
    const save = codec(before).encode(game.game.exportState(), new Date().toISOString());
    assert.equal(codec(after).decode(save).battle.enemy, game.view.battle.enemy);
    assert.throws(() => codec(changed).decode(save), /配置已改变/);
});
