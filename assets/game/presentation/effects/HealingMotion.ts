import type motion from '../../../config/presentation/motion.json';

export type HealingSettings = typeof motion.healing;
export type HealTone = 'healCoral' | 'healWarm' | 'healSheen' | 'healShade' | 'healEdge';
export type HealVertex = readonly [number, number];
export interface HealingFrame {
    range: number;
    height: number;
    digit: number;
    lift: number;
    layers: { tone: HealTone; alpha: number; points: HealVertex[] }[];
}

function smooth(t: number) {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
}
function pulse(x: number, from: number, peak: number, to: number) {
    return x < peak ? smooth((x - from) / (peak - from)) : 1 - smooth((x - peak) / (to - peak));
}
function rangeAt(from: number, to: number, age: number, c: HealingSettings) {
    return age >= c.arrival ? to : from + (to - from) * smooth(age / c.arrival);
}

/** HUD art in local C2 units, shared with the workshop. The number always shows settled HP. */
export function healingFrame(
    from: number,
    to: number,
    width: number,
    age: number,
    c: HealingSettings
): HealingFrame | undefined {
    if (age < 0 || age >= c.duration || from >= to || width <= 0) return;
    const range = rangeAt(from, to, age, c);
    const phase = age / c.duration;
    // C contributes only the gentle vertical expansion and return. Horizontal motion is A's.
    const swell = pulse(phase, 0, 0.24, 0.554) - 0.16 * pulse(phase, 0.41, 0.59, 0.85);
    const pop = pulse(phase, 0.021, 0.248, 0.78);
    const frame: HealingFrame = {
        range,
        height: 1 + swell * c.pulse,
        digit: 1 + pop * c.numberPop,
        lift: pop * c.numberPop * 7.83,
        layers: [],
    };
    const start = (from - 0.5) * width,
        end = (range - 0.5) * width,
        length = end - start;
    if (length < 0.03) return frame;
    const shade = pulse(phase, 0, 0.157, 1),
        rim = pulse(phase, 0.014, 0.24, 0.779);
    function strip(tone: HealTone, alpha: number, y: number, h: number, w = length) {
        if (alpha < 0.003) return;
        const x = Math.max(start, end - w);
        frame.layers.push({
            tone,
            alpha,
            points: [
                [x, y],
                [end, y],
                [end, y + h],
                [x, y + h],
            ],
        });
    }
    strip('healCoral', shade * 0.98, -2.75, 5.5);
    strip('healWarm', shade * 0.45, -1.72, 3.44);
    strip('healSheen', shade * 0.95, 1.11, 1.39);
    strip('healShade', shade * 0.94, -2.7, 0.92);
    if (rim > 0.003) {
        for (let i = 1; i <= 5; i++)
            strip('healEdge', (1 - i * 0.144) * 0.24 * rim, -2.44, 4.88, 2 + i * 1.2);
        const edge = Math.min(length, c.edgeWidth);
        strip('healEdge', rim, -2.97, 5.94, edge);
        const h =
            3 +
            3 *
                pulse(
                    age,
                    c.arrival * 0.37,
                    c.arrival,
                    c.arrival + (c.duration - c.arrival) * 0.425
                );
        const x = end - edge * 0.46;
        frame.layers.push({
            tone: 'healEdge',
            alpha: rim,
            points: [
                [Math.max(start, end - edge - 0.3), 0],
                [x, h],
                [end, 0],
                [x, -h],
            ],
        });
    }
    return frame;
}

/** An uninterrupted gain starts at the visible edge. A loss or restored state snaps immediately. */
export class HealingTrack {
    private from = 0;
    private hp = 0;
    private max = 0;
    private age = Infinity;
    constructor(private readonly settings: HealingSettings) {}
    get active() {
        return this.age < this.settings.duration;
    }
    get target() {
        return this.max > 0 ? this.hp / this.max : 0;
    }
    update(hp: number, max: number, instant = false) {
        const current = Math.max(0, Math.min(hp, max));
        if (instant || max !== this.max || current < this.hp || this.hp === 0) this.age = Infinity;
        else if (current > this.hp) {
            this.from = rangeAt(this.from, this.target, this.age, this.settings);
            this.age = 0;
        }
        this.hp = current;
        this.max = max;
    }
    step(dt: number, width: number) {
        if (!this.active) return;
        this.age += dt;
        return healingFrame(this.from, this.target, width, this.age, this.settings);
    }
    reset() {
        this.age = Infinity;
        this.max = this.hp = 0;
    }
}
