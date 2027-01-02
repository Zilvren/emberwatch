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

const marks = { monster: '普通战斗', chest: '物资箱', unknown: '未知地点' };
export function parameter(path, extra = {}) {
    const { label, min, max, step, unit } = ui.authoring.parameters[path];
    return num(label, path, min, max, { step, meta: unit, ...extra });
}
export function numbers(prefix, keys) {
    return grid(...keys.split(' ').map((k) => parameter(prefix + '.' + k)));
}
export function extraRewards() {
    return `<div class="sheet">${sect(
        '每组可选数量',
        grid(
            parameter('rewards.supplyChoices.field'),
            parameter('rewards.supplyChoices.battle'),
            parameter('rewards.battleMinimum')
        ) +
            note('搜刮只出物资卡，每组最多带走一张。战后战斗卡数量取怪物配置与保底中的较大值。') +
            link('编辑怪物战后奖励', 'bestiary') +
            toggle('未抽出物资时发放备用物资', 'rewards.stockFallback')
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
            note('先分配首领、裂隙、精英和营火，再按列表顺序循环填充。物资箱在此表示候选位置，生成参数中的两项占比决定最终数量。') +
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
    return `<div class="stack">${tabs(
        'placementTab',
        [
            ['density', '密度'],
            ['cycles', '序列'],
            ['shape', '分支'],
        ],
        'segmented'
    )}${body}</div>`;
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
    if (act === 'auth-dialogue')
        mutate('对话顺序', () => reorder(c.dialogue, Number(key), el.dataset.move));
    else if (act === 'auth-add-dialogue')
        mutate('新增守门人话题', () => c.dialogue.push({ line: '“……”', next: '继续交谈' }));
    else if (act === 'auth-sequence')
        mutate('节点顺序', () => reorder(at(el.dataset.path), Number(key), el.dataset.move));
    else if (act === 'auth-append') mutate('添加节点', () => at(key).push(el.dataset.new));
    else return false;
    return true;
}
