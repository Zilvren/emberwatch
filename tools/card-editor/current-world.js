import { work, ui, mutate } from './workshop.js';
import {
    $,
    esc,
    icon,
    btn,
    action,
    selected,
    tabs,
    search,
    num,
    select,
    optionList,
    grid,
    textField,
    note,
    sect,
    stat,
    link,
    heading,
    empty,
    orderControls,
    reorder,
} from './forms.js';
import { professionTabs, picture, suitPicture } from './faces.js';
import { careerRewards, deckCount, extraStarts, suitKey } from './card-ownership.js';
import { availableTo, isSharedCard } from '/shared/professions.js';
import { countOf, labels } from './four-suit.js';
import { renderText } from '/shared/rule-text.js';

const table = () => work.data['suit-enemies'];
const enemies = () => table().enemies;
const traits = () => work.data['suit-traits'].traits;
const tierNames = { s: '普通', e: '精英', b: '首领' };
const groups = {
    first: '首战',
    early: '前期',
    late: '后期',
    pairs: '双怪组合',
    firstElites: '前期精英',
    elites: '精英',
    firstBosses: '首层首领',
    deepBosses: '深层首领',
};
const names = {
    ...labels,
    earlyBattles: '普通前期场数',
    earlyEliteBattles: '首层精英前期场数',
    rewardChoices: '战斗卡候选数',
    startingHealth: '生命上限与初始生命',
    initialSupplies: '初始物资',
    recovery: '营火恢复',
    emergencyStamina: '紧急档体力',
    lowEntryBonus: '低投入档额外体力',
    lowBonusInterval: '额外体力间隔',
    vulnerablePercent: '易伤伤害百分比',
    bossRareChance: '首领罕见牌概率',
    rareOffer: '罕见牌概率',
    hp: '生命值',
    supplies: '战后物资',
    title: '名称',
    rule: '机制说明',
    attack: '攻击',
    bonus: '追加伤害',
    armor: '护甲',
    armorCap: '护甲上限',
    bite: '补咬',
    blast: '爆炸',
    penalty: '追加伤害',
    barDamage: '撞闩追加伤害',
    barCap: '每回合撞闩次数',
    strength: '力量',
    strengthCap: '力量上限',
    echoDamage: '回声追击',
    guards: '格挡次数',
    shave: '削减格挡',
    gaps: '裂缝',
    nails: '钉子数量',
    marks: '标记数',
    pounce: '追击',
    shot: '射击',
    earlyHit: '提前攻击',
    followUp: '追击值',
    fee: '额外体力',
    turns: '回合数',
    slot: '手牌位置',
    locks: '锁环数',
    threshold: '触发阈值',
    length: '记忆张数',
    armorPercent: '护甲转化比例',
    spike: '地刺伤害',
    leftSlot: '左刺位置',
    rightSlot: '右刺位置',
    weightCap: '砝码上限',
    smelt: '熔铸需求',
    blockPerEcho: '回声所需格挡',
    tunedBlock: '调音后格挡',
    echoCap: '回声上限',
    occupiedCap: '封格上限',
    start: '起点',
    size: '格数',
    damageGoal: '攻击目标',
    blockGoal: '格挡目标',
    bonusCap: '加伤上限',
    limit: '次数上限',
};
export { names as worldLabels };
export function worldSearch() {
    return [
        ...Object.entries(enemies()).map(([key, c]) => ({
            title: c.title,
            key,
            page: 'bestiary',
            symbol: 'skull',
            group: tierNames[key[0]] + '怪物',
            tags: traits()[key].rule,
        })),
        ...Object.entries(groups).map(([key, title]) => ({
            title,
            key,
            page: 'lineups',
            symbol: 'cross',
            group: '遭遇',
        })),
        ...['magician', 'warrior'].map((key) => ({
            key,
            title: work.data['camp-presentation'][key].name,
            page: 'journey',
            symbol: 'star',
            group: '职业',
        })),
        {
            key: 'magician',
            title: work.data['starting-relics'].fourSuit.four_suit_die.name,
            page: 'journey',
            symbol: 'star',
            group: '固有遗物',
        },
    ];
}

function deckSummary() {
    const reward = careerRewards();
    const neutral = reward.filter((r) => suitKey(r) === 'neutral');
    return `<div class="metrics">${stat('初始牌组', deckCount(), '张')}${stat('战斗奖励池', reward.length, '种')}${ui.profession === 'magician' ? stat('无花色奖励', neutral.length, '种') : ''}</div>`;
}

function loadout(warrior) {
    const starters = work.data['four-suit-cards']
        .map((row, i) => ({ row, i }))
        .filter(({ row }) => row.starter !== undefined && availableTo(row, ui.profession))
        .map(
            ({
                row,
                i,
            }) => `<div><button data-goto="profession" data-target="${row.code}">${suitPicture(row.code)}<b>${esc(row.name)}${isSharedCard(row) ? ' · 共用' : ''}</b></button>
            ${num(row.name + '张数', '@deck.' + i, 1, 12, { value: countOf(row), plain: true })}</div>`
        );
    for (const [id, count] of Object.entries(extraStarts())) {
        const card = work.data.cards.cards.find((c) => c.id === id);
        if (!card || !availableTo(card, ui.profession)) continue;
        starters.push(`<div><button data-goto="cards" data-target="${esc(id)}">${picture(card)}<b>${esc(card.name)}${isSharedCard(card) ? ' · 共用' : ''}</b></button>
                ${num(card.name + '张数', 'cards.labyrinth.warriorExtras.' + id, 1, 20, { value: count, plain: true })}</div>`);
    }
    return sect(
        '牌组配置',
        `<div id="deck-readout">${deckSummary()}</div>
        <details><summary>编辑初始牌组</summary>${note('共用牌的张数会同步到所有职业。')}<div class="starter-grid">${starters.join('')}</div></details>`,
        link('管理职业牌', 'profession', 'group/' + ui.profession) +
            link('卡牌模板', 'templates', ui.profession)
    );
}

export function journeyPage() {
    const role = work.data['camp-presentation'][ui.profession];
    const warrior = ui.profession === 'warrior';
    const p = 'camp-presentation.' + ui.profession + '.',
        r = 'starting-relics.fourSuit.four_suit_die.',
        e = 'suit-expedition.';
    const portrait = warrior
        ? enemyArt(role.actorId, '战士临时形象')
        : `<img src="/studio-interface/${encodeURIComponent(role.figure)}" alt="角色立绘">`;
    const art = warrior
        ? select(
              '临时形象',
              p + 'actorId',
              Object.entries(enemies()).map(([id, c]) => [id, id.toUpperCase() + ' · ' + c.title])
          )
        : '';
    const rare = warrior ? 'rewards.grades.battle.scarce.' : e + 'rareOffer.';
    return `<section class="scroll-page" data-scroll="journey"><div class="page-limit stack current-page">
        ${heading('star', '角色与探索', '选择职业，调整选角资料、牌组和奖励。', link('营地档位', 'camp', 'entryTiers') + link('星辉高台', 'config', 'terrace'))}
        <div class="section-head">${professionTabs()}</div>
        <div class="sides"><div class="stack">
        <div class="sheet">${sect(
            '选人资料',
            `<div class="role-intro">${portrait}
            <div class="stack">${textField('角色名', p + 'name', { max: 20 })}${textField('副标题', p + 'subtitle', { max: 50 })}
            ${textField('角色介绍', p + 'intro', { rows: 3 })}${art}</div></div>`,
            link('营地布置', 'config', 'camp-presentation.plate')
        )}
            ${
                warrior
                    ? ''
                    : sect(
                          '固有遗物',
                          `<div class="stack">${textField('遗物名', r + 'name')}${textField('选人页摘要', p + 'relicSummary', { rows: 2 })}${textField('完整效果', r + 'effect', { rows: 3 })}</div>`,
                          link('骰面图集', 'config', 'starting-relic-art.four_suit_die')
                      )
            }</div>
        </div>
        <div class="stack"><div class="sheet">${loadout(warrior)}</div>
        <div class="sheet">${sect(
            '探索与战斗 · 职业共用',
            grid(
                ...[
                    'startingHealth',
                    'initialSupplies',
                    'recovery',
                    'emergencyStamina',
                    'lowEntryBonus',
                    'lowBonusInterval',
                    'vulnerablePercent',
                ].map((k) => num(names[k], e + k, 1, 10000))
            ),
            link('规则与上限', 'limits')
        )}
            ${sect('罕见牌出现率', grid(num('低风险', rare + '0', 0, 1, { step: 0.01 }), num('核心区', rare + '1', 0, 1, { step: 0.01 }), warrior ? '' : num('首领战', e + 'bossRareChance', 0, 1, { step: 0.01 })) + note('0.10 表示 10%，普通战斗按区域深度插值。'), link('奖励分布', 'rewards', 'rules'))}
        </div></div></div></div></section>`;
}
function enemyList() {
    const q = ui.monsterQuery.trim().toLowerCase();
    return (
        Object.entries(enemies())
            .filter(
                ([id, m]) =>
                    (!ui.monsterTier || id[0] === ui.monsterTier) &&
                    [id, m.title, traits()[id].rule].join(' ').toLowerCase().includes(q)
            )
            .map(
                ([id, m]) =>
                    `<button class="object-row" data-action="current-monster" data-key="${id}" ${selected(id === ui.suitMonster)}>
        ${icon('skull')}<span><b>${esc(m.title)}</b><small>${id.toUpperCase()} · ${tierNames[id[0]]} · ${esc(m.hp)} 生命</small></span></button>`
            )
            .join('') || empty('没有匹配的怪物')
    );
}
function enemyArt(id, label = '怪物原画') {
    const spec = work.data['actor-atlases'];
    if (!Object.hasOwn(spec.tiles, id)) return note('形象未配置');
    const [name, x, y, w, h] = spec.tiles[id];
    return `<svg class="monster-art" viewBox="${[x, y, w, h].map(Number).join(' ')}" role="img" aria-label="${esc(label)}"><clipPath id="mob-crop"><rect x="${Number(x)}" y="${Number(y)}" width="${Number(w)}" height="${Number(h)}"/></clipPath><image clip-path="url(#mob-crop)" href="/studio-art/${encodeURIComponent(spec.directory + '/' + name)}"/></svg>`;
}
function cycles(m) {
    return m.cycle.map((step) => (Array.isArray(step) ? step.join(' × ') : step)).join('　→　');
}
export function bestiaryPage() {
    const id = Object.hasOwn(enemies(), ui.suitMonster)
        ? ui.suitMonster
        : Object.keys(enemies())[0];
    ui.suitMonster = id;
    const m = enemies()[id],
        trait = traits()[id],
        p = 'suit-enemies.enemies.' + id + '.',
        t = 'suit-traits.traits.' + id + '.';
    const pools = Object.entries(groups).filter(([key]) => table()[key].flat().includes(id));
    return `<section class="collection-page"><div class="collection-tools">
        ${heading('skull', '怪物', '战斗按行动顺序循环。修改机制参数会同步更新说明。', link('遭遇编组', 'lineups'))}</div>
        <div class="split-page"><aside class="objects" data-scroll="monster-list">
        <div class="section-head"><h2>怪物 <small>${Object.keys(enemies()).length}</small></h2></div>
        ${search('monsterQuery', '搜索名称、编号或机制')}<select aria-label="怪物类型" data-search="monsterTier">${optionList({ '': '全部类型', ...tierNames }, ui.monsterTier)}</select>
        <div id="monster-list">${enemyList()}</div></aside>
        <div class="scroll-page" data-scroll="enemy-${id}"><div class="page-limit stack current-page">
        <div class="sheet mob-summary">${enemyArt(id)}<div class="stack"><h2 id="monster-title">${esc(m.title)}</h2>
        <code>${id.toUpperCase()} · ${tierNames[id[0]]}</code><p id="cycle-readout">${esc(cycles(m))}</p>
        <div class="inline">${pools.map(([key, title]) => link(title, 'lineups', key)).join('') || note('未加入遭遇池')}</div></div></div>
        <div class="sides"><div class="sheet">${sect(
            '基本资料',
            grid(
                textField('名称', p + 'title', { full: true }),
                num('生命值', p + 'hp', 1, 100000),
                num('战后物资', p + 'supplies', 1, 10000),
                num('战斗卡候选数', p + 'rewardChoices', 0, 3, {
                    full: true,
                    hint: '同时受奖励页的战斗卡保底限制。',
                })
            ),
            link('原画裁区', 'config', 'actor-atlases.tiles.' + id)
        )}
        ${sect(
            '行动顺序',
            m.cycle
                .map((step, i) => {
                    const vals = [step].flat();
                    return `<div class="cycle-step"><b>${i + 1}</b>${grid(
                        num('每段伤害', '@cycle.' + i + '.0', 1, 10000, {
                            value: vals[0],
                            plain: true,
                        }),
                        num('段数', '@cycle.' + i + '.1', 1, 20, {
                            value: vals.length === 2 ? vals[1] : 1,
                            plain: true,
                        })
                    )}</div>`;
                })
                .join('') + note('段数为 1 时按单次伤害结算。')
        )}</div>
        <div class="sheet">${sect(
            '机制参数',
            grid(
                ...Object.keys(trait)
                    .filter((k) => k !== 'rule')
                    .map((k) => num(names[k] || k, t + k, 1, 1000, { meta: k }))
            )
        )}
            ${sect('机制说明', textField('规则文案', t + 'rule', { rows: 5 }) + `<p id="trait-readout" class="live-rule">${esc(renderText(trait.rule, trait))}</p>`)}
            ${id === 'b12' ? sect('每回合封格', work.data['suit-traits'].sealedSquares.map((cells, i) => grid(...cells.map((v, j) => num('第 ' + (i + 1) + ' 招 · 格 ' + (j + 1), 'suit-traits.sealedSquares.' + i + '.' + j, 1, trait.size)))).join('')) : ''}
        </div></div></div></div></div></section>`;
}
function tier(group) {
    return group.toLowerCase().includes('elite')
        ? 'e'
        : group.toLowerCase().includes('boss')
          ? 'b'
          : 's';
}
export function lineupsPage() {
    if (!Object.hasOwn(groups, ui.lineup)) ui.lineup = 'first';
    const key = ui.lineup,
        rows = table()[key],
        pairs = key === 'pairs';
    const choices = Object.entries(enemies())
        .filter(([id]) => id[0] === tier(key))
        .map(([id, m]) => [id, id.toUpperCase() + '　' + m.title]);
    return `<section class="scroll-page" data-scroll="lineups"><div class="page-limit stack current-page">
        ${heading('cross', '遭遇编组', '同一组内每行等概率抽取，重复条目可以增加权重。双怪按从左到右的顺序行动。', link('怪物属性', 'bestiary'))}
        <div class="sheet">${grid(num('普通前期场数', 'suit-enemies.earlyBattles', 1, 10000), num('首层精英前期场数', 'suit-enemies.earlyEliteBattles', 1, 10000))}
        ${note('按本层已完成战斗数切换。第一层的第一场普通战斗优先使用首战池。')}</div>
        <div class="sheet">${tabs('lineup', Object.entries(groups))}
        <div class="section-head"><h2>${groups[key]} <small>${rows.length} 组</small></h2>${btn('添加组合', 'current-add', 'plus', key)}</div>
        <div class="formation-list">${
            rows
                .map(
                    (
                        row,
                        i
                    ) => `<div class="current-formation"><code>${String(i + 1).padStart(2, '0')}</code>
            ${[row]
                .flat()
                .map(
                    (
                        id,
                        j
                    ) => `<div>${select(pairs ? (j ? '后手' : '先手') : '怪物', 'suit-enemies.' + key + '.' + i + (pairs ? '.' + j : ''), choices)}
            ${link('查看怪物', 'bestiary', id)}</div>`
                )
                .join('')}
            ${orderControls('current-move', i, rows.length, pairs)}</div>`
                )
                .join('') || note('暂未安排双怪遭遇。')
        }</div>
            ${note(pairs ? '双怪组合随普通后期池一起抽取。' : '本组至少保留一行。')}</div>
        </div></section>`;
}
export function currentEdit(path, value) {
    if (path.startsWith('@deck.')) {
        const c = work.data['four-suit-cards'][Number(path.split('.')[1])];
        if (Array.isArray(c.starter)) c.starter[c.starter.findIndex((n) => n !== 0)] = value;
        else c.starter = value;
    } else if (path.startsWith('@cycle.')) {
        const a = enemies()[ui.suitMonster].cycle,
            [, i, field] = path.split('.');
        const vals = Array.isArray(a[i]) ? [...a[i]] : [a[i], 1];
        vals[field] = value;
        a[i] = vals[1] === 1 ? vals[0] : vals;
    } else return false;
    return true;
}
export function currentAction(act, key, el) {
    if (act === 'current-monster') {
        ui.suitMonster = key;
        ui.revealObject = true;
    } else if (act === 'current-add') {
        const ids = Object.keys(enemies()).filter((id) => id[0] === tier(key));
        mutate('添加遭遇', () => table()[key].push(key === 'pairs' ? ids.slice(0, 2) : ids[0]));
    } else if (act === 'current-move')
        mutate('调整遭遇顺序', () => reorder(table()[ui.lineup], Number(key), el.dataset.move));
    return true;
}
export function refreshCurrent() {
    if ($('#deck-readout')) $('#deck-readout').innerHTML = deckSummary();
    if (!$('#monster-list')) return;
    $('#monster-list').innerHTML = enemyList();
    const row = enemies()[ui.suitMonster],
        data = traits()[ui.suitMonster];
    $('#monster-title').textContent = row.title;
    $('#cycle-readout').textContent = cycles(row);
    $('#trait-readout').textContent = renderText(data.rule, data);
}
