import {
    generateExtractionMap,
    extractionStageSeed,
    extractionRoomId,
} from '/shared/extraction-map.js';
import { createExtractionProgress } from '/shared/map-state.js';
import { buildParchmentMapView } from '/shared/terrace-model.js';
import { mistPixels } from '/shared/terrace-layout.js';
import { SUIT_VERSION } from '/shared/suit-expedition-rules.js';
import { expeditionPainting } from '/shared/illustration-catalog.js';
import spec from '/shared/terrace.js';
import { work, ui } from './workshop.js';
import { esc, icon, note, empty, btn, link, tabs, stat } from './forms.js';

export const glyphs = {
    hero: '玩家',
    monster: '普通战斗',
    elite: '精英',
    boss: '首领',
    chest: '古石匣',
    get relicChest() { return work.data.extraction.relicChest.title; },
    openedChest: '已开启的宝箱',
    campfire: '营火',
    unknown: '未知地点',
    rift: '裂隙',
    gate: '石门',
    hidden: '未揭示',
    start: '起点',
    hp: '生命',
    supplies: '物资',
    deck: '牌组',
    bag: '背包',
    settings: '设置',
    floor: '层数',
    overview: '全图',
    locate: '定位',
    legend: '图例',
    contact: '接触阴影',
    ember: '余火',
    ice: '冷光',
    moon: '月光',
};
export const assetUrl = (path) => '/studio-art/' + encodeURIComponent(path);
const terrain = () => work.data.terrace;
export const battleTitle = (name) =>
    name === 'depths' ? '地下战场' : terrain().battlefields.titles[name] || name;
export const battleKeys = () => [
    terrain().battlefields.default,
    ...terrain().battlefields.regions.map((r) => r.painting),
    'depths',
];
export function glyphRect(key) {
    if (Object.hasOwn(terrain().relicSheet.frames, key)) return terrain().relicSheet.frames[key];
    const { glyphs, columns, tile } = terrain(),
        i = glyphs.indexOf(key);
    return [(i % columns) * tile + 2, Math.floor(i / columns) * tile + 2, tile - 4, tile - 4];
}
const glyphSheet = (key) => Object.hasOwn(terrain().relicSheet.frames, key)
    ? terrain().relicSheet.resource : terrain().atlas;
export function crop(key, box, cls = '', attributes = '') {
    return `<svg class="${cls}" viewBox="${box.map(Number).join(' ')}" preserveAspectRatio="none" overflow="hidden" ${attributes}>
        <image href="${assetUrl(key)}"/></svg>`;
}
export function mapIcon(role) {
    return crop(
        glyphSheet(role),
        glyphRect(role),
        'terrace-icon',
        `aria-label="${esc(glyphs[role])}"`
    );
}

// Keep the identity of the imported fog, region and radius objects. Native modules hold
// references to them. Only this tab's transpiled modules change, never the installed game.
function syncTerrain() {
    const data = terrain();
    for (const [key, value] of Object.entries(data)) {
        if (Array.isArray(value)) spec[key].splice(0, spec[key].length, ...structuredClone(value));
        else if (value && typeof value === 'object')
            Object.assign(spec[key], structuredClone(value));
        else spec[key] = value;
    }
}
export function mapModel(mode = ui.mapMode, stage = ui.mapStage) {
    const { extraction, chapter } = work.data,
        config = extraction.config;
    if (
        !Number.isSafeInteger(ui.mapSeed) ||
        ui.mapSeed < 1 ||
        ui.mapSeed > 4294967295 ||
        !Number.isSafeInteger(stage) ||
        stage < 1 ||
        stage > 99 ||
        !Object.values(config).every(Number.isInteger) ||
        config.totalNodes < 48 ||
        config.totalNodes > 72 ||
        !(terrain().overview >= 0.25) ||
        !terrain().radii.every((n) => n > 0 && n <= 0.5) ||
        !(terrain().fog.sampleStep >= 2)
    )
        throw new Error('请检查地图尺寸、生成参数和种子。');
    syncTerrain();
    const graph = generateExtractionMap(
        extractionStageSeed(ui.mapSeed, chapter.initialDay, stage),
        config,
        extraction.placement
    );
    const progress = createExtractionProgress(graph, stage);
    if (mode !== 'opening') progress.revealedSectors = graph.sectors.map((s) => s.id);
    const scene = {
        scenario: { id: 'ashen-labyrinth', version: SUIT_VERSION },
        phase: 'map',
        extractionMap: progress,
    };
    const model = buildParchmentMapView(scene, '', 1440, 900);
    const nodes = model.nodes.map((n) => {
        const room = extractionRoomId(graph, n.id, extraction);
        const battle = ['monster', 'elite', 'boss'].includes(n.role);
        const painting = expeditionPainting({
            extractionMap: { ...progress, currentNodeId: n.id },
        });
        const name = n.role === 'relicChest' ? extraction.relicChest.title :
            battle && stage === 1
                ? battleTitle(painting)
                : (stage === 1 ? chapter.surfaceTitles[room] : null) ||
                  chapter.nodes[room]?.title ||
                  room;
        return { ...n, room, battle, painting, name };
    });
    return { ...model, nodes, graph };
}
function fog(model) {
    if (!model.fogClouds.length) return '';
    const hidden = new Set(model.fogClouds.map((f) => f.sectorId));
    const { rows, columns } = model.zones[0],
        pixels = mistPixels(model.zones, hidden);
    const canvas = document.createElement('canvas');
    canvas.width = columns;
    canvas.height = rows;
    canvas
        .getContext('2d')
        .putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), columns, rows), 0, 0);
    const mist = assetUrl(
        work.data['media-directories'].icons + '/' + work.data.artwork.mapIcons.fogWisp
    );
    return (
        `<image href="${canvas.toDataURL()}" width="100%" height="100%" preserveAspectRatio="none"/>` +
        model.fogClouds
            .flatMap((f) => f.puffCenters)
            .map(
                (p) => `<image href="${mist}" width="${p.width * 0.78}" height="${p.height * 0.78}"
          transform="translate(${model.worldHalfWidth + p.x} ${model.worldHalfHeight - p.y}) rotate(${-p.angle})"
          x="${-p.width * 0.39}" y="${-p.height * 0.39}" opacity=".105" preserveAspectRatio="none"/>`
            )
            .join('')
    );
}
function trail(edge, m) {
    if (edge.state === 'gate') {
        const x = (edge.x1 + edge.x2) / 2,
            y = (edge.y1 + edge.y2) / 2;
        return (
            trail({ ...edge, x2: x, y2: y, state: 'revealed', toMargin: 21 }, m) +
            trail(
                {
                    ...edge,
                    x1: x,
                    y1: y,
                    state: 'fog',
                    next: false,
                    fromMargin: edge.next ? 29 : 21,
                },
                m
            )
        );
    }
    const styles = terrain().routes,
        style = styles[edge.next ? 'next' : edge.state];
    const dx = edge.x2 - edge.x1,
        dy = edge.y2 - edge.y1,
        len = Math.hypot(dx, dy);
    if (!len || !style?.dash || style.dash + style.gap <= 0) return '';
    const from = Math.max(edge.fromMargin, edge.next ? 32 : 0),
        to = Math.max(edge.toMargin, edge.next ? 32 : 0);
    const fit = Math.max(0, Math.min(1, (len - style.dash) / (from + to)));
    const span = len - (from + to) * fit;
    const count = Math.max(1, Math.round((span + style.gap) / (style.dash + style.gap)));
    const dash = (span - (count - 1) * style.gap) / count;
    const x = m.worldHalfWidth + edge.x1,
        y = m.worldHalfHeight - edge.y1;
    const path = `M${x + ((from * fit) / len) * dx} ${y - ((from * fit) / len) * dy}L${x + dx - ((to * fit) / len) * dx} ${y - dy + ((to * fit) / len) * dy}`;
    return `<g stroke-dasharray="${dash} ${Number(style.gap)}"><path d="${path}" stroke="${esc(styles.shadow)}" stroke-width="${style.width + 2 * styles.shadowWidth}" opacity="${(style.alpha * 0.65) / 255}"/><path d="${path}" stroke="${esc(style.tint)}" stroke-width="${Number(style.width)}" opacity="${style.alpha / 255}"/></g>`;
}
const colors = [
    '#f4b875',
    '#86c6ae',
    '#c399cb',
    '#90d9ea',
    '#acc3f3',
    '#ee9688',
    '#f2da8a',
    '#91dbcf',
];
export function regionOverlay(active = '', withLabels = false) {
    return `<svg class="region-overlay" viewBox="0 0 100 100" preserveAspectRatio="none">${terrain()
        .battlefields.regions.map(({ painting, polygons }, i) =>
            polygons
                .map((poly) => {
                    const selected = !active || active === painting;
                    const points = poly.map((p) => p.map(Number).join(',')).join(' ');
                    const color = colors[i % colors.length];
                    return `<polygon points="${points}" fill="${color}" fill-opacity="${selected ? 0.26 : 0.025}" stroke="${color}" stroke-opacity="${selected ? 1 : 0.16}" stroke-width=".22"><title>${esc(battleTitle(painting))}</title></polygon>`;
                })
                .join('')
        )
        .reverse()
        .join('')}</svg>`;
}
export function mapArt(m, mode, interactive = true) {
    const { worldHalfWidth: hw, worldHalfHeight: hh } = m,
        data = terrain();
    const { size, radius, risk, coverage } = data.landmarks;
    const glyph = (role, x, y, w, h = w, alpha = 1) =>
        crop(
            glyphSheet(role),
            glyphRect(role),
            'world-glyph',
            `x="${x - w / 2}" y="${y - h / 2}" width="${Number(w)}" height="${Number(h)}" opacity="${alpha}" data-glyph="${esc(role)}"`
        );
    function marker(role, x, y, available) {
        const extent = size[role],
            side = ['hidden','start','relicChest'].includes(role) ? extent : extent / coverage;
        const shadow =
            role === 'hidden'
                ? ''
                : glyph(
                      'contact',
                      x + extent * 0.065,
                      y + extent * (role === 'chest' || role === 'relicChest' ? 0.27 : 0.36),
                      extent * 1.35,
                      extent * 0.44,
                      0.7
                  );
        const glow =
            role === 'campfire'
                ? glyph('ember', x, y + 5, 86, 61)
                : role === 'hero' || role === 'rift'
                  ? glyph('ice', x, y + 3, extent * 1.57, extent * 1.37)
                  : role === 'boss' || available
                    ? glyph('moon', x, y + 2, extent * 1.83, extent * 1.46)
                    : '';
        const r = radius[role] || radius.normal;
        return (
            shadow +
            (role === 'relicChest' ? glyph('moon',x,y,80,60) : '') +
            glow +
            (available
                ? `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#ffe1a0" stroke-width="2.3"/><path d="M${x - 6},${y - r - 7}l6 9 6-9z" fill="#ffe4ab"/>`
                : '') +
            glyph(role, x, y, side)
        );
    }
    const points = m.nodes
        .map((n) => {
            const hidden = !n.revealed && !['boss', 'rift'].includes(n.role);
            const role = hidden ? 'hidden' : n.current ? 'hero' : n.role,
                x = hw + n.x,
                y = hh - n.y;
            const title = hidden ? '未揭示' : role === 'relicChest' ? n.name : glyphs[role] + ' · ' + n.name;
            const target =
                !hidden && interactive
                    ? role === 'relicChest'
                        ? 'role="button" tabindex="0" data-goto="extraction" data-target="extraction.relicChest.title"'
                        : `role="button" tabindex="0" data-goto="${n.battle ? 'artwork' : 'chapter'}" data-target="${esc(n.battle ? 'field/' + n.painting : n.room)}"`
                    : '';
            return `<g ${target} data-node="${esc(n.id)}" data-role="${esc(n.role)}" data-painting="${esc(n.painting)}" aria-label="${esc(title)}">
            <title>${esc(title)}</title><circle cx="${x}" cy="${y}" r="${Math.max(24, size[role] / 2)}" class="node-hit${mode === 'regions' && n.battle && n.painting === ui.mapFocus ? ' highlighted' : ''}"/>
            ${marker(role, x, y, n.reachable)}</g>`;
        })
        .join('');
    const gates = m.gates
        .map((g) => {
            const x = hw + g.x,
                y = hh - g.y,
                high = g.targetDanger === 'high';
            return (
                marker('gate', x, y, g.adjacent) +
                (g.targetDanger === 'core'
                    ? ''
                    : `<g transform="translate(${x + g.badgeDx} ${y - g.badgeDy})">
            <rect x="-21" y="-11" width="42" height="22" rx="5" fill="${esc(risk.background)}" opacity=".8"/>
            <text text-anchor="middle" fill="${esc(high ? risk.high : risk.low)}" y="6" font-size="16">${high ? '高危' : '低危'}</text></g>`)
            );
        })
        .join('');
    return `<svg class="terrace-graph" viewBox="0 0 ${hw * 2} ${hh * 2}" aria-label="${esc(data.title)}地图" role="group">
      <image href="${assetUrl(data.background)}" width="100%" height="100%" preserveAspectRatio="none"/>${fog(m)}
      ${mode === 'regions' ? regionOverlay(ui.mapFocus) : ''}
      ${m.edges.map((e) => e.innerLink ? `<g data-inner-link="${esc(e.id)}">${trail(e, m)}</g>` : trail(e, m)).join('')}${points}${gates}</svg>`;
}
export function mapPreview() {
    try {
        const mode = ui.mapStage === 1 ? ui.mapMode : ui.mapMode === 'regions' ? 'all' : ui.mapMode;
        const m = mapModel(mode);
        const roles = ['monster', 'elite', 'boss', 'campfire', 'rift', 'chest', 'relicChest', 'unknown', 'start'];
        return `<div class="terrain-bar"><h2>${esc(terrain().title)} <small>第 ${ui.mapStage} 层 · ${m.nodes.length} 个节点 · 战斗 ${m.nodes.filter(n=>n.battle).length} · ${m.graph.edges.filter(e=>e.innerLink).length} 条内圈通路</small></h2>
        ${tabs('mapMode', [['opening', '开局视野'], ['all', '全部节点'], ...(ui.mapStage === 1 ? [['regions', '战场分区']] : [])], 'segmented')}</div>
        <div class="terrain-figure">${mapArt(m, mode)}</div>
        <div class="terrain-summary">${roles.map((k) => `<span>${mapIcon(k)}${esc(glyphs[k])} <b>${m.nodes.filter((n) => n.role === k).length}</b></span>`).join('')}</div>
        <div class="terrain-bar">${mode === 'regions' && ui.mapFocus ? btn(battleTitle(ui.mapFocus) + ' · 显示全部分区', 'auth-clear-region', 'close') : note('种子 ' + ui.mapSeed + ' · 点战斗查看背景，点遗物宝箱编辑投放，其他节点查看房间。')}${link('编辑战场', 'artwork', 'field/' + (ui.mapStage === 1 ? ui.mapFocus || terrain().battlefields.default : 'depths'))}</div>`;
    } catch (error) {
        return empty('暂时无法生成地图。' + error.message);
    }
}
