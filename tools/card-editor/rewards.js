import { cardSearchValues } from './value-fields.js';
import { extraRewards, parameter } from './distribution.js';
import { ART_IDS } from '/shared/catalog.js';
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
    toggle,
    search,
    optionList,
    num,
    grid,
    sect,
    textField,
    select,
    notice,
} from './forms.js';
import { gradesFor, supplyGrades, face, picture, artLabels, professionTabs } from './faces.js';
import { membership, included } from './cards.js';
import { careerStock } from './card-ownership.js';

const data = () => work.data.cards;
const groups = { rules: '掉落规则', supply: '搜刮物资' };
const active = included;
const eligible = () => careerStock();
function shown() {
    const resolved = cardSearchValues();
    const q = ui.rewardSearch.trim().toLowerCase();
    return eligible().filter(
        (c) =>
            (ui.rewardFilter === 'all' || active(c) === (ui.rewardFilter === 'included')) &&
            [c.name, c.id, resolved(c).tag, gradesFor(c.role)[c.rarity ?? 'common']].some((s) =>
                s.toLowerCase().includes(q)
            )
    );
}
function listHeading() {
    const cards = eligible(),
        selected = cards.filter(active),
        values = shown();
    return `<strong>已加入 ${selected.length} / ${cards.length}</strong>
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
                  const count = `<div class="weight-tag"><i class="grade ${c.rarity ?? 'common'}"></i> 权重 ${c.rewardWeight ?? 1}</div>`;
                  return `<section class="pool-card ${on ? 'in-pool' : ''}" data-pool-id="${esc(c.id)}">
            ${toggle}<div class="pool-caption">${count}${link('编辑', c.role === 'supply' ? 'supplies' : 'cards', c.id, 'external')}</div>
        </section>`;
              })
              .join('')
        : empty('当前筛选没有卡牌', btn('清除筛选', 'clear-reward'));
}
const regions = { low: '低危区', high: '高危区', core: '首领奖励' };
const supplyKeys = Object.keys(supplyGrades);
const percent = (value) => Number.isFinite(value) ? Number(value.toFixed(4)) + '%' : '—';
function supplyTotals() {
    const rates = work.data.rewards.grades.supply;
    return `<span>合计</span>${Object.keys(regions).map(key => {
        const sum = supplyKeys.reduce((n, grade) => n + rates[grade][key], 0);
        return `<b class="${Math.abs(sum - 100) < 1e-8 ? 'valid' : 'invalid'}">${percent(sum)}</b>`;
    }).join('')}<span>独立判定</span>`;
}
function supplyFields() {
    const columns = { ...regions, foil: '出闪率' };
    return sect('物资卡 · 单张概率（%）', `<div class="matrix-rows supply-rates">
        <div><span>品质</span>${Object.values(columns).map(name => `<span>${name}</span>`).join('')}</div>
        ${Object.entries(supplyGrades).map(([grade, label]) => `<div>
            <b class="grade ${grade}">${label}</b>
            ${Object.keys(columns).map(key => parameter(`rewards.grades.supply.${grade}.${key}`, { plain: true })).join('')}
        </div>`).join('')}
        <div id="supply-totals" aria-live="polite">${supplyTotals()}</div>
        </div>` + note('每张独立抽取，区域列合计须为 100%。出闪率是抽中该品质后成为闪卡的概率。'));
}
function ruleFields() {
    const prefix = 'rewards.';
    const tier = (key, title) =>
        sect(
            title,
            `<div class="matrix-rows">
        <div><span>稀有度</span><span>浅层</span><span>深层</span></div>${Object.entries(gradesFor(key))
            .map(([grade, label]) => {
                const fraction = grade === 'scarce';
                const p =
                    fraction && key === 'battle' && ui.profession === 'magician'
                        ? 'suit-expedition.rareOffer.'
                        : prefix + 'grades.' + key + '.' + grade + '.';
                return `<div><b class="grade ${grade}">${label}${fraction ? '概率' : '权重'}</b>
                ${[0, 1].map((i) => num(title + ' · ' + label + (i ? '深层' : '浅层'), p + i, 0, fraction ? 1 : 100000, { plain: true, step: fraction ? 0.001 : 0.01 })).join('')}</div>`;
            })
            .join('')}</div>`
        );
    const item = prefix + 'spareParts.';
    return `<div class="section-head">${professionTabs()}${note('物资概率两职业共用。罕见战斗卡概率按职业配置。')}</div><div class="rule-layout">
        <div class="sheet">
            ${supplyFields()}
            ${sect(
                '战斗卡 · 区域深度',
                `<div class="fields third">${[
                    ['low', '低风险'],
                    ['high', '高风险'],
                    ['core', '核心区'],
                ]
                    .map(([k, t]) => num(t, prefix + 'depth.' + k, 0, 1, { step: 0.01 }))
                    .join('')}</div>` + note('0 取浅层配置，1 取深层配置。中间值按比例插值。')
            )}
            ${tier('battle', '战斗卡')}
            ${note('战斗卡：普通、稀有按相对权重抽取。罕见按每组概率判定，0.05 代表 5%。')}
        </div>
        <div class="stack">
            <div class="sheet" id="probability">${charts()}</div>${extraRewards()}
            <div class="sheet">${
                ui.profession === 'warrior'
                    ? sect(
                          '战士奖励',
                          toggle('保底发放新解锁的终结技', 'rewards.guaranteeFinisher') +
                              note('战士的首领战沿用区域概率。'),
                          link('调整战士牌池', 'cards')
                      )
                    : sect(
                          '首领战',
                          num('罕见牌出现率', 'suit-expedition.bossRareChance', 0, 1, {
                              step: 0.01,
                          }),
                          link('调整当前卡池', 'profession')
                      )
            }</div>
            <div class="sheet">${sect(
                '搜刮物资点与战斗卡',
                `<div class="stack">${parameter('rewards.fieldBattlePercent')}
                ${note('每次搜刮只判定一次。概率或该地点的候选张数为 0 时，只发物资奖励。战斗胜利奖励单独设置。')}
                ${[
                    ['chest', '古石匣'],
                    ['unknown', '未知地点'],
                ]
                    .map(
                        ([k, t]) =>
                            `<div class="fields third">${num(t + '下限', prefix + 'fieldSupplies.' + k + '.0')}${num('上限', prefix + 'fieldSupplies.' + k + '.1')}${num('候选张数', prefix + 'fieldChoices.' + k, 0, 3)}</div>`
                    )
                    .join('')}
                ${link('编辑怪物战后奖励', 'bestiary')}</div>`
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
    const supply = grades.supply;
    const present = new Set(eligible().filter(active).map(c => c.rarity ?? 'common'));
    const rows = Object.entries(regions).map(([region, title]) => {
        const rates = supplyKeys.map(key => present.has(key) ? supply[key][region] : 0);
        const total = rates.reduce((a, b) => a + b, 0);
        const valid = supplyKeys.every(k => [supply[k][region], supply[k].foil].every(v => Number.isFinite(v) && v >= 0 && v <= 100)) &&
            Math.abs(supplyKeys.reduce((n, k) => n + supply[k][region], 0) - 100) < 1e-8;
        if (!valid || !total) return `<div class="prob-line"><span>${title}</span><span>${valid ? '无可抽物资' : '检查概率'}</span></div>`;
        const foil = rates.reduce((sum, rate, i) => sum + rate * supply[supplyKeys[i]].foil, 0) / total;
        const redFoil = present.has('red') ? supply.red[region] * supply.red.foil / total : 0;
        const bars = rates.map((v, i) => `<i class="${supplyKeys[i]}" style="width:${v * 100 / total}%"></i>`).join('');
        return `<div class="prob-line"><span>${title}</span><div class="bar">${bars}</div>
            <span>闪 ${percent(foil)}</span><span>红闪 ${percent(redFoil)}</span></div>`;
    }).join('');
    const battle = Object.entries({ low: '低危区', high: '高危区', core: '首领' }).map(([region, title]) => {
        const magician = ui.profession === 'magician';
        const weight = grade => {
            if (grade === 'scarce' && magician && region === 'core') return work.data['suit-expedition'].bossRareChance;
            const [a, b] = grade === 'scarce' && magician ? work.data['suit-expedition'].rareOffer : grades.battle[grade];
            return a + (b - a) * depth[region];
        };
        const sum = weight('common') + weight('rare');
        const rare = sum ? Math.min(100, Math.max(0, weight('rare') / sum * 100)) : 0;
        return `<div class="prob-line"><span>${title}</span><div class="bar"><i style="width:${sum ? 100 - rare : 0}%"></i><i style="width:${rare}%"></i></div>
            <span>稀有 ${sum ? rare.toFixed(1) + '%' : '—'}</span><span>罕见 ${(weight('scarce') * 100).toFixed(1)}%</span></div>`;
    }).join('');
    return sect(
        '稀有度分布',
        `<div class="chart-stack"><h4>物资卡 · 每张</h4>${rows}
        <h4>战斗卡 · 每组</h4>${battle}</div>` +
            note('物资按当前职业可用的品质计算，红闪已计入闪卡。战斗卡色条表示普通与稀有的相对比例。')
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
                    : `${professionTabs()}<div class="pool-tools">
                <div id="reward-pool-count">${listHeading()}</div>
                ${search('rewardSearch', '搜索卡名或稀有度')}
                <select id="reward-filter" aria-label="加入状态" data-search="rewardFilter">${optionList({ all: '全部卡牌', included: '已加入', excluded: '未加入' }, ui.rewardFilter)}</select>
                ${btn('加入筛选结果', 'mass-pool', 'plus', 'on') + btn('移出筛选结果', 'mass-pool', 'minus', 'off')}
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
        $('#supply-totals').innerHTML = supplyTotals();
        $('#probability').innerHTML = charts();
        return;
    }
    $('#reward-pool-count').innerHTML = listHeading();
    $('#reward-grid').innerHTML = gridCards();
}
export function rewardEdit(key, value) {
    const [what, id] = key.split('.');
    if (!what.startsWith('@')) return put(key, value);
    const card = data().cards.find((c) => c.id === id);
    membership(card, value);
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
