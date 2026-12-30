import type motion from '../../../config/presentation/motion.json';

export type CutSettings = typeof motion.strike;
export type StrikePigment = 'strikeRim' | 'strikeEdge' | 'strikeIvory' | 'strikeCore';
export type CutPath = { x: number; y: number; angle: number };
export type DrawFacet = (
    color: StrikePigment,
    opacity: number,
    front: number,
    rear: number,
    radius: number
) => void;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (t: number) => {
    const v = clamp(t);
    return v * v * (3 - 2 * v);
};
const toRadians = Math.PI / 180;

const goldenAngle = Math.PI * (3 - Math.sqrt(5));

/** Keep the fully extended blade centered in a disk around the target's impact anchor.
 * Vary the radius as well as the bearing. Sampling never advances the gameplay RNG. */
export function cutPath(index: number, c: CutSettings): CutPath {
    // Avoid a predictable left-right alternation during repeated attacks.
    const up = Math.cos(index * Math.PI * Math.SQRT2) > 0;
    const base = up ? c.riseAngle : c.fallAngle;
    const offset = index < 2 ? 0 : Math.sin(index * goldenAngle) * c.angleRange;
    const reverse = Math.floor(index / 2) % 2 === 1;
    const minAngle = up ? Math.min(42, base) : 27;
    const angle = Math.max(minAngle, Math.min(76, base + offset));
    const bearing = Math.PI * 0.75 + index * goldenAngle;
    const r = c.centerRadius * Math.sqrt(1 - ((index * Math.SQRT2) % 1));
    let x = r * Math.cos(bearing);
    let y = r * Math.sin(bearing);
    // Keep shallow rising strokes on the side opposite the floating damage number.
    if (up && angle < 56 && x * Math.sin(angle * toRadians) > y * Math.cos(angle * toRadians)) {
        x = -x;
        y = -y;
    }
    return { x, y, angle: (up ? angle : -angle) + (reverse ? 180 : 0) };
}

// A reversal along the same line still looks like a repeat. Check the axis modulo 180°.
function separation(a: CutPath, b: CutPath | undefined, radius: number) {
    if (!b) return Infinity;
    const angle = Math.abs(Math.sin((a.angle - b.angle) * toRadians));
    return Math.min(angle / 0.19, Math.hypot(a.x - b.x, a.y - b.y) / (radius * 0.55));
}

export class StrikeSequence {
    private nextIndex = 0;
    private previous?: CutPath;
    private readonly targets = new Map<number, CutPath>();
    next(slot: number, c: CutSettings, transform?: (p: CutPath) => CutPath): CutPath {
        const sample = () => {
            const path = cutPath(this.nextIndex++, c);
            return transform ? transform(path) : path;
        };
        const prior = this.targets.get(slot);
        const score = (p: CutPath) =>
            Math.min(
                separation(p, this.previous, c.centerRadius),
                separation(p, prior, c.centerRadius)
            );
        let path = sample(),
            best = score(path);
        // Tight custom angle ranges can prevent full separation. Keep the best valid point.
        for (let n = 1; n < 24 && best < 1; n++) {
            const candidate = sample();
            const distance = score(candidate);
            if (distance > best) {
                path = candidate;
                best = distance;
            }
        }
        this.targets.set(slot, path);
        this.previous = path;
        return path;
    }
    leaveBattle() {
        this.targets.clear();
    }
}

export function strikeSize(width: number, height: number, c: CutSettings) {
    return Math.max(c.minSize, Math.min(c.maxSize, Math.sqrt(width * height)));
}

/** Compute the four collinear, double-pointed facets in local blade coordinates.
 * Rendering callbacks are shared by Cocos Graphics and the workshop SVG. */
export function drawStrike(t: number, size: number, c: CutSettings, draw: DrawFacet) {
    if (t < 0 || t >= c.life) return;
    const span = size * c.span;
    const trail = clamp((t - c.tailStart) / (c.life - c.tailStart));
    const end = smooth(t / c.reach);
    const fade = smooth(trail);
    const lead = (0.035 + 0.465 * (1 - (1 - clamp(t / c.reach)) ** 2)) * span;
    const tail = (-0.5 + 0.994 * (1 - (1 - trail) ** 1.65)) * span;
    const radius = ((c.width * size) / 400) * (1 - fade) * (0.53 + 0.47 * end);
    const alpha = 1 - smooth((trail - 0.37) / 0.63);
    if (lead - tail < 0.004 * span || radius < 0.015 || alpha < 0.009) return;
    draw('strikeRim', 0.38 * alpha, lead, tail, radius + 2.2 * (1 - fade));
    draw('strikeEdge', 0.85 * alpha, lead, tail, radius + 1 - fade);
    draw('strikeIvory', (1 - 0.33 * trail) * alpha, lead, tail, radius);
    const spark = clamp(t / c.glint);
    const center = tail + (lead - tail) * (0.3 + 0.63 * smooth(spark));
    const edge = Math.min(center - tail, lead - center);
    const light = alpha * (1 - smooth(spark * 0.96));
    if (edge * 2 >= 0.004 * span && light >= 0.009 && radius * 0.83 >= 0.015)
        draw('strikeCore', light, center + edge, center - edge, radius * 0.83);
}
