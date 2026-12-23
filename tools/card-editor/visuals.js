import { ui, work, at, put } from './workshop.js';
import {
    $,
    all,
    esc,
    icon,
    btn,
    action,
    link,
    select,
    tabs,
    note,
    heading,
    sect,
    grid,
    empty,
    search,
} from './forms.js';
import { artLabels, face, frameId, frameName, picture, definitions, shapes, types, grades } from './faces.js';
import { parameter } from './distribution.js';
import { battleHandSlots, handFanSlots, handRevealLift, quadraticBezierPoint, easeFlightProgress } from '/shared/card-motion.js';

const art = () => work.data.artwork;
const base = () => work.data;
const pictures = () => ui.authoring.media.rooms;
const terrain = { surface: '地表', underground: '地下' };
const iconNames = {
    scrollBg: '卷轴背景',
    fogCloud: '迷雾',
    fogWisp: '薄雾',
    riftCrystal: '裂隙',
    moteGlow: '光点',
    boss: '首领',
    hero: '玩家',
    gate: '石门',
    monster: '普通战斗',
    elite: '精英',
    chest: '古石匣',
    campfire: '营火',
    unknown: '未知地点',
    start: '起点',
};
const sheet = (body) => `<section class="sheet">${body}</section>`;
const objectChoices = (obj) =>
    Object.entries(obj).map(([id, row]) => [id, row.title ?? row.name ?? id]);
const stripExt = (s) => s.slice(0, s.lastIndexOf('.'));
const frameList = () =>
    Object.keys(ui.art.paintings?.cards ?? {}).map((id) => [id, frameName(id) + ' · ' + id]);
function artRooms() {
    const roomList = objectChoices(base().chapter.nodes);
    if (!base().chapter.nodes[ui.artRoom]) ui.artRoom = roomList[0][0];
    const room = ui.artRoom;
    const options = pictures().map((f) => [stripExt(f), stripExt(f)]);
    return `<section class="sheet image-options">
       ${select('查看房间', '@room', roomList, { value: room })}
       ${select('首层战斗使用', 'artwork.firstLayer', terrain)}
       ${select('默认地下背景', 'artwork.defaultRoom', options)}
       ${link('编辑房间属性', 'chapter', room)}
    </section>
    <div class="sides room-art">${Object.entries(terrain)
        .map(([k, title]) => {
            const value = art().rooms[room]?.[k] ?? '';
            const fallback = k === 'underground' ? art().defaultRoom : '';
            const effective = value || fallback;
            return sheet(`<div class="section-head"><h2>${title}</h2><small>${value ? '专用背景' : '默认背景'}</small></div>
           ${
               effective
                   ? `<button data-action="auth-inspect-room" data-key="${esc(effective)}" class="backdrop" title="放大"><img src="/media/rooms/${esc(effective)}.jpg" alt="${esc(title + base().chapter.nodes[room].title)}">${icon('expand')}</button>`
                   : `<div class="backdrop no-picture">${icon('image', 27)}<span>使用原生场景的地表底图</span></div>`
           }
           ${select(title + '绑定', '@room-picture.' + k, [['', '沿用默认'], ...options], { value })}`);
        })
        .join('')}</div>
    ${sheet(
        sect(
            '选择已有背景',
            `<div class="picture-library">${pictures()
                .map(
                    (f) =>
                        `<div><img loading="lazy" alt="${esc(f)}" src="/media/rooms/${esc(f)}"><div>${btn('用于地表', 'auth-surface', '', stripExt(f))}${btn('用于地下', 'auth-underground', '', stripExt(f))}</div></div>`
                )
                .join('')}</div>`
        )
    )}`;
}
export function setPainting(region, name) {
    const room = ui.artRoom;
    const binding = art().rooms[room] ?? {};
    if (name) binding[region] = name;
    else delete binding[region];
    if (Object.keys(binding).length) art().rooms[room] = binding;
    else delete art().rooms[room];
}
function iconLibrary() {
    const files = ui.authoring.media.icons.map(stripExt);
    return `<div class="image-set">${Object.entries(art().mapIcons)
        .map(([id, k]) => {
            const options = files.map((f) => [f, f]);
            return sheet(
                `<div class="plate-mini"><img src="/media/icons/${esc(k)}.png" alt="${iconNames[id]}"></div>${select(iconNames[id], 'artwork.mapIcons.' + id, options)}`
            );
        })
        .join(
            ''
        )}</div>${note('图标会保持原节点的大小与功能。大幅底图、雾面和节点标记使用的比例不同，替换后请核对原生试玩。')}`;
}
function cardBindings() {
    const cards = base().cards.cards,
        defs = definitions();
    const frames = frameList();
    const list = Array.from(new Set([...Object.keys(art().aliases), ...cards.map((c) => c.id)]));
    const q = (ui.aliasFilter ?? '').trim().toLowerCase();
    return (
        list
            .filter((id) =>
                [id, defs[id]?.name, frameId(defs[id] ?? { id })].some((v) =>
                    v?.toLowerCase().includes(q)
                )
            )
            .map((id) => {
                const c = defs[id],
                    chosen = art().aliases[id];
                return `<div class="alias-row">
            ${picture({ id, art: c?.art, artKey: chosen })}
            <div><b>${esc(c?.name ?? id)}</b><small>${esc(id)}</small></div>
            ${select('默认图', 'artwork.aliases.' + id, [['', '按编号和备用图匹配'], ...frames], { optional: '' })}
            <span>${c?.artKey ? '卡面已单独指定' : chosen ? '使用别名' : '使用自动匹配'}</span>
            ${c ? link('卡牌', c.role === 'supply' ? 'supplies' : 'cards', id) : ''}
        </div>`;
            })
            .join('') || empty('没有匹配的绑定。')
    );
}
function skills() {
    const frames = frameList();
    return `<div class="image-set skills">${base()
        .camp.skills.map((s) =>
            sheet(`<div class="skill-illustration">${picture({ id: art().skillFrames[s.id] })}</div>
        ${select(s.name, 'artwork.skillFrames.' + s.id, frames)}`)
        )
        .join('')}</div>
       ${sheet(
           sect(
               '旧行囊插画槽',
               note('原生预制体的八个插画位置。选择另一项会与原位置交换，只影响兼容行囊。') +
                   `<div class="slots">${art()
                       .inventoryOrder.map((key, i) =>
                           select(
                               '位置 ' + (i + 1),
                               '@inventory-frame.' + i,
                               art().inventoryOrder.map((id) => [id, artLabels[id] ?? id]),
                               { value: key }
                           )
                       )
                       .join('')}</div>`
           )
       )}`;
}
export function artworkPage() {
    const tabsList = [
        ['rooms', '房间背景'],
        ['map', '地图图集'],
        ['cards', '插画别名'],
        ['skills', '技能与行囊'],
        ['controls', '按钮与提示'],
        ['relics', '遗物'],
    ];
    const body =
        ui.artworkTab === 'rooms'
            ? artRooms()
            : ui.artworkTab === 'map'
              ? iconLibrary()
              : ui.artworkTab === 'controls'
                ? controlGallery()
                : ui.artworkTab === 'relics'
                  ? relicBindings()
                  : ui.artworkTab === 'skills'
                    ? skills()
                    : sheet(`<div class="section-head"><h2>卡牌默认插画</h2>${search('aliasFilter', '搜索绑定')}</div>
        ${note('指定插画优先于别名。清空别名后按卡牌编号和备用图解析。')}<div id="art-aliases">${cardBindings()}</div>`);
    return `<div class="collection-page"><div class="collection-tools">${heading('image', '资源映射', '', tabs('artworkTab', tabsList, 'segmented'))}</div>
        <section class="scroll-page" data-scroll="art-${ui.artworkTab}"><div class="page-limit asset-content">${body}</div></section></div>`;
}
const categories = {
    cards: '手牌与悬停',
    flight: '抽弃牌',
    resolve: '出牌展示',
    camera: '地图操作',
    feedback: '提示与过场',
};
let raf = 0;
export function stopMotion() {
    cancelAnimationFrame(raf);
}
function motionParams() {
    const key = 'motion.' + ui.motionTab;
    const names = Object.keys(at(key));
    return `<div class="fields">${names.map((k) => parameter(key + '.' + k)).join('')}</div>`;
}
function fan() {
    const { cards, flight, resolve, camera, feedback } = base().motion;
    const mode = ui.motionTab;
    if (mode === 'camera') {
        return `<div class="camera-preview"><div id="zoom-mini" style="transform:scale(${camera.zoom})">
            <svg viewBox="0 0 500 380" aria-hidden="true"><g fill="none" stroke="#91795b"><circle cx="250" cy="190" r="121" stroke-dasharray="3 6"/><path stroke-width="2" d="M80 140 170 120 250 190 260 308 360 285 426 224M250 190 325 120 389 68 M170 120 202 43 M260 308 127 300"/></g>
            ${[
                [250, 190, 'boss'],
                [170, 120, 'monster'],
                [80, 140, 'start'],
                [202, 43, 'elite'],
                [260, 308, 'campfire'],
                [360, 285, 'monster'],
                [426, 224, 'riftCrystal'],
                [325, 120, 'chest'],
                [389, 68, 'unknown'],
                [127, 300, 'gate'],
            ]
                .map(
                    ([x, y, key]) =>
                        `<image x="${x - 20}" y="${y - 20}" class="symbol ${key}" width="40" height="40" href="/media/icons/${art().mapIcons[key]}.png"/>`
                )
                .join('')}</svg>
        </div></div>`;
    }
    if (mode === 'feedback')
        return `<div class="defeat-preview"><span id="preview-curtain"></span><b id="preview-caption">${esc(base().texts.labels.defeat.Caption)}</b></div>`;
    const list = base().cards.cards;
    const sample = ['lab_throw_stone', 'lab_guard_vitals', 'lab_anchor', 'lab_blood_erosion'].map(
        (id) => list.find((c) => c.id === id) ?? list[0]
    );
    const docked = mode === 'cards';
    const height = 174 * 340 / 224;
    const poses = docked
        ? battleHandSlots(sample.length, 914, {width:174, height}, cards)
        : handFanSlots(sample.length, 174, cards.spacing, 914, cards.fanCurve, cards.fanAngle);
    const showcase = mode === 'resolve';
    return `<div class="motion-stage${docked ? ' battle-hand' : ''}">
      ${(showcase ? [sample[2]] : sample)
          .map((card, i) => {
              const slot = poses[i];
              const x = showcase ? 0 : slot.x,
                  y = showcase ? resolve.centerY : docked ? slot.y : slot.y - 58;
              const scale = showcase ? resolve.scale : slot.scale ?? 1;
              const raise = docked ? handRevealLift(slot.y, height, cards.hoverScale, cards.hoverLift) / scale : cards.hoverLift;
              const magnify = docked ? cards.hoverScale / scale : cards.hoverScale;
              return `<div class="fan-card" style="--x:${x};--y:${y};--angle:${showcase ? 0 : -slot.angle}deg;--scale:${scale};--raise:${raise};--magnify:${magnify};--speed:${cards.hoverTime}s;--dock-offset:${cards.handReadOffset / 340 * 100}%;--dock-cloth:${1 - cards.handReadOffset / 340};--dock-text-inset:${(1 - (slot.textWidthRatio ?? .84)) * 50}%">
            ${face(card)}</div>`;
          })
          .join('')}
    </div>`;
}
export function motionPreview() {
    const { cards, flight, resolve, feedback, camera } = base().motion;
    const mode = ui.motionTab;
    const actions = {
        cards: [],
        flight: [
            ['draw', '抽牌'],
            ['discard', '弃牌'],
        ],
        resolve: [
            ['discard', '出牌'],
            ['equip', '装备'],
            ['exhaust', '消耗'],
        ],
        camera: [['zoom', '缩放']],
        feedback: [['defeat', '过场']],
    }[mode];
    const message = {
        cards: `移入即展开整张手牌。战斗中停留 ${cards.tooltipDelay} 秒后显示详细说明，最多 ${cards.tooltipCount} 个说明框。`,
        flight: `连续四张 · 抽牌 ${(flight.drawTime + flight.drawSpacing * 3).toFixed(2)} 秒 · 弃牌 ${(flight.discardTime + flight.discardSpacing * 3).toFixed(2)} 秒`,
        resolve: `入场 ${resolve.enter} 秒 · 停留 ${resolve.hold} 秒 · 快速离场 ${resolve.quick} 秒`,
        camera: `初始 ${camera.zoom} 倍 · 最大 ${camera.zoomMax} 倍。图中为缩放示例。`,
        feedback: `完整过场约 ${(feedback.defeatFadeIn + feedback.captionIn + feedback.hold + feedback.captionOut + feedback.defeatFadeOut).toFixed(2)} 秒，减少动态效果时会跳过淡化。`,
    }[mode];
    return `<div class="section-head"><h2>${categories[mode]}</h2><small>节奏示意</small></div>
        <div class="motion-bed">${fan()}</div>
        <footer class="motion-footer"><div>${note(message)}</div>
        <div class="inline">${actions.map(([k, label]) => btn(label, 'auth-motion', 'play', k)).join('')}</div></footer>`;
}
export function motionPage() {
    return `<div class="collection-page">
        <div class="collection-tools">${heading('motion', '动效与交互', '', tabs('motionTab', Object.entries(categories), 'segmented'))}</div>
        <section class="scroll-page" data-scroll="motion-${ui.motionTab}"><div class="page-limit effects-layout">
        <div class="sheet motion-preview" id="motion-preview">${motionPreview()}</div>
        <div class="sheet stack"><div class="section-head"><h2>调节参数</h2>${btn('还原本组', 'auth-reset-value', 'undo', 'motion.' + ui.motionTab)}</div>
        ${motionParams()}${note('示意使用当前草稿参数。原生输入、骨骼与完整动效可通过顶部试玩检查。')}</div></div></section></div>`;
}
export function playMotion(which) {
    stopMotion();
    const preview = $('#motion-preview');
    preview.innerHTML = motionPreview();
    const mode = ui.motionTab,
        start = performance.now();
    const { flight: f, resolve: r, feedback: g, camera: c } = base().motion;
    const nodes = all('.fan-card', preview);
    const clamp = (t) => Math.min(1, Math.max(0, t));
    const progress = (t, d) => clamp(t / Math.max(0.001, d));
    function tick(now) {
        if (!preview.isConnected) return;
        const t = (now - start) / 1000;
        let end = 0;
        if (mode === 'flight') {
            const draw = which === 'draw',
                duration = draw ? f.drawTime : f.discardTime,
                gap = draw ? f.drawSpacing : f.discardSpacing;
            end = duration + gap * 3;
            nodes.forEach((el, i) => {
                const s = el.style,
                    p = progress(t - i * gap, duration);
                const slot = {
                    x: Number(s.getPropertyValue('--x')),
                    y: Number(s.getPropertyValue('--y')),
                };
                const a = draw ? { x: -438, y: -114 } : slot,
                    b = draw ? slot : { x: 438, y: -114 };
                const dx = b.x - a.x,
                    bend = draw ? f.drawArc : f.discardArc;
                const v = quadraticBezierPoint(
                    a,
                    {
                        x: a.x + dx * bend,
                        y:
                            Math.max(a.y, b.y) +
                            (draw
                                ? f.drawLift + Math.min(54, Math.abs(dx) * 0.065)
                                : f.discardLift),
                    },
                    b,
                    easeFlightProgress(which, p)
                );
                const alpha = draw
                    ? progress(p - f.drawReveal, 1 - f.drawReveal)
                    : 1 - progress(p, f.discardHide);
                el.style.left = 50 + v.x / 10 + '%';
                el.style.top = 50 - v.y / 5.8 + '%';
                el.style.transform =
                    'translate(-50%,-50%) scale(' +
                    (0.04 + alpha * 0.96) +
                    ') rotate(' +
                    -f.turnAngle * (1 - alpha) +
                    'deg)';
                el.style.opacity = Math.min(1, alpha * 5);
            });
        } else if (mode === 'resolve') {
            const out = r[which];
            end = r.enter + r.hold + out;
            const x = progress(t - r.enter - r.hold, out),
                y = progress(t, r.enter);
            nodes[0].style.opacity = String(Math.min(1, y * 4, 1 - x));
            nodes[0].style.transform =
                'translate(-50%,-50%) translate(' +
                (which === 'discard' ? x * 160 : 0) +
                '%,' +
                (90 * (1 - y) + x * 40) +
                '%) scale(' +
                r.scale * (0.6 + 0.4 * y) * (1 - 0.86 * x) +
                ')';
        } else if (mode === 'feedback') {
            const a = g.defeatFadeIn,
                b = a + g.captionIn + g.hold;
            end = b + g.captionOut + g.defeatFadeOut;
            $('#preview-caption').style.opacity = Math.min(
                progress(t - a, g.captionIn),
                1 - progress(t - b, g.captionOut)
            );
            $('#preview-curtain').style.opacity = Math.min(
                progress(t, a),
                1 - progress(t - b - g.captionOut, g.defeatFadeOut)
            );
        } else if (mode === 'camera') {
            end = (2 * (c.zoomMax - c.zoom)) / c.zoomSpeed;
            $('#zoom-mini').style.transform =
                'scale(' + (c.zoom + Math.min(t, Math.max(0, end - t)) * c.zoomSpeed) + ')';
        }
        if (t < end && t < 30) raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
}
export function refreshVisual() {
    if (ui.page === 'motion') {
        stopMotion();
        $('#motion-preview').innerHTML = motionPreview();
    }
    if (ui.page === 'artwork' && $('#art-aliases')) $('#art-aliases').innerHTML = cardBindings();
}

const layerLabels = {
    CardPresentation: '战斗卡面',
    BattleControls: '战斗手牌区控件',
    CardHoverTooltip: '悬停说明',
    SupplyCardFace: '物资卡面',
    InventoryRowPresentation: '行囊条目',
    SupplyBagLayout: '背包格子',
    SupplyBagPanel: '拖拽提示',
    CampAtmosphere: '营地气氛',
    SceneAtmosphere: '场景尘埃',
    TideResonance: '命中光环',
    MapPointPresentation: '地点状态',
    ParchmentOnionMap: '迷宫地图',
    RouteMap: '路线地图',
    RoutePoint: '路线节点',
    TrailEngraving: '路线刻印',
    ContactShadow: '接触阴影',
    DeckStackGraphic: '牌堆',
    FieldPanel: '底板',
    PaperPanel: '纸页',
    SceneShade: '遮罩',
    ShapeGraphic: '图形',
    CampSkillTree: '技能树',
    CampTaskJournal: '日志',
    CampWarehouse: '仓库',
    LabyrinthInterface: '界面描边',
    PlayerControls: '控件提示',
    RecipeCardView: '配方材料',
    StatusBar: '状态栏',
    TideBattleLayout: '战斗站位',
    UIProgress: '进度条',
    UIValue: '状态数值',
    drawBeam: '抽牌光束',
    discardBeam: '弃牌光束',
    reshuffleBeam: '洗牌光束',
    arrow: '指向箭头',
    lock: '锁定箭头',
};
const styleNames = {
    pages: '分页',
    layout: '卡面排版',
    curtains: '帘布',
    colors: '基础色',
    paintedControls: '贴图按钮',
    button: '按钮',
    card: '卡面',
    panel: '弹层',
    hud: '状态栏',
    layers: '组件色板',
    rules: '规则区',
    variants: '按钮样式',
    primary: '主按钮',
    secondary: '次按钮',
    quiet: '轻按钮',
    danger: '危险',
    common: '普通',
    rare: '稀有',
    scarce: '罕见',
    halo: '外晕',
    head: '光头',
    mid: '光带',
    core: '内核',
    mote: '微粒',
    ripple: '涟漪',
    shadow: '投影',
    capacity: '能量上限与按钮悬停文字',
    trim: '牌堆与按钮边框',
    inlay: '按钮嵌线',
    edgeLight: '端饰亮面',
    edgeShade: '端饰暗面',
    emptyPile: '空牌堆插画',
    spine: '脊线',
    body: '主体',
    reticle: '准星',
    title: '卡名',
    keyword: '关键词',
    description: '说明文字',
    supplyDescription: '物资描述',
    rage: '蓄势',
    normalText: '常规文字',
    blockedText: '不可用文字',
    normal: '默认',
    disabled: '禁用',
    pressed: '按下',
    hover: '悬停',
    focus: '聚焦',
    line: '描边',
    fill: '填充',
    activeLine: '选中描边',
    text: '文字',
    canvas: '背景',
    ink: '墨色',
    muted: '次要',
    paper: '纸面',
    paperShade: '暗部',
    paperSelected: '选中底面',
    lineSoft: '细线',
    ochre: '赭黄',
    olive: '橄榄色',
    brown: '棕色',
    warning: '警告',
    typeText: '类型文字',
    stock: '底材',
    stockText: '底材文字',
    accent: '强调色',
    backdrop: '遮罩',
    health: '生命',
    save: '存档',
    healthBar: '生命条',
    emptyBar: '空槽',
    darkFocusLine: '深色焦点线',
    darkDisabledFill: '深色禁用底',
    darkDisabledLine: '深色禁用线',
    darkDisabledText: '深色禁用文字',
    darkQuietHover: '深色悬停',
    darkQuietPressed: '深色按下',
    darkQuietText: '深色文字',
    disabledFill: '禁用底色',
    disabledLine: '禁用线',
    disabledText: '禁用文字',
    focusLine: '焦点描边',
};
const tokens = {
    createBox: '说明',
    drawQuietBox: '说明框',
    layoutBoxes: '词条',
    layoutPaintedFace: '卡面',
    layoutCostSeal: '费用徽章',
    updateConditionGem: '条件宝石',
    updateCostFlame: '体力火焰',
    showModelArtwork: '插画',
    showKeywords: '关键词',
    applyAppearance: '状态',
    makeLabel: '文字',
    refreshFill: '区域',
    drawScrollSurface: '卷轴',
    drawDashedTrail: '路线',
    drawHandBrushedRing: '手绘圈',
    drawBoard: '地图底板',
    drawGateDangerPill: '风险牌',
    placeRiftBeacon: '裂隙',
    placeFramelessNode: '节点',
    drawZoomControls: '缩放控件',
    drawLegend: '图例',
    drawExitBar: '出口',
    drawGatePopup: '石门弹窗',
    layoutSupplyBag: '物资格',
    moveHighlight: '换位',
    drawDust: '尘埃',
    ringImpact: '命中',
    show: '显示',
    refresh: '状态',
    draw: '绘制',
    paint: '底色',
    line: '线',
    mark: '标记',
};
function toneLabel(key) {
    if (styleNames[key]) return styleNames[key];
    const head = Object.keys(tokens).find((k) => key.startsWith(k));
    const match = key.match(/(\d+)$/)?.[0] ?? '';
    const tail = [
        ['OutlineColor', '描边'],
        ['ShadowColor', '投影'],
        ['StrokeColor', '轮廓'],
        ['FillColor', '填充'],
        ['InnerLine', '内线'],
        ['ZoomReadoutLabel', '倍率文字'],
        ['CostLabelColor', '费用数字'],
        ['RimTint', '外沿'],
        ['SideTabSpriteColor', '帘布'],
        ['SpriteColor', '贴图'],
        ['StatusColor', '状态文字'],
        ['BodyColor', '正文'],
        ['TitleColor', '标题'],
        ['MetaColor', '副标题'],
        ['Title', '标题'],
        ['Body', '正文'],
        ['Status', '状态'],
        ['Meta', '副标题'],
        ['Text', '文字'],
        ['Fill', '填充'],
        ['Line', '线条'],
        ['Border', '边框'],
        ['Warning', '警示'],
        ['Summary', '摘要'],
        ['Lbl', '文字'],
        ['Tint', '着色'],
        ['Color', '颜色'],
    ].find(([end]) => key.replace(/\d+$/, '').endsWith(end));
    return [head ? tokens[head] : key.replace(/\d+$/, ''), tail?.[1] ?? '', match]
        .filter(Boolean)
        .join(' · ');
}
function swatch(path, value) {
    const label = toneLabel(path.split('.').at(-1));
    const alpha = value.length === 9;
    return `<div class="swatch-row" data-swatch="${path}" title="${esc(path)}">
        <input type="color" aria-label="${esc(label)}颜色" data-bind="@rgb.${path}" data-field="${path}" value="${value.slice(0, 7)}">
        <div><b>${esc(label)}</b><code>${value}</code></div>
        ${alpha ? `<input type="range" min="0" max="255" step="1" data-bind="@alpha.${path}" aria-label="${esc(label)}不透明度" value="${parseInt(value.slice(-2), 16)}">` : ''}
        ${action('undo', '恢复单色', 'auth-reset-value', path)}
    </div>`;
}
function themePart(path, group) {
    const nums = [],
        paints = [],
        nested = [],
        legacy = [];
    for (const [k, v] of Object.entries(group)) {
        const key = path + '.' + k;
        if (key === 'theme.card.hoverScale' || key === 'theme.card.hoverLift')
            legacy.push(parameter(key));
        else if (typeof v === 'number') nums.push(parameter(key));
        else if (typeof v === 'string') paints.push(swatch(key, v));
        else nested.push(sect(styleNames[k] ?? k, themePart(key, v)));
    }
    return (
        (paints.length ? `<div class="swatches">${paints.join('')}</div>` : '') +
        (nums.length ? grid(...nums) : '') +
        nested.join('') +
        (legacy.length
            ? '<details class="reference-fields"><summary>旧模板悬停参考</summary>' +
              note('当前手牌使用动效页的展开留白和缩放。此处仅保留原模板参考值。') +
              link('前往手牌动效', 'motion', 'motion.cards.hoverLift') +
              grid(...legacy) +
              '</details>'
            : '')
    );
}
function demoTheme() {
    const t = base().theme;
    if (ui.themeTab === 'pages') return pageExamples(t.pages);
    if (ui.themeTab === 'curtains') {
        const card = base().cards.cards[0];
        return `<div class="curtain-review">${Object.entries(types).map(([type, label]) =>
            `<section><h3>${label}</h3><div class="curtain-samples">${Object.entries(grades).map(([rarity, name]) =>
                `<div><span class="curtain-tile">${face(card, { type, rarity, blank: true })}</span><small>${name}</small></div>`
            ).join('')}</div></section>`
        ).join('')}</div>`;
    }
    const card = base().cards.cards.find((c) => c.id === ui.toneCard) ?? base().cards.cards[0];
    if (ui.themeTab === 'layout' || ui.themeTab === 'card') {
        const editing = ui.themeTab === 'layout';
        return (
            '<div class="tone-card" ' +
            (editing ? 'id="layout-card"' : '') +
            '><div>' +
            face(card, { condition: 'ready' }) +
            '</div><output></output></div>' +
            select(
                '预览卡牌',
                '@tone-card',
                base().cards.cards.map((c) => [c.id, c.name]),
                { value: card.id }
            ) +
            note(
                editing
                    ? '拖动插画、徽章、帘布或文字。坐标从左上角起算，向右、向下为正。输入数值可精调。'
                    : '手牌使用 224 × 340 设计尺寸。小卡字号用于紧凑状态，展开尺寸只影响阅读。'
            ) +
            link('查看所有模板', 'templates')
        );
    }
    const tones = Object.entries(t.button.variants)
        .map(
            ([key, c]) =>
                `<div style="background:${c.fill};color:${c.text};border:1px solid ${c.line}">${styleNames[key]}</div>`
        )
        .join('');
    return `<div class="tone-card"><div>${face(card)}</div></div>
        <div class="tone-buttons">${tones}</div>
        <div class="tone-strip">${Object.values(t.colors)
            .map((color) => `<i style="background:${color}"></i>`)
            .join('')}</div>
        ${note('示例展示战斗卡面文字、基础色与按钮常态。部分尺寸由预制体固定，组件色和不同交互状态请在原生试玩中核对。')}`;
}
export function themePage() {
    const kind = ui.themeTab;
    const fields = [
        'card',
        'layout',
        'curtains',
        'button',
        'colors',
        'paintedControls',
        'panel',
        'hud',
        'pages',
        'layers',
    ];
    const isLayer = kind === 'layers';
    const path = isLayer ? 'theme.layers.' + ui.tintGroup : 'theme.' + kind;
    return `<div class="collection-page">
        <div class="collection-tools">${heading(
            'palette',
            '界面主题',
            '',
            tabs(
                'themeTab',
                fields.map((k) => [k, styleNames[k]]),
                'segmented'
            )
        )}</div>
        <section class="scroll-page" data-scroll="tokens-${path}"><div class="page-limit theme-layout">
            <div class="theme-sample sheet" id="demo-tone">${demoTheme()}</div>
            <div class="sheet stack">
                <div class="section-head"><h2>${isLayer ? '组件颜色' : styleNames[kind]}</h2>${btn('还原本组', 'auth-reset-value', 'undo', path)}</div>
                ${
                    isLayer
                        ? select(
                              '组件',
                              '@tint-group',
                              Object.keys(base().theme.layers).map((id) => [
                                  id,
                                  layerLabels[id] ?? id,
                              ]),
                              { value: ui.tintGroup }
                          )
                        : ''
                }
                ${kind === 'pages' ? note('这里只改变页面上一次显示的数量。战后与搜刮的掉落候选数量在牌组与奖励中调整。') + link('调整仓库分页', 'camp', 'camp.shelfSize') : ''}
                ${kind === 'button' ? note('仅调整标准按钮。标牌、图标和有独立布局的按钮保留原生尺寸。') : ''}
                ${kind === 'layout' ? layoutControls() : kind === 'curtains' ? curtainControls() : themePart(path, at(path))}
            </div>
        </div></section>
    </div>`;
}
function curtainControls() {
    return note('独立投影与帘布分别叠放。攻击和防御原画带有固有布边阴影，默认独立投影浓度为零。') + Object.entries(types).map(([type, label]) =>
        sect(label, select('帘形', 'artwork.curtainShapes.' + type, Object.entries(shapes)) +
            grid(...['brightness', 'shadowOpacity', 'shadowX', 'shadowY'].map(key =>
                parameter('theme.curtains.' + type + '.' + key))))
    ).join('') + btn('还原帘形绑定', 'auth-reset-value', 'undo', 'artwork.curtainShapes');
}
export function refreshTheme(el) {
    if (el?.closest('[data-swatch]')) {
        const row = el.closest('[data-swatch]');
        $('code', row).textContent = at(row.dataset.swatch);
    }
    $('#demo-tone').innerHTML = demoTheme();
}
export function visualEdit(path, value) {
    if (path.startsWith('@rgb.')) {
        const key = path.slice(5);
        put(key, value + at(key).slice(7));
    } else if (path.startsWith('@alpha.')) {
        const key = path.slice(7);
        put(key, at(key).slice(0, 7) + Number(value).toString(16).padStart(2, '0'));
    } else if (path === '@tint-group') ui.tintGroup = value;
    else if (path === '@control-key') ui.controlKey = value;
    else if (path === '@tone-card') ui.toneCard = value;
    else if (path === '@room') ui.artRoom = value;
    else if (path.startsWith('@room-picture.')) setPainting(path.split('.')[1], value);
    else if (path.startsWith('@inventory-frame.')) {
        const ids = art().inventoryOrder,
            i = Number(path.split('.')[1]),
            j = ids.indexOf(value);
        if (j >= 0) [ids[i], ids[j]] = [ids[j], ids[i]];
    } else return false;
    return true;
}

function layoutControls() {
    const fields = (...keys) => grid(...keys.map((k) => parameter('theme.layout.' + k)));
    return (
        sect(
            '挂点与帘布',
            fields(
                'badgeX',
                'badgeY',
                'flameWidth',
                'weightWidth',
                'curtainWidth',
                'curtainHeight',
                'curtainDrop'
            )
        ) +
        sect(
            '插画与分隔纹',
            fields('artHeight', 'artOffset', 'dividerY', 'dividerWidth', 'gemSize')
        ) +
        sect('标题与规则区', fields('titleY', 'typeY', 'effectOffset', 'detailOffset'))
    );
}

export function searchColors() {
    const rows = [];
    function visit(obj, path, scope) {
        for (const [key, v] of Object.entries(obj)) {
            const id = path + '.' + key;
            if (typeof v === 'object') visit(v, id, layerLabels[key] ?? styleNames[key] ?? scope);
            else if (typeof v === 'string' && v.startsWith('#'))
                rows.push({
                    title: scope + ' · ' + toneLabel(key),
                    key: id,
                    group: '配色',
                    page: 'theme',
                    symbol: 'palette',
                    tags: v,
                });
        }
    }
    visit(base().theme, 'theme', '界面');
    return rows;
}

const controlNames = {
    settings: '设置',
    help: '帮助',
    'rules-help': '旧规则帮助',
    restart: '重开',
    map: '地图',
    bag: '牌组',
    'supply-bag': '物资背包',
    'recipe-open': '地图配方',
    'entry-confirm': '出发确认',
    'modal-cancel': '弹窗取消',
    'modal-close': '弹窗关闭',
    'modal-confirm': '弹窗确认',
    'map-enter': '进入地点',
    'shelter-done': '返营完成',
    'reward-confirm': '领取奖励',
    'discover-confirm': '领取发现',
    'resolve-choice-confirm': '选牌确认',
    'pile-prev': '牌堆上一页',
    'pile-next': '牌堆下一页',
    'bag-prev': '行囊上一页',
    'bag-next': '行囊下一页',
    'bag-reader-close': '合上说明',
    'bag-details': '完整说明',
    'bag-filter-all': '全部卡牌',
    'bag-filter-deck': '出战卡牌',
    'bag-filter-found': '途中所得',
    'bag-filter-overflow': '安全箱筛选',
    'bag-filter-supplies': '物资筛选',
    'bag-mode': '行囊模式',
    'audio-on': '声音开启',
    'audio-off': '静音',
    'shelter-repair': '修复',
    'choice-back': '取消选牌',
    'choice-skip': '跳过',
    'choice-prev': '选牌上一页',
    'choice-next': '选牌下一页',
    'claim-supplies': '领取物资',
    'reward-bag': '奖励背包',
    'claim-card': '领取卡牌',
    'toggle-remove': '移出牌组',
    'toggle-add': '加入牌组',
    'discard-item': '丢弃物品',
    'tier-cost': '入场费用',
    'tier-energy': '出发体力',
    saved: '进度已保存',
    unsaved: '试玩不保存',
    warning: '存档异常',
    'recipe-ready': '配方可合成',
    'recipe-partial': '材料不足',
    'recipe-missing': '材料缺失',
    'recipe-crafted': '合成完成',
    'painted-recipe': '状态栏配方',
    'painted-close': '配方页关闭',
};
const iconCaptions = {
    gate: '石门',
    save: '存储',
    saved: '已保存',
    unsaved: '未保存',
    warning: '警告',
    day: '天数',
    supplies: '物资',
    health: '生命',
    cards: '牌组',
    map: '地图',
    journal: '日志',
    settings: '设置',
    sound: '声音',
    muted: '静音',
    help: '帮助',
    restart: '重开',
    close: '关闭',
    back: '后退',
    next: '下一页',
    prev: '上一页',
    go: '前往',
    turn: '回合',
    check: '确认',
    claim: '领取',
    skip: '跳过',
    heal: '回复',
    keeper: '守门人',
    warehouse: '仓库',
    fire: '火焰',
    camp: '营地',
    draw: '抽牌',
    discard: '弃牌',
    detail: '详情',
    filter: '筛选',
    sort: '排序',
    bag: '背包',
    drop: '丢弃',
    add: '加入',
    remove: '移出',
    craft: '合成',
    attack: '攻击',
    block: '格挡',
    energy: '体力',
    clock: '时间',
    gift: '奖励',
    book: '书册',
    info: '提示',
    home: '返回',
    undo: '撤销',
    lock: '锁定',
    branch: '分支',
    flag: '旗帜',
    coins: '旧币',
    bookmark: '书签',
    inventory: '行囊',
    open: '打开',
    native: '原生贴图',
};
function sprite(group, key) {
    const { width, height, frames } = ui.authoring.atlas[group];
    if (!frames[key]) return icon('image', 30);
    const [x, y, w, h] = frames[key],
        file = group === 'controls' ? 'control-icons' : 'relic-objects';
    return `<i aria-hidden="true" class="sprite-panel" style="background-image:url('/art/${file}.png');background-position:${(x * 100) / (width - w)}% ${(y * 100) / (height - h)}%;background-size:${(width * 100) / w}% ${(height * 100) / h}%"></i>`;
}
export function searchIcons() {
    return Object.keys(art().controls).map((id) => ({
        title: controlNames[id] ?? id,
        key: 'artwork.controls.' + id,
        group: '图标',
        symbol: 'image',
        page: 'artwork',
        tags: iconCaptions[art().controls[id]],
    }));
}
function controlGallery() {
    const id = ui.controlKey,
        choices = Object.keys(ui.authoring.atlas.controls.frames);
    if (ui.authoring.nativeIcons.includes(id)) choices.unshift('native');
    const key = 'artwork.controls.' + id,
        labels = Object.keys(art().controls).map((id) => [id, controlNames[id] ?? id]);
    return `<div class="bindings-panel">
    <section class="sheet stack">
        ${select('选择用途', '@control-key', labels, { value: id })}
        <div class="symbol-pair">
        ${[
            [at(key, work.base), '已保存'],
            [at(key), '当前草稿'],
        ]
            .map(
                ([value, label]) =>
                    `<div><span>${label}</span>${sprite('controls', value)}<b>${esc(iconCaptions[value] ?? value)}</b></div>`
            )
            .join('')}
        </div>
        ${select(
            '使用图标',
            key,
            choices.map((k) => [k, iconCaptions[k] ?? k])
        )}
        ${btn('恢复本项', 'auth-reset-value', 'undo', key)}
        ${note('图标跟随控件用途，操作和快捷键保持原样。带原画的按钮可以随时切回原生贴图。')}
    </section>
    <section class="sheet">
        <div class="section-head"><h2>选择图标</h2>${btn('还原整组', 'auth-reset-value', 'undo', 'artwork.controls')}</div>
        <div class="icon-shelf">${choices.map((k) => `<button data-action="auth-set-icon" title="${esc(k)}" data-key="${esc(k)}" aria-pressed="${art().controls[id] === k}">${sprite('controls', k)}${esc(iconCaptions[k] ?? k)}</button>`).join('')}</div>
    </section></div>`;
}
function relicBindings() {
    const labels = {
        ...Object.fromEntries(
            Object.entries(base().camp.relics).map(([id, row]) => [id, row.name])
        ),
        emptyShelf: '仓库无遗物时',
    };
    const choices = Object.keys(ui.authoring.atlas.relics.frames).map((id) => [
        id,
        labels[id] ?? id,
    ]);
    return `<div class="section-head"><h2>遗物插画</h2>${link('调整价格、库存与效果', 'camp', 'relics')}</div><div class="relic-bindings">${Object.entries(
        art().relicFrames
    )
        .map(([id, value]) =>
            sheet(
                sprite('relics', value) + select(labels[id], 'artwork.relicFrames.' + id, choices)
            )
        )
        .join('')}</div>`;
}

function pageExamples(pages) {
    const count = (n) => Math.max(1, Math.min(6, Number(n) || 1));
    const demo = base()
        .cards.cards.filter((c) => c.role === 'normal' && c.effect.type === 'damage')
        .slice(0, count(pages.choices));
    const examples = [
        ['抽牌堆', base().limits.combat.handLimit, pages.pile],
        ['战斗选牌', base().limits.combat.comboChoices, pages.choices],
        ['配方', base().cards.recipes.length, pages.recipes],
        ['遗物商店', Object.keys(base().camp.relics).length, pages.shop],
    ];
    return `<div class="page-demo">
        <div class="section-head"><h2>战斗选牌</h2><small>单页示意</small></div>
        <div class="mini-choice">${demo.map((c) => '<div>' + face(c) + '</div>').join('')}</div>
        ${examples.map(([title, total, step]) => `<div class="meter-line"><b>${title}</b><span>${total} 项</span><span>${Math.max(1, Math.ceil(total / count(step)))} 页</span></div>`).join('')}
        ${note('页数示例按手牌上限、连击发现候选数、现有配方和遗物总数估算。实际手牌会随战斗变化。')}
    </div>`;
}
