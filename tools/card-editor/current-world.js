import { work, ui, mutate } from './workshop.js';
import { editPair, syncFormations } from './encounter-data.mjs';
import {
    battleLabels,
    fieldsForTrait,
    cycleControls,
    changeCycle,
    formationPanels,
    previewRounds,
    refreshPatterns,
} from './monster-patterns.js';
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
    toggle,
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
import { professionTabs, picture, suitPicture, magicianPortrait, warriorRelic } from './faces.js';
import { cardCount, careerRewards, deckCount, extraStarts, sharedStarterEnabled, starterField, suitKey } from './card-ownership.js';
import { availableTo, isSharedCard } from '/shared/professions.js';
import { labels } from './four-suit.js';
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
    soloOnly: '仅单独出现',
    rewardChoices: '战斗卡候选数',
    startingHealth: '生命上限与初始生命',
    initialSupplies: '初始物资',
    recovery: '营火恢复',
    vulnerablePercent: '易伤伤害百分比',
    wagerSingleOdds: '主动押注单色倍率',
    wagerDualOdds: '主动押注双色倍率',
    bossRareChance: '首领罕见牌概率',
    rareOffer: '罕见牌概率',
    hp: '生命值',
    supplies: '战后物资',
    title: '名称',
    ability: '能力名称',
    rule: '能力描述',
    attack: '攻击',
    bonus: '追加伤害',
    armor: '护甲',
    armorCap: '护甲上限',
    ...battleLabels,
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
            tags: [traits()[key].ability, traits()[key].rule, ...c.moves].join(' '),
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
        ...['magician', 'warrior'].map(key => ({
            key,
            title: key === 'warrior' ? work.data['starting-relics'].warrior.arsenal_heart.name : work.data['starting-relics'].fourSuit.four_suit_die.name,
            page: 'journey',
            symbol: 'star',
            group: '固有遗物',
        })),
    ];
}

function deckSummary() {
    const reward = careerRewards();
    const neutral = reward.filter((r) => suitKey(r) === 'neutral');
    return `<div class="metrics">${stat('初始牌组', deckCount(), '张')}${stat('战斗奖励池', reward.length, '种')}${ui.profession === 'magician' ? stat('无花色奖励', neutral.length, '种') : ''}</div>`;
}

function loadout(warrior) {
    const compass = warrior ? '' : note(renderText(work.data.texts.groups.SuitCombat.openingCompass,
        undefined, [work.data['four-suit-cards'].find(card => card.code === 'B4')?.name])) +
        link('编辑开局罗盘说明', 'texts', 'groups.SuitCombat.openingCompass');
    const starters = work.data['four-suit-cards']
        .map((row, i) => ({ row, i }))
        .filter(({ row }) => row.starter !== undefined && availableTo(row, ui.profession) && sharedStarterEnabled(row))
        .map(
            ({
                row,
                i,
            }) => `<div><button data-goto="profession" data-target="${row.code}">${suitPicture(row.code)}<b>${esc(row.name)}${isSharedCard(row) ? ' · 共用' : ''}</b></button>
            ${num(row.name + '张数', starterField(row, '@deck.' + i), 1, 12, { value: cardCount(row), plain: true })}</div>`
        );
    for (const [id, count] of Object.entries(extraStarts())) {
        const card = work.data.cards.cards.find((c) => c.id === id);
        if (!card || !availableTo(card, ui.profession)) continue;
        starters.push(`<div><button data-goto="cards" data-target="${esc(id)}">${picture(card)}<b>${esc(card.name)}${isSharedCard(card) ? ' · 共用' : ''}</b></button>
                ${num(card.name + '张数', 'cards.labyrinth.warriorExtras.' + id, 1, 20, { value: count, plain: true })}</div>`);
    }
    return sect(
        '牌组配置',
        `<div id="deck-readout">${deckSummary()}</div>${compass}
        <details><summary>编辑初始牌组</summary>${warrior ? toggle('加入共用起始牌', 'cards.labyrinth.warriorSharedStarter', { value: work.data.cards.labyrinth.warriorSharedStarter !== false }) : ''}${note('打击和防御共用牌效，起手张数按职业设置。')}<div class="starter-grid">${starters.join('')}</div></details>`,
        link('管理职业牌', 'profession', 'group/' + ui.profession) +
            link('卡牌模板', 'templates', ui.profession)
    );
}

function warriorRecipes() {
    const { cards, recipes } = work.data.cards;
    const definitions = new Map(cards.map((card) => [card.id, card]));
    const ingredients = cards
        .filter((c) => c.canSynthesize && availableTo(c, 'warrior'))
        .map((c) => [c.id, c.name]);
    const choices = recipes.map((recipe, index) => {
        const path = 'cards.recipes.' + index + '.';
        const title = (rows) =>
            rows
                .map(
                    (r) =>
                        esc(definitions.get(r.card)?.name ?? r.card) +
                        (r.count > 1 ? ' ×' + r.count : '')
                )
                .join(' + ');
        const materialFields = recipe.materials
            .map((row, i) =>
                grid(
                    select('材料 ' + (i + 1), path + 'materials.' + i + '.card', ingredients),
                    num('数量', path + 'materials.' + i + '.count', 1, 99)
                )
            )
            .join('');
        const alternate = recipe.blockAlternative
            ? grid(
                  num('替代牌单张最低格挡', path + 'blockAlternative.minimum', 1, 999),
                  num('替代牌合计格挡', path + 'blockAlternative.total', 1, 2997)
              )
            : '';
        return (
            '<details><summary>' +
            title(recipe.products) +
            ' ← ' +
            title(recipe.materials) +
            '</summary>' +
            materialFields +
            alternate +
            link('查看成品', 'cards', recipe.products[0].card) +
            '</details>'
        );
    });
    return sect(
        '战士合成',
        choices.join('') +
            grid(
                num('开刃每次增伤', 'limits.combat.edgeGain', 1, 99),
                num('每层蓄势所需格挡', 'limits.combat.blockPerRage', 1, 99),
                num('蚀血比例（%）', 'limits.combat.bloodErosionPercent', 1, 100),
                num('蚀血单次上限', 'limits.combat.bloodErosionCap', 1, 999)
            )
    );
}

export function journeyPage() {
    const role = work.data['camp-presentation'][ui.profession];
    const warrior = ui.profession === 'warrior';
    const p = 'camp-presentation.' + ui.profession + '.',
        r = warrior ? 'starting-relics.warrior.arsenal_heart.' : 'starting-relics.fourSuit.four_suit_die.',
        e = 'suit-expedition.';
    const portrait = warrior
        ? enemyArt(role.actorId, '战士临时形象')
        : magicianPortrait();
    const art = warrior
        ? select(
              '临时形象',
              p + 'actorId',
              Object.entries(enemies()).map(([id, c]) => [id, id.toUpperCase() + ' · ' + c.title])
          )
        : '';
    const rare = warrior ? 'rewards.grades.battle.scarce.' : e + 'rareOffer.';
    return `<section class="scroll-page" data-scroll="journey"><div class="page-limit stack current-page">
        ${heading('star', '角色与探索', '选择职业，调整选角资料、牌组和奖励。', link('出发整备', 'camp', 'departure') + link('星辉高台', 'config', 'terrace'))}
        <div class="section-head">${professionTabs()}</div>
        <div class="sides"><div class="stack">
        <div class="sheet">${sect(
            '选人资料',
            `<div class="role-intro">${portrait}
            <div class="stack">${textField('角色名', p + 'name', { max: 20 })}${textField('副标题', p + 'subtitle', { max: 50 })}
            ${textField('角色介绍', p + 'intro', { rows: 3 })}${art}</div></div>`,
            (warrior ? '' : link('选人图片', 'config', 'camp-presentation.magician')) +
                link('营地布置', 'config', 'camp-presentation.plate')
        )}
            ${
                warrior
                    ? sect('固有遗物', `<div class="relic-source">${warriorRelic(work.data)}
                          ${textField('遗物图标资源', 'starting-relic-art.arsenal_heart.resource')}</div>` +
                          grid(textField('遗物名', r + 'name', {max:9}), num('生命增量', r + 'amount', 1, 99)) +
                          textField('完整效果', r + 'effect', {rows:3}),
                          link('遗物图标', 'config', 'starting-relic-art.arsenal_heart'))
                    : sect(
                          '固有遗物',
                          `<div class="stack">${textField('遗物名', r + 'name')}${textField('选人页摘要', p + 'relicSummary', { rows: 2 })}${textField('完整效果', r + 'effect', { rows: 3 })}</div>`,
                          link('骰面图集', 'config', 'starting-relic-art.four_suit_die')
                      )
            }</div>
        </div>
        <div class="stack"><div class="sheet">${loadout(warrior)}${warrior ? warriorRecipes() : ''}</div>
        ${warrior ? '' : `<div class="sheet">${sect('主动押注',
            grid(...['wagerSingleOdds', 'wagerDualOdds'].map(k => num(names[k], e + k, 1, 10000))) +
            note('点击筹码押上全部余额，不消耗体力。已有赌单时点击筹码跟押。「高额赌局」提高返还。「孤注一掷」先给可用筹码，不自动跟押。下次开奖若押中，按净赚筹码数伤害全体，返还照常到账。')
        )}</div>`}
        <div class="sheet">${sect(
            '探索与战斗 · 职业共用',
            grid(
                ...[
                    'startingHealth',
                    'initialSupplies',
                    'recovery',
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
                    [id, m.title, traits()[id].ability, traits()[id].rule, ...m.moves]
                        .join(' ')
                        .toLowerCase()
                        .includes(q)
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
    return m.cycle
        .map((step, i) => m.moves[i] + ' ' + (Array.isArray(step) ? step.join(' × ') : step))
        .join('　→　');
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
        ${heading('skull', '怪物', '编辑基础行动和机制。下方按游戏规则试算伤害、护甲及减伤提示。', link('遭遇编组', 'lineups'))}</div>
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
                id.startsWith('s') ? soloControl(id) : '',
                num('生命值', p + 'hp', 1, 100000, {
                    hint: '单独出场生命。双怪在遭遇编组中单独设置。',
                }),
                num('战后物资', p + 'supplies', 1, 10000),
                num('战斗卡候选数', p + 'rewardChoices', 0, 3, {
                    full: true,
                    hint: '同时受奖励页的战斗卡保底限制。',
                })
            ),
            link('原画裁区', 'config', 'actor-atlases.tiles.' + id)
        )}
        ${sect(
            '基础招式',
            cycleControls(id) +
                note(
                    id === 'e14'
                        ? '按盾签、平签、烈签配置。首组顺序固定，之后每组从符合条件的排列抽取。'
                        : '按招式编辑伤害与段数，实战顺序和附加伤害见行动试算。'
                )
        )}</div>
        <div class="sheet">${sect(
            '机制参数',
            Object.keys(trait).length > 2
                ? grid(
                      ...Object.keys(trait)
                          .filter((k) => k !== 'rule' && k !== 'ability')
                          .map((k) => fieldsForTrait(id, k))
                  )
                : note('该能力取决于招式次序与易伤状态，无独立数值。')
        )}
            ${sect(
                '怪物能力',
                textField('能力名称', t + 'ability') +
                    textField('能力描述', t + 'rule', { rows: 4 }) +
                    `<div class="live-rule"><b id="trait-title">${esc(trait.ability)}</b><div id="trait-readout">${esc(renderText(trait.rule, trait))}</div></div>`
            )}
            ${sect('行动试算', previewRounds(id), link('查看分层和编组', 'lineups', id[0] === 'b' ? 'firstBosses' : 'pairs'))}
        </div></div></div></div></div></section>`;
}
function tier(group) {
    return group.toLowerCase().includes('elite')
        ? 'e'
        : group.toLowerCase().includes('boss')
          ? 'b'
          : 's';
}
export function soloControl(id, opt = {}) {
    const paired = table().pairs.some((pair) => pair.includes(id));
    return toggle('仅单独出现', 'suit-enemies.enemies.' + id + '.soloOnly', {
        ...opt,
        readonly: paired || opt.readonly,
        hint: paired ? '请先从双怪组合中移除该怪物。' : '开启后，该怪物只能独自出场。',
    });
}
export function lineupChoices(key, exclude) {
    return Object.entries(enemies())
        .filter(
            ([id, row]) =>
                id[0] === tier(key) && id !== exclude && (key !== 'pairs' || !row.soloOnly)
        )
        .map(([id, m]) => [id, id.toUpperCase() + '　' + m.title]);
}
export function lineupsPage() {
    if (!Object.hasOwn(groups, ui.lineup)) ui.lineup = 'first';
    const key = ui.lineup,
        rows = table()[key],
        pairs = key === 'pairs';
    const choices = lineupChoices(key);
    const solo = Object.values(enemies())
        .filter((m) => m.soloOnly)
        .map((m) => m.title);
    return `<section class="scroll-page" data-scroll="lineups"><div class="page-limit stack current-page">
        ${heading('cross', '遭遇编组', '同一组内每行等概率抽取，重复条目可以增加权重。双怪按从左到右的顺序行动。', link('怪物属性', 'bestiary'))}
        <div class="sheet">${grid(
            num('普通前期场数', 'suit-enemies.earlyBattles', 1, 10000),
            num('首层精英前期场数', 'suit-enemies.earlyEliteBattles', 1, 10000),
            num(names.deepHealthBonus, 'suit-enemies.deepHealthBonus', 0, 1000, {
                hint: '第二层起只增加一次，双怪分别取整，首领不增加。',
            }),
            num(names.phaseTurns, 'suit-traits.phaseTurns', 1, 1000, {
                hint: '首领按自身出手轮数升档。当前组完成后启用新档的出招顺序。',
            })
        )}
        ${note('按本层已完成战斗数切换。第一层的第一场普通战斗优先使用首战池。')}</div>
        <div class="sheet">${tabs('lineup', Object.entries(groups))}
        <div class="section-head"><h2>${groups[key]} <small>${rows.length} 组</small></h2>${btn('添加组合', 'current-add', 'plus', key, '', pairs && choices.length < 2 ? 'disabled' : '')}</div>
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
                    ) => `<div>${select(pairs ? (j ? '后手' : '先手') : '怪物', 'suit-enemies.' + key + '.' + i + (pairs ? '.' + j : ''), pairs ? lineupChoices(key, row[1 - j]) : choices)}
            ${link('查看怪物', 'bestiary', id)}</div>`
                )
                .join('')}
            ${orderControls('current-move', i, rows.length, pairs)}</div>`
                )
                .join('') || note('暂未安排双怪遭遇。')
        }</div>
            ${note(pairs ? '双怪随普通后期池抽取。下方按有序组合配置生命、攻击与整场奖励。重复行共用同一份设置。' : '本组至少保留一行。')}</div>
        ${pairs ? formationPanels() : ''}
        ${pairs && solo.length ? note('仅单独出现：' + solo.join('、')) : ''}
        </div></section>`;
}
export function currentEdit(path, value) {
    if (path.startsWith('@deck.')) {
        const c = work.data['four-suit-cards'][Number(path.split('.')[1])];
        if (Array.isArray(c.starter)) c.starter[c.starter.findIndex((n) => n !== 0)] = value;
        else c.starter = value;
    } else if (editPair(path, value, work.data, work.base) || changeCycle(path, value)) return true;
    else return false;
    return true;
}
export function currentAction(act, key, el) {
    if (act === 'current-monster') {
        ui.suitMonster = key;
        ui.revealObject = true;
    } else if (act === 'current-add') {
        const ids = lineupChoices(key).map(([id]) => id);
        if (key === 'pairs' && ids.length < 2) return true;
        mutate('添加遭遇', () => {
            table()[key].push(key === 'pairs' ? ids.slice(0, 2) : ids[0]);
            if (key === 'pairs') syncFormations(table(), work.base['suit-enemies'].formations);
        });
    } else if (act === 'current-move')
        mutate('调整遭遇顺序', () => {
            reorder(table()[ui.lineup], Number(key), el.dataset.move);
            if (ui.lineup === 'pairs') syncFormations(table());
        });
    return true;
}
export function refreshCurrent() {
    refreshPatterns();
    if ($('#deck-readout')) $('#deck-readout').innerHTML = deckSummary();
    if (!$('#monster-list')) return;
    $('#monster-list').innerHTML = enemyList();
    const row = enemies()[ui.suitMonster],
        data = traits()[ui.suitMonster];
    $('#monster-title').textContent = row.title;
    $('#cycle-readout').textContent = cycles(row);
    $('#trait-title').textContent = data.ability;
    $('#trait-readout').textContent = renderText(data.rule, data);
}
