import type motion from '../../../config/presentation/motion.json';
type Settings = typeof motion.defeat;
export type DefeatSide = 'kept' | 'lost';

const clamp = (n: number) => Math.min(1, Math.max(0, n));
export function reveal(n: number) {
    const t = clamp(n);
    return t * t * (3 - 2 * t);
}

/** Only the main view is bounded. The detail grid always reads the full receipt. */
export function pileLayout(side: DefeatSide, count: number, both: boolean) {
    const sign = side === 'kept' ? -1 : 1;
    const stacked = count > 2;
    const faces = Math.min(count, stacked ? 4 : 2);
    return { side, x: both ? sign * 231 : 0, stacked, faces };
}

export function defeatCardPose(
    layout: ReturnType<typeof pileLayout>,
    index: number,
    t: number,
    focus: number,
    s: Settings
) {
    const lost = layout.side === 'lost';
    const offset = index - (layout.faces - 1) / 2;
    const delay = 0.44 + (lost ? 0.1 : 0) + index * s.stagger;
    const enter = 1 - (1 - clamp((t - delay) / 0.48)) ** 3;
    const drop = lost ? reveal((t - delay - 0.42) / 0.45) : 0;
    const stacked = layout.stacked;
    return {
        x:
            offset * (stacked ? s.stackOffset * (1.7 + focus * 0.45) : 173) +
            (1 - enter) * (lost ? -40 : 40),
        y:
            -25 +
            (1 - enter) * 38 -
            s.sink * drop -
            (stacked ? offset * s.stackOffset : 0) +
            focus * 8,
        angle: -(stacked ? 3.5 : lost ? 5 : 1.6) * offset * enter + (1 - enter) * (lost ? 6 : -6),
        scale: 0.54 * (0.91 + 0.09 * enter),
        alpha: reveal((t - delay) / 0.29),
        dim: drop * (1 - s.lostOpacity),
    };
}
