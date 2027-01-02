import { SUIT_STATS, SUITS, printSuitCard } from '/shared/suit-cards.js';
import { ui, work, mutate, copy } from './workshop.js';
import {
    $,
    esc,
    icon,
    btn,
    item,
    action,
    disabled,
    selected,
    tabs,
    search,
    num,
    ruleSizeField,
    select,
    textField,
    toggle,
    grid,
    sect,
    note,
    link,
    optionList,
    empty,
    modal,
} from './forms.js';
import { instrument, selectCard, current } from './cards.js';
import { face, grades, supplyGrades, picture, suitPicture, professionTabs } from './faces.js';
import {
    ownerField,
    ownerName,
    suitOptions as suits,
    suitKey as color,
    inGroup as belongs,
    cardRows as everyCard,
    inRewardPool,
    cardCount,
    sharedStarterEnabled,
    starterField,
    deckCount,
    careerRewards,
    followCard,
} from './card-ownership.js';
import { isSharedCard, isProfession } from '/shared/professions.js';

export const labels = {
    cost: '体力费用',
    damage: '伤害',
    hits: '攻击段数',
    block: '格挡',
    draw: '抽牌',
    boost: '强化值',
    bonus: '额外数值',
    next: '下回合',
    weak: '虚弱',
    vulnerable: '易伤',
    dye: '染牌张数',
    energy: '回复体力',
    chips: '获得筹码',
    cashLimit: '兑现上限（枚）',
    chipsPerDraw: '每多抽一张所需筹码',
    lostChipsPerDamage: '每点增伤所需亏损（枚）',
    onSuitPlaysPerHit: '每次额外攻击所需主动当令牌（张）',
    matchThreshold: '减费所需其他同色手牌（张）',
    matchDiscount: '同色减费（点）',
    lossStep: '每组亏损筹码（枚）',
    lossLimit: '亏损筹码消耗上限（枚）',
    singleWinEnergy: '单押获胜回复体力',
    dualWinEnergy: '双押获胜回复体力',
    returnBonusPercent: '返还加成（%）',
    reduction: '减伤',
    debt: '预支还款',
    type: '类别',
    rank: '牌阶',
    rarity: '稀有度',
    starter: '起手张数',
    upText: '升级说明',
    name: '名称',
    text: '规则说明',
    suit: '花色',
    all: '全体目标',
    target: '指定目标',
    exhaust: '消耗',
    code: '编号',
};
const types = { attack: '攻击', skill: '技能', power: '能力', joker: '双面' };
const ranks = { basic: '基础', ...grades };
const catalog = () => work.data['four-suit-cards'];
const index = () =>
    Math.max(
        0,
        catalog().findIndex((c) => c.code === ui.suitCode)
    );
const card = () => catalog()[index()];
const path = () => 'four-suit-cards.' + index() + '.';
const changed = (row, i) => JSON.stringify(work.base['four-suit-cards'][i]) !== JSON.stringify(row);
export const countOf = (row) =>
    Array.isArray(row.starter) ? row.starter.reduce((n, v) => n + (v || 0), 0) : row.starter;
function printedSearch(row) {
    try {
        return [false, true].map(plus => printSuitCard(row, plus).text.replace(/\s+/g, '')).join(' ');
    } catch {
        // The raw templates are still searchable while a draft reference is incomplete.
        return '';
    }
}
export function professionSearch() {
    return catalog().map((r) => ({
        page: 'profession',
        key: r.code,
        group: ownerName(r),
        title: r.name,
        symbol: 'cards',
        tags: [
            r.text,
            r.upText,
            printedSearch(r),
            types[r.type],
            ranks[r.rarity],
            suits[color(r)],
            'suit_' + r.code.toLowerCase(),
        ].join(' '),
    }));
}
const active = () => (ui.page === 'profession' ? card() : current());
const typesForCatalog = { ...types, equip: '武器', supply: '物资', other: '其他' };
const kindOf = (r) =>
    r.type ??
    (r.role === 'supply'
        ? 'supply'
        : ({
              damage: 'attack',
              skill: 'skill',
              power: 'power',
              equip: 'equip',
              heal: 'skill',
              block: 'skill',
              draw: 'skill',
          }[r.effect?.type] ?? 'other'));
function visible() {
    const q = ui.suitQuery.trim().toLowerCase();
    return everyCard().filter(
        (r) =>
            (ui.suitGroup === 'all' || belongs(r, ui.suitGroup)) &&
            (!ui.suitType || kindOf(r) === ui.suitType) &&
            (!ui.suitGrade || (r.rarity ?? (r.role === 'supply' ? 'common' : 'basic')) === ui.suitGrade) &&
            (!ui.suitFilter || color(r) === ui.suitFilter) &&
            (ui.suitScope === 'all' ||
                (ui.suitScope === 'dirty'
                    ? r.code
                        ? changed(r, catalog().indexOf(r))
                        : JSON.stringify(r) !==
                          JSON.stringify(work.base.cards.cards.find((b) => b.id === r.id))
                    : ui.suitScope === 'start'
                      ? cardCount(r) > 0
                      : inRewardPool(r))) &&
            [
                r.name,
                r.code,
                r.id,
                r.tag,
                r.role === 'supply' ? supplyGrades[r.rarity ?? 'common'] : '',
                r.summary,
                r.text,
                r.upText,
                q && r.code ? printedSearch(r) : '',
                ownerName(r),
                suits[color(r)],
                isSharedCard(r)
                    ? '共用 共有 ' +
                      ['magician', 'warrior']
                          .map((key) => work.data['camp-presentation'][key].name)
                          .join(' ')
                    : '',
                r.code ? 'suit_' + String(r.code).toLowerCase() : '',
            ]
                .join(' ')
                .toLowerCase()
                .includes(q)
    );
}
function list() {
    const rows = visible();
    return (
        rows
            .map((row) => {
                const stock = row.role === 'supply',
                    cost = stock ? row.weight : [row.cost].flat()[0];
                const owner = isSharedCard(row) ? '共用' : ownerName(row);
                const detail = [
                    owner,
                    stock
                        ? '物资卡'
                        : cardCount(row)
                          ? '起手 ×' + cardCount(row)
                          : inRewardPool(row)
                            ? '奖励'
                            : row.role === 'temporary'
                              ? '生成'
                              : '',
                ]
                    .filter(Boolean)
                    .join(' · ');
                const modified = row.code
                    ? changed(row, catalog().indexOf(row))
                    : JSON.stringify(row) !==
                      JSON.stringify(work.base.cards.cards.find((c) => c.id === row.id));
                const mark = color(row) ?? 'neutral';
                return `<button class="card-row" data-action="suit-open" data-key="${esc(row.code ?? row.id)}" ${selected(row === active())}>
            ${row.code ? suitPicture(row.code) : picture(row)}<span class="row-info"><b>${esc(row.name || '未命名')}${modified ? '<i class="edited"></i>' : ''}</b>
            <small><i class="grade ${esc(row.rarity ?? 'common')}"></i>${row.code ? esc(row.code) + ' · ' : ''}${typesForCatalog[kindOf(row)]} · ${esc(detail)}</small></span>
            <span class="suit-symbol" data-suit="${esc(mark)}">${esc(mark === 'neutral' ? '' : mark)}</span>
            <span class="row-cost" title="${stock ? '重量' : '费用'}">${esc(cost ?? '–')}</span></button>`;
            })
            .join('') || empty('没有匹配的牌', btn('清除筛选', 'suit-clear', 'reload'))
    );
}
export function clearCatalog(group = 'all') {
    ui.suitGroup = group;
    if (isProfession(group)) ui.profession = group;
    ui.suitType = ui.suitQuery = ui.suitFilter = ui.suitGrade = '';
    ui.suitScope = 'all';
}
function openRow(row) {
    if (!row) return;
    const next = row.code ? 'profession' : row.role === 'supply' ? 'supplies' : 'cards';
    if (ui.page !== next) ui.tab = 'basic';
    ui.page = next;
    followCard(row);
    if (row.code) ui.suitCode = row.code;
    else selectCard(work.data.cards.cards.indexOf(row));
    ui.drawer = false;
    ui.revealCard = true;
}
export function groups() {
    const count = (key) => everyCard().filter((r) => belongs(r, key)).length;
    return [
        ['all', '全部', everyCard().length],
        ['shared', '共用', count('shared')],
        ['magician', work.data['camp-presentation'].magician.name, count('magician')],
        ['warrior', work.data['camp-presentation'].warrior.name, count('warrior')],
        ['temporary', '临时牌', count('temporary')],
        ['stock', '物资卡', count('stock')],
    ];
}
function filter(key, caption, items) {
    return `<select data-search="${key}" aria-label="${caption}">${optionList({ '': caption, ...items }, ui[key])}</select>`;
}
export function library() {
    const stock = ui.suitGroup === 'stock',
        warrior = ui.suitGroup === 'warrior';
    const options = stock ? supplyGrades : ui.suitGroup === 'all' ? { ...ranks, red: supplyGrades.red } : ranks;
    return `<aside class="library"><div class="library-top"><div class="section-head"><h1>卡牌库 <small id="card-count">${visible().length}</small></h1>
        ${stock ? btn('新建物资', 'add-supply', 'plus') : btn('新建卡牌', 'add', 'plus')}
        ${item('close', '收起卡牌库', 'data-action="close-list"')}</div>
        <div class="card-groups">${groups()
            .map(
                ([key, label, n]) =>
                    `<button data-action="suit-group" data-key="${key}" aria-pressed="${ui.suitGroup === key}">${esc(label)} <strong>${n}</strong></button>`
            )
            .join('')}</div>
        ${search('suitQuery', '搜索全部牌名、编号或效果', 'id="search"')}
        <div class="suit-filters" ${warrior || stock ? 'style="grid-template-columns:1fr 1fr"' : ''}>${filter('suitType', '类型', typesForCatalog)}${warrior || stock ? '' : filter('suitFilter', '花色', suits)}${filter('suitGrade', '稀有度', options)}</div>
        ${tabs(
            'suitScope',
            [
                ['all', '全部'],
                ['start', '起手'],
                ['reward', '入池'],
                ['dirty', '已改'],
            ],
            'scope-tabs'
        )}</div>
        <div id="card-list" class="card-list" data-scroll="suit-list">${list()}</div>
        <div class="library-bottom">${icon('layers')}共 ${everyCard().length} 种${link('管理奖励', 'rewards', 'rules')}</div></aside>`;
}
export function refreshLibrary() {
    const rows = visible(),
        i = rows.indexOf(active());
    $('#card-list').innerHTML = list();
    $('#card-count').textContent = rows.length;
    $('#position').textContent = (i < 0 ? '—' : i + 1) + ' / ' + rows.length;
}
function illustration(row, plus) {
    return face(row, { plus });
}
function description(row, plus) {
    try {
        return esc(printSuitCard(row, plus).text);
    } catch {
        return '请补齐参数并检查引用。';
    }
}
function meta() {
    const r = card();
    return `<span class="grade ${r.rarity}">${ranks[r.rarity]}</span><span>${types[r.type]}</span><span>${isSharedCard(r) ? '全职业共用' : suits[color(r)]}</span>`;
}
function mainFace() {
    return `<button data-action="suit-compare" aria-label="对照普通与升级版">${face(card(), { plus: ui.suitPrint === 'plus', hand: true, reportSize: true })}</button>`;
}
function ruleSizes(p) {
    return grid(
        ruleSizeField('普通版描述字号', p + 'ruleFontSize'),
        ruleSizeField('升级版描述字号', p + 'upRuleFontSize')
    );
}
function numbers(c, p) {
    const controls = SUIT_STATS.filter((k) => Object.hasOwn(c, k)).map((k) => {
        const v = c[k],
            label = labels[k] || k,
            pair = Array.isArray(v),
            min = ['hits', 'onSuitPlaysPerHit', 'matchThreshold', 'matchDiscount',
                'cashLimit', 'chipsPerDraw', 'lostChipsPerDamage', 'lossStep', 'lossLimit'].includes(k) ? 1 : 0;
        return `<div class="suit-stat"><div><b>${esc(label)}</b><code>{${k}}</code></div>
        <div class="suit-values ${pair ? '' : 'joined'}">${
            pair
                ? [0, 1]
                      .map((i) =>
                          num((i ? '升级' : '普通') + label, p + k + '.' + i, min, 999, {
                              plain: true,
                          })
                      )
                      .join('')
                : num('共用' + label, p + k, min, 999, { plain: true })
        }</div>
        ${item(pair ? 'link' : 'layers', pair ? '共用普通值' : '分别设置普通与升级值', `data-action="suit-pair" data-key="${k}"`)}</div>`;
    });
    return `${ruleSizes(p)}<div class="suit-key"><span>牌效参数</span><span>普通</span><span>升级</span></div>${controls.join('')}
        ${note('单栏数值由两个版本共用。点右侧图标可拆开调整，合并时沿用普通值。')}
        ${sect('完整牌效', `<div class="rule-pair" id="rule-pair">${rulePair()}</div>`, btn('编辑说明', 'suit-copy', 'ink'))}`;
}
function rulePair() {
    return [false, true]
        .map(
            (plus) =>
                `<div><small>${plus ? '升级' : '普通'}</small><p>${description(card(), plus)}</p></div>`
        )
        .join('');
}
function copyForm(c, p) {
    return (
        ruleSizes(p) + ['text', 'upText']
            .map((key, i) =>
                sect(
                    i ? '升级说明' : '普通说明',
                    textField(i ? '升级规则' : '普通规则', p + key, {
                        rows: 4,
                        optional: i ? '' : undefined,
                        placeholder: i ? '留空时沿用普通规则并读取升级数值' : '',
                    }) +
                        `<div class="ref-chips">${SUIT_STATS.filter((k) => Object.hasOwn(c, k))
                            .map(
                                (k) =>
                                    `<button data-action="suit-insert" data-target="${p + key}" data-key="${k}">＋ ${labels[k]}</button>`
                            )
                            .join('')}</div>
        <p class="live-rule" id="copy-${i}">${description(c, !!i)}</p>`
                )
            )
            .join('') + note('每行同字号、左右居中。金色「消耗」单独占最后一行，和正文一起上下居中。战斗时更新实际数值，悬停只解释相关机制。')
    );
}
function attributes(c, p) {
    const isStarter = c.starter !== undefined;
    const basic = c.code === 'B1' || c.code === 'B2';
    const spec = work.data['card-atlases'].paintings;
    const sheet = spec.sheets.find((s) => s.codes.includes(c.code));
    return `<div class="stack">${textField('卡名', p + 'name', { max: 36 })}
        ${grid(
            select(
                '卡牌类型',
                p + 'type',
                c.code === '35' ? types : { attack: '攻击', skill: '技能', power: '能力' },
                { readonly: c.code === '35' || basic }
            ),
            select('稀有度', p + 'rarity', isStarter ? { basic: '基础' } : grades, {
                readonly: isStarter,
            }),
            basic ? '' : select('花色', '@suit.color', suits, { value: color(c) }),
            textField('牌阶', p + 'rank', { optional: '', max: 12, placeholder: '无' })
        )}
        ${isStarter && sharedStarterEnabled(c) ? num('起手张数', starterField(c, '@suit.count'), 1, 12, {
            value: cardCount(c), hint: isSharedCard(c) ? '共用牌效，按当前职业配置起手张数。' : '仅加入所属职业的初始牌组。',
        }) : ''}
        ${
            basic
                ? note('基础牌的效果、插画和升级数值沿用同一份定义。')
                : toggle('打出后消耗', p + 'exhaust', { optional: false }) +
                  toggle('全体生效', p + 'all', { optional: false }) +
                  toggle('指定目标', p + 'target', {
                      value: c.target || (c.type === 'attack' && !c.all),
                      readonly: c.type === 'attack' || c.all,
                      optional: false,
                  })
        }
        ${sect('插画格位', note(sheet ? sheet.name + ' · 第 ' + (sheet.codes.indexOf(c.code) + 1) + ' 格' : '尚未关联图集'), link('调整插画', 'artwork', 'painting/' + c.code))}
        ${note('卡号关联原生结算逻辑。修改属性不会生成新的牌效脚本。')}</div>`;
}
function inspector() {
    const c = card(),
        p = path();
    return `<aside class="inspector"><div class="inspector-heading"><div><h1 id="inspector-title">${esc(c.name)}</h1><code>${esc(c.code)} · ${esc(ownerName(c))}</code></div>
        ${btn('还原此牌', 'suit-revert', 'undo', '', 'subtle', disabled(!changed(c, index())))}</div>
        ${ownerField(c, p)}
        ${tabs('suitTab', [
            ['numbers', '数值'],
            ['attributes', '属性'],
            ['copy', '规则说明'],
        ])}
        <div id="inspector-content" data-scroll="suit-${c.code}-${ui.suitTab}">${ui.suitTab === 'numbers' ? numbers(c, p) : ui.suitTab === 'attributes' ? attributes(c, p) : copyForm(c, p)}</div></aside>`;
}
export function professionPage() {
    const c = card(),
        rows = visible();
    const dir =
        action('left', '上一张', 'suit-cycle', '-1') + action('right', '下一张', 'suit-cycle', '1');
    return `<div class="studio profession" data-scroll="print-${c.code}"><div class="mobile-row"><button data-action="open-list">${icon('list')}卡牌库 ${icon('down')}</button>${dir}<b>${esc(c.name)}</b></div>
        <div class="scrim" data-action="close-list"></div>${library()}
        <section class="stage"><div class="stage-heading"><h2>${icon('eye')}卡面预览</h2><div class="inline"><span id="position">${rows.indexOf(c) + 1} / ${rows.length}</span>${dir}</div></div>
        <div class="stage-center">${instrument}<div id="main-face">${mainFace()}</div></div><div id="stage-meta">${meta()}</div>
        <div class="stage-tools">${isSharedCard(c) ? professionTabs() : ''}${tabs(
            'suitPrint',
            [
                ['base', '普通'],
                ['plus', '升级'],
            ],
            'segmented'
        )}${btn('对照', 'suit-compare', 'compare')}</div>
        <div class="stage-footer"><button data-goto="journey">${icon('layers')}起手 <b id="deck-count">${deckCount()}</b></button>
        <button data-goto="rewards">${icon('rewards')}奖励牌 <b>${careerRewards().length}</b></button>
        <button data-goto="bestiary">${icon('skull')}怪物 <b>${Object.keys(work.data['suit-enemies'].enemies).length}</b></button></div>
        </section>${inspector()}</div>`;
}
export function refreshProfession(input) {
    refreshLibrary();
    if (!input) return;
    $('#main-face').innerHTML = mainFace();
    $('#inspector-title').textContent = card().name;
    $('#stage-meta').innerHTML = meta();
    $('#deck-count').textContent = deckCount();
    $('[data-action="suit-revert"]').disabled = !changed(card(), index());
    if ($('#rule-pair')) $('#rule-pair').innerHTML = rulePair();
    for (const i of [0, 1])
        if ($('#copy-' + i)) $('#copy-' + i).innerHTML = description(card(), !!i);
}
function setStarter(c, suit, count) {
    c.starter = suit === 'neutral' ? count : SUITS.map((v) => (v === suit ? count : 0));
}
export function professionEdit(key, value) {
    const c = card();
    if (key === path() + 'ruleFontSize') ui.suitPrint = 'base';
    if (key === path() + 'upRuleFontSize') ui.suitPrint = 'plus';
    if (key === '@suit.count') setStarter(c, color(c), value);
    else if (key === '@suit.color') {
        if (c.starter !== undefined) setStarter(c, value, countOf(c));
        else c.suit = value === 'neutral' ? null : value;
    } else if (key === path() + 'all' && value) {
        c.all = true;
        delete c.target;
    } else return false;
    return true;
}
export async function professionAction(act, key, el) {
    const c = card(),
        rows = visible();
    if (act === 'suit-open' || act === 'suit-cycle') {
        if (act === 'suit-cycle' && !rows.length) return false;
        openRow(
            act === 'suit-open'
                ? rows.find((r) => (r.code ?? r.id) === key)
                : rows[(rows.indexOf(active()) + Number(key) + rows.length) % rows.length]
        );
    } else if (act === 'suit-group' || act === 'suit-clear') {
        clearCatalog(act === 'suit-clear' ? 'all' : key);
        openRow(visible()[0]);
    } else if (act === 'suit-pair')
        mutate('切换升级数值', () => {
            c[key] = Array.isArray(c[key]) ? c[key][0] : [c[key], c[key]];
        });
    else if (act === 'suit-revert')
        mutate('还原 ' + c.name, () => {
            catalog()[index()] = copy(work.base['four-suit-cards'][index()]);
            followCard(card());
        });
    else if (act === 'suit-copy') ui.suitTab = 'copy';
    else if (act === 'suit-insert') {
        const field = $('[data-bind="' + el.dataset.target + '"]');
        field.setRangeText('{' + key + '}', field.selectionStart, field.selectionEnd, 'end');
        field.focus();
        field.dispatchEvent(new Event('input', { bubbles: true }));
        return false;
    } else if (act === 'suit-compare') {
        modal(
            c.name + ' · 升级对照',
            `<div class="print-compare">${[false, true].map((plus) => `<div>${illustration(c, plus)}<p>${description(c, plus)}</p></div>`).join('')}</div>`,
            '',
            'face-dialog'
        );
        return false;
    }
    return true;
}
