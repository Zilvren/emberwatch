import config from '../../../config/presentation/terrace.json';
import type { ExtractionMap } from '../../core/content/ExtractionMap';
import type { PortraitMapLayout } from './PortraitMapLayout';

// Non-square UI slices in the footer of the M3 atlas. The packer and workshop
// use these exact rectangles; they are independent of the swappable landmark slots.
export const terraceControlCuts = {
    cameraPlate: [2, 1178, 568, 118],
    legendPlate: [574, 1178, 128, 118],
    minus: [713, 1178, 56, 56],
    plus: [713, 1240, 56, 56],
    legendSheet: [2, 1300, 566, 707],
} as const;

export function terraceGlyphSize(key: keyof typeof config.landmarks.size, available: boolean, compact: boolean) {
    const scale = compact ? config.interface.compactScale : 1;
    if (key === 'hidden') return config.landmarks.size.hidden * (compact ? 1.32 : 1);
    return config.landmarks.size[key] * scale * (available ? config.interface.reachableScale : 1);
}

export function terraceGap(margin: number, next?: boolean) {
    return next ? Math.max(27, margin) : margin < 15 ? margin : margin * 1.08;
}

/** The twelve paintings use the same gutter, including both relic chest states.
 * UI controls, shadows and anonymous fog marks already have their own padding. */
export function terracePaintSize(role: string, extent: number) {
    const painted = role === 'openedChest' || role === 'gateHigh' || (role !== 'hidden' && role in config.landmarks.size);
    return painted ? extent / config.landmarks.coverage : extent;
}

export interface TerraceZone {
    id: string;
    danger: 'low' | 'high' | 'core';
    columns: number;
    rows: number;
    influence: Float32Array;
}

/** The original terrain, regions, edges and hit tests all use one world transform.
 *  Keep the outer orbit inside the two lake shores of the M3 painting. */
export function terraceLayout(width: number, height: number, portrait?: PortraitMapLayout) {
    const fitScale = portrait?.fitScale ?? Math.min(width / 1280, height / 810);
    const w = width / fitScale,
        h = height / fitScale;
    // A narrow window is a camera crop of M3, not a vertically stretched landscape.
    const worldHeight = portrait ? Math.max(810, h) : h / config.overview;
    const worldWidth = Math.max(w / config.overview, worldHeight * 1280 / 810);
    return {
        fitScale,
        width: w,
        height: h,
        worldWidth,
        worldHeight,
        radiusX: worldWidth * config.radii[0],
        radiusY: worldHeight * config.radii[1],
        overviewZoom: Math.min(config.overview, w / worldWidth),
    };
}

// Precompute influence in terrain space once per immutable layout. Each sample
// can belong to several sectors. Never cut out a seam at their shared border.
const cache = new WeakMap<ExtractionMap, { rx: number; ry: number; zones: TerraceZone[] }>();
const recipe = config.fog;
const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export function terraceZones(map: ExtractionMap, rx: number, ry: number): TerraceZone[] {
    const last = cache.get(map);
    if (last && last.rx === rx && last.ry === ry) return last.zones;
    const width = rx / config.radii[0],
        height = ry / config.radii[1];
    const columns = Math.ceil(width / recipe.sampleStep),
        rows = Math.ceil(height / recipe.sampleStep);
    const dx = width / columns,
        dy = height / rows;
    const nodes = new Map(map.nodes.map((n) => [n.id, { x: n.x * rx, y: n.y * ry }] as const));
    const zones = map.sectors.map((sector) => {
        const samples = sector.nodeIds.map((id) => nodes.get(id)!);
        for (const edge of map.edges) {
            if (edge.crossSector || edge.sectors[0] !== sector.id) continue;
            const a = nodes.get(edge.from)!,
                b = nodes.get(edge.to)!;
            const count = Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 44);
            for (let i = 1; i < count; i++)
                samples.push({
                    x: a.x + ((b.x - a.x) * i) / count,
                    y: a.y + ((b.y - a.y) * i) / count,
                });
        }
        const influence = new Float32Array(rows * columns);
        influence.fill(Infinity);
        for (const p of samples) {
            const cx = p.x / dx + columns / 2 - 0.5,
                cy = rows / 2 - p.y / dy - 0.5;
            for (let j = 0; j < rows; j++) {
                const yy = ((j - cy) * dy) ** 2;
                for (let i = 0; i < columns; i++) {
                    const index = j * columns + i;
                    if (influence[index] <= yy) continue;
                    const dist = yy + ((i - cx) * dx) ** 2;
                    if (dist < influence[index]) influence[index] = dist;
                }
            }
        }
        for (let i = 0; i < influence.length; i++) {
            const v = 1 / (1 + influence[i] / recipe.blendRadius ** 2);
            influence[i] = v * v;
        }
        return { id: sector.id, danger: sector.danger, columns, rows, influence };
    });
    cache.set(map, { rx, ry, zones });
    return zones;
}

// Texture rows run downwards from the north side of the map.
// Reveal controls opacity. Value controls tint only, so switching from the cool
// mist to rose mist never opens a hole or changes the visibility of the routes.
export function mistPixels(zones: readonly TerraceZone[], hidden: ReadonlySet<string>) {
    const { columns, rows } = zones[0];
    const rgba = new Uint8Array(columns * rows * 4);
    if (!hidden.size) return rgba;
    const covered = zones.map((z) => hidden.has(z.id));
    for (let i = 0; i < columns * rows; i++) {
        let known = 0,
            high = 0,
            ordinary = 0;
        for (let k = 0; k < zones.length; k++) {
            const zone = zones[k],
                value = zone.influence[i];
            if (!covered[k]) known = Math.max(known, value);
            else if (zone.danger === 'high') high = Math.max(high, value);
            else ordinary = Math.max(ordinary, value);
        }
        const unknown = Math.max(high, ordinary);
        if (!unknown) continue;
        const u = i % columns,
            v = Math.floor(i / columns);
        const a = Math.sin(u * 0.17 + v * 0.33 + Math.cos(u * 0.35) * 1.6);
        const b = Math.cos(u * 0.061 - v * 0.14 + Math.sin(v * 0.13));
        const vapor = 0.11 * a + 0.13 * b;
        const density = smooth((unknown / (known + unknown) - 0.2 + vapor * 0.25) / 0.6);
        if (!density) continue;
        const red = smooth((high / (high + ordinary) - 0.1 + vapor * 0.21) / 0.8);
        const light = 0.2 + vapor + 0.08 * (1 - density);
        const offset = i * 4;
        for (let c = 0; c < 3; c++) {
            const cool = recipe.shadow[c] + (recipe.light[c] - recipe.shadow[c]) * light;
            const rose =
                recipe.roseShadow[c] + (recipe.roseLight[c] - recipe.roseShadow[c]) * light;
            rgba[offset + c] = cool + (rose - cool) * red;
        }
        rgba[offset + 3] = density * (recipe.opacity + vapor * 36);
    }
    return rgba;
}

/** A gate clears only the pixels whose coverage actually changed. The front
 * starts at the lock and follows the same texture coordinates as mistPixels. */
export function mistFront(from: Uint8Array, to: Uint8Array, columns: number, x: number, y: number) {
    const changed: number[] = [], arrival: number[] = [];
    let radius = 1;
    for (let i = 0; i < to.length; i += 4) {
        if (!(from[i + 3] || to[i + 3]) ||
            (from[i + 3] === to[i + 3] && from[i] === to[i] && from[i+1] === to[i+1] && from[i+2] === to[i+2])) continue;
        const u = (i / 4) % columns, v = Math.floor(i / 4 / columns);
        const d = Math.hypot(u - x, v - y) * (1 + .04 * Math.sin(u * .21 + v * .27));
        changed.push(i);
        arrival.push(d);
        radius = Math.max(radius, d);
    }
    const pixels = from.slice();
    return (time: number) => {
        if (time <= 0) return from;
        if (time >= 1) return to;
        for (let k = 0; k < changed.length; k++) {
            const i = changed[k];
            const t = smooth((time - .61 * arrival[k] / radius) / .39);
            // Preserve the hue all the way to transparent.
            const start = to[i + 3] ? 0 : 3;
            for (let j = i + start; j < i + 4; j++)
                pixels[j] = Math.round(from[j] + t * (to[j] - from[j]));
        }
        return pixels;
    };
}

export function terraceLegendLayout(width: number, height: number, compact: boolean) {
    const landscape = compact && width > height;
    const columns = landscape ? 3 : 2;
    const w = landscape ? 1176 : 500, h = landscape ? 582 : 618;
    const scale = Math.min(1, (width - 30) / w, (height - 174) / h);
    const centered = landscape || width < height;
    return {
        columns, w, h, scale,
        x: centered ? 0 : (width - w * scale) / 2 - 28,
        y: 0,
        font: landscape ? 30 : 19,
        side: landscape ? 38 : 26,
        row: landscape ? 58 : 40,
    };
}
