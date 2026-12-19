import { cardSearchValues } from './value-fields.js';
import {
    ART_IDS,
    SYSTEM_ROLES,
    EFFECT_NAMES,
    isBattleCard,
    isLabyrinthRewardCard,
    generatedCards,
    cardReferences,
} from '/shared/catalog.js';
import {
    LABYRINTH_RULES,
    FIST_MOVES,
    FINISHER_TIERS,
    SUPPORT_ACTIONS,
} from '/shared/card-types.js';
import { ui, work, copy, mutate, put } from './workshop.js';
import {
    $,
    all,
    icon,
    esc,
    join,
    item,
    btn,
    action,
    link,
    disabled,
    selected,
    tabs,
    search,
    note,
    empty,
    sect,
    grid,
    num,
    select,
    textField,
    toggle,
    modal,
    uniqueId,
    confirmAction,
    notice,
    orderControls,
    reorder,
} from './forms.js';
import {
    types,
    grades,
    face,
    shapes,
    picture,
    modelFor,
    artLabels,
    frameId,
    frameName,
    hasFrame,
    showDetails,
} from './faces.js';

const effects = {
    ...EFFECT_NAMES,
    damage: '攻击',
    block: '格挡',
    equip: '武器',
    none: '无战斗效果',
};
const conditions = {
    'blood-erosion': '施加蚀血',
    calm: '施加镇静',
    'temporary-calm': '临时镇静',
    'gain-stamina': '获得体力',
    'next-skill-free': '下一张技能免费',
    'calm-block': '镇静达标追加格挡',
    'discard-to-top': '弃牌置顶',
    'draw-on-defer': '暂缓时抽牌',
    'temporary-to-block': '临时镇静转格挡',
    'raise-calm-limit': '提高镇静上限',
    'calibrate-attack': '镇静校准攻击',
    'block-per-spent-calm': '消耗镇静时获得格挡',
    'deferred-damage': '暂缓时追加伤害',
    'deferred-draw': '暂缓时追加抽牌',
    'retain-hand': '保留一张手牌',
    'deferred-counter': '完全格挡后反击',
};
const fistLabels = {
    'left-hook': '左勾拳',
    'right-hook': '右勾拳',
    uppercut: '上勾拳',
    straight: '直拳',
    parry: '招架',
    'strike-two': '二连 · 攻击',
    'parry-two': '二连 · 招架',
    'hooks-three': '三连 · 勾拳',
    'straight-three': '三连 · 直拳',
    'parry-three': '三连 · 招架',
    'straight-four': '四连 · 直拳',
    'parry-four': '四连 · 招架',
    'fetch-hook': '补勾拳',
    'switch-stance': '切换架势',
    'after-finisher': '收招后抽牌',
    'recover-stamina': '换气',
};
const filterTypes = [
    ['全部类型', ''],
    ['攻击', 'damage 伤害'],
    ['格挡', 'block 防御'],
    ['武器', 'equip 装备'],
    ['抽牌', 'draw 抽卡'],
    ['技能', 'skill'],
    ['能力', 'power'],
    ['修复', 'heal 治疗 回复'],
    ['力量', 'strength 获得力量'],
    ['拳流派', 'fist 拳法'],
    ['临时牌', 'temporary 战斗临时牌'],
    ['物资卡', 'supply 物资牌'],
    ['基础牌', 'basic'],
    ['普通牌', 'normal'],
    ['焦土迷宫', 'chapter 地下迷宫'],
    ['合成材料', 'canSynthesize'],
    ['合成专用', 'synthesisOnly'],
];
const roles = {
    chapter: '迷宫战斗牌',
    normal: '通用战斗牌',
    temporary: '临时牌',
    supply: '物资卡',
    basic: '基础牌',
    cash: '旧版现金',
};
const scopeOf = (card) => (card.chapter && card.role === 'normal' ? 'chapter' : card.role);
const fixedReward = (card) =>
    card.role === 'normal' && !card.chapter && !card.synthesisOnly && !card.fist;
const locked = (card) => Object.hasOwn(SYSTEM_ROLES, card.id);
const book = () => work.data.cards;
const inSupply = () => ui.page === 'supplies';
const slot = () => (inSupply() ? 'supply' : 'card');
const index = () => ui[slot()];
export const current = () => book().cards[index()];
const path = () => 'cards.cards.' + index() + '.';
const saved = (card) => work.base.cards.cards.some((c) => c.id === card.id);
const changed = (card) =>
    JSON.stringify(card) !== JSON.stringify(work.base.cards.cards.find((c) => c.id === card.id)) ||
    starter(card) !== (work.base.cards.labyrinth.starter[card.id] ?? 0) ||
    book().labyrinth.discoveryPool.includes(card.id) !==
        work.base.cards.labyrinth.discoveryPool.includes(card.id);
export const starter = (card) => book().labyrinth.starter[card.id] ?? 0;
export const included = (card) =>
    card.role === 'supply' ? card.reward : book().labyrinth.discoveryPool.includes(card.id);
export function membership(card, enabled) {
    if (card.role === 'supply') {
        card.reward = enabled;
        return;
    }
    const profile = book().labyrinth;
    if (enabled && isLabyrinthRewardCard(card) && !included(card))
        profile.discoveryPool.push(card.id);
    if (!enabled) profile.discoveryPool = profile.discoveryPool.filter((id) => id !== card.id);
}
export function resetFilter() {
    Object.assign(ui, { filter: '', type: '', scope: 'all' });
}
export function selectCard(i) {
    ui[slot()] = i;
    ui.preview = {};
    ui.drawer = false;
    ui.revealCard = true;
}
function matchesType(card) {
    const value = ui.type.trim().toLowerCase();
    if (!value || value === '全部类型') return true;
    const candidates = [
        card.effect.type,
        card.role,
        ...['chapter', 'fist', 'canSynthesize', 'synthesisOnly'].filter((k) => card[k]),
    ];
    return (
        filterTypes.some(
            ([title, keys]) =>
                candidates.includes(keys.split(' ')[0]) &&
                (title + ' ' + keys).toLowerCase().includes(value)
        ) ||
        (card.tag + ' ' + (conditions[card.effect.labyrinth?.rule] ?? ''))
            .toLowerCase()
            .includes(value)
    );
}
function filtered() {
    const q = ui.filter.trim().toLowerCase();
    const resolved = cardSearchValues();
    return book()
        .cards.map((card, i) => ({ card, i }))
        .filter(({ card: c }) => {
            if (inSupply() && c.role !== 'supply') return false;
            if (
                (ui.scope === 'deck' && !starter(c)) ||
                (ui.scope === 'pool' && !included(c)) ||
                (ui.scope === 'dirty' && !changed(c))
            )
                return false;
            if (!ui.type && !q) return true;
            const shown = resolved(c);
            return (
                matchesType(shown) &&
                [
                    c.name,
                    c.id,
                    shown.tag,
                    effects[c.effect.type],
                    EFFECT_NAMES[c.effect.type],
                    roles[scopeOf(c)],
                    conditions[c.effect.labyrinth?.rule],
                    grades[c.rarity ?? 'common'],
                    shown.summary,
                    shown.text,
                ].some((v) => v?.toLowerCase().includes(q))
            );
        })
        .sort((a, b) => Number(!!b.card.chapter) - Number(!!a.card.chapter));
}
function row(card, i) {
    const supply = card.role === 'supply';
    const tag = supply
        ? `价值 ${card.supplyValue} 点`
        : card.role === 'cash'
          ? '遗物'
          : effects[card.effect.type];
    const status = starter(card)
        ? '起手 ×' + starter(card)
        : included(card)
          ? supply
              ? '搜刮'
              : '奖励池'
          : card.fist?.type === 'finisher'
            ? '收招'
            : card.role === 'temporary'
              ? '临时'
              : card.chapter
                ? '迷宫'
                : card.synthesisOnly
                  ? '合成'
                  : '';
    return `<button class="card-row" data-action="card" data-key="${i}" data-id="${esc(card.id)}" ${selected(i === index())} title="${esc(card.name + ' · ' + card.id)}">
        ${picture(card)}<span class="row-info"><b>${esc(card.name || '未命名')}${changed(card) ? '<i class="edited"></i>' : ''}</b>
        <small><i class="grade ${card.rarity ?? 'common'}"></i>${esc(tag)}${status ? ' · ' + esc(status) : ''}</small></span>
        <span class="row-cost" title="${supply ? '重量' : '体力费用'}">${icon(supply ? 'box' : 'flame', 14)}${esc((supply ? card.weight : card.cost) ?? '–')}</span></button>`;
}
function library() {
    const supplies = inSupply();
    return `<aside class="library" aria-label="卡牌库">
        <div class="library-top"><div class="section-head"><h1>${supplies ? '物资卡库' : '卡牌库'}<small id="card-count"></small></h1>
        <div class="new-card">${btn('新建', supplies ? 'add-supply' : 'add', 'plus', '', 'subtle', `id="${supplies ? 'add-supply' : 'add'}" aria-label="新增${supplies ? '物资卡' : '卡牌'}"`)}
        ${supplies ? '' : action('down', '按类型新建', 'add-kind')}</div>
        ${item('close', '收起卡牌库', 'data-action="close-list"')}</div>
        ${search('filter', '搜索名称、ID 或效果', 'id="search"')}
        ${
            !supplies
                ? `<div class="filter-group"><label>${icon('filter', 15)}
            <input type="search" id="type-search" aria-label="搜索卡牌类型" data-search="type" placeholder="全部类型" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="type-options" aria-expanded="false" value="${esc(ui.type)}">${icon('down', 14)}</label>
            <div id="type-options" class="options" role="listbox" hidden></div></div>`
                : ''
        }
        ${tabs('scope', [['all', '全部'], ...(supplies ? [] : [['deck', '起手']]), ['pool', supplies ? '搜刮' : '入池'], ['dirty', '已改']], 'scope-tabs')}</div>
        <div class="card-list" id="card-list" data-scroll="library"></div>
        <div class="library-bottom">${icon('layers', 15)}<span id="total-count"></span>${link(supplies ? '管理投放' : '起手牌组', 'rewards', supplies ? 'supply' : 'starter')}</div>
    </aside>`;
}
function refreshList(reveal = false) {
    const rows = filtered();
    const pos = rows.findIndex((r) => r.i === index());
    const list = $('#card-list');
    $('#card-count').textContent = rows.length;
    $('#total-count').textContent =
        '共 ' + book().cards.filter((c) => !inSupply() || c.role === 'supply').length + ' 张';
    $('#position').textContent = (pos < 0 ? '—' : pos + 1) + ' / ' + rows.length;
    list.innerHTML = rows.length
        ? rows.map(({ card, i }) => row(card, i)).join('')
        : empty('没有匹配的卡牌', btn('清除筛选', 'clear-filter'));
    for (const el of all('[data-action="cycle"]')) el.disabled = rows.length < 1;
    if (reveal) list.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
}
export function typeOptions(move = 0) {
    const list = $('#type-options');
    if (!list) return;
    const input = $('#type-search');
    if (move === 'close') {
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        return;
    }
    const q = ui.type.toLowerCase().trim();
    const choices = filterTypes.filter(([name, keys]) =>
        (name + ' ' + keys).toLowerCase().includes(q)
    );
    if (q && !choices.some((row) => !row[1])) choices.push(filterTypes[0]);
    if (!move || list.hidden) {
        list.innerHTML = choices
            .map(
                ([name, keys], i) =>
                    `<button role="option" id="type-${i}" data-action="choose-type" data-key="${keys ? name : ''}" aria-selected="false">${name}</button>`
            )
            .join('');
        ui.typePos = -1;
    }
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (!move) return;
    const opts = all('button', list);
    ui.typePos =
        ui.typePos < 0 && move < 0
            ? opts.length - 1
            : (ui.typePos + move + opts.length) % opts.length;
    for (const [i, btn] of opts.entries())
        btn.setAttribute('aria-selected', String(i === ui.typePos));
    const current = opts[ui.typePos];
    input.setAttribute('aria-activedescendant', current.id);
    current.scrollIntoView({ block: 'nearest' });
}
function compass() {
    const ticks = Array.from(
        { length: 120 },
        (_, i) =>
            `<path transform="rotate(${i * 3})" d="M0 -240v-${i % 5 ? 4 : 10}" stroke-opacity="${i % 5 ? 0.45 : 1}"/>`
    ).join('');
    const points = Array.from(
        { length: 8 },
        (_, i) =>
            `<g transform="rotate(${45 * i})"><path d="M0-276 6-243 0-219-6-243Z M0-276V-219 M-11-243H11"/><circle cy="-243" r="3" fill="currentColor"/></g>`
    ).join('');
    return `<svg class="celestial" viewBox="-290 -290 580 580" aria-hidden="true" stroke="currentColor" stroke-width=".85" fill="none">
        <circle r="257" opacity=".45"/><circle r="237"/><circle r="230" opacity=".5"/>
        <path opacity=".43" d="M0-226 226 0 0 226-226 0Z M160-160V160H-160V-160Z"/><circle r="181" stroke-dasharray="2 6"/>
        ${ticks}${points}</svg>`;
}
const instrument = compass();
function stage() {
    return `<section class="stage" aria-label="卡面预览">
        <div class="stage-heading"><h2>${icon('eye', 18)}卡面预览</h2>
            <div class="inline">${action('left', '上一张', 'cycle', '-1')}<span id="position"></span>${action('right', '下一张', 'cycle', '1')}</div></div>
        <div class="stage-center">${instrument}<div id="main-face"></div></div>
        <div id="stage-meta"></div>
        <div class="stage-tools">
            ${isBattleCard(current()) ? btn('试牌', 'try-card', 'cross', '', 'try-card') : ''}
            ${btn('说明', 'details', 'chapter', '', '', 'id="preview-detail-toggle" aria-label="查看说明"')}
            ${btn('试配', 'dress', 'layers')}
            ${btn('对比', 'compare', 'compare')}
            ${btn('放大', 'zoom', 'expand')}
        </div>
        <div class="stage-footer" id="deck-summary"></div>
    </section>`;
}
export function trialDialog() {
    const { encounters, camp, chapter, limits } = work.data;
    const card = current();
    const size = Math.min(5, limits.combat.drawPerTurn, limits.combat.handLimit);
    const pool = book().cards.filter(isBattleCard);
    const options = [['', '不添加'], ...pool.map((c) => [c.id, c.name + ' · ' + c.cost + ' 体力'])];
    const previous = ui.trials?.[card.id];
    const defaultCards = card.fist
        ? ['fist_left_hook', 'fist_right_hook', 'fist_straight', 'fist_parry']
        : card.effect.rage
          ? ['shield_spear', 'lab_guard_vitals', 'attack']
          : ['lab_throw_stone', 'lab_guard_vitals', 'lab_blood_erosion', 'attack'];
    const choices = defaultCards.filter((id) => id !== card.id && pool.some((c) => c.id === id));
    const tier = work.data.camp.autoEntry
        .map((id) => camp.entryTiers[id])
        .find((t) => t.cost <= chapter.initialSupplies);
    const enemy = encounters.enemies[previous?.enemy] ? previous.enemy : ui.enemy;
    const others = Array.from({ length: Math.max(0, size - 1) }, (_, i) =>
        select('搭配牌 ' + (i + 1), '@trial.' + i, options, {
            value: previous ? previous.extra[i] : choices[i],
            attrs: 'data-trial-card',
        })
    ).join('');
    modal(
        '试牌 · ' + card.name,
        `<div class="detail-layout"><div>${face(card)}</div><div class="stack">
        ${select(
            '首战对手',
            '@trial.enemy',
            Object.entries(encounters.enemies).map(([id, r]) => [id, r.title]),
            { value: enemy, attrs: 'id="trial-enemy"' }
        )}
        ${others}
        ${note('本次只带选中的牌，全部发到手上。采用' + (tier?.name ?? '当前') + '档，每回合 ' + (tier?.stamina ?? '—') + ' 体力。正式牌组和存档不变。')}
        ${card.cost > tier?.stamina ? note('当前卡牌费用高于每回合体力，可搭配回体力的牌。') : ''}
    </div></div>`,
        btn('进入首战', 'trial', 'play', '', 'primary'),
        'face-dialog'
    );
}
function refreshFace(card) {
    if (!card) return;
    $('#main-face').innerHTML =
        `<button data-action="zoom" aria-label="放大卡面">${face(card, { ...ui.preview, main: true })}</button>`;
    const preview = Object.keys(ui.preview).length;
    const model = modelFor(card);
    $('#stage-meta').innerHTML =
        `<span class="grade ${ui.preview.rarity ?? card.rarity ?? 'common'}">${grades[ui.preview.rarity ?? card.rarity ?? 'common']}</span>
        <span>${esc(model.tag || model.plaqueLabel)}</span>
        ${preview ? btn('还原试配', 'reset-preview', 'reload') : ''}`;
    const cards = book().cards;
    const deck = Object.values(book().labyrinth.starter).reduce((sum, n) => sum + n, 0);
    const supplies = cards.filter((c) => c.role === 'supply');
    const count = book().labyrinth.discoveryPool.length;
    $('#deck-summary').innerHTML = (
        inSupply()
            ? [
                  ['box', '物资种类', supplies.length, 'supply'],
                  ['rewards', '搜刮池', supplies.filter(included).length, 'supply'],
                  ['supply', '背包容量', work.data.limits.inventory.bagCapacity, 'limits'],
              ]
            : [
                  ['layers', '起手牌组', deck, 'starter'],
                  ['rewards', '战斗奖励', count, 'battle'],
                  ['recipes', '合成配方', book().recipes.length, 'recipes'],
              ]
    )
        .map(
            ([symbol, label, value, key]) =>
                `<button data-goto="${['limits', 'recipes'].includes(key) ? key : 'rewards'}" data-target="${key}">${icon(symbol, 19)}<span>${label}</span><b>${value}</b></button>`
        )
        .join('');
}
function showFitting(card) {
    const model = modelFor(card);
    const choices = (field, items, active) =>
        `<div class="fitting-options">${Object.entries(items)
            .map(
                ([key, label]) =>
                    `<button data-action="fit" data-key="${key}" data-fit="${field}" aria-pressed="${key === active}">${field === 'rarity' ? `<i class="grade ${key}"></i>` : ''}${label}</button>`
            )
            .join('')}</div>`;
    modal(
        '卡面试配',
        `<div class="detail-layout"><div>${face(card, ui.preview)}</div><div>
        ${note('仅在此处预览，不改变牌的类型、品级或费用。')}
        ${sect('帘布颜色', choices('rarity', grades, ui.preview.rarity ?? card.rarity ?? 'common'))}
        ${sect('帘布造型', choices('type', Object.fromEntries(Object.keys(types).map((k) => [k, types[k] + ' · ' + shapes[k]])), ui.preview.type ?? model.frameType))}
        ${sect('条件反馈', choices('condition', { none: '无条件', unmet: '未触发', ready: '已就绪' }, ui.preview.condition ?? model.conditionState))}
        </div></div>`,
        btn('还原', 'reset-preview', 'reload') +
            '<button class="btn primary" data-close>完成试配</button>',
        'face-dialog'
    );
}

function rarity(card) {
    if (!['supply', 'normal'].includes(card.role)) return '';
    return `<div class="field"><span>稀有度</span><div class="rarity-choices">${Object.entries(
        grades
    )
        .map(
            ([grade, label]) =>
                `<button class="grade ${grade}" data-action="rarity" data-key="${grade}" aria-pressed="${(card.rarity ?? 'common') === grade}">${label}</button>`
        )
        .join('')}</div></div>`;
}
function basic(card) {
    const p = path(),
        supply = card.role === 'supply',
        lockedId = saved(card),
        fixed = locked(card);
    const pos = scopeOf(card),
        type = card.effect.type;
    const allowed =
        fixed || supply || card.fist
            ? [type]
            : pos === 'temporary'
              ? ['damage', 'block', 'heal']
              : [
                    'damage',
                    'block',
                    'heal',
                    'equip',
                    'draw',
                    'strength',
                    ...(card.chapter ? ['skill', 'power'] : []),
                ];
    const amountKey = {
        damage: '基础伤害',
        block: '基础格挡',
        heal: '回复血量',
        draw: '抽牌数量',
        strength: '获得力量',
    };
    const main = supply
        ? grid(
              num('单张重量', p + 'weight', 1, work.data.limits.inventory.bagCapacity),
              num('兑换物资点', p + 'supplyValue', 1, 999)
          )
        : grid(
              select(
                  '效果类型',
                  p + 'effect.type',
                  allowed.map((k) => [k, effects[k]]),
                  { readonly: allowed.length === 1, field: 'effect.type' }
              ),
              num('体力费用', p + 'cost', 0, 99, {
                  readonly: ['basic', 'cash'].includes(card.role),
              }),
              amountKey[type] ? num(amountKey[type], p + 'effect.amount', 1, 999) : '',
              type === 'damage'
                  ? num('攻击段数', p + 'effect.hits', 1, 20, { fallback: 1, optional: 1 })
                  : '',
              type === 'equip'
                  ? num('占用武器槽', p + 'weaponSlots', 1, work.data.limits.combat.weaponCapacity)
                  : '',
              type === 'equip'
                  ? num('装备力量', p + 'effect.equippedStrength', 0, 999, {
                        fallback: 0,
                        optional: 0,
                    })
                  : '',
              card.effect.labyrinth
                  ? select('附加效果', p + 'effect.labyrinth.rule', ruleChoices(card))
                  : '',
              hasRuleAmount(card.effect.labyrinth)
                  ? num('附加数值', p + 'effect.labyrinth.amount', 1, 12)
                  : ''
          );
    return `<div class="base-panel">
        ${grid(textField('卡牌名称', p + 'name', { max: 18, attrs: 'required' }), textField('分类标签', p + 'tag', { max: 32, placeholder: '如 攻击 · 镇静' }))}
        ${!lockedId ? textField('卡牌 ID', p + 'id', { value: card.proposedId ?? card.id, max: 48, hint: '以小写字母开头，保存后编号固定。', attrs: 'required' }) : ''}
        ${rarity(card)}
        ${main}
        ${
            !supply && type !== 'none'
                ? `<div class="rule-call"><div>${icon('star', 15)}<span id="live-summary">${esc(modelFor(card).tooltips[0].body)}</span></div>
            <button data-ui="tab" data-key="effects">调整效果${icon('right', 14)}</button></div>`
                : ''
        }
        <div class="field"><span>卡面插画</span>
            <button class="art-chooser" data-action="choose-art" aria-label="更换插画">${picture(card)}
                <span><b>${esc(frameName(frameId(card)))}</b><small>${card.artKey ? '指定图集插画' : hasFrame(card.id) || frameId(card) !== card.art ? '自动匹配专用图' : '使用备用插画'}</small></span>
                <span>更换 ${icon('right', 14)}</span></button>
        </div>
        ${supply ? '' : textField('卡面简述', p + 'summary', { optional: '', placeholder: '留空时使用效果说明' })}
        ${textField(supply ? '物品说明' : '详细描述', p + 'text', { rows: 3, max: 80, placeholder: '可选，补充特殊规则或使用条件', meta: '显示最多 80 字' })}
        ${grid(
            select(
                '备用插画',
                p + 'art',
                ART_IDS.map((k) => [k, artLabels[k] ?? k])
            ),
            textField('标识色', p + 'color', { type: 'color' })
        )}
        ${note('已指定或自动匹配的插画优先。标识色与稀有度独立。')}
    </div>`;
}
function ruleChoices(card) {
    const optional = !['skill', 'power'].includes(card.effect.type);
    return [
        ...(optional ? [['', '无附加效果']] : []),
        ...Object.entries(LABYRINTH_RULES)
            .filter(([, allowed]) => allowed.includes(card.effect.type))
            .map(([key]) => [key, conditions[key]]),
    ];
}
function equipment(card) {
    const ids = generatedCards(card.effect);
    const choices = book().cards.filter((c) => c.role === 'temporary');
    return sect(
        '武器生成规则',
        `<div class="stack">${grid(
            num('生成间隔（回合）', path() + 'generateEvery', 1, 99, { fallback: 1, optional: 1 }),
            select(
                '提供蓄势',
                '@weapon-rage',
                [
                    ['auto', '跟随槽位'],
                    ['on', '启用'],
                    ['off', '停用'],
                ],
                { value: card.rageWeapon === undefined ? 'auto' : card.rageWeapon ? 'on' : 'off' }
            )
        )}
        ${note('按装备后的回合数计算。跟随槽位时，占两格或更多的武器提供蓄势。')}${ids
            .map(
                (id, i) => `<div class="sort-row">
        ${select(
            '第 ' + (i + 1) + ' 张',
            '@generated.' + i,
            choices.filter((c) => c.id === id || !ids.includes(c.id)).map((c) => [c.id, c.name]),
            { value: id }
        )}
        ${orderControls('move-generated', i, ids.length)}</div>`
            )
            .join('')}
        ${btn('添加临时牌', 'add-generated', 'plus', '', 'subtle', disabled(ids.length === choices.length))}
        ${note('到期后按列表顺序生成。可在卡牌库新建临时牌。')}</div>`
    );
}
function fistPanel(card) {
    const f = card.fist,
        p = path() + 'fist.';
    const finish = f.type === 'finisher',
        parry = finish && f.combo.startsWith('parry');
    const keys = finish
        ? Object.keys(FINISHER_TIERS)
        : f.type === 'move'
          ? FIST_MOVES
          : SUPPORT_ACTIONS;
    return sect(
        '拳流派',
        `<div class="stack">
        ${select(
            finish ? '收招条件' : f.type === 'move' ? '基础招式' : '辅助动作',
            p + (finish ? 'combo' : f.type === 'move' ? 'move' : 'action'),
            keys.map((k) => [k, fistLabels[k]])
        )}
        ${
            finish
                ? grid(
                      num('临时版费用', p + 'temporaryCost', 0, Math.max(0, card.cost - 1)),
                      parry
                          ? num('每张增加格挡', p + 'blockPerCard', 0, 99, {
                                fallback: 0,
                                optional: 0,
                            })
                          : num('每段增加伤害', p + 'damagePerHit', 0, 99, {
                                fallback: 0,
                                optional: 0,
                            }),
                      parry ? num('部分格挡反击', p + 'counter.partial', 1, 999) : '',
                      parry ? num('完全格挡追加', p + 'counter.extra', 0, 999) : ''
                  )
                : ''
        }
        ${note('每种招式、收招和辅助动作只能绑定一张卡。更换绑定后，需同时调整重复项。')}
        ${f.action === 'recover-stamina' ? link('调整换气回复量', 'limits') : ''}</div>`
    );
}
const hasRuleAmount = (lab) =>
    lab &&
    !['next-skill-free', 'discard-to-top', 'calibrate-attack', 'retain-hand'].includes(lab.rule);
function effectPanel(card) {
    const p = path() + 'effect.',
        e = card.effect;
    const numOpt = (label, key, max = 999) =>
        num(label, p + key, 0, max, { fallback: 0, optional: 0 });
    const rules = ruleChoices(card);
    const lab = e.labyrinth;
    const variable = hasRuleAmount(lab);
    return join([
        card.fist ? fistPanel(card) : '',
        card.chapter && rules.some(([k]) => k)
            ? sect(
                  '迷宫附加效果',
                  grid(
                      select('触发规则', p + 'labyrinth.rule', rules, { full: true }),
                      variable ? num('效果数值', p + 'labyrinth.amount', 1, 12) : '',
                      lab?.rule === 'calm-block'
                          ? num('镇静门槛', p + 'labyrinth.threshold', 1, 12)
                          : ''
                  ) + (lab?.rule === 'blood-erosion' ? link('调整蚀血百分比', 'limits') : '')
              )
            : '',
        e.type === 'damage'
            ? sect(
                  '复合攻击',
                  grid(
                      numOpt('同时获得格挡', 'block'),
                      numOpt('追加抽牌', 'extraDraw', 6),
                      select('加成条件', p + 'bonusWhen', {
                          '': '无',
                          'after-attack': '本回合已攻击',
                          'behind-cover': '处于掩护后',
                      }),
                      e.bonusWhen ? num('额外伤害', p + 'bonus', 1, 99) : ''
                  ) + note('格挡和抽牌设为 0 即可关闭。')
              )
            : '',
        e.type === 'damage'
            ? sect(
                  '蓄势',
                  toggle('启用蓄势强化', '@rage', { value: !!e.rage }) +
                      (e.rage
                          ? grid(
                                num(
                                    '触发层数',
                                    p + 'rage.threshold',
                                    1,
                                    work.data.limits.combat.rageLimit
                                ),
                                numOpt('强化伤害', 'rage.damage'),
                                num('最大生命伤害比例', p + 'rage.damagePercentMaxHp', 0, 1, {
                                    step: 0.01,
                                    fallback: 0,
                                    optional: 0,
                                    hint: '0.05 代表 5%',
                                }),
                                numOpt('防御复制次数', 'rage.copyDefenseTimes', 9)
                            ) + link('调整蓄势上限', 'limits')
                          : '')
              )
            : '',
        e.type === 'equip' ? equipment(card) : '',
        isBattleCard(card) && ['strength', 'heal'].includes(e.type)
            ? toggle('每张每场限用一次', path() + 'oncePerBattle', { optional: false })
            : '',
        sect(
            '游戏内说明',
            `<p class="readout" id="live-summary">${esc(modelFor(card).tooltips[0].body)}</p>`
        ),
        note('卡面与详情会跟随已引用的参数。自定义说明可在基本属性中点「＋数值」。'),
    ]);
}
function references(card) {
    const rows = cardReferences(book(), card.id).filter((s) => s !== '随机奖励池');
    if (card.role === 'supply' && card.reward) rows.unshift('搜刮物资池');
    return rows.length ? rows.map((s) => `<li>${esc(s)}</li>`).join('') : '<li>暂无引用</li>';
}
function placement(card) {
    const p = path(),
        supply = card.role === 'supply';
    const role = scopeOf(card),
        normal = card.role === 'normal';
    const eligible = supply || isLabyrinthRewardCard(card);
    const allowRole = !locked(card) && !card.fist && !supply;
    return join([
        select(
            '卡牌身份',
            '@role',
            allowRole
                ? ['chapter', 'normal', 'temporary'].map((k) => [k, roles[k]])
                : [[role, roles[role]]],
            { field: 'role', value: role, readonly: !allowRole }
        ),
        eligible
            ? sect(
                  supply ? '物资投放' : '焦土迷宫',
                  `<div class="stack">${toggle(supply ? '加入搜刮物资池' : '加入随机奖励池', '@membership', { field: 'reward', value: included(card) })}
            ${num('奖励权重', p + 'rewardWeight', 0.01, 100, { fallback: 1, step: 0.01, hint: '同一稀有度内，权重越高越容易出现。' })}
            ${role === 'chapter' ? num('起手数量', '@starter', 0, 20, { value: starter(card), hint: '0 表示不在起手牌组。至少保留一张攻击牌。' }) : ''}
            ${link('查看整组投放', 'rewards', supply ? 'supply' : 'battle')}</div>`
              )
            : '',
        card.fist?.type === 'finisher'
            ? sect(
                  '解锁奖励',
                  num('奖励权重', p + 'rewardWeight', 0.01, 100, { fallback: 1, step: 0.01 }) +
                      note('战斗中首次生成临时版后解锁。')
              )
            : '',
        !supply && !card.chapter && card.fist?.type !== 'finisher' && isBattleCard(card)
            ? sect(
                  '合成',
                  toggle('可作为合成材料', p + 'canSynthesize', { optional: false }) +
                      (normal && !card.fist
                          ? toggle('合成探索专用', p + 'synthesisOnly', { optional: false })
                          : '') +
                      link('打开配方', 'recipes')
              )
            : '',
        !card.chapter && !card.fist && !supply
            ? sect(
                  '兼容配置',
                  `<div class="stack">
            ${isBattleCard(card) ? num('旧版初始数量', p + 'initialCount', card.role === 'basic' ? 1 : 0, 8, { readonly: !!card.synthesisOnly }) : ''}
            ${!['basic', 'temporary'].includes(card.role) ? num('旧版重量', p + 'weight', 0, work.data.limits.inventory.bagCapacity) : ''}
            ${normal ? toggle('旧版奖励标记', p + 'reward', { field: 'legacy-reward' }) : ''}
            ${card.role === 'temporary' && !locked(card) ? toggle('合成探索专用', p + 'synthesisOnly', { optional: false }) : ''}
            ${select(
                '固定搜刮奖励',
                'cards.fixedReward',
                book()
                    .cards.filter(fixedReward)
                    .map((c) => [c.id, c.name]),
                { field: 'fixedReward' }
            )}
            ${note('旧版初始数量与奖励标记用于兼容。正式战斗牌不计负重。')}</div>`
              )
            : '',
        sect('引用位置', `<ul class="references" id="references">${references(card)}</ul>`),
    ]);
}
function inspector(card) {
    const options = [
        ['basic', '基本属性'],
        ...(card.role === 'supply' || card.role === 'cash' ? [] : [['effects', '战斗效果']]),
        ['placement', '投放与引用'],
    ];
    if (!options.some(([v]) => v === ui.tab)) ui.tab = 'basic';
    const blocked = locked(card) || card.fist?.type === 'move' || card.fist?.type === 'finisher';
    return `<aside class="inspector" aria-label="卡牌属性编辑">
        <div class="inspector-heading"><div><h1 id="inspector-title">${esc(card.name)}</h1>
        <code id="preview-id" title="已保存的卡牌 ID 保持稳定">${saved(card) ? icon('lock', 12) : ''}${esc(card.id)}</code></div>
        <div class="inline">${item('copy', '复制卡牌', `id="duplicate" data-action="duplicate" ${disabled(!!card.fist)}`)}
        ${item('delete', '删除卡牌', `id="delete" data-action="delete" ${disabled(blocked)}`)}</div></div>
        ${tabs('tab', options)}
        <div id="inspector-content" data-scroll="inspector-${ui.tab}">${ui.tab === 'basic' ? basic(card) : ui.tab === 'effects' ? effectPanel(card) : placement(card)}</div>
    </aside>`;
}

function setupEffect(card, type) {
    const e = {
        type,
        amount: ['damage', 'block', 'heal', 'draw', 'strength'].includes(type) ? 1 : 0,
    };
    delete card.weaponSlots;
    delete card.rageWeapon;
    delete card.generateEvery;
    delete card.oncePerBattle;
    if (type === 'equip') {
        card.weaponSlots = 1;
        e.generatedCards = [book().cards.find((c) => c.role === 'temporary').id];
    }
    if (type === 'skill' || type === 'power')
        e.labyrinth = { rule: type === 'power' ? 'draw-on-defer' : 'calm', amount: 1 };
    card.effect = e;
}
function switchRole(card, value) {
    card.role = value === 'temporary' ? 'temporary' : 'normal';
    if (value === 'chapter') {
        card.chapter = 'ashen-labyrinth';
        delete card.canSynthesize;
        delete card.synthesisOnly;
        card.reward = false;
        card.initialCount = 0;
        card.weight = 0;
    } else {
        delete card.chapter;
        delete card.effect.labyrinth;
        delete book().labyrinth.starter[card.id];
        if (['skill', 'power'].includes(card.effect.type)) setupEffect(card, 'damage');
        if (value === 'temporary') {
            delete card.rarity;
            delete card.canSynthesize;
            delete card.oncePerBattle;
            delete card.rewardWeight;
            card.initialCount = 0;
            card.weight = 0;
            card.reward = false;
            membership(card, false);
            if (!['damage', 'block', 'heal'].includes(card.effect.type))
                setupEffect(card, 'damage');
        }
    }
}
function setGenerated(card, ids) {
    delete card.effect.generatedCard;
    card.effect.generatedCards = ids;
}
function swapFist(card, key, value) {
    const f = card.fist;
    f[key] = value;
    const parry = value.startsWith('parry');
    const target =
        key === 'action'
            ? value === 'after-finisher'
                ? 'draw'
                : 'skill'
            : parry
              ? 'block'
              : 'damage';
    if (card.effect.type !== target) {
        setupEffect(card, target);
        delete card.effect.labyrinth;
    }
    if (key === 'combo') {
        if (parry) {
            f.counter ??= { partial: 1, extra: 0 };
            delete f.damagePerHit;
        } else {
            delete f.counter;
            delete f.blockPerCard;
        }
    }
}
function setCardId(card, value) {
    const old = card.id;
    const safe =
        /^[a-z][a-z0-9_-]{1,47}$/.test(value) &&
        !(value in Object.prototype) &&
        !['prototype', 'lab_spare_parts'].includes(value) &&
        !saved({ id: value }) &&
        !book().cards.some((c) => c !== card && c.id === value);
    // Keep the last usable reference while the user is typing a partial or duplicate ID.
    if (!safe) {
        card.proposedId = value;
        return;
    }
    delete card.proposedId;
    if (old === value) return;
    card.id = value;
    const { starter: deck, discoveryPool: pool } = book().labyrinth;
    if (Object.hasOwn(deck, old))
        book().labyrinth.starter = Object.fromEntries(
            Object.entries(deck).map(([id, n]) => [id === old ? value : id, n])
        );
    book().labyrinth.discoveryPool = pool.map((id) => (id === old ? value : id));
    if (book().fixedReward === old) book().fixedReward = value;
    for (const c of book().cards)
        if (generatedCards(c.effect).includes(old))
            setGenerated(
                c,
                generatedCards(c.effect).map((id) => (id === old ? value : id))
            );
    for (const r of book().recipes)
        for (const row of [...r.materials, ...r.products]) if (row.card === old) row.card = value;
}
export function editCard(key, value) {
    const card = current(),
        p = path(),
        e = card.effect;
    if (key === '@weapon-rage') {
        put(p + 'rageWeapon', value === 'auto' ? undefined : value === 'on');
        return;
    }
    if (key === '@membership') membership(card, value);
    else if (key === '@starter') {
        if (value === 0) delete book().labyrinth.starter[card.id];
        else book().labyrinth.starter[card.id] = value;
    } else if (key === '@role') switchRole(card, value);
    else if (key === '@rage') {
        if (value)
            e.rage = {
                threshold: work.data.limits.combat.rageLimit,
                damage: Math.min(999, e.amount * 2),
            };
        else delete e.rage;
    } else if (key.startsWith('@generated.')) {
        const ids = generatedCards(e);
        ids[Number(key.split('.')[1])] = value;
        setGenerated(card, ids);
    } else if (key === p + 'id') setCardId(card, value);
    else if (key === p + 'effect.type') setupEffect(card, value);
    else if (key === p + 'effect.bonusWhen') {
        if (!value) {
            delete e.bonusWhen;
            delete e.bonus;
        } else {
            e.bonusWhen = value;
            e.bonus ??= 1;
        }
    } else if (key === p + 'effect.labyrinth.rule') {
        if (value)
            e.labyrinth = {
                rule: value,
                amount: 1,
                ...(value === 'calm-block' ? { threshold: 2 } : {}),
            };
        else delete e.labyrinth;
    } else if (['fist.move', 'fist.combo', 'fist.action'].some((k) => key === p + k))
        swapFist(card, key.split('.').pop(), value);
    else {
        put(key, value);
        if (key === p + 'synthesisOnly' && value) card.initialCount = 0;
    }
}
function addCard(supply, source, kind = 'damage') {
    const id = uniqueId(
        supply ? 'supply' : 'card',
        [...book().cards, ...work.base.cards.cards].map((c) => c.id)
    );
    const data = source
        ? {
              ...copy(source),
              id,
              name: source.name.slice(0, 15) + ' 副本',
              initialCount: 0,
              reward: false,
          }
        : {
              id,
              name: supply ? '新物资卡' : '新卡牌',
              tag: supply ? '物资' : '攻击',
              chapter: 'ashen-labyrinth',
              role: supply ? 'supply' : 'normal',
              cost: supply ? 0 : 1,
              weight: supply ? 1 : 0,
              art: supply ? 'cash' : 'attack',
              color: supply ? '#9aaf8c' : '#b97b58',
              text: '',
              effect: supply ? { type: 'none', amount: 0 } : { type: 'damage', amount: 3 },
              initialCount: 0,
              reward: false,
              ...(supply ? { supplyValue: 1 } : {}),
          };
    if (!source && !supply && kind !== 'damage') {
        if (kind === 'temporary') {
            switchRole(data, 'temporary');
            data.name = '新临时牌';
            data.cost = 0;
            data.tag = '战斗临时牌';
            data.art = 'slash';
        } else if (kind === 'material') {
            switchRole(data, 'normal');
            data.name = '新材料牌';
            data.canSynthesize = true;
            data.tag = '攻击 · 合成材料';
        } else if (kind === 'support') {
            const free = SUPPORT_ACTIONS.find(
                (action) => !book().cards.some((c) => c.fist?.action === action)
            );
            switchRole(data, 'normal');
            data.name = '新辅助牌';
            data.fist = { type: 'support', action: free };
            data.reward = true;
            swapFist(data, 'action', free);
            data.tag = '拳流派 · 辅助';
        } else {
            setupEffect(data, kind);
            data.name = '新' + effects[kind] + '牌';
            data.tag = effects[kind];
            data.art = {
                equip: 'knife',
                block: 'dodge',
                heal: 'repair',
                strength: 'heavy',
                draw: 'cash',
                power: 'battery',
                skill: 'evade',
            }[kind];
        }
    }
    if (source) {
        delete data.proposedId;
        if (source.role === 'basic') data.role = 'normal';
        if (source.role === 'cash')
            Object.assign(data, {
                role: 'supply',
                chapter: 'ashen-labyrinth',
                weight: 1,
                supplyValue: 1,
            });
        if (hasFrame(frameId(source)) && frameId(source) !== source.art)
            data.artKey = frameId(source);
    }
    mutate(source ? '复制卡牌' : '新建卡牌', () => {
        book().cards.push(data);
        selectCard(book().cards.length - 1);
        ui.tab = 'basic';
        resetFilter();
        ui.focusNew = true;
    });
}
function artPicker(card) {
    const keys = [
        ...new Set([
            ...Object.keys(ui.art.paintings?.cards ?? {}),
            ...Object.keys(ui.art.craft?.cards ?? {}),
        ]),
    ];
    modal(
        '选择卡面插画',
        `<div class="art-catalog">
        <button data-action="use-art" data-key="" aria-pressed="${!card.artKey}">${picture({ ...card, artKey: undefined })}<span>自动匹配</span></button>
        ${keys.map((id) => `<button data-action="use-art" data-key="${esc(id)}" title="${esc(id)}" aria-pressed="${card.artKey === id}">${picture({ id, art: id })}<span>${esc(frameName(id))}</span></button>`).join('')}
    </div>`,
        '',
        'gallery'
    );
}
export async function cardAction(act, key, button) {
    const card = current();
    if (act === 'card') selectCard(Number(key));
    else if (act === 'cycle') {
        const rows = filtered();
        if (!rows.length) return;
        const i = rows.findIndex((r) => r.i === index());
        selectCard(rows[i < 0 ? 0 : (i + Number(key) + rows.length) % rows.length].i);
    } else if (act === 'choose-type') {
        ui.type = key;
        ui.revealCard = true;
    } else if (act === 'clear-filter') resetFilter();
    else if (act === 'add-kind') {
        const kinds = [
            ['damage', '攻击', 'cross'],
            ['block', '格挡', 'shield'],
            ['equip', '武器', 'flame'],
            ['skill', '技能', 'star'],
            ['power', '能力', 'dot'],
            ['strength', '力量', 'up'],
            ['draw', '抽牌', 'layers'],
            ['heal', '修复', 'heart'],
            ['supply', '物资', 'supply'],
            ['temporary', '临时牌', 'clock'],
            ['material', '合成材料', 'recipes'],
        ];
        if (SUPPORT_ACTIONS.some((action) => !book().cards.some((c) => c.fist?.action === action)))
            kinds.push(['support', '拳法辅助', 'link']);
        return modal(
            '按类型新建',
            `<div class="kinds">${kinds.map(([value, title, symbol]) => btn(title, 'new-kind', symbol, value)).join('')}</div>`
        );
    } else if (act === 'new-kind') {
        $('#modal').close();
        addCard(key === 'supply', null, key);
    } else if (act === 'add' || act === 'add-supply' || act === 'duplicate')
        addCard(
            act === 'add-supply' || (act === 'duplicate' && card.role === 'supply'),
            act === 'duplicate' ? card : null
        );
    else if (act === 'delete') {
        const refs = cardReferences(book(), card.id).filter(
            (s) =>
                s.includes('生成牌') ||
                s.includes('配方') ||
                s === '固定搜刮奖励' ||
                s.includes('地下迷宫基础牌组')
        );
        if (refs.length) {
            modal(
                '先调整引用',
                `<p>以下内容仍在使用「${esc(card.name)}」。</p><ul>${refs.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`,
                link('查看投放', 'rewards', 'starter') + link('配方', 'recipes')
            );
            return;
        }
        if (
            !(await confirmAction(
                '删除「' + card.name + '」？',
                '同时移出奖励池。已在存档中的卡可能无法恢复，暂停投放可保留其编号。'
            ))
        )
            return;
        mutate('删除卡牌', () => {
            membership(card, false);
            delete work.data.artwork.aliases[card.id];

            book().cards.splice(index(), 1);
            selectCard(Math.min(index(), book().cards.length - 1));
        });
    } else if (act === 'rarity') {
        mutate('修改稀有度', () => {
            card.rarity = key;
        });
        delete ui.preview.rarity;
    } else if (act === 'choose-art') return artPicker(card);
    else if (act === 'use-art') {
        mutate('更换插画', () => put(path() + 'artKey', key || undefined));
        $('#modal').close();
    } else if (act === 'details') return showDetails(card);
    else if (act === 'dress') return showFitting(card);
    else if (act === 'fit') {
        ui.preview[button.dataset.fit] = key;
        refreshFace(card);
        return showFitting(card);
    } else if (act === 'reset-preview') {
        ui.preview = {};
        $('#modal').close();
    } else if (act === 'zoom')
        return modal(
            '卡面预览',
            `<div class="zoom">${face(card, ui.preview)}</div>`,
            '',
            'zoom-dialog'
        );
    else if (act === 'compare') {
        const original = work.base.cards.cards.find((c) => c.id === card.id);
        if (!original) return notice('新卡还没有已保存的版本。');
        return modal(
            '卡面对比',
            `<div class="compare">${[
                [original, work.base, '已保存'],
                [card, work.data, '当前草稿'],
            ]
                .map(
                    ([c, data, title]) =>
                        `<div><h3>${title}</h3>${face(c, { data })}<p>${esc(modelFor(c, data).tooltips[0].body)}</p></div>`
                )
                .join('')}</div>`,
            '',
            'face-dialog'
        );
    } else if (act === 'move-generated' || act === 'add-generated') {
        mutate('调整生成牌', () => {
            const ids = generatedCards(card.effect);
            if (act === 'move-generated') reorder(ids, Number(key), button.dataset.move);
            else
                ids.push(
                    book().cards.find((c) => c.role === 'temporary' && !ids.includes(c.id)).id
                );
            setGenerated(card, ids);
        });
    } else return false;
    return true;
}
export function cardPage() {
    if (!current() || (inSupply() && current().role !== 'supply'))
        ui[slot()] = book().cards.findIndex((c) => !inSupply() || c.role === 'supply');
    if (!current()) return empty('物资卡库为空', btn('新建物资卡', 'add-supply', 'plus'));
    return `<div id="workspace" class="studio" data-scroll="studio-${index()}">
        <div class="mobile-row"><button data-action="open-list">${icon('list')}${inSupply() ? '物资卡库' : '卡牌库'}${icon('down', 14)}</button>
        ${action('left', '上一张', 'cycle', '-1')}<b id="compact-name">${esc(current().name)}</b>${action('right', '下一张', 'cycle', '1')}</div>
        <div class="scrim" data-action="close-list"></div>${library()}${stage()}${inspector(current())}
    </div>`;
}
export function refreshCards(reveal = false, onlyList = false) {
    if (!$('#workspace')) return;
    refreshList(reveal);
    if (onlyList) return;
    const card = current();
    refreshFace(card);
    $('#inspector-title').textContent = card.name || '未命名';
    if (!saved(card)) $('#preview-id').textContent = card.proposedId ?? card.id;
    $('#compact-name').textContent = card.name || '未命名';
    const summary = $('#live-summary');
    if (summary) summary.textContent = modelFor(card).tooltips[0].body;
    if ($('#references')) $('#references').innerHTML = references(card);
}
