import layout from '../../../config/presentation/battle-breeze.json';

type WindSpec = (typeof layout.scenes)[keyof typeof layout.scenes];

/** The atlas stores the original position of each head, not its pivot.
 * Root the invisible stems below it, leaning with the painted slope. */
export function bloomRig(samples: { width: number; height: number; clusters: number[][] }) {
    const kx = layout.width / samples.width;
    const ky = layout.height / samples.height;
    const cuts: number[][] = [];
    const branches = samples.clusters.map(([u, v, w, h, left, top], tile) => {
        const x = left + w / 2, y = top + h / 2;
        const depth = Math.max(0, Math.min(1, (y - 500) / 870));
        const stem = 30 + depth * 58;
        const ox = w / 2 - stem * 0.22, oy = h / 2 + stem;
        cuts.push([u, v, w, h, ox, oy]);
        // Neighbours catch the same wave with a little variation per cluster.
        const phase = -0.0048 * x + 0.006 * y + 0.6 * Math.sin(0.013 * x + 0.022 * y)
            + 0.34 * Math.sin(x * 0.75 + y * 1.25);
        const response = -(2.5 + depth * 2.65) * (0.91 + 0.1 * Math.cos(x * 0.17 + y * 0.41));
        return {
            tile, label: 'Bloom' + tile, x: (left + ox) * kx, y: (top + oy) * ky,
            span: w * kx, angle: 0, phase, response, opacity: 1,
        };
    });
    return { cuts, branches };
}

/** The forest on the map and the battle sprites share a clock model.
 * Positive swing lifts an outward branch. The caller mirrors left boughs. */
export class BranchWind {
    time = 0;
    front = 0;
    gust = 0;

    constructor(private readonly spec: WindSpec) {}

    sample(elapsed: number): void {
        const p = this.spec;
        this.time = elapsed * p.windSpeed;
        const age = (this.time + 0.35) % p.gustPeriod;
        this.front = (age - 1.1) / p.gustTravel;
        this.gust = p.gust * Math.sin(Math.min(1, age / p.gustDuration) * Math.PI) ** 2;
    }

    swing(x: number, span: number, phase: number): number {
        const u = this.time - x * 0.0011;
        const push = Math.max(0, 1 - Math.abs((x + span * 0.68) / layout.width - this.front) * 2.73);
        const drift = Math.sin(u * 1.51 + phase) + 0.39 * Math.sin(u * 3.12 + phase * 1.27);
        return (0.74 * drift + 1.15 * push * this.gust) * this.spec.sway;
    }

    angle(b: WindSpec['branches'][number]): number {
        return -b.angle + this.swing(b.x, b.span, b.phase) * Math.sign(b.span) * b.response;
    }
}
