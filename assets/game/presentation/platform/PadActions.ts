export type Direction = 'left' | 'right' | 'up' | 'down';
export type PadAction =
    Direction | 'confirm' | 'back' | 'inspect' | 'turn' | 'previous' | 'next' | 'menu';
export interface PadSample {
    buttons: number;
    x: number;
    y: number;
    panX: number;
    panY: number;
}

// Standard layout, by physical position. The vertical axes here point up in UI space.
export const padBindings = {
    confirm: 0,
    back: 1,
    inspect: 2,
    turn: 3,
    previous: 4,
    next: 5,
    menu: 9,
    up: 12,
    down: 13,
    left: 14,
    right: 15,
} as const;
const edges = ['back', 'menu', 'previous', 'next', 'inspect', 'turn', 'confirm'] as const;
export const pressed = (buttons: number, key: PadAction): boolean =>
    !!(buttons & (1 << padBindings[key]));

export function webSample(pad: Pick<Gamepad, 'buttons' | 'axes'>): PadSample {
    let buttons = 0;
    for (let i = 0; i < 16; i++) if (pad.buttons[i]?.pressed) buttons |= 1 << i;
    const [x = 0, y = 0, panX = 0, panY = 0] = pad.axes;
    return { buttons, x, y: -y, panX, panY: -panY };
}

function direction(sample: PadSample, held?: Direction): Direction | undefined {
    const { buttons, x, y } = sample;
    for (const dir of ['left', 'right', 'up', 'down'] as const)
        if (pressed(buttons, dir)) return dir;
    if (Math.hypot(x, y) < (held ? 0.34 : 0.56)) return;
    const horizontal = held === 'left' || held === 'right';
    const bias = !held ? 0 : horizontal ? 0.12 : -0.12;
    return Math.abs(x) + bias >= Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down';
}

export function panVector(x: number, y: number) {
    const length = Math.hypot(x, y);
    if (length <= 0.25) return null;
    const scale = Math.pow((Math.min(length, 1) - 0.25) / 0.75, 1.5) / length;
    return { x: x * scale, y: y * scale };
}

/** One edge per frame. Only navigation repeats, never a purchase, play or confirmation. */
export class PadEdges {
    private buttons = 0;
    private held?: Direction;
    private repeat = 0;
    private armed = false;

    read(sample: PadSample, dt: number, enabled: boolean): PadAction | undefined {
        const down = sample.buttons & ~this.buttons;
        this.buttons = sample.buttons;
        const dir = direction(sample, this.held);
        if (!enabled || !this.armed) {
            this.held = undefined;
            this.armed = !sample.buttons && !dir;
            return;
        }
        const edge = edges.find((key) => pressed(down, key));
        if (!dir || this.held !== dir) {
            this.held = dir;
            this.repeat = 0.36;
            return edge ?? dir;
        }
        this.repeat -= Math.min(dt, 0.1);
        if (edge || this.repeat > 0) return edge;
        this.repeat = 0.115;
        return dir;
    }
}

export interface NavPoint {
    x: number;
    y: number;
}
export function spatialIndex(points: NavPoint[], current: number, dir: Direction): number {
    const origin = points[current];
    if (!origin) return 0;
    const horizontal = dir === 'left' || dir === 'right';
    const sign = dir === 'left' || dir === 'down' ? -1 : 1;
    let best = current,
        score = Infinity;
    points.forEach((point, index) => {
        const dx = point.x - origin.x,
            dy = point.y - origin.y;
        const forward = sign * (horizontal ? dx : dy);
        if (forward <= 2) return;
        const cross = Math.abs(horizontal ? dy : dx);
        const cost = forward + cross * 2 + (cross * cross) / forward;
        if (cost < score) {
            best = index;
            score = cost;
        }
    });
    return best;
}
