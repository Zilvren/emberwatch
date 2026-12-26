import { Color, Graphics } from 'cc';
import layout from '../../../config/presentation/battle-breeze.json';

export type WindSpec = (typeof layout.scenes)[keyof typeof layout.scenes];
type Blade = { length: number; width: number; offset: number; angle: number };
type Clump = { x: number; h: number; phase: number; strokes: Blade[]; lit: boolean };
type Mote = { x: number; y: number; d: number; period: number; phase: number };

/** Rooted blades, glints and falling leaves in the original painting's coordinates. */
export class WindDetails {
    private readonly color = new Color();
    private readonly dust: Mote[];
    private readonly beds: Clump[] = [];
    private last = -1;
    constructor(
        private readonly ink: Graphics,
        private readonly spec: WindSpec
    ) {
        // Keep the reviewed, deterministic placement. Varying the active mote
        // count never changes the grass or consumes a gameplay random number.
        let seed = 701;
        const r = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
        // Reserve the original 48 groups of five samples for dust, then resume the
        // grass stream there even if the number of visible motes is increased.
        this.dust = Array.from({ length: this.spec.motes }, () => ({
            x: 370 + r() * 850,
            y: 248 + r() * 421,
            d: 0.45 + r() * 0.66,
            period: 4 + r() * 5,
            phase: r() * 6.283,
        }));

        seed = 701;
        for (let i = 0; i < 48 * 5; ++i) r();
        for (const [lo, hi, y, dy, size, n] of this.spec.beds) {
            for (let i = 0; i < n; i++) {
                const x = lo + (hi - lo) * r();
                const h = y + dy * (r() * 2 - 1) - 0.066 * (x - (lo + hi) * 0.5);
                const strokes: Blade[] = [];
                for (let j = 0; j < 4; j++) {
                    const length = (0.58 + r() * 0.72) * size;
                    strokes.push({
                        offset: r() * size * 0.84,
                        length,
                        width: 0.57 + length * 0.063,
                        angle: 0.36 + r() * 0.82,
                    });
                }
                this.beds.push({ x, h, phase: r() * 2.0, strokes, lit: r() > 0.54 });
            }
        }
    }
    private drawColor(r: number, g: number, b: number, a: number) {
        this.color.set(r, g, b, Math.max(0, Math.min(255, Math.round(a))));
        this.ink.fillColor = this.color;
    }
    private point(x: number, y: number, r: number, alpha: number, bright: boolean) {
        if (alpha < 0.04) return;
        const g = this.ink;
        const green = bright ? 219 : 227,
            blue = bright ? 169 : 255,
            red = bright ? 239 : 163;
        this.drawColor(red, green, blue, alpha * 23);
        g.circle(x, y, r * 3.55);
        g.fill();
        this.drawColor(red, green, blue, alpha * 81);
        g.circle(x, y, r * 1.58);
        g.fill();
        this.drawColor(red, green, blue, alpha * 212);
        g.circle(x, y, r * 0.8);
        g.fill();
    }
    private sparks(t: number, p: WindSpec) {
        p.stars.forEach(([x, y], i) => {
            const blink = 0.5 + 0.5 * Math.sin(t * (1.29 + i * 0.127) + i * 2.87);
            this.point(x, y, 1.25 + 0.22 * (i % 3), blink ** 4 * 0.86, false);
        });
        for (let i = 0; i < p.motes; i++) {
            const m = this.dust[i];
            const age = (t / m.period + m.phase) % 1;
            const x = m.x + (age - 0.5) * (67 + p.gust * 71) + 13 * Math.sin(t * 0.92 + m.phase);
            const y = m.y - age * (18 + 36 * m.d) + 11 * Math.cos(t * 1.17 + m.phase);
            const inLight = Math.max(0, 1 - Math.abs(x - y * 0.79 - 384) / 450);
            const opacity =
                Math.sin(age * Math.PI) ** 2 *
                (0.4 + 0.68 * inLight) *
                (0.75 + 0.23 * Math.sin(t * 2.76 + i));
            this.point(x, y, m.d * 1.95, opacity, y > 444);
        }
    }
    // A clump waves together. Individual blades have a fixed root and bend
    // about a second joint. Their length stays constant as the angle changes.
    private meadow(t: number, p: WindSpec, front: number, gust: number) {
        const g = this.ink;
        for (const bed of this.beds) {
            const { x, h, phase, strokes, lit } = bed;
            const push = Math.max(0, 1 - Math.abs(x / layout.width - front) * 3);
            const breeze = Math.sin(t * 2.55 - x * 0.016 - h * 0.014 + phase * 0.37);
            const bend =
                p.grass * (0.21 * breeze + 0.097 * Math.sin(t * 4.2 + phase - x * 0.019)) +
                0.47 * push * gust;
            const foreground = h > 685;
            const brightness = lit ? 0.77 + 0.15 * breeze + 0.21 * gust * push : 0.82;
            const alpha = (foreground ? 155 : 91) * brightness * p.bladeOpacity;
            if (lit) {
                if (foreground) this.drawColor(77, 114, 100, alpha);
                else this.drawColor(178, 194, 128, alpha);
            } else this.drawColor(9, 45, 61, alpha);
            for (const s of strokes) {
                const root = x + s.offset,
                    L = s.length;
                const m = s.angle + bend * 0.58,
                    end = s.angle + 0.23 + bend;
                const mx = root + L * 0.49 * Math.sin(m),
                    my = h - L * 0.49 * Math.cos(m);
                const ex = mx + L * 0.51 * Math.sin(end),
                    ey = my - L * 0.51 * Math.cos(end);
                const w = s.width;
                g.moveTo(root, h);
                g.lineTo(mx - w * 0.6, my - w * 0.6);
                g.lineTo(ex, ey);
                g.lineTo(mx + w * 0.56, my + w * 0.48);
                g.lineTo(root + w * 0.45, h);
                g.close();
            }
            g.fill();
        }
    }
    // Two folded planes meet along the midrib. Changing the projected face
    // and back widths gives each loose leaf its own rolling motion.
    private leaf(x: number, y: number, length: number, pitch: number, roll: number, alpha: number) {
        const g = this.ink;
        const ax = Math.cos(pitch) * length * 0.5,
            ay = Math.sin(pitch) * length * 0.5;
        const width = 0.42 * Math.cos(roll),
            curl = 0.12 * Math.sin(roll);
        for (const side of [-1, 1]) {
            const sideWidth = side * width + curl;
            const facing = Math.cos(roll + side * 0.75);
            if (facing > 0.42) this.drawColor(166, 185, 117, alpha * 226);
            else if (facing > -0.24) this.drawColor(94, 149, 116, alpha * 240);
            else this.drawColor(27, 79, 83, alpha * 240);
            g.moveTo(x - ax, y - ay);
            g.lineTo(x - ax * 0.26 - ay * sideWidth, y - ay * 0.26 + ax * sideWidth);
            g.lineTo(x + ax * 0.43 - ay * sideWidth * 0.82, y + ay * 0.43 + ax * sideWidth * 0.82);
            g.lineTo(x + ax, y + ay);
            g.lineTo(x - ay * curl, y + ax * curl);
            g.close();
            g.fill();
        }
    }
    private falling(t: number, p: WindSpec) {
        for (let i = 0; i < p.fall.length; i++) {
            const [sx, sy, span, drift, size, release, period] = p.fall[i];
            const age = t - release;
            if (age < 0) continue;
            const d = age % period;
            if (d > span) continue;
            const u = d / span;
            const phi = d * (2.79 + i * 0.154) + i * 3.7 + Math.floor(age / period) * 0.83;
            const flutter = 0.42 + 0.58 * Math.sin(u * Math.PI);
            const x = sx + drift * u + flutter * 31 * Math.sin(phi) + p.gust * 36 * u;
            const y =
                sy +
                (593 - sy) * (u - 0.057 * (1 - Math.exp(-u * 16))) +
                flutter * 9 * Math.sin(phi * 2);
            const alpha = Math.min(1, u * 10, (1 - u) * 8);
            this.leaf(
                x,
                y,
                size,
                0.54 + 0.91 * Math.cos(phi) + 0.35 * Math.cos(phi * 1.96),
                phi * 1.25,
                alpha
            );
        }
    }

    draw(t: number, front: number, gust: number) {
        // Rebuild this small mesh at most 40 times/second. Uniforms and
        // branch transforms still follow the engine's presentation clock.
        if (t - this.last < 1 / 40) return;
        this.last = t;
        this.ink.clear();
        this.sparks(t, this.spec);
        this.meadow(t, this.spec, front, gust);
        this.falling(t, this.spec);
    }
}
