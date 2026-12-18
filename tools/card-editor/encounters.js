import { parameter } from './distribution.js';
const actionNames = () => work.data.texts.groups.LabyrinthEnemies;
import { activeEnemyPlan } from '/shared/enemy-catalog.js';
import { ui, work, copy, put, mutate } from './workshop.js';
import {
    $,
    esc,
    icon,
    btn,
    action,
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
    orderControls,
    reorder,
    uniqueId,
    selected,
    modal,
    confirmAction,
} from './forms.js';

const plans = () => work.data.enemies.plans;
const encounters = () => work.data.encounters;
const species = () => encounters().enemies;
const current = () => plans()[ui.enemy];
const groups = { early: '前期', late: '后期', elite: '精英', boss: '首领' };
const idOptions = () => Object.entries(species()).map(([id, row]) => [id, row.title]);
const portrait = (id) =>
    `<img class="portrait" alt="" loading="lazy" src="/portraits/${esc(species()[id].actorId)}.png">`;
function usedBy(id) {
    return Object.keys(groups).filter((group) =>
        encounters()[group].some((row) => row.includes(id))
    );
}
function list() {
    const q = (ui.enemyFilter ?? '').trim().toLowerCase();
    return (
        idOptions()
            .filter(([id, title]) => (id + ' ' + title).toLowerCase().includes(q))
            .map(
                ([id, title]) =>
                    `<button class="object-row" data-action="enemy" data-key="${esc(id)}" ${selected(ui.enemy === id)}>
            ${portrait(id)}<span><b>${esc(title)}${plans()[id].override ? '<i class="edited" title="已覆盖动作"></i>' : ''}</b>
            <small>${
                usedBy(id)
                    .map((k) => groups[k])
                    .join(' / ') || '未投放'
            } · ${esc(plans()[id].hp)} 生命</small></span>
        </button>`
            )
            .join('') || empty('没有匹配的怪物')
    );
}
function plan(edit = false) {
    const row = current();
    if (ui.enemyTab === 'base') return row;
    if (edit && !row.override) {
        const { attack, strongAttack, actions, loopStart } = row;
        row.override = { attack, strongAttack, actions: [...actions], loopStart };
    }
    return activeEnemyPlan(row);
}
function forecast() {
    const p = plan();
    let step = (encounters().initialSteps.front - 1) % p.actions.length,
        damage = 0;
    const items = Array.from({ length: 8 }, (_, i) => {
        const type = p.actions[step];
        const amount = type === 'prepare' ? 0 : type === 'heavy' ? p.strongAttack : p.attack;
        damage += amount ?? 0;
        const loop =
            i > 0 &&
            step === p.loopStart &&
            i >= p.actions.length - ((encounters().initialSteps.front - 1) % p.actions.length);
        step = step + 1 < p.actions.length ? step + 1 : p.loopStart;
        return `<div class="forecast-step ${type} ${loop ? 'loop' : ''}" title="${esc(actionNames()[type])}">
            <small>${i + 1}</small>${icon(type === 'prepare' ? 'clock' : type === 'heavy' ? 'flame' : 'cross', 19)}<b>${type === 'prepare' ? '蓄势' : (amount ?? '–')}</b></div>`;
    }).join('');
    return `<div class="section-head"><h3>前 8 回合</h3><span>未格挡伤害 <b>${damage}</b></span></div>
        <div class="forecast-belt">${items}</div>`;
}
function moves() {
    const p = plan(),
        base = ui.enemyTab === 'base';
    const field = (key) => ({ value: p[key], field: key });
    return `<div class="stack">
        ${grid(
            num('普攻伤害', '@plan.attack', 0, 100000, field('attack')),
            num('重击伤害', '@plan.strongAttack', 0, 100000, field('strongAttack'))
        )}
        <div class="section-head"><h3>行动顺序</h3>${btn('添加动作', 'add-step', 'plus', '', 'subtle', 'data-enemy-edit="add"')}</div>
        <div class="action-sequence">${p.actions
            .map(
                (step, i) => `<div class="sort-row">
            <span class="action-number ${step}">${String(i + 1).padStart(2, '0')}</span>
            ${select('第 ' + (i + 1) + ' 步', '@step.' + i, actionNames(), { value: step, field: 'step-' + i })}
            <button class="loop-btn" title="从第 ${i + 1} 步循环" data-action="loop-step" data-key="${i}" aria-pressed="${p.loopStart === i}">${icon('reload', 14)} 循环</button>
            ${orderControls('move-step', i, p.actions.length)}</div>`
            )
            .join('')}</div>
        ${select(
            '行动结束后回到',
            '@plan.loopStart',
            p.actions.map((a, i) => [i, `第 ${i + 1} 步 · ${actionNames()[a]}`]),
            field('loopStart')
        )}
        ${
            base
                ? note('修改基础方案时，有覆盖的怪物仍按当前方案行动。')
                : `<div class="section-head"><span id="override-note">${current().override ? '当前使用覆盖方案' : '当前沿用基础方案'}</span>
            ${btn('恢复默认', 'reset-plan', 'reload', '', 'subtle', 'data-enemy-edit="reset"')}</div>`
        }
        <div id="forecast">${forecast()}</div>
    </div>`;
}
export function enemyPage() {
    if (!current()) ui.enemy = Object.keys(plans())[0];
    const id = ui.enemy,
        p = 'encounters.enemies.' + id + '.';
    return `<div class="split-page" id="enemy-workspace">
        <aside class="objects" data-scroll="enemy-list">
            <div class="section-head"><h1>怪物 <small>${idOptions().length}</small></h1>${btn('新建', 'new-enemy', 'plus')}</div>
            ${search('enemyFilter', '搜索怪物名称或 ID')}
            <div id="enemy-list">${list()}</div>
        </aside>
        <section class="scroll-page" data-scroll="monster-${id}" id="enemy-editor">
            <div class="page-heading">
                <select id="enemy-selector" aria-label="选择怪物" data-bind="@enemy">${optionList(idOptions(), id)}</select>
                <div class="inline">${action('copy', '复制怪物', 'clone-enemy')}${action('delete', '删除怪物', 'delete-enemy')}
                ${btn('试玩此怪物', 'fight', 'play', '', 'outline')}</div>
            </div>
            <div class="sides enemy-details">
                <div class="sheet">
                    <div class="portrait-plate">${portrait(id)}<code>${esc(id)}</code></div>
                    ${sect(
                        '物种资料',
                        grid(
                            textField('名称', p + 'title', { max: 40, attrs: 'required' }),
                            select(
                                '战斗形象',
                                p + 'actorId',
                                ui.actorIds.map((key) => [key, species()[key]?.title ?? key])
                            ),
                            num('单体生命', 'enemies.plans.' + id + '.hp', 1, 100000, {
                                field: 'hp',
                            }),
                            num('战后物资点', p + 'rewardSupplies'),
                            num('奖励候选张数', p + 'rewardChoices', 0, 3)
                        ),
                        link('遭遇编组', 'encounters')
                    )}
                    ${note('战后奖励按前排物种结算。双怪生命可在遭遇编组中单独配置。')}
                </div>
                <div class="sheet">
                    ${tabs('enemyTab', [
                        ['active', '当前方案'],
                        ['base', '基础方案'],
                    ])}${moves()}
                </div>
            </div>
        </section>
    </div>`;
}
function chance(group, pair) {
    const weight = (k) => encounters().weights[group][k] ?? 1;
    const total = encounters()[group].reduce((n, r) => n + weight(r.join('+')), 0);
    return total > 0 ? (100 * weight(pair)) / total : 0;
}
function pruneWeights() {
    for (const group of Object.keys(groups)) {
        const ids = new Set(encounters()[group].map((row) => row.join('+')));
        const weights = encounters().weights[group];
        for (const k of Object.keys(weights)) if (!ids.has(k)) delete weights[k];
    }
}
function formations() {
    const group = ui.poolGroup;
    const rows = encounters()[group];
    return rows
        .map((row, i) => {
            const pair = row.join('+');
            const copies = rows.filter((r) => r.join('+') === pair).length;
            const side = (id, j) => `<div class="formation-member">${portrait(id)}
            <div class="formation-fields">
            ${select(j ? '后排' : '前排', `encounters.${group}.${i}.${j}`, idOptions())}
            ${
                row.length === 2
                    ? num(
                          j ? '后排生命' : '前排生命',
                          'enemies.formationHealth.' + pair + '.' + j,
                          1,
                          100000
                      )
                    : `<div class="single-hp">${icon('heart', 15)} ${esc(plans()[id].hp)}<small>生命</small></div>`
            }</div>
            ${link('详情', 'enemies', id, 'external')}</div>`;
            return `<article class="formation sheet">
            <div class="section-head"><h3>${groups[group]} ${String(i + 1).padStart(2, '0')} <small data-chance="${esc(pair)}">${chance(group, pair).toFixed(1)}%</small></h3>
            <div class="inline">${group === 'late' ? btn(row.length > 1 ? '改为单怪' : '添加后排', 'pair', row.length > 1 ? 'minus' : 'plus', i) : ''}
                ${orderControls('move-formation', i, rows.length)}</div></div>
            <div class="formation-row">${row.map(side).join('')}</div>
            <div class="group-weight">${num('编组权重', 'encounters.weights.' + group + '.' + pair, 0.01, 100, { fallback: 1, optional: 1, step: 0.01 })}<span data-chance="${esc(pair)}" data-copies="${copies}">合计 ${(chance(group, pair) * copies).toFixed(1)}%</span></div>
            ${copies > 1 ? note('同组共 ' + copies + ' 行，权重和分位生命由这些行共享。') : ''}
        </article>`;
        })
        .join('');
}
export function encountersPage() {
    const absent = idOptions().filter(([id]) => !usedBy(id).length);
    return `<section class="collection-page">
        <div class="collection-tools">
            ${heading('cross', '遭遇编组', '按权重抽取，重复行逐行计入。动作步数超出序列后从头循环计算。', btn('添加编组', 'add-formation', 'plus', '', 'primary'))}
            <div class="formation-top">${tabs(
                'poolGroup',
                Object.entries(groups).map(([k, v]) => [k, `${v} · ${encounters()[k].length}`]),
                'segmented'
            )}
                <div class="inline encounter-params">${num('前期战斗场数', 'encounters.earlyThreshold')}${parameter('encounters.initialSteps.front')}${parameter('encounters.initialSteps.rear')}</div></div>
            ${absent.length ? `<div class="unassigned">尚未加入遭遇 ${absent.map(([id, title]) => btn(title, 'assign-enemy', 'plus', id)).join('')}</div>` : ''}
        </div>
        <div class="scroll-page" data-scroll="group-${ui.poolGroup}"><div class="formations">${formations()}</div></div>
    </section>`;
}
export function refreshEnemies() {
    for (const el of document.querySelectorAll('[data-chance]')) {
        const amount = chance(ui.poolGroup, el.dataset.chance);
        el.textContent =
            (el.dataset.copies ? '合计 ' : '') +
            (amount * Number(el.dataset.copies ?? 1)).toFixed(1) +
            '%';
    }
    if (ui.page === 'enemies') {
        $('#enemy-list').innerHTML = list();
        $('#forecast').innerHTML = forecast();
        $('#enemy-selector').innerHTML = optionList(idOptions(), ui.enemy);
        if ($('#override-note'))
            $('#override-note').textContent = current().override
                ? '当前使用覆盖方案'
                : '当前沿用基础方案';
    }
}
// The pair key is ordered. Identical pairs share the same health row.
function reconcilePairs(before) {
    pruneWeights();
    const pairs = work.data.enemies.formationHealth;
    const keep = new Set();
    encounters().late.forEach((row, i) => {
        if (row.length < 2) return;
        const key = row.join('+');
        keep.add(key);
        pairs[key] ??= copy(pairs[before?.[i]?.join('+')] ?? row.map((id) => plans()[id].hp));
    });
    for (const key of Object.keys(pairs)) if (!keep.has(key)) delete pairs[key];
}
export function enemyEdit(key, value) {
    if (key === '@enemy') {
        ui.enemy = value;
        return;
    }
    if (key.startsWith('@plan.')) {
        const field = key.slice(6);
        plan(true)[field] = field === 'loopStart' ? Number(value) : value;
    } else if (key.startsWith('@step.')) plan(true).actions[Number(key.slice(6))] = value;
    else {
        const old = key.startsWith('encounters.late.') ? copy(encounters().late) : null;
        put(key, value);
        if (old) reconcilePairs(old);
        else if (/^encounters\.(early|late|elite|boss)\./.test(key)) pruneWeights();
    }
}

function enemyDialog(clone) {
    const id = uniqueId('enemy', Object.keys(species()));
    const base = species()[ui.enemy];
    modal(
        clone ? '复制怪物' : '新建怪物',
        `<div class="stack">
        <label class="field"><span>物种编号</span><input id="species-id" pattern="[a-z][a-z0-9_\\-]{1,47}" value="${id}" maxlength="48" required></label>
        <label class="field"><span>怪物名称</span><input id="species-name" value="${clone ? esc(base.title + ' 副本') : '新怪物'}" maxlength="40" required></label>
        <label class="field"><span>加入遭遇</span><select id="species-group">${optionList(groups, 'early')}</select></label>
        ${note('沿用当前战斗形象，可在资料中改选已有角色。物种编号会写入存档。')}
    </div>`,
        btn('创建怪物', 'create-enemy', 'plus', clone ? 'clone' : 'new', 'primary')
    );
}
export async function enemyAction(act, key, button) {
    if (act === 'enemy') {
        ui.enemy = key;
        ui.enemyTab = 'active';
    } else if (act === 'reset-plan') mutate('恢复基础动作', () => delete current().override);
    else if (['add-step', 'move-step', 'loop-step'].includes(act)) {
        mutate('修改行动顺序', () => {
            const p = plan(true),
                i = Number(key),
                move = button.dataset.move;
            if (act === 'add-step') p.actions.push('attack');
            else if (act === 'loop-step') p.loopStart = i;
            else if (move === 'remove') {
                p.actions.splice(i, 1);
                if (p.loopStart > i) p.loopStart--;
                p.loopStart = Math.min(p.loopStart, p.actions.length - 1);
            } else {
                const next = i + (move === 'up' ? -1 : 1);
                reorder(p.actions, i, move);
                if (p.loopStart === i) p.loopStart = next;
                else if (p.loopStart === next) p.loopStart = i;
            }
        });
    } else if (act === 'new-enemy' || act === 'clone-enemy')
        return enemyDialog(act === 'clone-enemy');
    else if (act === 'create-enemy') {
        const input = $('#species-id'),
            name = $('#species-name'),
            group = $('#species-group').value;
        const id = input.value.trim();
        input.setCustomValidity(
            id in species() || ['prototype', 'choice', 'return', 'home'].includes(id)
                ? '编号重复或已被系统保留'
                : ''
        );
        name.setCustomValidity(name.value.trim() ? '' : '请输入名称。');
        if (!input.reportValidity() || !name.reportValidity()) return;
        mutate('添加怪物', () => {
            const origin = species()[ui.enemy];
            species()[id] = { ...copy(origin), title: name.value.trim() };
            plans()[id] =
                key === 'clone'
                    ? copy(current())
                    : {
                          hp: 20,
                          attack: 2,
                          strongAttack: 4,
                          actions: ['attack', 'prepare', 'heavy'],
                          loopStart: 0,
                      };
            encounters()[group].push([id]);
            ui.enemy = id;
            ui.enemyFilter = '';
            ui.enemyTab = 'active';
        });
        $('#modal').close();
    } else if (act === 'delete-enemy') {
        const id = ui.enemy,
            rooms = Object.values(work.data.chapter.nodes).filter(
                (r) => r.enemyId === id || r.companions?.includes(id)
            );
        const last = usedBy(id).filter((k) => encounters()[k].every((row) => row.includes(id)));
        if (rooms.length || last.length) {
            modal(
                '先解除引用',
                note(
                    '请先调整' +
                        [
                            ...rooms.map((r) => r.title),
                            ...last.map((k) => groups[k] + '的唯一编组'),
                        ].join('、') +
                        '。'
                ),
                link('编辑房间', 'chapter') + link('编辑编组', 'encounters')
            );
            return;
        }
        if (
            !(await confirmAction(
                '删除此物种？',
                '同时移除相关遭遇和血量记录。仍引用它的存档可能无法加载。'
            ))
        )
            return;
        mutate('删除怪物', () => {
            for (const group of Object.keys(groups))
                encounters()[group] = encounters()[group].filter((row) => !row.includes(id));
            reconcilePairs();
            delete plans()[id];
            delete species()[id];
            work.data.sound.arrivals = work.data.sound.arrivals.filter((enemy) => enemy !== id);
            ui.enemy = Object.keys(plans())[0];
        });
    } else if (['pair', 'move-formation', 'add-formation', 'assign-enemy'].includes(act)) {
        const group = ui.poolGroup,
            rows = encounters()[group],
            i = Number(key);
        mutate('调整' + groups[group] + '编组', () => {
            if (act === 'move-formation') reorder(rows, i, button.dataset.move);
            else if (act === 'pair') {
                if (rows[i].length === 1) rows[i].push(rows[i][0]);
                else rows[i].pop();
            } else {
                const free = Object.keys(species()).find((id) => !usedBy(id).length);
                rows.push([act === 'assign-enemy' ? key : (free ?? ui.enemy)]);
                ui.showFormation = true;
            }
            reconcilePairs();
        });
    } else return false;
    return true;
}
