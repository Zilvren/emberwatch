import { work, ui } from './workshop.js';
import { esc, num, textField, grid, sect, note, link } from './forms.js';
import {
    projectMonsterTurn,
    scaledEnemyHealth,
    openingArmor,
    traitRange,
    isReliefHit,
} from '/shared/encounter-patterns.js';
import { createMonsterActionPlan, usesRandomMonsterOrder } from '/shared/encounter-orders.js';
import { monsterMoveName, monsterOrderNotes, strikeBreakdown } from '/shared/encounter-readout.js';
import { renderText } from '/shared/rule-text.js';

export const battleLabels = {
    formations: '双怪整场数值',
    moves: '招式名称',
    cycle: '基础招式伤害',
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
    rock: '碎石伤害上限',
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
              : key === 'rock'
                ? '满闸甲时的伤害。按落闸前剩余比例向上取整，破甲后不追加碎石。'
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
function intentText(key, ...args) {
    return renderText(work.data.texts.groups.EnemyIntent[key], {}, args);
}

function projection(id, key, slot, probe) {
    const table = roster(),
        book = library(),
        def = table.enemies[id],
        team = key && table.formations[key];
    const hp = team ? team.hp[slot] : def.hp,
        cycle = team ? team.cycle[slot] : def.cycle;
    const high = scaledEnemyHealth(hp, 2, id, table.deepHealthBonus);
    const boss = id[0] === 'b';
    const firstOnly = table.first.includes(id) && ![...table.early, ...table.late].includes(id) && !team;
    const showHigh = !boss && !firstOnly && (id[0] === 's' || table.elites.includes(id));
    const maxHp = probe.deep && showHigh ? high : hp;
    const view = {
        id,
        hp: Math.max(1, maxHp - Math.max(probe.loss, probe.hurt ? 1 : 0)),
        maxHp,
        paired: !!team,
        group: key,
        companionAlive: !!team,
        round: 1,
        armor: openingArmor(id, book),
        spent: 0,
        relieved: false,
    };
    view.plan = createMonsterActionPlan(view, cycle, book, (probe.seed + slot) >>> 0 || 1);
    const rows = [];
    const from = probe.round;
    const until = from + 8;
    for (let round = 1; round < until; round++) {
        view.round = round;
        const fallen = team && round >= probe.fallenAt ? probe.fallen : -1;
        if (slot === fallen) {
            if (round >= from) rows.push({ round, move: '已退场', total: 0, fallen: true });
            continue;
        }
        view.companionAlive = !!team && fallen < 0;
        if (probe.broken) view.armor = 0;
        if (probe.gate !== undefined) view.armor = Math.min(view.armor, probe.gate);
        if (probe.hurt) view.plan = { ...view.plan, openingHp: Math.min(maxHp, view.hp + 1) };
        const turn = projectMonsterTurn(view, cycle, book);
        const move = monsterMoveName(id, def.moves, turn.action, turn.step, view.plan, intentText);
        const extra = [];
        if (turn.nextArmor) extra.push(intentText('chargeArmor', turn.nextArmor));
        if (turn.gate) {
            extra.push(intentText('gateLeft', view.armor + '/' + turn.gate.capacity));
            extra.push(intentText('gateRock', turn.gate.damage));
        }
        if (turn.exposed) extra.push(intentText('openNext'));
        if (turn.recoil) extra.push(intentText('selfWound', turn.recoil));
        if (turn.knockdown) extra.push(intentText('pawnCleared'));
        if (turn.pawn && !turn.knockdown)
            extra.push(intentText(turn.relief ? 'whitePawn' : 'pawnIncoming'));
        if (turn.warning) extra.push('下轮可减 ' + turn.warning);
        if (turn.offered) {
            const solved = projectMonsterTurn({ ...view, relieved: true }, cycle, book);
            extra.push('可减至 ' + strikeBreakdown(solved.strikes));
        }
        if (round >= from) {
            rows.push({
                round,
                move: boss ? intentText('bossMove', turn.phase, move) : move,
                armor: view.armor,
                hits: strikeBreakdown(turn.strikes),
                total: turn.strikes.reduce((sum, hit) => sum + hit.damage * hit.hits, 0),
                effects: extra,
                order: monsterOrderNotes(view, turn, def.moves, book, intentText),
            });
        }
        view.armor = turn.nextArmor;
        view.plan = turn.nextPlan;
        if (turn.knockdown) view.spent++;
    }
    const title = def.title + '　' + hp + ' 生命' + (showHigh ? '　深层 ' + high + ' 生命' : '');
    return { rows, title };
}

const rowNotes = (row) =>
    [...row.effects, ...row.order].map((line) => `<small>${esc(line)}</small>`).join('');

function singleReadout({ rows, title }) {
    return `<div class="pattern-readout"><b>${esc(title)}</b>
        <div class="pattern-scroll"><table><thead><tr><th>轮</th><th>行动</th><th>起始甲</th><th>原始伤害</th><th>附带效果与顺序</th></tr></thead><tbody>
        ${rows.map((row) => `<tr><td>${row.round}</td><td>${esc(row.move)}</td><td>${row.armor}</td><td>${esc(row.hits)}</td><td>${rowNotes(row) || '—'}</td></tr>`).join('')}
        </tbody></table></div></div>`;
}

function pairReadout([front, rear]) {
    const cell = (row) => row.fallen ? '已退场' : `<b>${esc(row.move)} · ${esc(row.hits)}</b>${rowNotes(row)}`;
    return `<div class="pattern-readout pattern-pair">
        <div class="pattern-scroll"><table><thead><tr><th>轮</th><th>${esc(front.title)}</th><th>${esc(rear.title)}</th><th>合计</th></tr></thead><tbody>
        ${front.rows.map((row, index) => {
            const partner = rear.rows[index];
            return `<tr><td>${row.round}</td><td>${cell(row)}</td><td>${cell(partner)}</td><td>${row.total + partner.total}</td></tr>`;
        }).join('')}
        </tbody></table></div></div>`;
}

function draw(box) {
    const key = box.dataset.formation ?? '';
    const read = (control) => box.querySelector('[data-probe="' + control + '"]');
    const integer = (control, fallback, min, max) => {
        const n = read(control)?.valueAsNumber;
        return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.trunc(n))) : fallback;
    };
    const probe = {
        round: integer('round', 1, 1, 3000),
        loss: integer('loss', 0, 0, 100000),
        seed: integer('seed', 1, 1, 0xffffffff),
        broken: read('broken')?.checked ?? false,
        gate: integer('gate', undefined, 0, 1000),
        deep: read('deep').checked,
        hurt: read('hurt')?.checked ?? false,
        fallen: read('fallen')?.value ? Number(read('fallen').value) : -1,
        fallenAt: integer('fallenAt', 1, 1, 3000),
    };
    const output = box.querySelector('[data-projection]');
    try {
        const ids = key ? key.split('+') : [box.dataset.enemy];
        const plans = ids.map((id, slot) => projection(id, key, slot, probe));
        output.innerHTML = key ? pairReadout(plans) : singleReadout(plans[0]);
    } catch {
        output.innerHTML = note('请先补全行动与机制的配置。');
    }
}

export function previewRounds(id, key = '') {
    const ids = key ? key.split('+') : [id];
    const armor = id === 'b01'
        ? '<label>落闸剩余甲 <input type="number" data-probe="gate" min="0" max="1000" step="1" placeholder="满甲"></label>'
        : '<label><input type="checkbox" data-probe="broken"> 已破甲</label>';
    const random = ids.some((monster) => usesRandomMonsterOrder(monster, key))
        ? '<label>出招种子 <input type="number" data-probe="seed" min="1" max="4294967295" value="1"></label>'
        : '';
    const hurt = ids.includes('s06') && key !== 's03+s06'
        ? '<label><input type="checkbox" data-probe="hurt"> 磨牙出手前受伤</label>'
        : '';
    const pair = key ? `<label>队伍状态 <select data-probe="fallen"><option value="">两只在场</option>
        <option value="0">前排退场</option><option value="1">后排退场</option></select></label>
        <label>退场轮 <input type="number" data-probe="fallenAt" min="1" max="3000" value="1"></label>` : '';
    return `<div class="pattern-probe" data-enemy="${esc(id)}" data-formation="${esc(key)}">
        <div class="inline">
        <label>起始轮 <input type="number" data-probe="round" min="1" max="3000" value="1"></label>
        <label>假设已损血 <input type="number" data-probe="loss" min="0" max="100000" value="0"></label>
        ${armor}${hurt}${random}<label><input type="checkbox" data-probe="deep"> 第二层</label>${pair}</div>
        <div data-projection></div>${note('显示预告顺序与每段原始伤害。损血、破甲、退场和种子只用于预览。本页按指定血量查看各轮。')}</div>`;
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
