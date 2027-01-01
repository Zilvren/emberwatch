import layout from '../../../config/presentation/battle-breeze.json';

type WindSpec = (typeof layout.scenes)[keyof typeof layout.scenes];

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
}
