// Each leaf is bound to the same draft as the focused authoring pages. Large atlases are paged.
import { ui, work, at, put, mutate, copy, currentPath } from './workshop.js';
import {
    $,
    esc,
    optionList,
    search,
    btn,
    item,
    note,
    heading,
    link,
    icon,
    selected,
    num,
    ruleSizeField,
    textField,
    toggle,
    select,
    empty,
    disabled,
} from './forms.js';
import { ownerOptions, isOwnerPath, isCustomSuitPath, suitOptions } from './card-ownership.js';
import { editPair } from './encounter-data.mjs';
import { fieldsForTrait } from './monster-patterns.js';
import { worldLabels, lineupChoices, soloControl } from './current-world.js';
import { vitalFields, magicianFields, pickerFields, navigationFields } from './vitals-fields.mjs';
import { portraitField } from './portrait-light-fields.mjs';
import { terrainMotion, terraceInterface } from './terrain-motion.mjs';

const labels = {
    ambience: '底画动效',
    returnBonusPercent: '返还加成（%）',
    cashLimit: '兑现上限（枚）',
    chipsPerDraw: '每多抽一张所需筹码',
    lostChipsPerDamage: '每点增伤所需亏损（枚）',
    onSuitPlaysPerHit: '每次额外攻击所需主动当令牌（张）',
    matchThreshold: '减费所需其他同色手牌（张）',
    matchDiscount: '同色减费（点）',
    lossStep: '每组亏损筹码（枚）',
    lossLimit: '亏损筹码消耗上限（枚）',
    singleWinEnergy: '单押获胜回复体力',
    dualWinEnergy: '双押获胜回复体力',
    ruleFontSize: '描述字号',
    upRuleFontSize: '升级版描述字号',
    ...worldLabels,
    ...Object.fromEntries([...vitalFields,...magicianFields,...pickerFields,...navigationFields].map(([key, title]) => [key, title])),
    picker: '花色选牌图集',
    vitals: '生命条与状态',
    vitalShade: '生命数字衬影',
    vitalNumber: '当前生命数字',
    vitalMax: '最大生命数字',
    vitalName: '敌人名称颜色',
    vitalGuard: '护盾数字颜色',
    vitalStack: '状态层数颜色',
    vitalLow: '低生命提醒',
    vitalShadow: '生命文字阴影',
    vitalAlert: '低生命数字',
    vitalStroke: '生命文字描边',
    vitalFlash: '命中初亮色',
    vitalTrail: '血条残影色',
    vitalHit: '受击伤害数字',
    vitalBreak: '击穿护甲时的伤害数字',
    vitalHitInk: '伤害描边',
    healCoral: '回复珊瑚红',
    healWarm: '回复暖色',
    healSheen: '回复上沿受光',
    healShade: '回复底边',
    healEdge: '回复象牙白亮边',
    guardSilver: '格挡盾面受光',
    guardIvory: '格挡合拢亮边',
    guardLight: '格挡亮芯',
    guardCool: '叠加格挡侧翼',
    strikeRim: '刀光暗缘',
    strikeEdge: '刀光刃边',
    strikeIvory: '象牙刀光',
    strikeCore: '刀光亮芯',
    magician: '魔术师',
    fullGlowResource: '四花齐亮图集',
    fullGlowCell: '四花齐亮切片尺寸',
    warrior: '战士',
    actorId: '临时形象',
    warriorExtras: '追加初始牌',
    profession: '所属职业',
    intro: '角色介绍',
    subtitle: '副标题',
    figure: '选人立绘',
    background: '背景',
    relicSummary: '遗物摘要',
    lighting: '营地光照',
    plate: '营地底图与交互区',
    instruments: '营地物件',
    breeze: '微风与环境动效',
    scavenge: '漫山遍野 · 搜刮风动',
    faces: '花色顺序',
    resource: '资源路径',
    four_suit_die: '四面骰',
    fourSuit: '职业遗物',
    effect: '效果',
    tileSize: '格子尺寸',
    inset: '内缩',
    columns: '列数',
    directory: '目录',
    cards: '卡牌',
    recipes: '战士合成配方',
    warriorSharedStarter: '战士加入共用起始牌',
    blockAlternative: '格挡替代材料',
    blockPerRage: '每层蓄势所需格挡',
    bloodErosionCap: '蚀血单次上限',
    temporaryAmount: '临时版基础值',
    edgeGain: '开刃每次增伤',
    labyrinth: '初始牌与奖励池',
    fixedReward: '历史奖励',
    first: '首战',
    early: '普通前期',
    late: '普通后期',
    pairs: '双怪组合',
    firstElites: '首层前期精英',
    elites: '精英',
    firstBosses: '首层首领',
    deepBosses: '深层首领',
    enemies: '怪物',
    traits: '怪物机制',
    formations: '双怪整场数值',
    planes: '远景图层',
    still: '固定层',
    terrain: '地形',
    foreground: '前景',
    branches: '枝叶',
    battlefields: '战场分区',
    gustPeriod: '阵风周期',
    gustDuration: '阵风时长',
    motes: '微粒数量',
    grass: '草叶',
    sway: '摆幅',
    windSpeed: '风速',
    scenes: '战场',
    sheets: '图集',
    width: '宽度',
    height: '高度',
    landmarks: '地标',
    glyphs: '图标',
    tile: '格子',
    radius: '半径',
    radii: '地图半径',
    overview: '总览比例',
    routes: '路线',
    fog: '迷雾',
    details: '详情',
    battle: '战斗',
    surface: '地表',
    shadow: '阴影',
    moonlight: '月光',
    strength: '强度',
    normalScale: '普通比例',
    pair: '双怪',
    single: '单怪',
    density: '像素密度',
    frames: '图集裁区',
    navigation: '战斗导航',
    stoneRail: '青石顶板资源',
    topFade: '顶部渐隐',
    divider: '卡面分隔纹',
    paintings: '卡牌插画',
    gutter: '格间留白',
    codes: '卡号',
    grid: '每行格数',
    targetSize: '烘焙尺寸',
    tiles: '图集格位',
    player: '主角',
    groups: '动态文案',
    labels: '原生标签',
    rooms: '房间',
    sound: '声音',
    icons: '地图图标',
    mix: '混音',
    inventory: '库存',
    combat: '战斗',
    warnings: '提醒',
    layout: '魔术师与物资排版',
    warriorLayout: '战士排版',
    marks: '交互挂点',
    motion: '动效',
    pieces: '物件',
    files: '文件名',
    nodes: '节点',
    version: '格式版本',
    starter: '起手张数',
    id: '固定编号',
    damage: '伤害',
    cycle: '行动循环',
    colors: '颜色',
    color: '颜色',
    opacity: '不透明度',
    size: '大小',
    departure: '出发整备',
    secondSlotCost: '第二栏解锁费用',
    thirdSlotCost: '第三栏解锁费用',
    arsenal_heart: '百兵之心',
    skills: '技能',
    relics: '遗物',
    relicChest: '遗物宝箱',
    relicSheet: '宝箱图集',
    openedChest: '已开启的宝箱',
    tasks: '任务',
    dialogue: '对话',
    layers: '组件色板',
    curtains: '卡帘',
    extraction: '探索',
    hand: '手牌',
    map: '地图',
    camera: '镜头',
    flight: '移动',
    feedback: '反馈',
    limits: '上限',
    rewards: '奖励',
    titles: '名称',
    highValue: '高价值区',
    default: '默认',
    polygons: '区域轮廓',
    regions: '分区',
    painting: '画面',
};
const pageSize = 90;
const tables = () => Object.keys(ui.registry).filter(currentPath);
const keyName = (id, parent) => labels[id] || parent?.[id]?.name || parent?.[id]?.title || id;
const editable = (path) =>
    path !== 'shoulder-lighting.magician.effect' &&
    path !== 'battle-hud.navigation.stoneRail' &&
    !/^battle-breeze\.scavenge\.(planes|effect|atlas|grass|bladeOpacity)(\.|$)/.test(path) &&
    !/^battle-hud\.magician\.(resource|density|cellSize|columns|badges|fullGlowResource|fullGlowCell|picker)(\.|$)/.test(path) &&
    !work.locked.includes(path.split('.')[0]) &&
    !/(^|\.)(version|id|code)$/.test(path) &&
    currentPath(path);
const valueLabel = (path) => {
    if (path.startsWith('terrace.forest.')) return {
        atlas: '林木图集', far: '远景树林', middle: '中景树林', near: '近景树林',
    }[path.split('.').pop()];
    if (terraceInterface[path]) return terraceInterface[path].label;
    if (terrainMotion[path]) return terrainMotion[path].label;
    if (path === 'shoulder-lighting.magician.effect') return '魔术师受光材质';
    const light = portraitField(path, work.data.terrace.battlefields.titles);
    if (light) return light.label;
    const keys = path.split('.');
    const key = keys.at(-1);
    if (/^\d+$/.test(key)) return (labels[keys.at(-2)] || keys.at(-2)) + ' · ' + (Number(key) + 1);
    return ui.authoring.parameters[path]?.label || labels[key] || key;
};
function paths(value, prefix, out = []) {
    if (!currentPath(prefix)) return out;
    if (value === null || typeof value !== 'object') out.push(prefix);
    else {
        for (const [key, v] of Object.entries(value)) paths(v, prefix + '.' + key, out);
        // Optional appearance fields must be searchable before the first edit.
        if (/^(four-suit-cards|cards\.cards)\.\d+$/.test(prefix)) {
            if (!Object.hasOwn(value, 'ruleFontSize')) out.push(prefix + '.ruleFontSize');
            if (value.code && !Object.hasOwn(value, 'upRuleFontSize')) out.push(prefix + '.upRuleFontSize');
        }
    }
    return out;
}
function parts() {
    const table = work.data[ui.configTable];
    const groups = [];
    if (Object.values(table).some((v) => v === null || typeof v !== 'object'))
        groups.push(['@', '基本资料']);
    for (const [key, v] of Object.entries(table))
        if (v !== null && typeof v === 'object' && currentPath(ui.configTable + '.' + key))
            groups.push([
                key,
                Array.isArray(table) ? v.code + ' · ' + v.name : keyName(key, table),
            ]);
    return groups;
}
export function selectConfig(target) {
    const [key, part] = String(target || '').split('.');
    if (key && tables().includes(key)) {
        ui.configTable = key;
        ui.configPart =
            part && typeof work.data[key]?.[part] === 'object' && work.data[key][part] !== null
                ? part
                : '';
        ui.configQuery = '';
        ui.fieldOffset = 0;
        if (target.includes('.')) {
            const where = fieldPaths().indexOf(target);
            if (where >= 0) {
                ui.fieldOffset = Math.floor(where / pageSize) * pageSize;
                ui.jumpField = target;
            }
        }
    }
}
function fieldPaths() {
    const name = ui.configTable,
        data = work.data[name];
    const q = ui.configQuery.trim().toLowerCase();
    if (q)
        return paths(data, name).filter((p) =>
            [p, at(p), valueLabel(p), ...p.split('.').map((k) => labels[k])]
                .join(' ')
                .toLowerCase()
                .includes(q)
        );
    const list = parts();
    if (!list.some(([key]) => key === ui.configPart)) ui.configPart = list[0]?.[0] || '@';
    if (ui.configPart === '@')
        return Object.keys(data)
            .filter((k) => data[k] === null || typeof data[k] !== 'object')
            .map((k) => name + '.' + k)
            .filter(currentPath);
    return paths(data[ui.configPart], name + '.' + ui.configPart);
}
function control(path) {
    const value = at(path);
    const original = at(path, work.base);
    const label = valueLabel(path);
    const opt = { readonly: !editable(path), full: true };
    if (/\.(ruleFontSize|upRuleFontSize)$/.test(path)) return ruleSizeField(label, path, opt);
    if(path==='suit-enemies.deepHealthBonus'||path==='suit-traits.phaseTurns')
        return num(label,path,path.endsWith('phaseTurns')?1:0,1000,{...opt,plain:true});
    const trait=/^suit-traits\.traits\.([seb]\d+)\.([a-zA-Z0-9]+)$/.exec(path);
    if(trait&&typeof value==='number')return fieldsForTrait(trait[1],trait[2],{...opt,plain:true});
    const solo = /^suit-enemies\.enemies\.(s\d+)\.soloOnly$/.exec(path);
    if (solo) return soloControl(solo[1], opt);
    const pair = /^suit-enemies\.pairs\.(\d+)\.([01])$/.exec(path);
    if (pair) {
        const other = work.data['suit-enemies'].pairs[pair[1]][1 - Number(pair[2])];
        return select(label, path, lineupChoices('pairs', other), opt);
    }
    if (path.startsWith('extraction.relicChest.pool.') || path.startsWith('artwork.relicFrames.')) {
        const entries = { ...work.data.camp.relics, ...work.data.extraction.relicChest.items };
        const ids = path.startsWith('artwork.')
            ? Object.keys(ui.authoring.atlas.relics.frames)
            : Object.keys(entries);
        return select(label, path, ids.map(id => [id, entries[id]?.name || id]), opt);
    }
    if (isOwnerPath(path)) return select('所属职业', path, ownerOptions(), opt);
    if (isCustomSuitPath(path))
        return select('花色', path, suitOptions, { ...opt, value: value ?? 'neutral' });
    if (path === 'camp-presentation.warrior.actorId')
        return select(
            label,
            path,
            Object.entries(work.data['suit-enemies'].enemies).map(([id, c]) => [
                id,
                id.toUpperCase() + ' · ' + c.title,
            ]),
            opt
        );
    if (path === 'camp-presentation.lighting')
        return select(label, path, { day: '白天', night: '夜晚' }, opt);
    if (
        path === 'camp-presentation.magician.background' ||
        path === 'camp-presentation.magician.figure'
    ) {
        const bg = path.endsWith('background');
        return select(
            label,
            path,
            [...(bg ? [['', '无背景图']] : []), ...ui.interfaceImages.map((k) => [k, k])],
            {
                ...opt,
                value: value || '',
                hint: '该图片由选人预制体引用。更换后还需同步原生预制体。',
            }
        );
    }
    if (typeof value === 'boolean') return toggle(label, path, opt);
    if (typeof value === 'number' || (value === null && typeof original === 'number')) {
        const spec = terraceInterface[path] || terrainMotion[path] || portraitField(path, work.data.terrace.battlefields.titles) || ui.authoring.parameters[path];
        return num(label, path, spec?.min ?? -1e7, spec?.max ?? 1e7, {
            ...opt,
            step: spec?.step ?? 'any',
            plain: true,
            meta: spec?.unit,
        });
    }
    if (value === null)
        return textField(label, path, { ...opt, readonly: true, placeholder: '当前没有绑定' });
    if (/^#[a-f0-9]{6}$/i.test(value))
        return textField(label, path, { ...opt, type: 'color', meta: value });
    return textField(label, path, {
        ...opt,
        rows: value?.length > 44 || String(value).includes('\n') ? 3 : undefined,
    });
}
function fields() {
    const list = fieldPaths();
    const offset = (ui.fieldOffset = Math.min(
        ui.fieldOffset || 0,
        Math.max(0, Math.floor((list.length - 1) / pageSize) * pageSize)
    ));
    const visible = list.slice(offset, offset + pageSize);
    return (
        `<div class="field-total"><small>${list.length ? offset + 1 : 0} – ${offset + visible.length} / ${list.length} 项</small>
        ${
            list.length > pageSize
                ? btn(
                      '上一页',
                      'inspect-offset',
                      'left',
                      -pageSize,
                      'subtle',
                      disabled(offset === 0)
                  ) +
                  btn(
                      '下一页',
                      'inspect-offset',
                      'right',
                      pageSize,
                      'subtle',
                      disabled(offset + pageSize >= list.length)
                  )
                : ''
        }</div>` +
        (visible
            .map(
                (p) =>
                    `<div class="path-row"><div><code>${esc(p)}</code>${item('undo', '还原字段', `data-action="inspect-reset" data-key="${esc(p)}" ${disabled(!editable(p) || at(p,work.base)===undefined || at(p) === at(p, work.base))}`)}</div>${control(p)}</div>`
            )
            .join('') || empty('没有符合条件的字段'))
    );
}
function catalog() {
    let group = '';
    return tables()
        .map((key) => {
            const meta = ui.registry[key],
                title = meta.group !== group ? `<h3>${esc(meta.group)}</h3>` : '';
            group = meta.group;
            return (
                title +
                `<button class="object-row" data-action="inspect-table" data-key="${esc(key)}" ${selected(ui.configTable === key)}>
            <span><b>${esc(meta.title)} ${work.dirty.includes(key) ? '<i class="edited"></i>' : ''}</b><small>${esc(key)}</small></span>
            ${meta.locked ? icon('lock') : icon('right')}</button>`
            );
        })
        .join('');
}
export function inspectorPage() {
    const key = ui.configTable,
        meta = ui.registry[key],
        sections = parts();
    const body = fields();
    return `<section class="split-page inspector-page">
        <aside class="objects" data-scroll="config-nav"><div class="section-head"><h2>全部配置 <small>${tables().length} 张表</small></h2></div>${catalog()}</aside>
        <div class="scroll-page" data-scroll="config-${key}-${ui.configPart}-${ui.fieldOffset}"><div class="page-limit stack current-page">
        ${heading('sliders', meta.title, meta.note, meta.page !== 'config' ? link('打开专用编辑器', meta.page) : '')}
        <div class="source-paths">${meta.sources.map((p) => `<code>${esc(p)}</code>`).join('')}</div>
        <div class="sheet">
        <div class="inspect-tools"><select data-bind="@inspect-part" aria-label="配置分组">${optionList(sections, ui.configPart)}</select>
        ${search('configQuery', '在本表查找字段、路径或内容')}</div>
        <div id="config-fields">${body}</div>
        </div></div></div></section>`;
}
export function inspectorEdit(path, value) {
    if (path === '@inspect-part') {
        ui.configPart = value;
        ui.configQuery = '';
        ui.fieldOffset = 0;
    } else if (path === 'camp-presentation.magician.background') put(path, value || null);
    else if (!editable(path)||editPair(path,value,work.data,work.base)) return true;
    else return false;
    return true;
}
export function refreshInspector(input) {
    if (!input) {
        ui.fieldOffset = 0;
        $('#config-fields').innerHTML = fields();
    } else {
        const path = input.dataset.bind;
        const reset = input
            .closest('.path-row')
            ?.querySelector('button[data-action="inspect-reset"]');
        if (reset) reset.disabled = at(path,work.base)===undefined || at(path) === at(path, work.base);
    }
}
export function inspectorAction(act, key) {
    if (act === 'inspect-table') selectConfig(key);
    if (act === 'inspect-offset') ui.fieldOffset += Number(key);
    if (act === 'inspect-reset' && editable(key))
        mutate('还原字段', () => {
            const original=copy(at(key,work.base));
            if(!editPair(key,original,work.data,work.base))put(key,original);
        });
    return true;
}
export function inspectorSearch() {
    const entries = [];
    for (const id of tables()) {
        const title = ui.registry[id].title;
        entries.push({
            title,
            page: 'config',
            key: id,
            symbol: 'sliders',
            group: '配置表',
            tags: ui.registry[id].sources.join(' '),
        });
        for (const path of paths(work.data[id], id)) {
            const value = at(path);
            entries.push({
                title: valueLabel(path),
                page: 'config',
                key: path,
                symbol: 'sliders',
                group: title,
                tags: [
                    typeof value === 'string' ? value : '',
                    ...path.split('.').map((k) => labels[k]),
                ].join(' '),
            });
        }
    }
    return entries;
}
