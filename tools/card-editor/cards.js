import {
    ART_IDS,
    SYSTEM_ROLES,
    EFFECT_NAMES,
    isBattleCard,
    isLabyrinthRewardCard,
    generatedCards,
    cardReferences,
} from '/shared/catalog.js';
import {
    LABYRINTH_RULES,
    FIST_MOVES,
    FINISHER_TIERS,
    SUPPORT_ACTIONS,
} from '/shared/card-types.js';
import { ui, work, copy, mutate, put } from './workshop.js';
import {
    $,
    all,
    icon,
    esc,
    join,
    item,
    btn,
    action,
    link,
    disabled,
    tabs,
    note,
    empty,
    sect,
    grid,
    num,
    ruleSizeField,
    select,
    textField,
    toggle,
    modal,
    uniqueId,
    confirmAction,
    notice,
    optionList,
    orderControls,
    reorder,
} from './forms.js';
import {
    types,
    gradesFor,
    face,
    shapes,
    picture,
    modelFor,
    artLabels,
    frameId,
    frameName,
    hasFrame,
    showDetails,
    professionTabs,
} from './faces.js';
import { isSharedCard, cardProfession, canChooseCardSuit } from '/shared/professions.js';
import {
    ownerField,
    newCardOwner,
    newCardSuit,
    suitValue,
    suitOptions,
    suitKey,
    ownerName,
    deploymentText,
    followCard,
    extraStarts,
} from './card-ownership.js';

const effects = {
    ...EFFECT_NAMES,
    damage: '攻击',
    block: '格挡',
    equip: '武器',
    none: '无战斗效果',
};
const conditions = {
    'blood-erosion': '施加蚀血',
    calm: '施加镇静',
    'temporary-calm': '临时镇静',
    'gain-stamina': '获得体力',
    'next-skill-free': '下一张技能免费',
    'calm-block': '镇静达标追加格挡',
    'discard-to-top': '弃牌置顶',
    'draw-on-defer': '暂缓时抽牌',
    'temporary-to-block': '临时镇静转格挡',
    'raise-calm-limit': '提高镇静上限',
    'calibrate-attack': '镇静校准攻击',
    'block-per-spent-calm': '消耗镇静时获得格挡',
    'deferred-damage': '暂缓时追加伤害',
    'deferred-draw': '暂缓时追加抽牌',
    'retain-hand': '保留一张手牌',
    'deferred-counter': '完全格挡后反击',
};
const fistLabels = {
    'left-hook': '左勾拳',
    'right-hook': '右勾拳',
    uppercut: '上勾拳',
    straight: '直拳',
    parry: '招架',
    'strike-two': '二连 · 攻击',
    'parry-two': '二连 · 招架',
    'hooks-three': '三连 · 勾拳',
    'straight-three': '三连 · 直拳',
    'parry-three': '三连 · 招架',
    'straight-four': '四连 · 直拳',
    'parry-four': '四连 · 招架',
    'fetch-hook': '补勾拳',
    'switch-stance': '切换架势',
    'after-finisher': '收招后抽牌',
    'continue-combo': '续招选牌',
    'recover-stamina': '换气',
};
const scopeOf = (card) => (card.chapter && card.role === 'normal' ? 'chapter' : card.role);
const locked = (card) => Object.hasOwn(SYSTEM_ROLES, card.id);
const book = () => work.data.cards;
const inSupply = () => ui.page === 'supplies';
const slot = () => (inSupply() ? 'supply' : 'card');
const index = () => ui[slot()];
export const current = () => book().cards[index()];
const path = () => 'cards.cards.' + index() + '.';
const saved = (card) => work.base.cards.cards.some((c) => c.id === card.id);
export const starter = (card) => extraStarts()[card.id] ?? 0;
export const included = (card) =>
    card.role === 'supply' ? card.reward : book().labyrinth.discoveryPool.includes(card.id);
export function membership(card, enabled) {
    if (card.role === 'supply') {
        card.reward = enabled;
        return;
    }
    const profile = book().labyrinth;
    if (enabled && isLabyrinthRewardCard(card) && !included(card))
        profile.discoveryPool.push(card.id);
    if (!enabled) profile.discoveryPool = profile.discoveryPool.filter((id) => id !== card.id);
}
export function resetFilter() {
    Object.assign(ui, {
        suitQuery: '',
        suitType: '',
        suitGrade: '',
        suitFilter: '',
        suitScope: 'all',
    });
}
export function selectCard(i) {
    ui[slot()] = i;
    ui.preview = {};
    ui.drawer = false;
    ui.revealCard = true;
}
function compass() {
    const ticks = Array.from(
        { length: 120 },
        (_, i) =>
            `<path transform="rotate(${i * 3})" d="M0 -240v-${i % 5 ? 4 : 10}" stroke-opacity="${i % 5 ? 0.45 : 1}"/>`
    ).join('');
    const points = Array.from(
        { length: 8 },
        (_, i) =>
            `<g transform="rotate(${45 * i})"><path d="M0-276 6-243 0-219-6-243Z M0-276V-219 M-11-243H11"/><circle cy="-243" r="3" fill="currentColor"/></g>`
    ).join('');
    return `<svg class="celestial" viewBox="-290 -290 580 580" aria-hidden="true" stroke="currentColor" stroke-width=".85" fill="none">
        <circle r="257" opacity=".45"/><circle r="237"/><circle r="230" opacity=".5"/>
        <path opacity=".43" d="M0-226 226 0 0 226-226 0Z M160-160V160H-160V-160Z"/><circle r="181" stroke-dasharray="2 6"/>
        ${ticks}${points}</svg>`;
}
export const instrument = compass();
function stage() {
    return `<section class="stage" aria-label="卡面预览">
        <div class="stage-heading"><h2>${icon('eye', 18)}卡面预览</h2>
            <div class="inline">${action('left', '上一张', 'suit-cycle', '-1')}<span id="position"></span>${action('right', '下一张', 'suit-cycle', '1')}</div></div>
        <div class="stage-center">${instrument}<div id="main-face"></div></div>
        <div id="stage-meta"></div>
        <div class="stage-tools">
            ${isSharedCard(current()) ? professionTabs() : ''}
            ${btn('说明', 'details', 'chapter', '', '', 'id="preview-detail-toggle" aria-label="查看说明"')}
            ${btn('试配', 'dress', 'layers')}
            ${btn('对比', 'compare', 'compare')}
            ${btn('放大', 'zoom', 'expand')}
        </div>
        <div class="stage-footer" id="deck-summary"></div>
    </section>`;
}
function rulePreview(card, data) {
    const model = modelFor(card, data);
    return model.tooltips.find(t => t.kind === 'detail')?.body ??
        [model.effect, model.description].filter(Boolean).join('\n');
}
function refreshFace(card) {
    if (!card) return;
    $('#main-face').innerHTML =
        `<button data-action="zoom" aria-label="放大卡面">${face(card, { ...ui.preview, main: true, hand: !inSupply() })}</button>`;
    const preview = Object.keys(ui.preview).some((k) => k !== 'foil');
    const model = modelFor(card);
    $('#stage-meta').innerHTML =
        `<span class="grade ${ui.preview.rarity ?? card.rarity ?? 'common'}">${gradesFor(card.role)[ui.preview.rarity ?? card.rarity ?? 'common']}</span>
        <span>${esc(model.tag || model.plaqueLabel)}</span>
        ${card.role === 'supply' ? `<div class="segmented" role="group" aria-label="物资版本">
            <button data-action="supply-version" data-key="normal" aria-pressed="${!ui.preview.foil}">普通版</button>
            <button data-action="supply-version" data-key="foil" aria-pressed="${!!ui.preview.foil}">闪卡</button>
        </div>` : ''}
        ${canChooseCardSuit(card) ? '<span>' + esc(suitOptions[suitKey(card)]) + '</span>' : ''}
        ${preview ? btn('还原试配', 'reset-preview', 'reload') : ''}`;
    const cards = book().cards;
    const supplies = cards.filter((c) => c.role === 'supply');
    if (!inSupply()) {
        $('#deck-summary').innerHTML = '<p class="hint">' + deploymentText(card) + '</p>';
        return;
    }
    $('#deck-summary').innerHTML = [
        ['box', '物资种类', supplies.length, 'supply'],
        ['rewards', '搜刮池', supplies.filter(included).length, 'supply'],
        ['supply', '背包容量', work.data.limits.inventory.bagCapacity, 'limits'],
    ]
        .map(
            ([symbol, label, value, key]) =>
                `<button data-goto="${['limits', 'recipes'].includes(key) ? key : 'rewards'}" data-target="${key}">${icon(symbol, 19)}<span>${label}</span><b>${value}</b></button>`
        )
        .join('');
}
function showFitting(card) {
    const model = modelFor(card);
    const choices = (field, items, active) =>
        `<div class="fitting-options">${Object.entries(items)
            .map(
                ([key, label]) =>
                    `<button data-action="fit" data-key="${key}" data-fit="${field}" aria-pressed="${key === active}">${field === 'rarity' ? `<i class="grade ${key}"></i>` : ''}${label}</button>`
            )
            .join('')}</div>`;
    modal(
        '卡面试配',
        `<div class="detail-layout"><div>${face(card, ui.preview)}</div><div>
        ${note('仅在此处预览，不改变牌的类型、品级或费用。')}
        ${sect('帘布颜色', choices('rarity', gradesFor(card.role), ui.preview.rarity ?? card.rarity ?? 'common'))}
        ${sect('帘布造型', choices('type', Object.fromEntries(Object.keys(types).map((k) => [k, types[k] + ' · ' + shapes[k]])), ui.preview.type ?? model.frameType))}
        ${sect('条件反馈', choices('condition', { none: '无条件', unmet: '未触发', ready: '已就绪' }, ui.preview.condition ?? model.conditionState))}
        </div></div>`,
        btn('还原', 'reset-preview', 'reload') +
            '<button class="btn primary" data-close>完成试配</button>',
        'face-dialog'
    );
}

function rarity(card) {
    if (!['supply', 'normal'].includes(card.role)) return '';
    return `<div class="field"><span>稀有度</span><div class="rarity-choices">${Object.entries(
        gradesFor(card.role)
    )
        .map(
            ([grade, label]) =>
                `<button class="grade ${grade}" data-action="rarity" data-key="${grade}" aria-pressed="${(card.rarity ?? 'common') === grade}">${label}</button>`
        )
        .join('')}</div></div>`;
}
function basic(card) {
    const p = path(),
        supply = card.role === 'supply',
        lockedId = saved(card),
        fixed = locked(card);
    const pos = scopeOf(card),
        type = card.effect.type;
    const allowed =
        fixed || supply || card.fist || card.effect.warrior
            ? [type]
            : pos === 'temporary'
              ? ['damage', 'block', 'heal']
              : [
                    'damage',
                    'block',
                    'heal',
                    'equip',
                    'draw',
                    'strength',
                    ...(card.chapter ? ['skill', 'power'] : []),
                ];
    const amountKey = {
        damage: '基础伤害',
        block: '基础格挡',
        heal: '回复血量',
        draw: '抽牌数量',
        strength: '获得力量',
    };
    const main = supply
        ? grid(
              num('单张重量', p + 'weight', 1, work.data.limits.inventory.bagCapacity),
              num('兑换物资点', p + 'supplyValue', 1, 999)
          )
        : grid(
              select(
                  '效果类型',
                  p + 'effect.type',
                  allowed.map((k) => [k, effects[k]]),
                  { readonly: allowed.length === 1, field: 'effect.type' }
              ),
              num('体力费用', p + 'cost', 0, 99, {
                  readonly: ['basic', 'cash'].includes(card.role),
              }),
              amountKey[type] ? num(amountKey[type], p + 'effect.amount', 1, 999) : '',
              type === 'damage'
                  ? num('攻击段数', p + 'effect.hits', 1, 20, { fallback: 1, optional: 1 })
                  : '',
              type === 'equip'
                  ? num('占用武器槽', p + 'weaponSlots', 1, work.data.limits.combat.weaponCapacity)
                  : '',
              type === 'equip'
                  ? num('装备力量', p + 'effect.equippedStrength', 0, 999, {
                        fallback: 0,
                        optional: 0,
                    })
                  : '',
              card.effect.labyrinth
                  ? select('附加效果', p + 'effect.labyrinth.rule', ruleChoices(card))
                  : '',
              hasRuleAmount(card.effect.labyrinth)
                  ? num('附加数值', p + 'effect.labyrinth.amount', 1, 12)
                  : ''
          );
    return `<div class="base-panel">
        ${grid(textField('卡牌名称', p + 'name', { max: 18, attrs: 'required' }), textField('分类标签', p + 'tag', { max: 32, placeholder: '如 攻击 · 镇静' }))}
        ${!lockedId ? textField('卡牌 ID', p + 'id', { value: card.proposedId ?? card.id, max: 48, hint: '以小写字母开头，保存后编号固定。', attrs: 'required' }) : ''}
        ${rarity(card)}
        ${ruleSizeField('描述字号', p + 'ruleFontSize')}
        ${main}
        ${
            !supply && type !== 'none'
                ? `<div class="rule-call"><div>${icon('star', 15)}<span id="live-summary">${esc(rulePreview(card))}</span></div>
            <button data-ui="tab" data-key="effects">调整效果${icon('right', 14)}</button></div>`
                : ''
        }
        <div class="field"><span>卡面插画</span>
            <button class="art-chooser" data-action="choose-art" aria-label="更换插画">${picture(card)}
                <span><b>${esc(frameName(frameId(card)))}</b><small>${card.artKey ? '指定图集插画' : hasFrame(card.id) || frameId(card) !== card.art ? '自动匹配专用图' : '使用备用插画'}</small></span>
                <span>更换 ${icon('right', 14)}</span></button>
        </div>
        ${supply ? '' : textField('卡面简述', p + 'summary', { optional: '', placeholder: '留空时使用效果说明' })}
        ${textField(supply ? '物品说明' : '详细描述', p + 'text', { rows: 3, max: 80, placeholder: '可选，补充特殊规则或使用条件', meta: '显示最多 80 字' })}
        ${grid(
            select(
                '备用插画',
                p + 'art',
                ART_IDS.map((k) => [k, artLabels[k] ?? k])
            ),
            textField('标识色', p + 'color', { type: 'color' })
        )}
        ${note('已指定或自动匹配的插画优先。标识色与稀有度独立。')}
    </div>`;
}
function ruleChoices(card) {
    const optional = !['skill', 'power'].includes(card.effect.type);
    return [
        ...(optional ? [['', '无附加效果']] : []),
        ...Object.entries(LABYRINTH_RULES)
            .filter(([, allowed]) => allowed.includes(card.effect.type))
            .map(([key]) => [key, conditions[key]]),
    ];
}
function equipment(card) {
    const rule = card.effect.warrior?.rule;
    if (rule === 'random-fist' || rule === 'bound-fist') {
        return sect('拳套生成规则', num('生成间隔（回合）',path()+'generateEvery',1,99,{fallback:1,optional:1}) +
            note(rule === 'random-fist' ? '从基础拳牌中随机选择一张。' : '由合成消耗的基础招式决定。'));
    }
    const ids = generatedCards(card.effect);
    const choices = book().cards.filter((c) => c.role === 'temporary');
    return sect(
        '武器生成规则',
        `<div class="stack">${grid(
            num('生成间隔（回合）', path() + 'generateEvery', 1, 99, { fallback: 1, optional: 1 }),
            select(
                '提供蓄势',
                '@weapon-rage',
                [
                    ['auto', '跟随槽位'],
                    ['on', '启用'],
                    ['off', '停用'],
                ],
                { value: card.rageWeapon === undefined ? 'auto' : card.rageWeapon ? 'on' : 'off' }
            )
        )}
        ${note('按装备后的回合数计算。跟随槽位时，占两格或更多的武器提供蓄势。')}${ids
            .map(
                (id, i) => `<div class="sort-row">
        ${select(
            '第 ' + (i + 1) + ' 张',
            '@generated.' + i,
            choices.filter((c) => c.id === id || !ids.includes(c.id)).map((c) => [c.id, c.name]),
            { value: id }
        )}
        ${orderControls('move-generated', i, ids.length)}</div>`
            )
            .join('')}
        ${btn('添加临时牌', 'add-generated', 'plus', '', 'subtle', disabled(ids.length === choices.length))}
        ${note('到期后按列表顺序生成。可在卡牌库新建临时牌。')}</div>`
    );
}
function fistPanel(card) {
    const f = card.fist,
        p = path() + 'fist.';
    const finish = f.type === 'finisher',
        parry = finish && f.combo.startsWith('parry');
    const keys = finish
        ? Object.keys(FINISHER_TIERS)
        : f.type === 'move'
          ? FIST_MOVES
          : SUPPORT_ACTIONS;
    return sect(
        '拳流派',
        `<div class="stack">
        ${select(
            finish ? '收招条件' : f.type === 'move' ? '基础招式' : '辅助动作',
            p + (finish ? 'combo' : f.type === 'move' ? 'move' : 'action'),
            keys.map((k) => [k, fistLabels[k]])
        )}
        ${
            finish
                ? grid(
                      num('临时版基础值', p + 'temporaryAmount',1,999,{fallback:card.effect.amount}),
                      num('临时版费用', p + 'temporaryCost', 0, Math.max(0, card.cost - 1)),
                      parry
                          ? num('每张增加格挡', p + 'blockPerCard', 0, 99, {
                                fallback: 0,
                                optional: 0,
                            })
                          : num('每段增加伤害', p + 'damagePerHit', 0, 99, {
                                fallback: 0,
                                optional: 0,
                            }),
                      parry ? num('部分格挡反击', p + 'counter.partial', 1, 999) : '',
                      parry ? num('完全格挡追加', p + 'counter.extra', 0, 999) : ''
                  )
                : ''
        }
        ${note('每种招式、收招和辅助动作只能绑定一张卡。更换绑定后，需同时调整重复项。')}
        ${f.action === 'recover-stamina' ? link('调整换气回复量', 'limits') : ''}</div>`
    );
}
const hasRuleAmount = (lab) =>
    lab &&
    !['next-skill-free', 'discard-to-top', 'calibrate-attack', 'retain-hand'].includes(lab.rule);
const warriorParams = {
    plainSlash: ['开刃上限'],
    slash: ['开刃上限', '压轴增伤'],
    dragonSlash: ['开刃上限'],
    bladeStrength: ['每回合力量'],
    armor: ['下回合装甲'],
    shock: ['单次伤害'],
    lastDraw: ['额外抽牌'],
    safeBlock: ['额外格挡'],
    payBlock: ['支付格挡'],
    erosion: ['蚀血层数'],
    heroBlood: ['蚀血层数'],
    sweep: ['蚀血层数'],
    bloodDraw: ['抽牌张数'],
    bloodDamage: ['增伤百分比'],
    lastBlood: ['蚀血层数'],
    bloodWeak: ['减伤百分比'],
    generateBlock: ['每次格挡'],
    generatedFree: ['生成张数门槛'],
    armed: ['每把武器增伤'],
    veteran: ['每张临时牌增伤'],
    trade: ['抽牌张数'],
    adapt: ['每张回复体力'],
    lastSweep: ['群体伤害'],
    prepare: ['额外抽牌', '额外体力'],
    refund: ['回复体力'],
    strength: ['获得力量'],
    turnStrength: ['本回合力量'],
    shield: ['下回合装甲', '满蓄势强化次数'],
    bloodBlade: ['蚀血层数'],
    wrath: ['每次成长'],
    'bound-fist': ['单持力量', '双持总力量'],
};
function warriorPanel(card) {
    const skill = card.effect.warrior;
    const labels = warriorParams[skill.rule] ?? [];
    const values = labels.map((label, i) =>
        num(
            label,
            path() + 'effect.warrior.' + (i ? 'extra' : 'value'),
            1,
            skill.rule === 'bloodWeak' ? 100 : 999
        )
    );
    return sect('战士机制', grid(...values) + link('合成与共用参数', 'journey', 'warrior'));
}
function effectPanel(card) {
    const p = path() + 'effect.',
        e = card.effect;
    const numOpt = (label, key, max = 999) =>
        num(label, p + key, 0, max, { fallback: 0, optional: 0 });
    const rules = ruleChoices(card);
    const lab = e.labyrinth;
    const variable = hasRuleAmount(lab);
    return join([
        card.fist ? fistPanel(card) : '',
        e.warrior ? warriorPanel(card) : '',
        card.chapter && rules.some(([k]) => k)
            ? sect(
                  '迷宫附加效果',
                  grid(
                      select('触发规则', p + 'labyrinth.rule', rules, { full: true }),
                      variable ? num('效果数值', p + 'labyrinth.amount', 1, 12) : '',
                      lab?.rule === 'calm-block'
                          ? num('镇静门槛', p + 'labyrinth.threshold', 1, 12)
                          : ''
                  ) + (lab?.rule === 'blood-erosion' ? link('调整蚀血百分比', 'limits') : '')
              )
            : '',
        e.type === 'damage'
            ? sect(
                  '复合攻击',
                  grid(
                      numOpt('同时获得格挡', 'block'),
                      numOpt('追加抽牌', 'extraDraw', 6),
                      select('加成条件', p + 'bonusWhen', {
                          '': '无',
                          'after-attack': '本回合已攻击',
                          'behind-cover': '处于掩护后',
                      }),
                      e.bonusWhen ? num('额外伤害', p + 'bonus', 1, 99) : ''
                  ) + note('格挡和抽牌设为 0 即可关闭。')
              )
            : '',
        e.type === 'damage' && !e.warrior && e.rage
            ? sect(
                  '蓄势',
                  toggle('启用蓄势强化', '@rage', { value: !!e.rage }) +
                      (e.rage
                          ? grid(
                                num(
                                    '触发层数',
                                    p + 'rage.threshold',
                                    1,
                                    work.data.limits.combat.rageLimit
                                ),
                                numOpt('强化伤害', 'rage.damage'),
                                num('最大生命伤害比例', p + 'rage.damagePercentMaxHp', 0, 1, {
                                    step: 0.01,
                                    fallback: 0,
                                    optional: 0,
                                    hint: '0.05 代表 5%',
                                }),
                                numOpt('防御复制次数', 'rage.copyDefenseTimes', 9)
                            ) + link('调整蓄势上限', 'limits')
                          : '')
              )
            : '',
        e.type === 'equip' ? equipment(card) : '',
        isBattleCard(card) && ['strength', 'heal', 'draw', 'block', 'skill'].includes(e.type)
            ? toggle('每张每场限用一次', path() + 'oncePerBattle', { optional: false })
            : '',
        sect(
            '游戏内说明',
            `<p class="readout" id="live-summary">${esc(rulePreview(card))}</p>`
        ),
        note('卡面与详情会跟随已引用的参数。自定义说明可在基本属性中点「＋数值」。'),
    ]);
}
function references(card) {
    const rows = cardReferences(book(), card.id).filter((s) => s !== '随机奖励池');
    if (card.role === 'supply' && card.reward) rows.unshift('搜刮物资池');
    return rows.length ? rows.map((s) => `<li>${esc(s)}</li>`).join('') : '<li>暂无引用</li>';
}
function placement(card) {
    if (card.role !== 'supply') {
        const editable = isLabyrinthRewardCard(card);
        return (
            sect(
                ownerName(card) + ' · 牌组投放',
                `<div class="stack">
            ${editable ? num('起手数量', '@starter', 0, 20, { value: starter(card), hint: '0 表示不在起手牌组。' }) : ''}
            ${editable ? toggle('加入战斗奖励池', '@membership', { value: included(card) }) : note('此牌由特定机制产生，不直接投放。')}
            ${editable ? num('奖励权重', path() + 'rewardWeight', 0.01, 100, { fallback: 1, step: 0.01 }) : ''}
            ${link('查看职业牌组', 'journey', ui.profession)}</div>`
            ) + sect('引用位置', `<ul class="references" id="references">${references(card)}</ul>`)
        );
    }
    return (
        sect(
            '物资投放',
            `<div class="stack">
        ${toggle('加入搜刮物资池', '@membership', { field: 'reward', value: included(card) })}
        ${num('奖励权重', path() + 'rewardWeight', 0.01, 100, { fallback: 1, step: 0.01, hint: '同一稀有度内，权重越高越容易出现。' })}
        ${link('查看整组投放', 'rewards', 'supply')}</div>`
        ) + sect('引用位置', `<ul class="references" id="references">${references(card)}</ul>`)
    );
}
function inspector(card) {
    const options = [
        ['basic', '基本属性'],
        ...(card.role === 'supply' || card.role === 'cash' ? [] : [['effects', '战斗效果']]),
        ['placement', '投放与引用'],
    ];
    if (!options.some(([v]) => v === ui.tab)) ui.tab = 'basic';
    const blocked = locked(card) || card.fist?.type === 'move' || card.fist?.type === 'finisher';
    return `<aside class="inspector" aria-label="卡牌属性编辑">
        <div class="inspector-heading"><div><h1 id="inspector-title">${esc(card.name)}</h1>
        <code id="preview-id" title="已保存的卡牌 ID 保持稳定">${saved(card) ? icon('lock', 12) : ''}${esc(card.id)}</code></div>
        <div class="inline">${item('copy', '复制卡牌', `id="duplicate" data-action="duplicate" ${disabled(!!card.fist)}`)}
        ${item('delete', '删除卡牌', `id="delete" data-action="delete" ${disabled(blocked)}`)}</div></div>
        ${ownerField(card, path())}
        ${tabs('tab', options)}
        <div id="inspector-content" data-scroll="inspector-${ui.tab}">${ui.tab === 'basic' ? basic(card) : ui.tab === 'effects' ? effectPanel(card) : placement(card)}</div>
    </aside>`;
}

function setupEffect(card, type) {
    const e = {
        type,
        amount: ['damage', 'block', 'heal', 'draw', 'strength'].includes(type) ? 1 : 0,
    };
    delete card.weaponSlots;
    delete card.rageWeapon;
    delete card.generateEvery;
    delete card.oncePerBattle;
    if (type === 'equip') {
        card.weaponSlots = 1;
        e.generatedCards = [book().cards.find((c) => c.role === 'temporary').id];
    }
    if (type === 'skill' || type === 'power')
        e.labyrinth = { rule: type === 'power' ? 'draw-on-defer' : 'calm', amount: 1 };
    card.effect = e;
}
function switchRole(card, value) {
    card.role = value === 'temporary' ? 'temporary' : 'normal';
    if (value === 'chapter') {
        card.chapter = 'ashen-labyrinth';
        delete card.canSynthesize;
        delete card.synthesisOnly;
        card.reward = false;
        card.initialCount = 0;
        card.weight = 0;
    } else {
        delete card.chapter;
        delete card.effect.labyrinth;
        delete book().labyrinth.warriorExtras[card.id];
        if (['skill', 'power'].includes(card.effect.type)) setupEffect(card, 'damage');
        if (value === 'temporary') {
            delete card.rarity;
            delete card.canSynthesize;
            delete card.oncePerBattle;
            delete card.rewardWeight;
            card.initialCount = 0;
            card.weight = 0;
            card.reward = false;
            membership(card, false);
            if (!['damage', 'block', 'heal'].includes(card.effect.type))
                setupEffect(card, 'damage');
        }
    }
}
function setGenerated(card, ids) {
    delete card.effect.generatedCard;
    card.effect.generatedCards = ids;
}
function swapFist(card, key, value) {
    const f = card.fist;
    f[key] = value;
    const parry = value.startsWith('parry');
    const target =
        key === 'action'
            ? value === 'after-finisher'
                ? 'draw'
                : 'skill'
            : parry
              ? 'block'
              : 'damage';
    if (card.effect.type !== target) {
        setupEffect(card, target);
        delete card.effect.labyrinth;
    }
    if (key === 'combo') {
        if (parry) {
            f.counter ??= { partial: 1, extra: 0 };
            delete f.damagePerHit;
        } else {
            delete f.counter;
            delete f.blockPerCard;
        }
    }
}
function setCardId(card, value) {
    const old = card.id;
    const safe =
        /^[a-z][a-z0-9_-]{1,47}$/.test(value) &&
        !(value in Object.prototype) &&
        !['prototype', 'lab_spare_parts'].includes(value) &&
        !saved({ id: value }) &&
        !book().cards.some((c) => c !== card && c.id === value);
    // Keep the last usable reference while the user is typing a partial or duplicate ID.
    if (!safe) {
        card.proposedId = value;
        return;
    }
    delete card.proposedId;
    if (old === value) return;
    card.id = value;
    const { warriorExtras: deck, discoveryPool: pool } = book().labyrinth;
    if (Object.hasOwn(deck, old))
        book().labyrinth.warriorExtras = Object.fromEntries(
            Object.entries(deck).map(([id, n]) => [id === old ? value : id, n])
        );
    book().labyrinth.discoveryPool = pool.map((id) => (id === old ? value : id));
    if (book().fixedReward === old) book().fixedReward = value;
    for (const c of book().cards)
        if (generatedCards(c.effect).includes(old))
            setGenerated(
                c,
                generatedCards(c.effect).map((id) => (id === old ? value : id))
            );
    for (const r of book().recipes)
        for (const row of [...r.materials, ...r.products]) if (row.card === old) row.card = value;
}
export function editCard(key, value) {
    const card = current(),
        p = path(),
        e = card.effect;
    if (key === '@weapon-rage') {
        put(p + 'rageWeapon', value === 'auto' ? undefined : value === 'on');
        return;
    }
    if (key === '@membership') membership(card, value);
    else if (key === '@starter') {
        if (value === 0) delete book().labyrinth.warriorExtras[card.id];
        else book().labyrinth.warriorExtras[card.id] = value;
    } else if (key === '@role') switchRole(card, value);
    else if (key === '@rage') {
        if (value)
            e.rage = {
                threshold: work.data.limits.combat.rageLimit,
                damage: Math.min(999, e.amount * 2),
            };
        else delete e.rage;
    } else if (key.startsWith('@generated.')) {
        const ids = generatedCards(e);
        ids[Number(key.split('.')[1])] = value;
        setGenerated(card, ids);
    } else if (key === p + 'id') setCardId(card, value);
    else if (key === p + 'effect.type') setupEffect(card, value);
    else if (key === p + 'effect.bonusWhen') {
        if (!value) {
            delete e.bonusWhen;
            delete e.bonus;
        } else {
            e.bonusWhen = value;
            e.bonus ??= 1;
        }
    } else if (key === p + 'effect.labyrinth.rule') {
        if (value)
            e.labyrinth = {
                rule: value,
                amount: 1,
                ...(value === 'calm-block' ? { threshold: 2 } : {}),
            };
        else delete e.labyrinth;
    } else if (['fist.move', 'fist.combo', 'fist.action'].some((k) => key === p + k))
        swapFist(card, key.split('.').pop(), value);
    else {
        put(key, value);
        if (key === p + 'synthesisOnly' && value) card.initialCount = 0;
    }
}
function addCard(supply, source, kind = 'damage', settings = {}) {
    const id = uniqueId(
        supply ? 'stock' : 'card',
        [...book().cards, ...work.base.cards.cards].map((c) => c.id)
    );
    const data = source
        ? {
              ...copy(source),
              id,
              name: source.name.slice(0, 15) + ' 副本',
              initialCount: 0,
              reward: false,
          }
        : {
              id,
              name: supply ? '新物资卡' : '新卡牌',
              tag: supply ? '物资 · 生活物资' : '攻击',
              chapter: 'ashen-labyrinth',
              role: supply ? 'supply' : 'normal',
              cost: supply ? 0 : 1,
              weight: supply ? 1 : 0,
              art: supply ? 'test' : 'attack',
              color: supply ? '#9aaf8c' : '#b97b58',
              text: '',
              effect: supply ? { type: 'none', amount: 0 } : { type: 'damage', amount: 3 },
              initialCount: 0,
              reward: false,
              ...(supply ? { supplyValue: 1, rarity: 'common' } : {}),
          };
    if (!source && !supply && kind !== 'damage') {
        if (kind === 'temporary') {
            switchRole(data, 'temporary');
            data.name = '新临时牌';
            data.cost = 0;
            data.tag = '战斗临时牌';
            data.art = 'slash';
        } else if (kind === 'material') {
            switchRole(data, 'normal');
            data.name = '新材料牌';
            data.canSynthesize = true;
            data.tag = '攻击 · 合成材料';
        } else if (kind === 'support') {
            const free = SUPPORT_ACTIONS.find(
                (action) => !book().cards.some((c) => c.fist?.action === action)
            );
            switchRole(data, 'normal');
            data.name = '新辅助牌';
            data.fist = { type: 'support', action: free };
            data.reward = true;
            swapFist(data, 'action', free);
            data.tag = '拳流派 · 辅助';
        } else {
            setupEffect(data, kind);
            data.name = '新' + effects[kind] + '牌';
            data.tag = effects[kind];
            data.art = {
                equip: 'knife',
                block: 'dodge',
                heal: 'repair',
                strength: 'heavy',
                draw: 'cash',
                power: 'battery',
                skill: 'evade',
            }[kind];
        }
    }
    if (source) {
        delete data.proposedId;
        if (source.role === 'basic') data.role = 'normal';
        if (source.role === 'cash')
            Object.assign(data, {
                role: 'supply',
                chapter: 'ashen-labyrinth',
                weight: 1,
                supplyValue: 1,
            });
        if (hasFrame(frameId(source)) && frameId(source) !== source.art)
            data.artKey = frameId(source);
    }
    data.profession = settings.profession ?? cardProfession(source ?? data);
    if (canChooseCardSuit(data))
        data.suit = source ? (source.suit ?? null) : (settings.suit ?? null);
    else delete data.suit;
    if (settings.name) data.name = settings.name;
    mutate(source ? '复制卡牌' : '新建卡牌', () => {
        ui.page = supply ? 'supplies' : 'cards';
        followCard(data, supply ? 'stock' : data.profession);
        if (settings.reward && kind !== 'temporary') membership(data, true);
        book().cards.push(data);
        selectCard(book().cards.length - 1);
        ui.tab = 'basic';
        resetFilter();
        ui.focusNew = !settings.name;
    });
}
function artPicker(card) {
    const keys = [
        ...new Set([
            ...Object.keys(ui.art.paintings?.cards ?? {}),
            ...Object.keys(ui.art.craft?.cards ?? {}),
        ]),
    ];
    modal(
        '选择卡面插画',
        `<div class="art-catalog">
        <button data-action="use-art" data-key="" aria-pressed="${!card.artKey}">${picture({ ...card, artKey: undefined })}<span>自动匹配</span></button>
        ${keys.map((id) => `<button data-action="use-art" data-key="${esc(id)}" title="${esc(id)}" aria-pressed="${card.artKey === id}">${picture({ id, art: id })}<span>${esc(frameName(id))}</span></button>`).join('')}
    </div>`,
        '',
        'gallery'
    );
}
export async function cardAction(act, key, button) {
    const card = current();
    if (act === 'clear-filter') resetFilter();
    else if (['add', 'add-supply', 'add-kind'].includes(act)) {
        const supply = act === 'add-supply';
        const kinds = [
            ['damage', '攻击', 'cross'],
            ['block', '格挡', 'shield'],
            ['equip', '武器', 'flame'],
            ['skill', '技能', 'star'],
            ['power', '能力', 'dot'],
            ['strength', '力量', 'up'],
            ['draw', '抽牌', 'layers'],
            ['heal', '修复', 'heart'],
            ['supply', '物资', 'supply'],
            ['temporary', '临时牌', 'clock'],
        ];
        if (SUPPORT_ACTIONS.some((action) => !book().cards.some((c) => c.fist?.action === action)))
            kinds.push(['support', '拳法辅助', 'link']);
        const dialog = modal(
            supply ? '新建物资卡' : '新建卡牌',
            `<div class="new-card-form">
                <label><span>卡牌名称</span><input id="new-card-name" maxlength="18" placeholder="留空使用默认名称" autocomplete="off"></label>
                ${newCardOwner(supply)}
                <label><span>卡牌类型</span><select id="new-card-type" aria-label="卡牌类型">${optionList(kinds, supply ? 'supply' : 'damage')}</select></label>
                ${newCardSuit()}
                <label class="toggle"><span id="new-card-pool-label">加入战斗奖励池</span><input type="checkbox" id="new-card-pool"><i></i></label>
                <p class="hint" id="new-card-hint"></p>
            </div>`,
            btn('取消', 'close', '', '', '', 'data-close') +
                btn('创建卡牌', 'new-kind', 'plus', '', 'primary'),
            'new-card-dialog'
        );
        const kind = $('#new-card-type', dialog);
        const profession = $('#new-card-profession', dialog);
        const suit = $('#new-card-suit', dialog);
        const sync = () => {
            suit.disabled = suit.hidden = !canChooseCardSuit({
                profession: profession.value,
                role: kind.value,
            });
            $('#new-card-pool-label', dialog).textContent =
                kind.value === 'supply' ? '加入搜刮物资池' : '加入战斗奖励池';
            $('#new-card-pool', dialog).closest('label').hidden = kind.value === 'temporary';
            $('#new-card-hint', dialog).textContent = !suit.hidden
                ? '无花色显示问号骰。创建后仍可在「所属职业」下方更改花色。'
                : kind.value === 'supply'
                  ? '物资卡使用重量徽章。创建后可调整搜刮权重和兑换价值。'
                  : kind.value === 'temporary'
                    ? '临时牌由战斗效果生成。'
                    : '在「投放与引用」里调整初始数量和奖励权重。共用牌只创建一份。';
        };
        kind.addEventListener('change', sync);
        profession.addEventListener('change', sync);
        $('#new-card-name', dialog).addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.isComposing) {
                e.preventDefault();
                $('[data-action="new-kind"]', dialog).click();
            }
        });
        sync();
        $('#new-card-name', dialog).focus();
        return false;
    } else if (act === 'new-kind') {
        const kind = $('#new-card-type').value;
        const settings = {
            name: $('#new-card-name').value.trim(),
            profession: $('#new-card-profession').value,
            suit: suitValue($('#new-card-suit input:checked').value),
            reward: $('#new-card-pool').checked,
        };
        $('#modal').close();
        addCard(kind === 'supply', null, kind, settings);
    } else if (act === 'duplicate') addCard(card.role === 'supply', card);
    else if (act === 'delete') {
        const refs = cardReferences(book(), card.id).filter(
            (s) =>
                s.includes('生成牌') ||
                s.includes('配方') ||
                s === '固定搜刮奖励' ||
                s.includes('追加初始牌') ||
                s.includes('存档兼容引用')
        );
        if (refs.length) {
            modal(
                '先调整引用',
                `<p>以下内容仍在使用「${esc(card.name)}」。</p><ul>${refs.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>`,
                btn('关闭', 'close', 'check', '', 'primary', 'data-close')
            );
            return;
        }
        if (
            !(await confirmAction(
                '删除「' + card.name + '」？',
                '同时移出奖励池。已在存档中的卡可能无法恢复，暂停投放可保留其编号。'
            ))
        )
            return;
        mutate('删除卡牌', () => {
            membership(card, false);
            delete work.data.artwork.aliases[card.id];

            book().cards.splice(index(), 1);
            selectCard(Math.min(index(), book().cards.length - 1));
        });
    } else if (act === 'rarity') {
        mutate('修改稀有度', () => {
            card.rarity = key;
        });
        delete ui.preview.rarity;
    } else if (act === 'choose-art') return artPicker(card);
    else if (act === 'use-art') {
        mutate('更换插画', () => put(path() + 'artKey', key || undefined));
        $('#modal').close();
    } else if (act === 'details') return showDetails(card);
    else if (act === 'dress') return showFitting(card);
    else if (act === 'supply-version' && card.role === 'supply') {
        ui.preview.foil = key === 'foil';
        return refreshFace(card);
    }
    else if (act === 'fit') {
        ui.preview[button.dataset.fit] = key;
        refreshFace(card);
        return showFitting(card);
    } else if (act === 'reset-preview') {
        ui.preview = {};
        $('#modal').close();
    } else if (act === 'zoom')
        return modal(
            '卡面预览',
            `<div class="zoom">${face(card, ui.preview)}</div>`,
            '',
            'zoom-dialog'
        );
    else if (act === 'compare') {
        const original = work.base.cards.cards.find((c) => c.id === card.id);
        if (!original) return notice('新卡还没有已保存的版本。');
        return modal(
            '卡面对比',
            `<div class="compare">${[
                [original, work.base, '已保存'],
                [card, work.data, '当前草稿'],
            ]
                .map(
                    ([c, data, title]) =>
                        `<div><h3>${title}</h3>${face(c, { data, foil: ui.preview.foil })}<p>${esc(rulePreview(c, data))}</p></div>`
                )
                .join('')}</div>`,
            '',
            'face-dialog'
        );
    } else if (act === 'move-generated' || act === 'add-generated') {
        mutate('调整生成牌', () => {
            const ids = generatedCards(card.effect);
            if (act === 'move-generated') reorder(ids, Number(key), button.dataset.move);
            else
                ids.push(
                    book().cards.find((c) => c.role === 'temporary' && !ids.includes(c.id)).id
                );
            setGenerated(card, ids);
        });
    } else return false;
    return true;
}
export function cardPage(combined) {
    if (!current() || inSupply() !== (current().role === 'supply'))
        ui[slot()] = book().cards.findIndex((c) => inSupply() === (c.role === 'supply'));
    if (!current()) return empty('物资卡库为空', btn('新建物资卡', 'add-supply', 'plus'));
    return `<div id="workspace" class="studio" data-scroll="studio-${index()}">
        <div class="mobile-row"><button data-action="open-list">${icon('list')}${inSupply() ? '物资卡库' : '卡牌库'}${icon('down', 14)}</button>
        ${action('left', '上一张', 'suit-cycle', '-1')}<b id="compact-name">${esc(current().name)}</b>${action('right', '下一张', 'suit-cycle', '1')}</div>
        <div class="scrim" data-action="close-list"></div>${combined}${stage()}${inspector(current())}
    </div>`;
}
export function refreshCards(reveal = false, onlyList = false) {
    if (!$('#workspace')) return;

    if (onlyList) return;
    const card = current();
    refreshFace(card);
    $('#inspector-title').textContent = card.name || '未命名';
    if (!saved(card)) $('#preview-id').textContent = card.proposedId ?? card.id;
    $('#compact-name').textContent = card.name || '未命名';
    const summary = $('#live-summary');
    if (summary) summary.textContent = rulePreview(card);
    if ($('#references')) $('#references').innerHTML = references(card);
}
