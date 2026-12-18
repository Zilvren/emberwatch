import {
    extraLimits,
    fistRules,
    mapMedia,
    placement,
    priorities,
    dialogues,
} from './distribution.js';
import {
    generateExtractionMap,
    extractionStageSeed,
    extractionRoomId,
} from '/shared/extraction-map.js';
import { ui, work, copy, mutate, put } from './workshop.js';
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
    toggle,
    stat,
    orderControls,
    reorder,
    uniqueId,
    selected,
    disabled,
    modal,
    confirmAction,
    notice,
} from './forms.js';

const camp = () => work.data.camp;
const chapter = () => work.data.chapter;
const layout = () => work.data.extraction;
const limits = () => work.data.limits;
const captions = { battle: '战斗', rest: '休息', scavenge: '搜刮' };
const symbols = { battle: '战斗', elite: '精英', rest: '休息', supply: '物资', scavenge: '搜刮' };
const roles = {
    start: '起点',
    boss: '首领',
    monster: '普通战斗',
    elite: '精英',
    chest: '古石匣',
    campfire: '营火',
    unknown: '未知地点',
    rift: '裂隙',
};
const fixedRooms = [
    'threshold',
    'lampPassage',
    'lampCourt',
    'warmAlcove',
    'innerAlcove',
    'leeAlcove',
    'sealedGuard',
    'labyrinthSalvage',
];
const roomOptions = (filter = () => true) =>
    Object.entries(chapter().nodes)
        .filter(([, room]) => filter(room))
        .map(([id, row]) => [id, row.title + ' · ' + id]);
const mapIcon = (role) =>
    `<img class="symbol ${role}" src="${mapMedia(role)}" width="42" height="42" alt="">`;
const enemyOptions = () =>
    Object.entries(work.data.encounters.enemies).map(([key, m]) => [key, m.title]);
const primary = (body) => `<div class="sheet">${body}</div>`;
function resources() {
    return `<div class="metrics">
        ${stat('初始物资', chapter().initialSupplies, '点')}
        ${stat('首次进入奖励', camp().tasks['enter-labyrinth'].rewardSupplies, '点')}
        ${stat('标准出发后', chapter().initialSupplies - camp().entryTiers.standard.cost, '点')}
    </div>`;
}
export function campPage() {
    const tab = ui.campTab;
    const labels = {
        entryTiers: '出发档位',
        skills: '技能树',
        relics: '遗物商店',
        tasks: '日志任务',
        dialogue: '守门人对话',
    };
    if (tab === 'dialogue')
        return (
            '<section class="scroll-page" data-scroll="talk"><div class="page-limit">' +
            heading('camp', '门前营地', '', tabs('campTab', Object.entries(labels), 'segmented')) +
            dialogues() +
            '</div></section>'
        );
    const array = Object.entries(camp()[tab]);
    const body = array
        .map(([key, row], i) => {
            const p = 'camp.' + tab + '.' + key + '.';
            if (tab === 'entryTiers')
                return primary(`<div class="tier-flag tier-${i}">${icon('flame', 28)}<span>${['I', 'II', 'III', 'IV'][i]}</span></div>
            <code>${key}</code><div class="stack">
            ${textField('档位名称', p + 'name', { max: 24 })}
            ${num('消耗物资点', p + 'cost', 0, 100000, { readonly: key === 'emergency' })}
            ${num('每回合体力', p + 'stamina', 1, limits().combat.maxStamina)}
            <div class="tier-meter" data-tier="${key}">${tierMeter(row)}</div></div>`);
            if (tab === 'tasks')
                return primary(`<div class="section-head"><h2>${icon('chapter')}首次成功进入迷宫</h2><code>${esc(key)}</code></div>
            <div class="stack">${grid(textField('任务名称', p + 'title'), num('奖励物资点', p + 'rewardSupplies'))}
            ${textField('目标提示', p + 'instruction', { rows: 3 })}
            ${note('任务触发由游戏规则控制。完成记录跨天保留，已领取的任务不会重复发奖。')}</div>`);
            const skill = tab === 'skills';
            const id = skill ? row.id : key;
            const frame = (
                skill
                    ? ['footing', 'guard', 'initiative']
                    : ['survey_map', 'salvage_magnet', 'keeper_watch']
            ).indexOf(skill ? id : work.data.artwork.relicFrames[id]);
            return primary(`<div class="object-plate"><span class="camp-object ${skill ? 'skill' : 'relic'}" style="--x:${frame * 50}%"></span><code>${esc(id)}</code></div>
            <div class="stack">${textField('名称', p + 'name', { max: 28 })}
            ${
                skill
                    ? grid(
                          num('学习费用', p + 'cost'),
                          select(
                              '前置技能',
                              p + 'requires',
                              [
                                  ['', '无'],
                                  ...camp()
                                      .skills.slice(0, i)
                                      .map((n) => [n.id, n.name]),
                              ],
                              { optional: '', readonly: !i }
                          ),
                          num('开场格挡', p + 'openingBlock', 0, 100000, {
                              fallback: 0,
                              optional: 0,
                          }),
                          num('起手多抽', p + 'openingDraw', 0, 10000, { fallback: 0, optional: 0 })
                      )
                    : grid(
                          num('单价', p + 'price'),
                          num('初始库存', p + 'initialStock'),
                          key === 'salvage_magnet'
                              ? num('搜刮额外获得', p + 'bonusSupplies', 0, 100000, { full: true })
                              : key === 'keeper_watch'
                                ? toggle('首回合首张技能免费', p + 'freeSkill')
                                : toggle('旧路线显示搜刮范围', p + 'revealSupplies')
                      )
            }
            ${textField('效果说明', p + 'effect', { rows: 3 })}
            </div>`);
        })
        .join('');
    return `<section class="scroll-page" data-scroll="camp-${tab}"><div class="page-limit">
        ${heading('camp', '门前营地', '', tabs('campTab', Object.entries(labels), 'segmented'))}
        <div class="camp-grid ${tab}">${body}</div>
        ${tab === 'entryTiers' ? priorities() : ''}<div class="sheet camp-note">${
            tab === 'entryTiers'
                ? `<div id="resources">${resources()}</div>${note('紧急档保留免费入口。余额按初始物资减标准费用计算，暂不含首次任务奖励。')}${link('修改初始物资', 'chapter', 'initial')}`
                : note(
                      tab === 'skills'
                          ? '前置技能可选排列在前的技能。修改格挡、起手抽牌或前置技能，关联说明会同时更新。'
                          : tab === 'relics'
                            ? '遗物机制由游戏执行，价格、库存、磁石加成与文案在此修改。'
                            : '日志由玩家主动打开。'
                  )
        }</div>
    </div></section>`;
}
function tierMeter(tier) {
    const count = Math.min(
        10,
        Math.max(4, ...Object.values(camp().entryTiers).map((t) => t.stamina))
    );
    return Array.from(
        { length: count },
        (_, i) => `<i class="${tier.stamina > i ? 'lit' : ''}"></i>`
    ).join('');
}
export function limitsPage() {
    const section = tabs(
        'limitsTab',
        [
            ['basic', '常规'],
            ['combos', '拳法组合'],
        ],
        'segmented'
    );
    if (ui.limitsTab === 'combos')
        return `<section class="scroll-page" data-scroll="fist-rules"><div class="page-limit stack">
        ${heading('sliders', '拳法组合', '按卡牌绑定的基础招式判定，出拳顺序不限。', section)}${fistRules()}
    </div></section>`;
    const c = 'limits.combat.',
        p = 'limits.inventory.';
    return `<section class="scroll-page" data-scroll="limits"><div class="page-limit">
        ${heading('sliders', '规则与上限', '这些数值参与战斗、背包和读档校验。调低上限前请核对已有存档。', section)}
        <div class="sides">
        ${primary(
            sect(
                '战斗',
                grid(
                    num('手牌上限', c + 'handLimit', 1, 10000),
                    num('每回合抽牌', c + 'drawPerTurn', 1, 10000),
                    num('体力上限', c + 'maxStamina', 1),
                    num('蚀血伤害百分比', c + 'bloodErosionPercent', 0, 100, { meta: '%' })
                ),
                link('调整出发体力', 'camp', 'entryTiers')
            ) +
                sect(
                    '镇静',
                    grid(
                        num('基础上限', c + 'calmLimit', 1),
                        num('每回合施加上限', c + 'calmPerTurn', 1),
                        num('可提升到', c + 'maxCalmLimit', 1),
                        num('暂缓抽牌上限', c + 'drawOnDeferLimit', 1, 10000)
                    )
                ) +
                sect(
                    '拳法',
                    grid(
                        num('移出正式招式', c + 'fistRecovery', 1),
                        num('移出临时招式', c + 'temporaryFistRecovery', 1),
                        num('连击发现候选数', c + 'comboChoices', 1, 3)
                    ) + note('修改回复值会同步更新换气卡和战斗选牌提示。'),
                    link('查看换气', 'cards', 'fist_breath')
                )
        )}
        <div class="stack">
            ${primary(
                sect(
                    '蓄势与掩护',
                    grid(
                        num('蓄势上限', c + 'rageLimit', 1, 20),
                        num('每次攻击蓄势', c + 'ragePerAttack', 1, 20),
                        num('掩护触发所需格挡', c + 'coverBlock', 1, 100000, { full: true })
                    ),
                    link('查看盾矛冲阵', 'cards', 'shield_spear_charge')
                )
            )}
            ${primary(
                sect(
                    '库存',
                    grid(
                        num('背包容量', p + 'bagCapacity', 1, 10000),
                        num('安全箱容量', p + 'safeBoxCapacity', 1, 10000),
                        num('物资点上限', p + 'supplies', 1, Number.MAX_SAFE_INTEGER, {
                            full: true,
                        })
                    ),
                    link('查看物资卡', 'supplies')
                )
            )}
            ${primary(extraLimits())}
            ${primary(`<h2>配置影响</h2><div id="limit-readout">${limitReadout()}</div>`)}
        </div>
        </div></div></section>`;
}
function limitReadout() {
    const { combat, inventory } = limits();
    const supplies = work.data.cards.cards.filter((c) => c.role === 'supply');
    const count = (zone) => supplies.filter((c) => c.weight <= zone).length;
    return `<div class="metrics">${stat('背包可放', count(inventory.bagCapacity), '种')}${stat('安全箱可放', count(inventory.safeBoxCapacity), '种')}
        ${stat('抽牌后空位', Math.max(0, combat.handLimit - combat.drawPerTurn), '格')}</div>
        ${note('按空背包、空安全箱与空手计算，不计额外抽牌。物资按拾取时的重量保存。')}`;
}
function roomReferences(id) {
    const refs = [];
    const legacy = layout().legacy;
    if (legacy.battleRooms.includes(id) || Object.values(legacy).includes(id))
        refs.push('十七层房间池');
    if (chapter().fixedNodeId === id) refs.push('固定起点');
    if (fixedRooms.includes(id)) refs.push('兼容地图');
    for (const [k, v] of Object.entries(chapter().routes))
        if (v.includes(id)) refs.push('路线 ' + k);
    if (layout().battleRooms.includes(id)) refs.push('战斗房间池');
    for (const [key, room] of Object.entries(layout().rooms))
        if (id === room) refs.push(roles[key]);
    return refs;
}
function roomList() {
    const q = ui.roomFilter.trim().toLowerCase();
    return (
        Object.entries(chapter().nodes)
            .filter(
                ([id, room]) =>
                    (!ui.roomType || room.type === ui.roomType) &&
                    [room.title, id, chapter().surfaceTitles[id]].some((s) =>
                        s?.toLowerCase().includes(q)
                    )
            )
            .map(
                ([id, room]) =>
                    `<button class="object-row" data-action="room" data-key="${esc(id)}" ${selected(ui.room === id)}>
            ${mapIcon(room.type === 'battle' ? (room.icon === 'elite' ? 'elite' : 'monster') : room.type === 'rest' ? 'campfire' : 'chest')}
            <span><b>${esc(room.title || '未命名')}</b><small>${captions[room.type]} · ${esc(id)}</small></span></button>`
            )
            .join('') || empty('未找到房间')
    );
}
function roomPanel() {
    const id = ui.room,
        p = 'chapter.nodes.' + id + '.',
        room = chapter().nodes[id];
    const refs = roomReferences(id);
    const fields =
        room.type === 'battle'
            ? grid(
                  select('默认怪物', p + 'enemyId', enemyOptions()),
                  select('同行怪物', '@companion', [['', '无'], ...enemyOptions()], {
                      value: room.companions?.[0] ?? '',
                  })
              )
            : room.type === 'rest'
              ? num('恢复生命', p + 'restoreHealth', 0, chapter().maxHealth)
              : `<div class="stack">${grid(
                    num('进入费用', p + 'cost'),
                    select('卡牌奖励', p + 'cardReward', { random: '随机', fixed: '固定' }),
                    num('物资下限', p + 'supplies.0'),
                    num('物资上限', p + 'supplies.1')
                )}
            ${toggle('可发现战斗卡', p + 'discover')}${toggle('可搜刮物资卡', p + 'supplyCard', { optional: false })}</div>`;
    const help =
        room.type === 'battle'
            ? '默认怪物用于固定路线。正式地图根据战斗进度、精英与首领节点从遭遇池抽取。'
            : room.type === 'scavenge'
              ? '此处的费用与搜刮配置供兼容路线使用。正式地图的古石匣与未知地点按掉落规则结算。'
              : '在营火休息时生效，实际恢复量不超过生命上限。';
    const roomIcons =
        room.type === 'battle'
            ? ['battle', 'elite']
            : room.type === 'rest'
              ? ['rest']
              : ['scavenge', 'supply'];
    return `<div class="sheet">
        <div class="section-head"><h2><code>${esc(id)}</code></h2><div class="inline">${action('copy', '复制房间', 'copy-room')}${action('delete', '删除房间', 'delete-room')}</div></div>
        ${sect(
            '房间资料',
            grid(
                textField('房间名称', p + 'title', { max: 40 }),
                textField('地表别名', 'chapter.surfaceTitles.' + id, {
                    optional: '',
                    placeholder: '默认沿用房间名',
                }),
                select('类型', p + 'type', captions, { readonly: fixedRooms.includes(id) }),
                select(
                    '图标',
                    p + 'icon',
                    roomIcons.map((k) => [k, symbols[k]])
                )
            )
        )}
        ${sect(
            captions[room.type] + '内容',
            fields + note(help),
            room.type === 'battle'
                ? link('编辑遭遇', 'encounters')
                : room.type === 'scavenge'
                  ? link('掉落规则', 'rewards', 'rules')
                  : ''
        )}
        ${link('选择此房间的战斗背景', 'artwork', id)}
        ${sect('引用位置', note(refs.join(' · ') || '尚未被路线或地图引用。'), link('地图生成', 'extraction'))}
    </div>`;
}

function routes() {
    return `<div class="sides route-grid">${Object.entries(chapter().routes)
        .map(([key, ids]) => {
            const available = roomOptions().filter(
                ([id]) => id !== chapter().fixedNodeId && !ids.includes(id)
            );
            return primary(`<div class="section-head"><h2>路线 ${esc(key)}</h2>
            ${action('delete', '删除路线', 'delete-route', key, disabled(['A', 'B'].includes(key)))}</div>
            <div class="stack">
                ${textField('路线说明', 'chapter.routeDescriptions.' + key)}
                ${ids
                    .map(
                        (id, i) => `<div class="sort-row">
                    ${select(
                        '第 ' + (i + 1) + ' 步',
                        'chapter.routes.' + key + '.' + i,
                        roomOptions().filter(([k]) => k === id || available.some(([a]) => a === k))
                    )}
                    ${orderControls('order-route', i, ids.length).replaceAll('data-move=', `data-route="${esc(key)}" data-move=`)}
                </div>`
                    )
                    .join('')}
                ${btn('添加地点', 'route-room', 'plus', key, 'subtle', disabled(!available.length))}
            </div>`);
        })
        .join('')}</div>`;
}
export function chapterPage() {
    if (!chapter().nodes[ui.room]) ui.room = chapter().fixedNodeId;
    const tab = ui.chapterTab;
    const startup = () => `<div class="sides">${primary(
        sect(
            '焦土迷宫',
            grid(
                textField('地表章节名称', 'chapter.title'),
                textField('地下区域名称', 'chapter.undergroundTitle'),
                num('初始天数', 'chapter.initialDay', 1),
                num('初始物资点', 'chapter.initialSupplies'),
                num('初始生命', 'chapter.initialHealth', 1, chapter().maxHealth),
                num('生命上限', 'chapter.maxHealth', 1),
                select(
                    '兼容路线起点',
                    'chapter.fixedNodeId',
                    roomOptions((r) => r.type === 'scavenge'),
                    { full: true }
                )
            ),
            '<code>ashen-labyrinth @ 1</code>'
        )
    )}
        ${primary(
            sect(
                '出发设置',
                `<div id="resources">${resources()}</div><div class="inline">${link('营地档位', 'camp', 'entryTiers')}${link('起手牌组', 'rewards', 'starter')}${link('地图生成', 'extraction')}</div>`
            ) + note('章节编号、版本与房间编号用于存档定位。正式出发在地图生成页调整。')
        )}</div>`;
    return `<section class="collection-page">
        <div class="collection-tools">${heading(
            'chapter',
            '章节与房间',
            '',
            tabs(
                'chapterTab',
                [
                    ['rooms', '房间目录'],
                    ['initial', '开局设置'],
                    ['routes', '兼容路线'],
                ],
                'segmented'
            )
        )}</div>
        ${
            tab === 'rooms'
                ? `<div class="split-page">
            <aside class="objects" data-scroll="room-library">
                <div class="section-head"><h2>房间 <small>${Object.keys(chapter().nodes).length}</small></h2>${btn('新建', 'new-room', 'plus')}</div>
                ${search('roomFilter', '搜索房间、地表名或 ID')}
                <select data-search="roomType" aria-label="房间类型">${optionList({ '': '全部类型', ...captions }, ui.roomType)}</select>
                <div id="room-list">${roomList()}</div>
            </aside>
            <div class="scroll-page" data-scroll="room-${esc(ui.room)}"><div class="room-panel">${roomPanel()}</div></div></div>`
                : `<div class="scroll-page" data-scroll="chapter-${tab}"><div class="page-limit">
            ${tab === 'initial' ? startup() : `<div class="section-head">${note('正式探索使用生成地图。这些路线供兼容存档与扩展样例使用。')}${btn('新建路线', 'new-route', 'plus')}</div>${routes()}`}
        </div></div>`
        }
    </section>`;
}

function mapControls() {
    const p = 'extraction.config.';
    const roomType = {
        start: 'scavenge',
        rift: 'scavenge',
        campfire: 'rest',
        chest: 'scavenge',
        unknown: 'scavenge',
        boss: 'battle',
        elite: 'battle',
    };
    if (ui.mapTab === 'placement') return placement();
    if (ui.mapTab === 'config')
        return `<div class="stack">
        ${num('节点总数', p + 'totalNodes', 48, 72, { meta: '48 – 72' })}
        ${grid(
            num('首领最少分支', p + 'bossDegreeMin', 3, 4),
            num('首领最多分支', p + 'bossDegreeMax', 3, 4),
            num('额外裂隙', p + 'extraRiftCount', 1, 2),
            num('营火预算', p + 'campfireBudget', 1, 8)
        )}
        ${note('包含一个主裂隙。营火受可用区域限制，实际数量可能小于预算。')}
        ${sect(
            '预览设置',
            `<div class="stack"><div class="seed-controls">
            ${num('开局种子', '@mapSeed', 1, 4294967295, { value: ui.mapSeed, plain: true })}${action('random', '换一个种子', 'random-map')}</div>
            ${btn('用此种子试玩', 'play-map', 'play', '', 'outline')}</div>`
        )}
        ${note('按当前初始天数生成第一层，预览种子不写入项目。点击节点可编辑对应房间。')}
    </div>`;
    if (ui.mapTab === 'rooms')
        return `<div class="stack">${Object.entries(roomType)
            .map(([role, type]) =>
                select(
                    roles[role],
                    'extraction.rooms.' + role,
                    roomOptions((r) => r.type === type && (role !== 'elite' || r.icon === 'elite'))
                )
            )
            .join('')}
        ${link('编辑房间目录', 'chapter')}</div>`;
    const choices = roomOptions((r) => r.type === 'battle' && r.icon === 'battle');
    return `<div class="stack">${note('以种子和节点编号分配房间。列表顺序与重复项都会影响分配。')}
        ${layout()
            .battleRooms.map(
                (_, i) => `<div class="sort-row">
            ${select('房间 ' + (i + 1), 'extraction.battleRooms.' + i, choices)}
            ${orderControls('order-map', i, layout().battleRooms.length)}</div>`
            )
            .join('')}
        ${btn('添加战斗房间', 'add-map-room', 'plus')}</div>`;
}
function mapPreview() {
    const { config } = layout();
    if (
        !Object.values(config).every(Number.isInteger) ||
        !Number.isInteger(ui.mapSeed) ||
        ui.mapSeed < 1 ||
        ui.mapSeed > 4294967295
    )
        return empty('请填写有效的地图参数与种子。');
    let graph;
    try {
        graph = generateExtractionMap(
            extractionStageSeed(ui.mapSeed, chapter().initialDay),
            config,
            layout().placement
        );
    } catch {
        return empty('无法生成此地图。请检查节点数和分支范围。');
    }
    // Cocos draws positive Y upwards. The SVG viewport has its origin at the upper left.
    const nodes = Object.fromEntries(
        graph.nodes.map((n) => [n.id, { ...n, x: 450 + n.x * 408, y: 365 - n.y * 318 }])
    );
    const counts = Object.fromEntries(
        Object.keys(roles).map((role) => [role, graph.nodes.filter((n) => n.role === role).length])
    );
    return `<div class="map-summary">
        ${stat('节点', graph.nodes.length)}${stat('首领分支', graph.bossDegree)}
        ${stat('营火', counts.campfire, ' / ' + config.campfireBudget)}${stat('裂隙', counts.rift)}
        <div class="map-seed">种子 <code>${ui.mapSeed}</code></div>
        </div>
        <svg class="map-graph" viewBox="0 0 900 730" role="group" aria-label="迷宫节点预览">
            <g class="rings" fill="none" stroke="currentColor"><ellipse cx="450" cy="365" rx="420" ry="329"/>
            <ellipse cx="450" cy="365" rx="226" ry="176"/><ellipse cx="450" cy="365" rx="64" ry="50"/></g>
            ${graph.edges.map(({ from, to, crossSector }) => `<line class="${crossSector ? 'gate' : ''}" x1="${nodes[from].x}" y1="${nodes[from].y}" x2="${nodes[to].x}" y2="${nodes[to].y}"/>`).join('')}
            ${Object.values(nodes)
                .map((n) => {
                    const id = extractionRoomId(graph, n.id, layout());
                    const name = chapter().surfaceTitles[id] || chapter().nodes[id]?.title || id;
                    const title = roles[n.role] + ' · ' + name;
                    const r = n.role === 'boss' ? 34 : n.role === 'monster' ? 16 : 21;
                    return `<g data-goto="chapter" data-target="${esc(id)}" role="button" tabindex="0" aria-label="${esc(title)}" transform="translate(${n.x} ${n.y})">
                    <title>${esc(title)}</title><circle r="${r}"/><image class="symbol ${n.role}" href="${mapMedia(n.role)}" x="-${r}" y="-${r}" width="${2 * r}" height="${2 * r}"/>
                </g>`;
                })
                .join('')}
        </svg>
        <div class="legend">${Object.entries(roles)
            .map(([role, label]) => `<span>${mapIcon(role)}${label} ${counts[role]}</span>`)
            .join('')}</div>`;
}
export function mapPage() {
    return `<section class="map-studio"><div id="map-preview">${mapPreview()}</div>
        <section class="map-form sheet" data-scroll="map-${ui.mapTab}">
            <h2>${icon('map', 19)}地图生成</h2>
            ${tabs('mapTab', [
                ['config', '生成参数'],
                ['rooms', '特殊节点'],
                ['battles', '战斗房间'],
                ['placement', '投放与分支'],
            ])}
            ${mapControls()}
        </section></section>`;
}
export function refreshWorld() {
    if ($('#room-list')) $('#room-list').innerHTML = roomList();
    if ($('#resources')) $('#resources').innerHTML = resources();
    for (const el of document.querySelectorAll('[data-tier]'))
        el.innerHTML = tierMeter(camp().entryTiers[el.dataset.tier]);
    if ($('#limit-readout')) $('#limit-readout').innerHTML = limitReadout();
    if ($('#map-preview')) $('#map-preview').innerHTML = mapPreview();
}
function blankRoom(type, title) {
    if (type === 'battle') return { type, title, icon: 'battle', enemyId: enemyOptions()[0][0] };
    if (type === 'rest') return { type, title, icon: 'rest', restoreHealth: 1 };
    return { type, title, icon: 'scavenge', cost: 0, supplies: [1, 2], cardReward: 'random' };
}
export function worldEdit(key, value) {
    if (key === '@mapSeed') {
        ui.mapSeed = value;
        return;
    }
    if (key === '@companion')
        put('chapter.nodes.' + ui.room + '.companions', value ? [value] : undefined);
    else if (key === 'chapter.nodes.' + ui.room + '.type')
        chapter().nodes[ui.room] = blankRoom(value, chapter().nodes[ui.room].title);
    else put(key, value);
}
function newEntry(type) {
    const route = type === 'new-route',
        cloning = type === 'copy-room';
    const id = uniqueId(
        route ? 'route' : 'room',
        Object.keys(route ? chapter().routes : chapter().nodes)
    );
    modal(
        route ? '新建兼容路线' : cloning ? '复制房间' : '新建房间',
        `<div class="stack">
        <label class="field"><span>固定编号</span><input id="new-id" required value="${id}" pattern="[a-zA-Z0-9][a-zA-Z0-9_\\-]*" maxlength="80"></label>
        ${
            route
                ? ''
                : `<label class="field"><span>房间名称</span><input id="new-title" required maxlength="40" value="${esc(cloning ? chapter().nodes[ui.room].title + ' 副本' : '新房间')}"></label>
        <label class="field"><span>类型</span><select id="new-type" ${disabled(cloning)}>${optionList(captions, cloning ? chapter().nodes[ui.room].type : 'battle')}</select></label>`
        }
        ${note('编号用于跨表引用与存档。创建后可继续修改名称。')}</div>`,
        btn('创建', 'create-entry', 'plus', type, 'primary')
    );
}
export async function worldAction(act, key, button) {
    const rooms = chapter().nodes,
        routes = chapter().routes;
    const nextRoom = (ids) =>
        Object.keys(rooms).find((id) => id !== chapter().fixedNodeId && !ids.includes(id));
    if (act === 'room') ui.room = key;
    else if (['new-room', 'copy-room', 'new-route'].includes(act)) return newEntry(act);
    else if (act === 'create-entry') {
        const el = $('#new-id'),
            id = el.value,
            route = key === 'new-route';
        el.setCustomValidity(
            id in (route ? routes : rooms) || ['home', 'return', 'choice', 'prototype'].includes(id)
                ? '编号已被使用或保留'
                : ''
        );
        if (!el.reportValidity() || (!route && !$('#new-title').reportValidity())) return;
        mutate(route ? '新建兼容路线' : '新建房间', () => {
            if (route) {
                routes[id] = [nextRoom([])];
                chapter().routeDescriptions[id] = '';
            } else {
                const title = $('#new-title').value;
                rooms[id] =
                    key === 'copy-room'
                        ? { ...copy(rooms[ui.room]), title }
                        : blankRoom($('#new-type').value, title);
                ui.room = id;
                ui.roomType = '';
                ui.roomFilter = '';
            }
        });
        $('#modal').close();
    } else if (act === 'delete-room') {
        const refs = roomReferences(ui.room);
        if (refs.length) return notice('房间仍被引用 · ' + refs.join('、'), true);
        if (!(await confirmAction('删除当前房间？', '房间编号可能被历史存档引用。'))) return;
        mutate('删除房间', () => {
            delete work.data.artwork.rooms[ui.room];
            delete rooms[ui.room];
            delete chapter().surfaceTitles[ui.room];
            ui.room = chapter().fixedNodeId;
        });
    } else if (act === 'delete-route') {
        if (!(await confirmAction('删除兼容路线？', '请确认没有存档依赖该路线。'))) return;
        mutate('删除路线', () => {
            delete routes[key];
            delete chapter().routeDescriptions[key];
        });
    } else if (act === 'route-room')
        mutate('添加路线地点', () => routes[key].push(nextRoom(routes[key])));
    else if (act === 'order-route')
        mutate('调整路线顺序', () =>
            reorder(routes[button.dataset.route], Number(key), button.dataset.move)
        );
    else if (act === 'order-map')
        mutate('调整房间分配', () =>
            reorder(layout().battleRooms, Number(key), button.dataset.move)
        );
    else if (act === 'add-map-room') {
        const opts = roomOptions((r) => r.type === 'battle' && r.icon === 'battle');
        mutate('增加战斗房间', () =>
            layout().battleRooms.push(
                (opts.find(([id]) => !layout().battleRooms.includes(id)) ?? opts[0])[0]
            )
        );
    } else if (act === 'random-map') ui.mapSeed = 1 + Math.floor(Math.random() * 4294967294);
    else return false;
    return true;
}
