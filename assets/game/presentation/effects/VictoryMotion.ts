import type motion from '../../../config/presentation/motion.json';
export type VictorySettings = typeof motion.victory;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
export const easeOut = (n: number) => 1 - (1 - clamp(n)) ** 3;
export function fade(n: number): number {
    const t = clamp(n);
    return t * t * (3 - 2 * t);
}

/** Shared by the native list and its workshop preview. Positions use the list centre as origin. */
export const lootRow = {
    width: 384,
    height: 58,
    lineWidth: 420,
    icon: 32,
    iconX: -150,
    nameX: -116,
    detailX: 136,
    arrowX: 162,
};

export function lootLayout(count: number, s: VictorySettings) {
    const half = (count * s.listGap) / 2;
    return {
        rows: Array.from({ length: count }, (_, i) => half - (i + 0.5) * s.listGap),
        rules: Array.from({ length: count + 1 }, (_, i) => ({
            y: half - i * s.listGap,
            alpha: i === 0 || i === count ? 148 : 85,
        })),
        proceedY: -half - (count === 1 ? 54 : 52),
    };
}

export function lootPose(age: number, s: VictorySettings) {
    const remaining = 1 - easeOut(age / s.listIntro);
    return { titleY: 115 - 16 * remaining, listY: -9 - 12 * remaining, opacity: fade(age / 0.26) };
}

export function lootFocus(value: number, focused: boolean, dt: number, s: VictorySettings) {
    const target = Number(focused);
    const next = target + (value - target) * Math.exp(-s.listResponse * dt);
    const mix = Math.abs(next - target) < 0.0001 ? target : next;
    return { mix, iconScale: 1 + (s.listIconZoom - 1) * mix, arrowX: lootRow.arrowX + 4 * mix };
}

export function victoryLayout(w: number, h: number, count: number, s: VictorySettings) {
    const compact = w / h < 1.08;
    const spacing = compact ? 309 : Math.min(s.spacing, (w - 72) / 3);
    const scale = compact ? (count === 1 ? 1.2 : 0.87) : s.scale * (count === 1 ? 1.045 : 1);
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
    selected: number,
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
    const y = compact && count === 3 ? (index === 2 ? -203 : 190) : s.center;
    const scale =
        layout.scale * (1 + Math.max((s.selectedZoom - 1) * selected, (s.zoom - 1) * hover));
    return {
        x,
        y: y - s.rise * (1 - easeOut(t)) + Math.max(selected * s.selectedLift, hover * s.lift),
        scale,
        opacity: fade(t * 3.1) * (1 - dim),
    };
}

export function advanceHighlight(value: number, target: number, dt: number, s: VictorySettings) {
    const next = target + (value - target) * Math.exp(-dt * s.response);
    return Math.abs(next - target) < 0.0001 ? target : next;
}
