import { placement, priorities, dialogues, parameter } from './distribution.js';
import { chestCounts } from '/shared/extraction-map.js';
import { mapPreview, mapIcon } from './terrace.js';
import { renderedLine } from './value-fields.js';
import { relicActive } from '/shared/world-text.js';
import { ui, work, copy, mutate, put } from './workshop.js';
import {
    $,
    esc,
    icon,
    sprite,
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
const enemyOptions = () =>
    Object.entries(work.data.encounters.enemies).map(([key, m]) => [key, m.title]);
const primary = (body) => `<div class="sheet">${body}</div>`;
function resources() {
    return `<div class="metrics">
        ${stat('初始物资', work.data['suit-expedition'].initialSupplies, '点')}
        ${stat('首次进入奖励', camp().tasks['enter-labyrinth'].rewardSupplies, '点')}
        ${stat('标准出发后', work.data['suit-expedition'].initialSupplies - camp().entryTiers.standard.cost, '点')}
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
            ${num('每回合体力', key === 'emergency' ? 'suit-expedition.emergencyStamina' : p + 'stamina', 1, limits().combat.maxStamina)}
            <div class="tier-meter" data-tier="${key}">${tierMeter(row)}</div></div>`);
            if (tab === 'tasks')
                return primary(`<div class="section-head"><h2>${icon('chapter')}首次成功进入迷宫</h2><code>${esc(key)}</code></div>
            <div class="stack">${grid(textField('任务名称', p + 'title'), num('奖励物资点', p + 'rewardSupplies'))}
            ${textField('目标提示', p + 'instruction', { rows: 3 })}
            ${note('任务触发由游戏规则控制。完成记录跨天保留，已领取的任务不会重复发奖。')}</div>`);
            const skill = tab === 'skills';
            const id = skill ? row.id : key;
            const picture = skill
                ? `<span class="camp-object skill" style="--x:${['footing','guard','initiative'].indexOf(id) * 50}%"></span>`
                : sprite('relics', work.data.artwork.relicFrames[id]);
            return primary(`<div class="object-plate">${picture}<code>${esc(id)}</code></div>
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
                                : toggle('显示相邻搜刮物资', p + 'revealSupplies')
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
                ? `<div id="resources">${resources()}</div>${note('紧急档保留免费入口。余额按初始物资减标准费用计算，暂不含首次任务奖励。')}${link('修改初始物资', 'journey')}`
                : note(
                      tab === 'skills'
                          ? '前置技能可选排列在前的技能。修改格挡、起手抽牌或前置技能，关联说明会同时更新。'
                          : tab === 'relics'
                            ? '遗物机制由游戏执行，价格、库存、磁石加成与文案在此修改。'
                            : '日志由玩家主动打开。'
                  )
        }${tab === 'relics' ? link('宝箱投放与效果', 'extraction', 'extraction.relicChest.title') : ''}</div>
    </div></section>`;
}
function tierMeter(tier) {
    if (tier === camp().entryTiers.emergency)
        tier = { stamina: work.data['suit-expedition'].emergencyStamina };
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
    const section = link('探索参数', 'journey');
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
                    num('易伤伤害百分比', 'suit-expedition.vulnerablePercent', 1, 10000, {
                        meta: '%',
                    })
                ),
                link('调整出发体力', 'camp', 'entryTiers')
            ) +
                sect(
                    '资源警示',
                    grid(
                        num('生命警示', 'limits.warnings.health', 0),
                        num('物资警示', 'limits.warnings.supplies', 0)
                    )
                )
        )}
        <div class="stack">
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
    if (fixedRooms.includes(id)) refs.push('固定房间编号');
    if (Object.values(chapter().routes).some((v) => v.includes(id))) refs.push('历史存档引用');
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
        room.type === 'rest'
            ? num(
                  '营火恢复',
                  'suit-expedition.recovery',
                  1,
                  work.data['suit-expedition'].startingHealth
              )
            : '';
    const help =
        room.type === 'battle'
            ? '地图根据进度、精英与首领节点从遭遇池抽取怪物。'
            : room.type === 'scavenge'
              ? '古石匣与未知地点按掉落规则结算。'
              : '所有营火共用，实际恢复量不超过生命上限。';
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
                ? link('编辑遭遇', 'lineups')
                : room.type === 'scavenge'
                  ? link('掉落规则', 'rewards', 'rules')
                  : ''
        )}
        ${link('查看地表战场分区', 'artwork', 'field/')}
        ${sect('引用位置', note(refs.join(' · ') || '尚未被路线或地图引用。'), link('地图生成', 'extraction'))}
    </div>`;
}

export function chapterPage() {
    if (!chapter().nodes[ui.room]) ui.room = chapter().fixedNodeId;
    const tab = ui.chapterTab;
    const startup = () => `<div class="sides">${primary(
        sect(
            work.data.terrace.title,
            grid(
                textField('地表章节名称', 'chapter.title'),
                textField('地下区域名称', 'chapter.undergroundTitle'),
                num('初始天数', 'chapter.initialDay', 1),
                num('初始物资点', 'suit-expedition.initialSupplies', 1),
                num('初始生命与上限', 'suit-expedition.startingHealth', 1)
            )
        )
    )}
        ${primary(
            sect(
                '出发设置',
                `<div id="resources">${resources()}</div><div class="inline">${link('营地档位', 'camp', 'entryTiers')}${link('起手牌组', 'journey')}${link('地图生成', 'extraction')}</div>`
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
            ${startup()}
        </div></div>`
        }
    </section>`;
}

function relicChestControls() {
    const { pool, items } = layout().relicChest;
    const entries = { ...items, ...camp().relics };
    const eligible = id => Object.hasOwn(items, id) || (Object.hasOwn(camp().relics,id) && relicActive(entries[id]));
    return `<div class="stack relic-pool">
        <div class="section-head">${mapIcon('relicChest')}${textField('宝箱名称', 'extraction.relicChest.title', {max:8})}${mapIcon('openedChest')}</div>
        ${note('每层 ' + chestCounts(layout().config).relicChest + ' 个遗物宝箱，每箱三选一。优先抽取未持有的遗物，持续至本趟结束。新遗物不足时用可叠加遗物补足，请至少启用三件可叠加遗物。')}
        ${link('调整宝箱占比','extraction','extraction.config.relicChestPercent')}
        <div class="inline">${link('遗物插画', 'artwork', 'artwork.relicFrames.survey_map')}${link('宝箱切片', 'artwork', 'chest-art')}</div>
        <div class="section-head"><h2>宝箱遗物池</h2><small>${pool.filter(eligible).length} / ${Object.keys(entries).length} 件</small></div>
        ${Object.entries(entries).map(([id, row]) => {
            const p = 'extraction.relicChest.items.' + id + '.';
            const field = Object.hasOwn(items, id);
            const active = eligible(id);
            return `<div class="relic-editor stack" data-relic="${esc(id)}">
                <div class="relic-preview">${sprite('relics',work.data.artwork.relicFrames[id])}
                    ${toggle(row.name,'@relic-pool.' + id,{ value:pool.includes(id),hint:field?'可叠加':active?'商店共用':'商店效果已停用，不会抽取' })}
                </div>
                ${field
                    ? grid(textField('名称',p+'name',{max:9}),num('每件数值',p+'amount',1,99)) + textField('效果说明',p+'effect',{rows:2})
                    : note(esc(renderedLine('camp.relics.' + id + '.effect'))) + link('修改商店遗物','camp','camp.relics.'+id+'.name')}
            </div>`;
        }).join('')}
    </div>`;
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
    if (ui.mapTab === 'relicChest') return relicChestControls();
    if (ui.mapTab === 'config')
        return `<div class="stack">
        ${num('节点总数', p + 'totalNodes', 48, 72, { meta: '48 – 72' })}
        ${grid(
            num('首领最少分支', p + 'bossDegreeMin', 3, 4),
            num('首领最多分支', p + 'bossDegreeMax', 3, 4),
            num('额外裂隙', p + 'extraRiftCount', 1, 2),
            num('营火预算', p + 'campfireBudget', 1, 8),
            parameter(p + 'chestPercent'),
            parameter(p + 'relicChestPercent')
        )}
        ${note('两类宝箱按整层节点数分别四舍五入，空出的位置转为普通战斗。第一只遗物宝箱优先放在起始分支内圈，其余按沿途战斗场次分散投放，优先为高危外圈留一箱。')}
        ${note('每层含一个主裂隙。内圈相邻区域由石门直接相连。营火优先分散在低危区支路尽头，数量受可用区域限制，踏入后须恢复或升级才能继续。')}
        ${sect(
            '预览设置',
            `<div class="stack"><div class="seed-controls">
            ${num('开局种子', '@mapSeed', 1, 4294967295, { value: ui.mapSeed, plain: true })}${action('random', '换一个种子', 'random-map')}</div>
            ${num('预览层数', '@mapStage', 1, 99, { value: ui.mapStage, plain: true })}
            ${btn('用此种子从营地运行', 'play-map', 'play', '', 'outline')}</div>`
        )}
        ${note('地图按当前初始天数和预览层数生成。种子、预览层数和视野不写入项目。')}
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
    return `<div class="stack">${note('房间池按种子和节点编号分配逻辑房间。地表战场名称与原画按星辉高台上的位置决定。')}${link('编辑地表战场', 'artwork', 'field/')}
        ${layout()
            .battleRooms.map(
                (_, i) => `<div class="sort-row">
            ${select('房间 ' + (i + 1), 'extraction.battleRooms.' + i, choices)}
            ${orderControls('order-map', i, layout().battleRooms.length)}</div>`
            )
            .join('')}
        ${btn('添加战斗房间', 'add-map-room', 'plus')}</div>`;
}
export function mapPage() {
    return `<section class="map-studio"><div id="map-preview">${mapPreview()}</div>
        <section class="map-form sheet" data-scroll="map-${ui.mapTab}">
            <div class="section-head"><h2>${icon('map', 19)}地图生成</h2>${link('地图资源', 'artwork', 'artwork.mapIcons')}</div>
            ${tabs('mapTab', [
                ['config', '生成参数'],
                ['rooms', '特殊节点'],
                ['relicChest', '遗物宝箱'],
                ['battles', '房间池'],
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
    if (key.startsWith('@relic-pool.')) {
        const id = key.split('.')[1];
        const { pool } = layout().relicChest;
        layout().relicChest.pool = value ? [...new Set([...pool, id])] : pool.filter(k => k !== id);
        return;
    }
    if (key === '@mapStage') {
        ui.mapStage = value;
        if (value !== 1 && ui.mapMode === 'regions') ui.mapMode = 'all';
        return;
    }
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
    const cloning = type === 'copy-room';
    const id = uniqueId('room', Object.keys(chapter().nodes));
    modal(
        cloning ? '复制房间' : '新建房间',
        `<div class="stack">
        <label class="field"><span>固定编号</span><input id="new-id" required value="${id}" pattern="[a-zA-Z0-9][a-zA-Z0-9_\\-]*" maxlength="80"></label>
        ${`<label class="field"><span>房间名称</span><input id="new-title" required maxlength="40" value="${esc(cloning ? chapter().nodes[ui.room].title + ' 副本' : '新房间')}"></label>
        <label class="field"><span>类型</span><select id="new-type" ${disabled(cloning)}>${optionList(captions, cloning ? chapter().nodes[ui.room].type : 'battle')}</select></label>`}
        ${note('编号用于跨表引用与存档。创建后可继续修改名称。')}</div>`,
        btn('创建', 'create-entry', 'plus', type, 'primary')
    );
}
export async function worldAction(act, key, button) {
    const rooms = chapter().nodes;
    if (act === 'room') ui.room = key;
    else if (['new-room', 'copy-room'].includes(act)) return newEntry(act);
    else if (act === 'create-entry') {
        const el = $('#new-id'),
            id = el.value;
        el.setCustomValidity(
            id in rooms || ['home', 'return', 'choice', 'prototype'].includes(id)
                ? '编号已被使用或保留'
                : ''
        );
        if (!el.reportValidity() || !$('#new-title').reportValidity()) return;
        mutate('新建房间', () => {
            const title = $('#new-title').value;
            rooms[id] =
                key === 'copy-room'
                    ? { ...copy(rooms[ui.room]), title }
                    : blankRoom($('#new-type').value, title);
            ui.room = id;
            ui.roomType = '';
            ui.roomFilter = '';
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
    } else if (act === 'order-map')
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
