import type motion from '../../../config/presentation/motion.json';

export type GuardSettings = typeof motion.guard;
export type GuardCue = 'gain' | 'stack' | 'absorb';
export type GuardColor = 'guardCool' | 'guardIvory' | 'guardLight' | 'guardSilver';
export type GuardShape = ReadonlyArray<readonly [number, number]>;
interface Plate {
    name: string;
    mask: GuardShape;
    seam: GuardShape;
    dx: number;
    dy: number;
    tilt: number;
    delay: number;
}

// Local coordinates on the existing 44 x 44 guard. The atlas supplies the fill on every plate.
export const guardPlates: readonly Plate[] = [
    {
        name: 'Left',
        dx: -1,
        dy: 0.53,
        tilt: 1,
        delay: 0,
        mask: [
            [0, 24],
            [-24, 24],
            [-24, -8],
            [-14, -2],
            [0, -8],
        ],
        seam: [
            [-14, -1.8],
            [0, -8],
            [-0.9, -6.6],
            [-12.6, -1.6],
        ],
    },
    {
        name: 'Right',
        dx: 1,
        dy: 0.53,
        tilt: -1,
        delay: 0.04,
        mask: [
            [0, 24],
            [24, 24],
            [24, -8],
            [14, -2],
            [0, -8],
        ],
        seam: [
            [0, -8],
            [14, -1.8],
            [12.6, -1.6],
            [0.9, -6.6],
        ],
    },
    {
        name: 'Keel',
        dx: 0,
        dy: -1.05,
        tilt: 0,
        delay: 0.14,
        mask: [
            [-24, -8],
            [-14, -2],
            [0, -8],
            [14, -2],
            [24, -8],
            [24, -24],
            [-24, -24],
        ],
        seam: [
            [-14, -2],
            [0, -8],
            [14, -2],
            [12.4, -3.6],
            [0, -9.3],
            [-12.4, -3.6],
        ],
    },
];
const left: GuardShape = [
    [0, 16],
    [-4.8, 13.5],
    [-10.1, 11.6],
    [-15, 11],
    [-14.3, 1],
    [-13.4, -3.2],
    [-11.2, -7],
    [-7.1, -11.3],
    [0, -16],
];
const face = left.concat(
    left
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [-x, y] as const)
);
const crest: GuardShape = [
    [0, 16],
    [-4.8, 13.5],
    [-10.1, 11.6],
    [-15, 11],
    [-14.8, 8.4],
    [-6, 10.1],
    [0, 12],
    [6, 10.1],
    [14.8, 8.4],
    [15, 11],
    [10.1, 11.6],
    [4.8, 13.5],
];
const ridge: GuardShape = [
    [0, 16],
    [-5, 13.3],
    [-14.8, 11],
    [-10, 10.8],
    [-5, 12],
    [0, 14.6],
    [6, 11.8],
    [14.7, 11],
    [8, 12.3],
];
const fold: GuardShape = [
    [0, 15.5],
    [-0.65, 10],
    [0, -15.8],
    [0.65, 10],
];
const joint: GuardShape = [
    [-13.1, -2.3],
    [0, -7.8],
    [13.1, -2.3],
    [11.4, -4.3],
    [0, -9.3],
    [-11.4, -4.3],
];
const clamp = (x: number) => Math.max(0, Math.min(1, x));
function smooth(x: number) {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
}
function peak(x: number, top: number, end: number) {
    return x < top ? smooth(x / top) : 1 - smooth((x - top) / (end - top));
}

/** Only a confirmed absorption can compress the guard. Expiry and ordinary renders cannot. */
export function guardCue(
    before: number | undefined,
    after: number,
    absorbed: number
): GuardCue | undefined {
    if (before === undefined || after <= 0) return;
    if (after > before) return before ? 'stack' : 'gain';
    if (absorbed > 0 && after < before) return 'absorb';
}

export interface GuardFrame {
    sx: number;
    sy: number;
    digit: number;
    pieces: { x: number; y: number; angle: number; edge: GuardColor }[];
    glints: { shape: GuardShape; tone: GuardColor; alpha: number }[];
}

function clasp(frame: GuardFrame, z: number, travel: number) {
    const slide = (1 - smooth(z)) * travel,
        alpha = peak(z, 0.58, 1.2);
    for (const side of [-1, 1]) {
        const move = (pts: GuardShape): GuardShape => pts.map(([x, y]) => [(x + slide) * side, y]);
        frame.glints.push(
            {
                shape: move([
                    [11, 11.5],
                    [15, 11],
                    [14, -2],
                    [11, -7.4],
                    [12, -1],
                ]),
                tone: 'guardCool',
                alpha: alpha * 0.88,
            },
            {
                shape: move([
                    [14.2, 11],
                    [15.6, 11.3],
                    [14.1, -2.7],
                    [11.2, -7.4],
                    [13.1, -1],
                ]),
                tone: 'guardLight',
                alpha,
            },
            {
                shape: move([
                    [8.4, 12.1],
                    [15, 11.3],
                    [14.8, 9],
                    [11, 9.6],
                ]),
                tone: 'guardSilver',
                alpha: alpha * 0.81,
            }
        );
    }
}

function lockFlash(frame: GuardFrame, lock: number) {
    const add = (shape: GuardShape, tone: GuardColor, alpha: number) =>
        frame.glints.push({ shape, tone, alpha: alpha * lock });
    add(face, 'guardSilver', 0.19);
    add(fold, 'guardLight', 0.95);
    add(joint, 'guardIvory', 0.91);
    add(crest, 'guardSilver', 0.69 * 0.85);
    add(ridge, 'guardLight', 0.69);
    const w = 7 * lock,
        y = -2.5;
    for (const x of [-12.4, 12.4]) {
        const diamond = (dx: number, dy: number): GuardShape => [
            [x - dx, y],
            [x, y + dy],
            [x + dx, y],
            [x, y - dy],
        ];
        add(diamond(w * 1.15, 1.7), 'guardCool', 0.2);
        add(diamond(w, 0.78), 'guardIvory', 1);
        add(diamond(0.6, w * 0.58), 'guardLight', 1);
    }
}

/** A single clock for the native HUD and the workshop. No game state or input changes. */
export function guardFrame(
    kind: GuardCue,
    time: number,
    amount: number,
    c: GuardSettings
): GuardFrame | undefined {
    if (time < 0 || time >= (kind === 'absorb' ? c.press : c.duration) || amount <= 0) return;
    const frame: GuardFrame = { sx: 1, sy: 1, digit: 1, pieces: [], glints: [] };
    const pop = amount > 9 ? Math.min(0.06, c.digitPop) : c.digitPop;
    if (kind === 'absorb') {
        const phase = time / c.press;
        const push = peak(phase, 0.23, 0.81),
            bounce = peak(phase - 0.35, 0.31, 0.63);
        frame.sx = 1 - c.compression * 0.525 * push + 0.034 * bounce;
        frame.sy = 1 - c.compression * push + 0.052 * bounce;
        frame.digit = 1 - 0.58 * pop * push;
        frame.glints.push(
            { shape: face, tone: 'guardSilver', alpha: push * 0.28 },
            { shape: crest, tone: 'guardSilver', alpha: push * 0.85 },
            { shape: ridge, tone: 'guardLight', alpha: push }
        );
        return frame;
    }
    const arrival = c.arrival * (kind === 'stack' ? 0.84 : 1),
        z = time / arrival;
    const settle = peak(z - 0.86, 0.25, 1.08);
    frame.sx = 1 + 0.043 * settle;
    frame.sy = 1 - 0.058 * settle + 0.039 * peak(z - 1.08, 0.42, 1.12);
    frame.digit = 1 + pop * peak(time - arrival * 0.54, arrival * 0.46, c.digitTime);
    if (kind === 'gain' && z < 1) {
        for (const plate of guardPlates) {
            const progress = clamp((z - plate.delay) / (1 - plate.delay));
            const gap = 1 - progress ** 1.45;
            frame.pieces.push({
                x: plate.dx * c.reach * gap,
                y: plate.dy * c.reach * gap,
                angle: plate.tilt * c.tilt * gap,
                edge: progress > 0.72 ? 'guardIvory' : 'guardSilver',
            });
        }
    }
    if (kind === 'stack' && z < 1.2) clasp(frame, z, c.clasp);
    const lock = peak(z - 0.76, 0.28, 1.27);
    if (lock > 0) lockFlash(frame, lock);
    return frame;
}
