import type motion from '../../../config/presentation/motion.json';
export type VictorySettings = typeof motion.victory;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
export const easeOut = (n: number) => 1 - (1 - clamp(n)) ** 3;
export function fade(n: number): number {
    const t = clamp(n);
    return t * t * (3 - 2 * t);
}

/** Shared by the native list and its workshop preview. Positions use the list centre as origin. */
export const lootRow = { width: 508, height: 82, nameX: -118 };
export const board = { width: 560, height: 716, nextWidth: 214, nextHeight: 64, pad: 40 };
export const skipButton = { width: 176, height: 54 };

export function lootLayout(count: number, s: VictorySettings) {
    return {
        rows: Array.from({ length: count }, (_, i) => 196 - i * (s.listGap + 34)),
    };
}

export function boardLayout(w: number, h: number) {
    const margin = Math.min(w * .04, h * .047);
    const next = Math.min(h / 941, w / 420);
    const x = w / 2 - margin - board.nextWidth * next / 2;
    const y = margin + board.nextHeight * next / 2 - h / 2;
    const fit = Math.min(h / 941, w * .91 / board.width);
    const below = x - board.nextWidth * next / 2 < board.width * fit / 2 + 12;
    const scale = below ? Math.min(fit, (-2 * y - board.nextHeight * next - 24) / board.height) : fit;
    return { scale, next, x, y };
}

export function lootPose(age: number, s: VictorySettings) {
    return { opacity: fade((age - 0.035) / s.listIntro), shade: .27 * fade(age / .21) };
}

export function lootFocus(value: number, focused: boolean, dt: number, s: VictorySettings) {
    const target = Number(focused);
    const next = target + (value - target) * Math.exp(-s.listResponse * dt);
    const mix = Math.abs(next - target) < 0.0001 ? target : next;
    return { mix, iconScale: 1 + (s.listIconZoom - 1) * mix };
}

export function victoryLayout(w: number, h: number, count: number, s: VictorySettings) {
    const compact = w / h < 1.08;
    const fit = Math.min(1, w / (compact ? 730 : 1424));
    const spacing = (compact ? 344 : s.spacing) * fit;
    const scale = (compact ? (count === 1 ? 1.2 : 0.87) : s.scale * (count === 1 ? 1.045 : 1)) * fit;
    const navY = h / 2 - 37;
    const top = compact ? h / 2 - 124 : s.titleY;
    const foot = compact ? -h / 2 + 100 : -303;
    return { compact, spacing, scale, navY, top, foot };
}

export function cardPose(
    index: number,
    count: number,
    layout: ReturnType<typeof victoryLayout>,
    age: number,
    first: boolean,
    hover: number,
    dim: number,
    s: VictorySettings
) {
    const t = (age - (first ? s.delay : 0) - index * s.stagger) / (first ? s.intro : s.next);
    const { spacing, compact } = layout;
    const x =
        compact && count === 3
            ? index === 2
                ? 0
                : (index - 0.5) * spacing
            : (index - (count - 1) / 2) * spacing;
    const y = compact && count === 3 ? (index === 2 ? -228 : 215) : s.center;
    const scale = layout.scale * (1 + (s.zoom - 1) * hover);
    return {
        x,
        y: y - s.rise * (1 - easeOut(t)) + hover * s.lift,
        scale,
        opacity: fade(t * 3.1) * (1 - dim),
    };
}

export function advanceHighlight(value: number, target: number, dt: number, s: VictorySettings) {
    const next = target + (value - target) * Math.exp(-dt * s.response);
    return Math.abs(next - target) < 0.0001 ? target : next;
}
