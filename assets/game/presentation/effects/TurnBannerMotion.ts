import type motion from '../../../config/presentation/motion.json';

export type TurnSide = 'enemy' | 'player';
type Settings = typeof motion.turnBanner;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
function smooth(t: number): number {
    const u = clamp(t);
    return u * u * (3 - 2 * u);
}

export function bannerDuration(side: TurnSide, s: Settings): number {
    return s[`${side}In`] + s[`${side}Hold`] + s[`${side}Out`];
}

/** Centered coordinates shared by the game and the content workshop. */
export function bannerFrame(side: TurnSide, age: number, letters: number, s: Settings) {
    const enter = s[`${side}In`];
    const reveal = easeOut(age / enter);
    const fade = smooth((age - enter - s[`${side}Hold`]) / s[`${side}Out`]);
    const pitch = s.fontSize + s.tracking - 5 * (1 - reveal) + 2 * fade;
    const run = easeOut(age / (enter + 0.09)) * (1 - 0.18 * fade);
    const half = ((letters - 1) * pitch) / 2;
    return {
        pitch,
        half,
        lift: side === 'player' ? 13 : 0,
        numberY: -28,
        top: s.top + (1 - reveal) * 4 - fade * 3,
        opacity: smooth(age / enter) * (1 - fade),
        inset: half + s.fontSize / 2 + s.gap,
        length: s.reach * run,
    };
}

interface Facet {
    core: boolean;
    alpha: number;
    points: [number, number][];
}

/** One tapered line with a narrow highlight and a lighter parallel stroke. */
export function bannerFacets(length: number): Facet[] {
    if (length <= 0) return [];
    return [
        {
            core: false,
            alpha: 0.9,
            points: [
                [0, 0],
                [length * 0.06, 1.05],
                [length * 0.94, 0.35],
                [length, 0],
                [length * 0.94, -0.35],
                [length * 0.06, -1.05],
            ],
        },
        {
            core: true,
            alpha: 0.93,
            points: [
                [0, 0],
                [length * 0.09, 0.84],
                [length * 0.76, 0],
                [length * 0.09, -0.24],
            ],
        },
        {
            core: false,
            alpha: 0.72,
            points: [
                [length * 0.07, -3.1],
                [length * 0.16, -2.65],
                [length * 0.6, -3.1],
                [length * 0.16, -3.5],
            ],
        },
    ];
}
