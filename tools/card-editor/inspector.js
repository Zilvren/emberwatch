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
    textField,
    toggle,
    select,
    empty,
    disabled,
} from './forms.js';
import { ownerOptions, isOwnerPath, isCustomSuitPath, suitOptions } from './card-ownership.js';
import { worldLabels } from './current-world.js';

const labels = {
    ...worldLabels,
    magician: '魔术师',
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
    recipes: '历史配方',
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
    sealedSquares: '封格序列',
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
    entryTiers: '入场档位',
    skills: '技能',
    relics: '遗物',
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
    !work.locked.includes(path.split('.')[0]) &&
    !/(^|\.)(version|id|code)$/.test(path) &&
    currentPath(path);
const valueLabel = (path) => {
    const keys = path.split('.');
    const key = keys.at(-1);
    if (/^\d+$/.test(key)) return (labels[keys.at(-2)] || keys.at(-2)) + ' · ' + (Number(key) + 1);
    return ui.authoring.parameters[path]?.label || labels[key] || key;
};
function paths(value, prefix, out = []) {
    if (!currentPath(prefix)) return out;
    if (value === null || typeof value !== 'object') out.push(prefix);
    else for (const [key, v] of Object.entries(value)) paths(v, prefix + '.' + key, out);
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
        const spec = ui.authoring.parameters[path];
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
                    `<div class="path-row"><div><code>${esc(p)}</code>${item('undo', '还原字段', `data-action="inspect-reset" data-key="${esc(p)}" ${disabled(!editable(p) || at(p) === at(p, work.base))}`)}</div>${control(p)}</div>`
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
    else if (!editable(path)) return true;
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
        if (reset) reset.disabled = at(path) === at(path, work.base);
    }
}
export function inspectorAction(act, key) {
    if (act === 'inspect-table') selectConfig(key);
    if (act === 'inspect-offset') ui.fieldOffset += Number(key);
    if (act === 'inspect-reset' && editable(key))
        mutate('还原字段', () => put(key, copy(at(key, work.base))));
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
