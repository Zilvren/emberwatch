import { FIST_MOVES } from '/shared/card-types.js';
import { ui, work, at, mutate } from './workshop.js';
import {
    esc,
    icon,
    btn,
    link,
    tabs,
    num,
    grid,
    note,
    textField,
    select,
    sect,
    toggle,
    orderControls,
    reorder,
    disabled,
} from './forms.js';

const marks = { monster: '普通战斗', chest: '古石匣', unknown: '未知地点' };
const finishers = {
    'strike-two': '二连 · 攻击',
    'parry-two': '二连 · 招架',
    'hooks-three': '三连 · 勾拳',
    'straight-three': '三连 · 直拳',
    'parry-three': '三连 · 招架',
    'straight-four': '四连 · 直拳',
    'parry-four': '四连 · 招架',
};
export function parameter(path, extra = {}) {
    const { label, min, max, step, unit } = ui.authoring.parameters[path];
    return num(label, path, min, max, { step, meta: unit, ...extra });
}
export function numbers(prefix, keys) {
    return grid(...keys.split(' ').map((k) => parameter(prefix + '.' + k)));
}
export function extraLimits() {
    return (
        sect(
            '警示与返营',
            grid(
                parameter('limits.warnings.health'),
                parameter('limits.warnings.supplies'),
                parameter('limits.returnSeconds'),
                parameter('limits.combat.weaponCapacity')
            ) + note('武器槽需容纳当前最大武器。新版最多同时持有三件单槽武器。')
        ) +
        sect(
            '收招奖励优先级',
            note('同场解锁多张收招时优先挑选较大的值。相同数值随机选取。') +
                grid(
                    ...Object.entries(finishers).map(([k, v]) =>
                        num(v, 'limits.finishers.' + k, 1, 100)
                    )
                )
        )
    );
}
export function extraRewards() {
    return `<div class="sheet">${sect(
        '每组可选数量',
        grid(
            parameter('rewards.supplyChoices.field'),
            parameter('rewards.supplyChoices.battle'),
            parameter('rewards.battleMinimum')
        ) +
            note('候选数量可设为 0～3，每组最多带走一张。战斗卡数量取怪物配置与保底中的较大值。') +
            toggle('未抽出物资时发放备用物资', 'rewards.stockFallback') +
            toggle('本场解锁的收招优先出现', 'rewards.guaranteeFinisher')
    )}</div>`;
}
function ordered(label, path, choices, create, max = 24) {
    const list = at(path);
    return sect(
        label,
        `<div class="stack small-gap">${list
            .map(
                (value, i) => `<div class="sort-row simple">
        <span class="order-index">${String(i + 1).padStart(2, '0')}</span>
        ${select(label + ' ' + (i + 1), path + '.' + i, typeof choices === 'function' ? choices(value) : choices)}
        ${orderControls('auth-sequence', i, list.length).replaceAll(' data-move=', ` data-path="${path}" data-move=`)}</div>`
            )
            .join('')}
        ${btn('添加一项', 'auth-append', 'plus', path, 'subtle', `data-new="${esc(create)}" ${disabled(list.length >= max || !create)}`)}</div>`
    );
}
export function placement() {
    const tab = ui.placementTab,
        prefix = 'extraction.placement';
    let body;
    if (tab === 'density')
        body =
            numbers(prefix, 'highShare highMinimum elitePerHigh startBattles startChests') +
            select('主路剩余地点', prefix + '.startAfterBattles', marks) +
            note(
                '起始外环保留低危。内外环各至少分配一个高危区，精英优先占用主干。实际数量由可用位置决定。'
            );
    if (tab === 'cycles')
        body =
            note('先分配首领、裂隙、精英和营火，再按列表顺序循环填充。重复的类型可增加出现次数。') +
            [
                ['高危区叶端', 'highLeaves'],
                ['起始区支路', 'startSide'],
                ['其他低危区', 'lowPattern'],
            ]
                .map(([label, key]) => ordered(label, prefix + '.' + key, marks, 'monster'))
                .join('');
    if (tab === 'shape')
        body =
            numbers(
                prefix,
                'innerShare rotationDegrees branchChance mirrorChance riftSideBias riftJitter minSpacing'
            ) + note('内环比例会按分支容量调整。最小间距是布局目标，密集区域可能更近。');
    if (tab === 'legacy') {
        const opts = (type, icon) =>
            Object.entries(work.data.chapter.nodes)
                .filter(([, r]) => r.type === type && (!icon || r.icon === icon))
                .map(([k, r]) => [k, r.title]);
        const choices = opts('battle', 'battle');
        body =
            note('仅供原有十七层图继续深入及回归样例。左侧预览仍为当前正式地图。') +
            numbers('extraction.legacy', 'rest elite salvage restFrom restUntil eliteFrom') +
            select('休息点', 'extraction.legacy.restRoom', opts('rest')) +
            select('精英地点', 'extraction.legacy.eliteRoom', opts('battle', 'elite')) +
            select('搜刮地点', 'extraction.legacy.salvageRoom', opts('scavenge')) +
            sect(
                '固定地点',
                link('调整旧图起点', 'chapter', 'initial') +
                    select('首战房间', 'extraction.legacy.firstBattleRoom', opts('battle')) +
                    select('中段休息', 'extraction.legacy.midRestRoom', opts('rest')) +
                    select('末段休息', 'extraction.legacy.lastRestRoom', opts('rest')) +
                    select('终点首领', 'extraction.legacy.bossRoom', opts('battle'))
            ) +
            ordered('兼容战斗房间', 'extraction.legacy.battleRooms', choices, choices[0]?.[0]);
    }
    return `<div class="stack">${tabs(
        'placementTab',
        [
            ['density', '密度'],
            ['cycles', '序列'],
            ['shape', '分支'],
            ['legacy', '旧图'],
        ],
        'segmented'
    )}${body}</div>`;
}
export function mapMedia(key) {
    return (
        '/media/icons/' + work.data.artwork.mapIcons[key === 'rift' ? 'riftCrystal' : key] + '.png'
    );
}
export function priorities() {
    const c = work.data.camp;
    const list = c.autoEntry;
    const candidates = Object.entries(c.entryTiers).filter(([k]) => k !== 'emergency');
    const next = candidates.find(([k]) => !list.includes(k));
    return `<section class="sheet camp-settings">
        <div>${sect(
            '自动推荐档位',
            note('从上到下选择第一个支付得起的档位。未加入推荐的档位仍可手动选择。') +
                list
                    .map(
                        (
                            id,
                            i
                        ) => `<div class="sort-row tier-sort"><b>${i + 1}</b><span>${esc(c.entryTiers[id].name)}</span>
            <small>${esc(c.entryTiers[id].cost)} 物资点</small>
            ${id === 'emergency' ? icon('lock') : orderControls('auth-tier', i, list.length - 1, true)}</div>`
                    )
                    .join('') +
                (next
                    ? `<div class="inline">${candidates
                          .filter(([id]) => !list.includes(id))
                          .map(([id, tier]) => btn('加入' + tier.name, 'auth-add-tier', 'plus', id))
                          .join('')}</div>`
                    : '')
        )}</div>
        <div class="stack">${parameter('camp.shelfSize')}${note('只影响仓库翻页，每页最多使用六个原生位置。')}
            ${link('调整档位按钮文字', 'texts', 'groups.EntrySelection.tier')}</div>
        </section>`;
}
export function dialogues() {
    const rows = work.data.camp.dialogue;
    return `<div class="sheet dialogue-table">
      <div class="section-head"><h2>守门人 · 循环对话</h2>${btn('新增话题', 'auth-add-dialogue', 'plus', '', 'subtle', disabled(rows.length >= 64))}</div>
      ${note('交谈时从第一条开始，点击话题切到下一条，最后一条回到开头。')}
      ${rows
          .map(
              (_, i) => `<section>
        <div class="section-head"><h3>话题 ${String(i + 1).padStart(2, '0')}</h3>${orderControls('auth-dialogue', i, rows.length)}</div>
        <div class="dialogue-row">${textField('台词', 'camp.dialogue.' + i + '.line', { rows: 3, max: 300, meta: '最多 300 字' })}
        ${textField('下一个话题按钮', 'camp.dialogue.' + i + '.next', { max: 36 })}</div></section>`
          )
          .join('')}
      </div>`;
}
export function distributionAction(act, key, el) {
    const c = work.data.camp;
    if (act === 'auth-tier')
        mutate('推荐顺序', () => reorder(c.autoEntry, Number(key), el.dataset.move));
    else if (act === 'auth-add-tier') mutate('添加推荐档位', () => c.autoEntry.splice(-1, 0, key));
    else if (act === 'auth-dialogue')
        mutate('对话顺序', () => reorder(c.dialogue, Number(key), el.dataset.move));
    else if (act === 'auth-add-dialogue')
        mutate('新增守门人话题', () => c.dialogue.push({ line: '“……”', next: '继续交谈' }));
    else if (act === 'auth-sequence')
        mutate('节点顺序', () => reorder(at(el.dataset.path), Number(key), el.dataset.move));
    else if (act === 'auth-append') mutate('添加节点', () => at(key).push(el.dataset.new));
    else return false;
    return true;
}

export function fistRules() {
    const group = work.data.limits.fist,
        cards = work.data.cards.cards;
    const moves = Object.fromEntries(
        FIST_MOVES.map((id) => [id, cards.find((c) => c.fist?.move === id)?.name ?? id])
    );
    const options = Object.entries(finishers).map(([id, label]) => [
        id,
        cards.find((c) => c.fist?.combo === id)?.name ?? label,
    ]);
    const pool = (label, key) =>
        sect(
            label,
            FIST_MOVES.map((id) =>
                toggle(moves[id], '@move-pool.' + key + '.' + id, {
                    value: group[key].includes(id),
                })
            ).join('')
        );
    const paths = Object.entries(group.combos);
    const unused = options.filter(([id]) => !paths.some(([, chosen]) => chosen === id));
    const routes = [2, 3, 4]
        .map((n) =>
            sect(
                n + ' 连收招',
                grid(
                    ...paths
                        .filter(([path]) => path.split('+').length === n)
                        .map(([path]) =>
                            select(
                                path
                                    .split('+')
                                    .map((id) => moves[id])
                                    .join(' ＋ '),
                                'limits.fist.combos.' + path,
                                options
                            )
                        )
                )
            )
        )
        .join('');
    return `<div class="sides">
        <div class="sheet stack">
            <div class="section-head"><h2>18 种出招组合</h2>${btn('还原本组', 'auth-reset-value', 'undo', 'limits.fist.combos')}</div>
            ${note('每次连击中同一招只能用一次，直拳与招架互斥。新的收招会替换手中的临时收招，四连后重新计数。')}
            ${unused.length ? note('当前组合无法解锁「' + unused.map(([, v]) => v).join('」「') + '」。') : ''}
            ${routes}
        </div>
        <div class="sheet stack">
            <div class="section-head"><h2>辅助招式</h2>${btn('还原全部拳法', 'auth-reset-value', 'undo', 'limits.fist')}</div>
            ${sect('换架互转', grid(select('招式一', 'limits.fist.stance.0', moves), select('招式二', 'limits.fist.stance.1', moves)))}
            ${pool('补招可检索的招式', 'fetch')}
            ${pool('连击发现候选池', 'discovery')}
            ${note('候选池至少保留 ' + work.data.limits.combat.comboChoices + ' 种招式。变招、补招和收招的说明会随配置更新。')}
        </div>
    </div>`;
}
