import { interfaceValues as ruleValues, interfaceTextValues } from '/shared/interface-text.js';
import { work, ui, at, put, mutate, endGroup,currentPath } from './workshop.js';
import { $, all, esc, icon, modal } from './forms.js';
import textSource from '/shared/texts.js';
import { renderText, gameValues, textKeys, textIssues } from '/shared/rule-text.js';
import { displayCard, cardValues } from '/shared/card-text.js';
import { relicValues, relicDescription, skillValues, routeValues } from '/shared/world-text.js';
import { autoLink } from './auto-links.mjs';

const rows = (data) => Object.fromEntries(data.cards.cards.map((card) => [card.id, card]));
// The two sides of Compare can have different limits, activity names and wording.
export function sourceFor(data = work.data) {
    const shared = ruleValues(data);
    textSource.groups = data.texts.groups;
    Object.assign(gameValues, shared);
    Object.assign(interfaceTextValues, shared);
    return shared;
}
export function visibleCard(card, data = work.data, defs = rows(data), values = sourceFor(data)) {
    return displayCard(card, defs, values, data.limits);
}
export function cardSearchValues(data = work.data) {
    const values = sourceFor(data),
        defs = rows(data);
    return (card) => visibleCard(card, data, defs, values);
}

const fields = {
    handLimit: '手牌上限',
    drawPerTurn: '每回合抽牌',
    calmLimit: '镇静基础上限',
    calmPerTurn: '每回合镇静上限',
    maxCalmLimit: '镇静最高上限',
    drawOnDeferLimit: '暂缓抽牌上限',
    rageLimit: '蓄势上限',
    ragePerAttack: '每次攻击蓄势',
    coverBlock: '掩护格挡门槛',
    comboChoices: '连击发现候选',
    maxStamina: '体力上限',
    fistRecovery: '正式招式回复',
    temporaryFistRecovery: '临时招式回复',
    bloodErosionPercent: '蚀血百分比',
    bloodErosionCap: '蚀血单次上限',
    blockPerRage: '每层蓄势所需格挡',
    edgeGain: '开刃每次增伤',
    edgeCap: '开刃上限',
    skillValue: '机制数值',
    skillExtra: '附加数值',
    weaponCapacity: '武器槽总数',
    supplies: '物资点上限',
    bagCapacity: '背包容量',
    safeBoxCapacity: '安全箱容量',
    healthWarning: '低生命预警',
    supplyWarning: '低物资预警',
    returnSeconds: '自动返营秒数',
    initialDay: '初始天数',
    initialHealth: '初始生命',
    maxHealth: '生命上限',
    initialSupplies: '初始物资',
    undergroundTitle: '地下区域名',
    shelfSize: '仓库每页件数',
    entryReward: '进门任务奖励',
    salvageBonus: '磁石加成',
    synthesisBoost: '合成材料倍率',
    battleMinimum: '战斗卡保底',
    battleStock: '战后物资候选',
    fieldStock: '搜刮物资候选',
    chestChoices: '宝箱候选',
    unknownChoices: '未知点候选',
    discoveryChoices: '发现候选',
    spareValue: '备用物资价值',
    tooltipDelay: '悬停延时',
    tooltipCount: '说明框上限',
    earlyBattles: '前期战斗场数',
    earlyEliteBattles: '首层精英前期场数',
    recovery: '营火恢复',
    totalNodes: '地图节点总数',
    bossDegreeMin: '首领最少分支',
    bossDegreeMax: '首领最多分支',
    campfireBudget: '营火预算',
    extraRiftCount: '额外裂隙',
    cost: '费用',
    amount: '基础数值',
    weight: '负重',
    supplyValue: '兑换价值',
    initialCount: '旧版初始数量',
    rewardWeight: '卡牌投放权重',
    block: '格挡',
    bonus: '条件加成',
    extraDraw: '追加抽牌',
    hits: '攻击段数',
    total: '基础总伤害',
    rageThreshold: '蓄势触发门槛',
    rageWhen: '蓄势触发条件',
    rageDamage: '蓄势伤害',
    ragePercent: '最大生命百分比',
    copyTimes: '防御复制次数',
    strength: '装备力量',
    weaponSlots: '武器槽占用',
    generateEvery: '生成间隔',
    generatedCount: '每次生成数量',
    generatedNames: '生成牌名',
    generation: '生成周期',
    firstGeneration: '生效时间',
    labAmount: '附加效果量',
    labThreshold: '附加门槛',
    comboSize: '连击长度',
    temporaryCost: '临时收招费用',
    partial: '未全挡反击',
    extra: '追加反击',
    counterExtra: '追加反击说明',
    blockPerCard: '每张加格挡',
    damagePerHit: '每段加伤',
    stanceMoves: '换架招式',
    fetchMoves: '补招池',
    pickCount: '单次选取',
    openingBlock: '开场格挡',
    openingDraw: '起手多抽',
    requires: '前置技能',
    prerequisite: '前置说明',
    price: '购买价格',
    initialStock: '初始库存',
    amount: '每件数值',
    bonusSupplies: '搜刮加成',
    rewardSupplies: '任务奖励',
    battles: '战斗地点',
    scavenges: '搜刮地点',
    rooms: '路线总步数',
    rests: '休息地点',
    discoveries: '搜刮发现次数',
};

export function textLabel(key, data = work.data) {
    for (const [id, tier] of Object.entries(data.camp.entryTiers)) {
        if (key === id + 'Cost' || key === id + 'Stamina')
            return tier.name + (key.endsWith('Cost') ? '费用' : '体力');
    }
    return fields[key] ?? key;
}

export function fieldValues(path, data = work.data) {
    const [table, part, index] = path.split('.'),
        shared = sourceFor(data);
    if (path.startsWith('extraction.relicChest.items.'))
        return { amount: data.extraction.relicChest.items[path.split('.')[3]].amount };
    if (table === 'cards')
        return cardValues(data.cards.cards[index], rows(data), shared, data.limits);
    if (table === 'camp') {
        if (part === 'skills')
            return skillValues(data.camp.skills[index], data.camp.skills, shared);
        if (part === 'relics') return relicValues(data.camp.relics[index], shared);
        if (part === 'tasks')
            return { rewardSupplies: data.camp.tasks[index].rewardSupplies, ...shared };
    }
    if (table === 'chapter')
        return routeValues(data.chapter.routes[index] ?? [], data.chapter.nodes, shared);
    if (table === 'rewards') {
        const { supplyValue, weight } = data.rewards.spareParts;
        return { supplyValue, weight, ...shared };
    }
    return shared;
}
export function renderedLine(path, data = work.data, values = fieldValues(path, data)) {
    if (path.startsWith('camp.relics.'))
        return relicDescription(data.camp.relics[path.split('.')[2]], values);
    return renderText(at(path, data) ?? '', values);
}
export function isCopy(path) {
    if (path.startsWith('extraction.relicChest.items.') && path.endsWith('.effect')) return true;
    return /^(?:cards\.cards\.\d+\.(?:tag|text|summary)|camp\.(?:skills\.\d+\.effect|relics\.[^.]+\.effect|tasks\.[^.]+\.instruction|dialogue\.\d+\.(?:line|next))|chapter\.routeDescriptions\.[^.]+|rewards\.spareParts\.(?:text|tag)|texts\.(?:groups|labels)\.)/.test(
        path
    );
}
export function linkedInput(path, value) {
    return isCopy(path) && typeof value === 'string' ? autoLink(path, value, work.data) : value;
}
const positions = new WeakMap();
function inputAt(path) {
    return $('#main [data-bind="' + CSS.escape(path) + '"]');
}

function attach(input) {
    const path = input.dataset.bind;
    if (!isCopy(path) || input.dataset.linked) return;
    const label = input.closest('label.field');
    if (!label) return;
    input.dataset.linked = 'true';
    const container = document.createElement('div');
    container.className = label.className + ' value-field';
    label.replaceWith(container);
    container.append(...label.childNodes);
    const head = container.firstElementChild;
    const insert = document.createElement('button');
    insert.type = 'button';
    insert.dataset.action = 'values';
    insert.dataset.key = path;
    insert.className = 'add-value';
    insert.title = '在光标处插入配置引用';
    insert.innerHTML = icon('plus', 13) + '数值';
    head.append(insert);
    const preview = document.createElement('div');
    preview.className = 'resolved-copy';
    preview.dataset.resolved = path;
    container.append(preview);
    const sources = document.createElement('div');
    sources.className = 'copy-sources';
    container.append(sources);
    if (!path.startsWith('texts.')) {
        if (input.maxLength > 0) input.maxLength = Math.max(512, input.maxLength * 12);
        input.addEventListener('focus', () => {
            const template = at(path) ?? '';
            if (input.value !== template) input.value = template;
            container.classList.add('editing');
            refreshField(input);
        });
        input.addEventListener('blur', () => {
            const current = at(path) ?? '';
            if (input.value === current)
                positions.set(input, [input.selectionStart, input.selectionEnd]);
            else positions.delete(input);
            container.classList.remove('editing');
            refreshField(input, true);
        });
    } else
        input.addEventListener('blur', () => {
            positions.set(input, [input.selectionStart, input.selectionEnd]);
            refreshField(input, true);
        });
}

function refreshField(input, leaving = false) {
    const path = input.dataset.bind,
        container = input.closest('.value-field');
    const line = at(path) ?? '',
        values = fieldValues(path);
    const keys = textKeys(line);
    const text = renderedLine(path, work.data, values);
    const error = textIssues(line, values, path.startsWith('texts.groups.'))[0];
    const preview = $('.resolved-copy', container);
    const library = path.startsWith('texts.');
    const editing = !leaving && document.activeElement === input;
    if (!editing) input.value = library || error ? line : text;
    if(input.dataset.field==='tag')container.classList.toggle('long-tag',line.length>20||text.length>11);
    if(!library)input.title=text;
    preview.hidden = library || (!error && (!editing || text === line));
    preview.classList.toggle('invalid', !!error);
    preview.textContent = error || text;
    const chips = $('.copy-sources', container);
    const markup = keys
        .map((key) => {
            const v = values[key];
            return `<button class="source-label" title="${esc('{' + key + '} · ' + String(v ?? '不可用'))}" data-action="value-info" data-key="${esc(key)}" data-target-field="${esc(path)}">${icon('link', 12)}${esc(textLabel(key))} <b>${esc(v ?? '不可用')}</b></button>`;
        })
        .join('');
    if (chips.dataset.content !== markup) {
        chips.innerHTML = markup;
        chips.dataset.content = markup;
    }
    $('.add-value', container).disabled = work.locked.includes(path.split('.')[0]);
}
export function setupValueFields() {
    for (const input of all('#main input[data-bind], #main textarea[data-bind]')) attach(input);
    refreshValueFields();
}
export function refreshValueFields() {
    for (const input of all('#main [data-linked]')) refreshField(input);
}

let editTarget;
export function openValues(path, chosen) {
    const input = inputAt(path);
    if (!input) return;
    const values = fieldValues(path),
        shared = ruleValues(work.data);
    const line = at(path) ?? '';
    const [start, end] = positions.get(input) ?? [line.length, line.length];
    editTarget = { path, line, start, end };
    const keys = textKeys(line);
    const rows = Object.entries(values)
        .map(([id, value]) => {
            const type = keys.includes(id)
                ? '已使用'
                : Object.hasOwn(shared, id)
                  ? '全局'
                  : '当前项';
            return { id, value, label: textLabel(id), type };
        })
        .sort(
            (a, b) =>
                Number(b.id === chosen) - Number(a.id === chosen) ||
                Number(keys.includes(b.id)) - Number(keys.includes(a.id))
        );
    const description = chosen
        ? '修改对应配置后，这条文案会一起更新。'
        : '选择一个数值，插入光标所在位置或替换选中文字。';
    const content = `<p class="hint">${description}</p>
        <p class="copy-reading">${esc(renderedLine(path))}</p>
        <label class="search">${icon('search')}<input id="value-search" type="search" placeholder="搜索名称或字段…" autocomplete="off"></label>
        <div class="value-grid">${rows.map((r) => `<button data-action="insert-value" data-key="${esc(r.id)}" data-used="${r.type === '已使用'}" title="${esc('{' + r.id + '}')}"><span>${esc(r.label)}</span><b>${esc(r.value)}</b><small>${r.type} · ${esc(r.id)}</small></button>`).join('')}</div>
        <p class="no-values hint" hidden>没有匹配项</p>`;
    const dialog = modal(
        chosen ? '数值来源 · ' + textLabel(chosen) : '插入数值引用',
        content,
        '',
        'binding-dialog'
    );
    const filter = $('#value-search', dialog);
    filter.oninput = () => {
        const q = filter.value.toLowerCase().trim();
        const items = all('.value-grid button', dialog);
        for (const el of items) el.hidden = !el.textContent.toLowerCase().includes(q);
        $('.no-values', dialog).hidden = items.some((el) => !el.hidden);
    };
    filter.onkeydown = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            dialog.close();
            return;
        }
        if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            e.stopPropagation();
            $('.value-grid button:not([hidden])', dialog)?.click();
        }
    };
    filter.focus();
}
export function insertValue(key, rerender, verify) {
    if (!editTarget) return;
    const { path, line, start, end } = editTarget;
    editTarget = null;
    if (!Object.hasOwn(fieldValues(path), key) || work.locked.includes(path.split('.')[0])) return;
    const token = '{' + key + '}';
    const result = line.slice(0, start) + token + line.slice(end);
    endGroup();
    mutate('插入' + textLabel(key), () => put(path, result));
    $('#modal').close();
    rerender();
    const input = inputAt(path);
    if (input) {
        input.focus();
        input.setSelectionRange(start + token.length, start + token.length);
    }
    verify();
}

const globalPaths = {
    healthWarning: 'limits.warnings.health',
    supplyWarning: 'limits.warnings.supplies',
    returnSeconds: 'limits.returnSeconds',
    entryReward: 'camp.tasks.enter-labyrinth.rewardSupplies',
    salvageBonus: 'camp.relics.salvage_magnet.bonusSupplies',
    shelfSize: 'camp.shelfSize',
    synthesisBoost: 'rewards.synthesisBoost',
    battleMinimum: 'rewards.battleMinimum',
    battleStock: 'rewards.supplyChoices.battle',
    fieldStock: 'rewards.supplyChoices.field',
    chestChoices: 'rewards.fieldChoices.chest',
    unknownChoices: 'rewards.fieldChoices.unknown',
    discoveryChoices: 'rewards.fieldChoices.discovery',
    spareValue: 'rewards.spareParts.supplyValue',
    earlyBattles: 'suit-enemies.earlyBattles',
    earlyEliteBattles: 'suit-enemies.earlyEliteBattles',
    initialHealth: 'suit-expedition.startingHealth',
    maxHealth: 'suit-expedition.startingHealth',
    initialSupplies: 'suit-expedition.initialSupplies',
    emergencyStamina: 'suit-expedition.emergencyStamina',
    recovery: 'suit-expedition.recovery',
    tooltipDelay: 'motion.cards.tooltipDelay',
    tooltipCount: 'motion.cards.tooltipCount',
};
function globalPath(key) {
    if (Object.hasOwn(globalPaths, key)) return globalPaths[key];
    const data = work.data;
    for (const [prefix, obj] of [
        ['limits.combat', data.limits.combat],
        ['limits.inventory', data.limits.inventory],
        ['chapter', data.chapter],
        ['extraction.config', data.extraction.config],
    ]) {
        if (Object.hasOwn(obj, key)) return prefix + '.' + key;
    }
    for (const id of Object.keys(data.camp.entryTiers)) {
        if (key === id + 'Cost') return 'camp.entryTiers.' + id + '.cost';
        if (key === id + 'Stamina') return 'camp.entryTiers.' + id + '.stamina';
    }
    return '';
}
function targetPage(table) {
    if(table==='suit-expedition') return 'journey';
    if(table==='suit-enemies') return 'lineups';
    return table;
}
export function numericSearch() {
    return Object.keys(ruleValues(work.data))
        .map((key) => {
            const path = globalPath(key),
                page = targetPage(path.split('.')[0]);
            return {
                key: path,
                title: textLabel(key),
                page,
                group: '数值来源',
                tags: key,
                symbol: 'sliders',
            };
        })
        .filter((row) => row.key && currentPath(row.key) && !ui.authoring.parameters[row.key]);
}
export function focusValue(key, path, navigate, render) {
    const global = globalPath(key);
    if (global) {
        const table = global.split('.')[0];
        navigate(targetPage(table), global);
        return;
    }
    const [table, section, index] = path.split('.');
    if (table === 'cards') {
        const card = work.data.cards.cards[index];
        const target =
            {
                strength: 'effect.equippedStrength',
                amount: 'effect.amount',
                total: 'effect.amount',
                hits: 'effect.hits',
                bonus: 'effect.bonus',
                extraDraw: 'effect.extraDraw',
                rageWhen: 'effect.rage.threshold',
                rageThreshold: 'effect.rage.threshold',
                rageDamage: 'effect.rage.damage',
                copyTimes: 'effect.rage.copyDefenseTimes',
                ragePercent: 'effect.rage.damagePercentMaxHp',
                skillValue: 'effect.warrior.value',
                skillExtra: 'effect.warrior.extra',
                labAmount: 'effect.labyrinth.amount',
                labThreshold: 'effect.labyrinth.threshold',
                partial: 'fist.counter.partial',
                counterExtra: 'fist.counter.extra',
                extra: 'fist.counter.extra',
                damagePerHit: 'fist.damagePerHit',
                blockPerCard: 'fist.blockPerCard',
                temporaryCost: 'fist.temporaryCost',
                block: card.effect.type === 'block' ? 'effect.amount' : 'effect.block',
                firstGeneration: 'generateEvery',
                generation: 'generateEvery',
                generatedNames: 'generateEvery',
                generatedCount: 'generateEvery',
            }[key] ?? key;
        if (['comboSize', 'stanceMoves', 'fetchMoves'].includes(key))
            return navigate('limits', 'limits.fist');
        ui.tab = [
            'cost',
            'weight',
            'effect.amount',
            'effect.hits',
            'effect.equippedStrength',
            'effect.labyrinth.amount',
            'supplyValue',
            'weaponSlots',
        ].includes(target)
            ? 'basic'
            : ['rewardWeight', 'initialCount'].includes(target)
              ? 'placement'
              : 'effects';
        ui.jumpField = 'cards.cards.' + index + '.' + target;
        render();
    } else if (table === 'chapter') return navigate('chapter', 'routes');
    else {
        ui.jumpField = [table, section, index, key === 'prerequisite' ? 'requires' : key].join('.');
        if (table === 'rewards') ui.jumpField = 'rewards.spareParts.' + key;
        render();
    }
}
