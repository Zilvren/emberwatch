import { work, ui } from './workshop.js';
import { esc, num, textField, grid, sect, note, link } from './forms.js';
import {
    projectMonsterTurn,
    scaledEnemyHealth,
    openingArmor,
    traitRange,
    isReliefHit,
} from '/shared/encounter-patterns.js';

export const battleLabels = {
    formations: '双怪整场数值',
    moves: '招式名称',
    cycle: '基础攻击循环',
    deepHealthBonus: '第二层起生命增幅（%）',
    phaseTurns: '首领每阶段轮数',
    shell: '入场或铸锁护甲',
    snap: '断线伤害',
    pairCover: '双怪拾灰护甲',
    cover: '临时护甲',
    sand: '砂眼伤害',
    tusk: '补咬伤害',
    pairTusk: '双怪补咬伤害',
    echo: '每声伤害',
    leak: '每轮砂甲递减',
    nail: '钉子伤害',
    squeeze: '盘紧加伤上限',
    interval: '盘紧间隔',
    recoil: '撞墙自损',
    ember: '余焰伤害',
    burn: '点灯自损',
    relief: '可选减伤',
    rune: '每道印伤害',
    backlash: '自身损血',
    heat: '每次升温加伤',
    heatCap: '升温次数上限',
    melt: '每次升温减甲',
    chant: '每声吟唱伤害',
    voices: '长啸段数',
    bones: '骨刺数量',
    boneDamage: '每根骨刺伤害',
    gate1: '一阶段闸甲',
    gate2: '二阶段闸甲',
    gate3: '三阶段闸甲',
    rock: '碎石伤害',
    plate1: '一阶段盘甲',
    plate2: '二阶段盘甲',
    plate3: '三阶段盘甲',
    weight1: '一阶段砸击加伤',
    weight2: '二阶段砸击加伤',
    weight3: '三阶段砸击加伤',
    bell: '每口钟伤害',
    echo1: '一阶段回音（%）',
    echo2: '二阶段回音（%）',
    echo3: '三阶段回音（%）',
    step: '击落骨卒所需伤害',
    piece: '骨卒伤害',
    cuePeriod: '白卒出现间隔',
};
const roster = () => work.data['suit-enemies'];
const library = () => work.data['suit-traits'];
export function fieldsForTrait(id, key, options = {}) {
    const { min, max, step } = traitRange(id, key);
    const tip =
        key === 'relief'
            ? '填 0 可关闭此机会。错过不会加伤。'
            : key === 'cuePeriod'
              ? '请填 3 的倍数，保证白卒过河。'
              : '';
    return num(battleLabels[key] ?? key, 'suit-traits.traits.' + id + '.' + key, min, max, {
        meta: key,
        hint: tip,
        step,
        ...options,
    });
}
function budget(group, index) {
    return roster().formations[group].cycle[index];
}
export function changeCycle(path, value) {
    if (!path.startsWith('@cycle.') && !path.startsWith('@pairCycle.')) return false;
    const parts = path.split('.'),
        i = Number(parts.at(-2)),
        field = Number(parts.at(-1));
    const cycle =
        parts[0] === '@cycle'
            ? roster().enemies[ui.suitMonster].cycle
            : budget(parts[1], Number(parts[2]));
    const both = Array.isArray(cycle[i]) ? [...cycle[i]] : [cycle[i], 1];
    both[field] = value;
    cycle[i] = both[1] === 1 ? both[0] : both;
    return true;
}
export function cycleControls(id, group = '', slot = 0) {
    const row = roster().enemies[id];
    const cycle = group ? budget(group, slot) : row.cycle;
    const path = group ? '@pairCycle.' + group + '.' + slot + '.' : '@cycle.';
    return cycle
        .map((hit, i) => {
            const [power, hits = 1] = [hit].flat(),
                fixed = isReliefHit(id, i);
            return `<div class="cycle-step"><b>${i + 1}</b><div class="stack">${group ? '' : textField('招式名称', 'suit-enemies.enemies.' + id + '.moves.' + i, { max: 24 })}
        ${grid(
            num('每段伤害', path + i + '.0', 1, 10000, { value: power, plain: true }),
            num('段数', path + i + '.1', 1, 20, {
                value: hits,
                plain: true,
                readonly: fixed,
                hint: fixed ? '单段可选减伤招式。' : '',
            })
        )}</div></div>`;
        })
        .join('');
}
const showHit = (hits) =>
    hits.map((h) => (h.hits === 1 ? String(h.damage) : h.damage + '×' + h.hits)).join(' ＋ ') ||
    '0';

function projection(id, key, slot, probe) {
    const table = roster(),
        book = library(),
        def = table.enemies[id],
        team = key && table.formations[key];
    const hp = team ? team.hp[slot] : def.hp,
        cycle = team ? team.cycle[slot] : def.cycle;
    const high = scaledEnemyHealth(hp, 2, id, table.deepHealthBonus);
    const boss = id[0] === 'b',
        firstOnly =
            table.first.includes(id) && ![...table.early, ...table.late].includes(id) && !team;
    const showHigh = !boss && !firstOnly && (id[0] === 's' || table.elites.includes(id));
    const maxHp = probe.deep && showHigh ? high : hp;
    const view = {
        id,
        hp: Math.max(1, maxHp - Math.min(maxHp - 1, probe.loss)),
        maxHp,
        paired: !!team,
        companionAlive: !!team && probe.partner,
        round: 1,
        armor: openingArmor(id, book),
        spent: 0,
        relieved: false,
    };
    const rows = [];
    const from = probe.round,
        until = from + Math.max(4, cycle.length);
    for (let round = 1; round < until; round++) {
        view.round = round;
        if (probe.broken) view.armor = 0;
        const r = projectMonsterTurn(view, cycle, book);
        const action = def.moves[r.action],
            extra = [];
        if (r.nextArmor) extra.push('随后得 ' + r.nextArmor + ' 甲');
        if (r.exposed) extra.push('下轮易伤');
        if (r.recoil) extra.push('自损 ' + r.recoil);
        if (r.knockdown) extra.push('骨卒已击落');
        if (r.warning) extra.push('下轮可减 ' + r.warning);
        if (r.offered) {
            const solved = projectMonsterTurn({ ...view, relieved: true }, cycle, book);
            extra.push('可减至 ' + showHit(solved.strikes));
        }
        if (round >= from)
            rows.push(
                `<tr><td>${round}</td><td>${esc(action)}${boss ? ' · ' + r.phase + ' 段' : ''}</td><td>${view.armor}</td><td>${esc(showHit(r.strikes))}</td><td>${esc(extra.join('，') || '—')}</td></tr>`
            );
        view.armor = r.nextArmor;
        if (r.knockdown) view.spent++;
    }
    return `<div class="pattern-readout"><b>${esc(def.title)}　${hp} 生命${showHigh ? '　深层 ' + high + ' 生命' : ''}</b>
        <div class="pattern-scroll"><table><thead><tr><th>轮</th><th>行动</th><th>起始甲</th><th>原始伤害</th><th>附带效果</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div>`;
}
function draw(box) {
    const key = box.dataset.formation ?? '',
        read = (k) => box.querySelector('[data-probe="' + k + '"]');
    const round = Math.min(3000, Math.max(1, Math.trunc(Number(read('round').value) || 1)));
    const opt = {
        round,
        loss: Math.max(0, Math.trunc(Number(read('loss').value) || 0)),
        broken: read('broken').checked,
        partner: read('partner')?.checked ?? false,
        deep: read('deep').checked,
    };
    try {
        const ids = key ? key.split('+') : [box.dataset.enemy];
        box.querySelector('[data-projection]').innerHTML = ids
            .map((id, i) => projection(id, key, i, opt))
            .join('');
    } catch {
        box.querySelector('[data-projection]').innerHTML = note('请先补全行动与机制的配置。');
    }
}
export function previewRounds(id, key = '') {
    return `<div class="pattern-probe" data-enemy="${esc(id)}" data-formation="${esc(key)}">
        <div class="inline"><label>起始轮 <input type="number" data-probe="round" min="1" max="3000" value="1"></label>
        <label>假设已损血 <input type="number" data-probe="loss" min="0" max="100000" value="0"></label>
        <label><input type="checkbox" data-probe="broken"> 已破甲</label>
        <label><input type="checkbox" data-probe="deep"> 第二层</label>
        ${key ? '<label><input type="checkbox" data-probe="partner" checked> 同伴在场</label>' : ''}</div>
        <div data-projection></div>${note('共用游戏的招式计算。假设血量状态不变，展示虚弱与玩家减伤前的各段伤害。试算不写入草稿。')}</div>`;
}
export function refreshPatterns() {
    document.querySelectorAll('.pattern-probe').forEach(draw);
}
document.addEventListener('input', (e) => {
    const box = e.target.closest?.('.pattern-probe');
    if (box && e.target.dataset.probe) draw(box);
});
export function formationPanels() {
    const table = roster();
    return [...new Set(table.pairs.map((ids) => ids.join('+')))]
        .map((key) => {
            const ids = key.split('+'),
                p = 'suit-enemies.formations.' + key + '.';
            const name = ids.map((id) => table.enemies[id].title).join(' ＋ ');
            return `<div class="sheet formation-budget">${sect(
                '双怪 · ' + name,
                grid(
                    num('整场物资', p + 'supplies', 1, 10000),
                    num('战斗卡候选数', p + 'rewardChoices', 0, 3)
                ) +
                    '<div class="sides">' +
                    ids
                        .map(
                            (id, i) =>
                                '<div>' +
                                sect(
                                    (i ? '后手 · ' : '先手 · ') + table.enemies[id].title,
                                    num('编组生命', p + 'hp.' + i, 1, 100000) +
                                        cycleControls(id, key, i),
                                    link('查看怪物', 'bestiary', id)
                                ) +
                                '</div>'
                        )
                        .join('') +
                    '</div>' +
                    previewRounds(ids[0], key)
            )}</div>`;
        })
        .join('');
}
