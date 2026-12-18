import { cardSearchValues } from './value-fields.js';
import { extraRewards } from './distribution.js';
import { isLabyrinthRewardCard, ART_IDS } from '/shared/catalog.js';
import { ui, work, mutate, put } from './workshop.js';
import {
    $,
    esc,
    icon,
    btn,
    note,
    link,
    empty,
    heading,
    tabs,
    search,
    optionList,
    num,
    grid,
    sect,
    textField,
    select,
    notice,
} from './forms.js';
import { grades, face, picture, artLabels } from './faces.js';
import { membership, included, starter } from './cards.js';

const data = () => work.data.cards;
const groups = { battle: '战斗奖励', supply: '搜刮物资', starter: '起手牌组', rules: '掉落规则' };
const starterTab = () => ui.pool === 'starter';
const active = (card) => (starterTab() ? !!starter(card) : included(card));
function eligible() {
    return data().cards.filter((c) =>
        starterTab()
            ? c.role === 'normal' && c.chapter
            : ui.pool === 'supply'
              ? c.role === 'supply'
              : isLabyrinthRewardCard(c)
    );
}
function shown() {
    const resolved = cardSearchValues();
    const q = ui.rewardSearch.trim().toLowerCase();
    return eligible().filter(
        (c) =>
            (ui.rewardFilter === 'all' || active(c) === (ui.rewardFilter === 'included')) &&
            [c.name, c.id, resolved(c).tag, grades[c.rarity ?? 'common']].some((s) =>
                s.toLowerCase().includes(q)
            )
    );
}
function listHeading() {
    const cards = eligible(),
        selected = cards.filter(active),
        values = shown();
    const n = selected.reduce((sum, c) => sum + starter(c), 0);
    const total = starterTab()
        ? `${n} 张 · ${selected.length} 种`
        : `已加入 ${selected.length} / ${cards.length}`;
    const cost =
        starterTab() && n
            ? `平均费用 ${(selected.reduce((sum, c) => sum + c.cost * starter(c), 0) / n).toFixed(2)}`
            : '';
    const fallback =
        ui.pool === 'battle' && !selected.some((c) => !c.fist)
            ? data().cards.find((c) => c.id === data().fixedReward)
            : null;
    return `<strong>${total}</strong>${cost ? `<span>${cost}</span>` : ''}
        ${fallback ? `<span>开局补入「${esc(fallback.name)}」保底</span>` : ''}
        ${ui.pool === 'supply' && !selected.length ? `<span>改用「${esc(work.data.rewards.spareParts.name)}」</span>` : ''}
        <span>显示 ${values.length} 张</span>`;
}
function gridCards() {
    const cards = shown();
    return cards.length
        ? cards
              .map((c) => {
                  const on = active(c);
                  const toggle = `<label title="${esc((on ? '移出' : '加入') + groups[ui.pool])}">
            <input type="checkbox" data-bind="@membership.${esc(c.id)}" aria-label="${esc(c.name)}" ${on ? 'checked' : ''}>
            ${face(c)}<span class="picked">${icon(on ? 'check' : 'plus', 15)}${on ? '已加入' : '加入'}</span></label>`;
                  const count = starterTab()
                      ? num(c.name + ' · 起手数量', '@starter.' + c.id, 0, 20, {
                            value: starter(c),
                        })
                      : `<div class="weight-tag"><i class="grade ${c.rarity ?? 'common'}"></i> 权重 ${c.rewardWeight ?? 1}</div>`;
                  return `<section class="pool-card ${on ? 'in-pool' : ''}" data-pool-id="${esc(c.id)}">
            ${toggle}<div class="pool-caption">${count}${link('编辑', c.role === 'supply' ? 'supplies' : 'cards', c.id, 'external')}</div>
        </section>`;
              })
              .join('')
        : empty('当前筛选没有卡牌', btn('清除筛选', 'clear-reward'));
}
function ruleFields() {
    const prefix = 'rewards.';
    const tier = (key, title) =>
        sect(
            title,
            `<div class="matrix-rows">
        <div><span>稀有度</span><span>浅层</span><span>深层</span></div>${[
            'common',
            'rare',
            'scarce',
        ]
            .map((grade) => {
                const fraction = grade === 'scarce';
                const p = prefix + 'grades.' + key + '.' + grade + '.';
                return `<div><b class="grade ${grade}">${grades[grade]}${fraction ? '概率' : '权重'}</b>
                ${[0, 1].map((i) => num(title + ' · ' + grades[grade] + (i ? '深层' : '浅层'), p + i, 0, fraction ? 1 : 100000, { plain: true, step: fraction ? 0.001 : 0.01 })).join('')}</div>`;
            })
            .join('')}</div>`
        );
    const item = prefix + 'spareParts.';
    return `<div class="rule-layout">
        <div class="sheet">
            ${sect(
                '区域深度',
                `<div class="fields third">${[
                    ['low', '低风险'],
                    ['high', '高风险'],
                    ['core', '核心区'],
                ]
                    .map(([k, t]) => num(t, prefix + 'depth.' + k, 0, 1, { step: 0.01 }))
                    .join('')}</div>` + note('0 取浅层配置，1 取深层配置。中间值按比例插值。')
            )}
            ${tier('battle', '战斗卡')}${tier('supply', '物资卡')}
            ${note('普通、稀有使用相对权重。罕见按每组单独判定，0.05 代表 5%。')}
        </div>
        <div class="stack">
            <div class="sheet" id="probability">${charts()}</div>${extraRewards()}
            <div class="sheet">${sect('合成材料', num('配套材料奖励权重倍率', 'rewards.synthesisBoost', 1, 100, { hint: '数值 1 代表不加权。已触发的倍率保存在当趟存档里。' }), link('调整配方', 'recipes'))}</div>
            <div class="sheet">${sect(
                '搜刮物资点与战斗卡',
                `<div class="stack">${[
                    ['chest', '古石匣'],
                    ['unknown', '未知地点'],
                ]
                    .map(
                        ([k, t]) =>
                            `<div class="fields third">${num(t + '下限', prefix + 'fieldSupplies.' + k + '.0')}${num('上限', prefix + 'fieldSupplies.' + k + '.1')}${num('候选张数', prefix + 'fieldChoices.' + k, 0, 3)}</div>`
                    )
                    .join('')}
                ${num('兼容地图 · 发现候选数', prefix + 'fieldChoices.discovery', 0, 3)}
                ${link('编辑怪物战后奖励', 'enemies')}</div>`
            )}</div>
            <div class="sheet">${sect(
                '备用物资',
                grid(
                    textField('卡名', item + 'name', { max: 18 }),
                    textField('分类标签', item + 'tag', { max: 32 }),
                    num('重量', item + 'weight', 1, work.data.limits.inventory.bagCapacity),
                    num('兑换价值', item + 'supplyValue', 1, 999),
                    select(
                        '插画',
                        item + 'art',
                        ART_IDS.map((k) => [k, artLabels[k]])
                    ),
                    textField('标识色', item + 'color', { type: 'color' }),
                    textField('物品说明', item + 'text', { max: 80, rows: 2, full: true })
                ),
                picture(work.data.rewards.spareParts)
            )}
                ${note('候选数大于 0 且开启备用物资时，空池发放这一张。固定编号 lab_spare_parts。')}</div>
        </div>
    </div>`;
}
function charts() {
    const { grades, depth } = work.data.rewards;
    return sect(
        '稀有度分布',
        `<div class="chart-stack">${Object.entries({ battle: '战斗卡', supply: '物资卡' })
            .map(
                ([key, name]) =>
                    `<h4>${name}</h4>${Object.entries({
                        low: '低风险',
                        high: '高风险',
                        core: '核心区',
                    })
                        .map(([region, title]) => {
                            const weight = (grade) => {
                                const [a, b] = grades[key][grade];
                                return a + (b - a) * depth[region];
                            };
                            const sum = weight('common') + weight('rare'),
                                rare = sum
                                    ? Math.min(100, Math.max(0, (weight('rare') / sum) * 100))
                                    : 0;
                            return `<div class="prob-line"><span>${title}</span><div class="bar"><i style="width:${sum ? 100 - rare : 0}%"></i><i style="width:${rare}%"></i></div>
                <span>稀有 ${sum ? rare.toFixed(1) + '%' : '—'}</span><span>罕见 ${(100 * weight('scarce')).toFixed(1)}%</span></div>`;
                        })
                        .join('')}`
            )
            .join('')}</div>` +
            note(
                '灰蓝条展示普通和稀有都可选时的相对比例，右侧显示罕见卡单独判定的概率。未计算空池和收招保底。'
            )
    );
}
export function rewardsPage() {
    const settings = ui.pool === 'rules';
    return `<div id="reward-workspace" class="collection-page">
        <div class="collection-tools">
            ${heading('rewards', '牌组与奖励', '', tabs('pool', Object.entries(groups), 'segmented'))}
            ${
                settings
                    ? ''
                    : `<div class="pool-tools">
                <div id="reward-pool-count">${listHeading()}</div>
                ${search('rewardSearch', '搜索卡名或稀有度')}
                <select id="reward-filter" aria-label="加入状态" data-search="rewardFilter">${optionList({ all: '全部卡牌', included: '已加入', excluded: '未加入' }, ui.rewardFilter)}</select>
                ${starterTab() ? '' : btn('加入筛选结果', 'mass-pool', 'plus', 'on') + btn('移出筛选结果', 'mass-pool', 'minus', 'off')}
            </div>`
            }
        </div>
        <div class="scroll-page" data-scroll="pool-${ui.pool}" id="reward-scroll">
            ${settings ? ruleFields() : `<div id="reward-grid">${gridCards()}</div>`}
        </div>
    </div>`;
}
export function refreshRewards(input) {
    if (ui.pool === 'rules') {
        $('#probability').innerHTML = charts();
        return;
    }
    $('#reward-pool-count').innerHTML = listHeading();
    if (input?.dataset.bind?.startsWith('@starter.')) {
        const row = input.closest('.pool-card');
        const on = Number(input.value) > 0;
        row.classList.toggle('in-pool', on);
        $('input[type=checkbox]', row).checked = on;
        $('.picked', row).innerHTML = icon(on ? 'check' : 'plus', 15) + (on ? '已加入' : '加入');
    } else $('#reward-grid').innerHTML = gridCards();
}
export function rewardEdit(key, value) {
    const [what, id] = key.split('.');
    if (!what.startsWith('@')) return put(key, value);
    const card = data().cards.find((c) => c.id === id);
    if (what === '@starter' || starterTab()) {
        const n = what === '@starter' ? value : Number(value);
        if (n === 0) delete data().labyrinth.starter[id];
        else data().labyrinth.starter[id] = n;
    } else membership(card, value);
}
export function rewardAction(act, key) {
    if (act === 'clear-reward') {
        ui.rewardFilter = 'all';
        ui.rewardSearch = '';
    } else if (act === 'mass-pool') {
        const result = shown();
        if (!result.length) return false;
        mutate('批量调整' + groups[ui.pool], () =>
            result.forEach((c) => membership(c, key === 'on'))
        );
        notice('已处理 ' + result.length + ' 张卡，可撤销。');
    } else return false;
    return true;
}
