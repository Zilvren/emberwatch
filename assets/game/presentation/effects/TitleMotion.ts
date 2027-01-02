import type motion from '../../../config/presentation/motion.json';
import { dustMarks, dustSide, plateWidth, plateHeight } from './TitleDust';

type Settings = typeof motion.title;
export const DESK_WIDTH = 1440;
export const DESK_HEIGHT = 810;
export const dustSize = (dustSide * DESK_WIDTH) / plateWidth;

// The half pixel is the centre of the sampled texel, not its upper-left corner.
export const dustOrigins = dustMarks.map(({ x, y, beam }) => ({
    x: ((x + 0.5) * DESK_WIDTH) / plateWidth,
    y: ((y + 0.5) * DESK_HEIGHT) / plateHeight,
    wall: beam === 'wall',
}));

function light(x: number, y: number, radius: number, r: number, g: number, b: number) {
    return { x: x * DESK_WIDTH, y: y * DESK_HEIGHT, radius, r, g, b, alpha: 0 };
}

/** Illustration coordinates with top-left origin. Shared with the workshop preview. */
export class TitleMotion {
    readonly crystal = light(0.908, 0.773, 0.13 * DESK_WIDTH, 255, 194, 98);
    readonly moon = light(0.74, 0.22, 0.14 * DESK_WIDTH, 134, 184, 245);
    readonly lights = [this.crystal, this.moon];
    readonly night = [0, 0, 0, 0];
    readonly dust = dustOrigins.map(({ x, y, wall }) => ({
        x,
        y,
        alpha: 1,
        phase: x * 0.071 + y * 0.103,
        speed: 0.79 + 0.17 * Math.sin(x * 0.05 - y * 0.09),
        distance: (wall ? 0.49 : 0.42) * (0.88 + 0.12 * Math.sin(x + y)),
    }));
    readonly overscan: number;
    x = 0;
    y = 0;
    private targetX = 0;
    private targetY = 0;
    private elapsed = 0;

    constructor(private readonly settings: Settings) {
        // Allow for travel plus a pixel for bilinear sampling at either edge.
        this.overscan =
            1 +
            Math.max(
                settings.parallaxX ? (settings.parallaxX + 2) / DESK_WIDTH : 0,
                settings.parallaxY ? (settings.parallaxY + 2) / DESK_HEIGHT : 0
            );
        this.advance(0);
    }

    point(u = 0.5, v = 0.5) {
        this.targetX = (0.5 - Math.min(1, Math.max(0, u))) * this.settings.parallaxX;
        this.targetY = (0.5 - Math.min(1, Math.max(0, v))) * this.settings.parallaxY;
    }

    center() {
        this.point();
        this.x = this.y = 0;
    }

    advance(seconds: number) {
        const dt = Math.min(0.05, Math.max(0, seconds));
        const s = this.settings;
        const k = 1 - Math.exp(-s.follow * dt);
        this.x += (this.targetX - this.x) * k;
        this.y += (this.targetY - this.y) * k;
        this.elapsed += dt;
        this.crystal.alpha = s.crystalLight * (0.19 + 0.03 * Math.sin(this.elapsed * 1.2));
        this.moon.alpha = s.moonlight * (0.065 + 0.025 * Math.sin(this.elapsed * 0.7));
        this.night[0] = this.elapsed * s.mistSpeed;
        this.night[1] = s.mistSpeed > 0 ? s.mistStrength : 0;
        this.night[2] = this.elapsed * s.twinkleRate;
        this.night[3] = s.twinkleRate > 0 ? s.twinkleStrength : 0;

        const t = this.elapsed * s.drift;
        // Oscillate around the actual highlight, along the local light beam.
        // Nearby points share air currents. There is no emitter or respawn.
        for (let i = 0; i < this.dust.length; i++) {
            const origin = dustOrigins[i],
                p = this.dust[i];
            const travel = origin.wall ? s.wallTravel : s.sillTravel;
            const amplitude = (p.distance * travel * DESK_WIDTH) / plateWidth;
            const angle = t * p.speed + p.phase;
            const along = (Math.sin(angle) - Math.sin(p.phase)) * amplitude;
            const across = (Math.cos(angle) - Math.cos(p.phase)) * amplitude * 0.55;
            const dx = origin.wall ? 0.89 : 0.5,
                dy = origin.wall ? -0.456 : 0.866;
            p.x = origin.x + dx * along - dy * across;
            p.y = origin.y + dy * along + dx * across;
            p.alpha = travel
                ? 1 - 0.12 * Math.min(1, t) * (1 + Math.sin(p.phase + t * p.speed * 1.35))
                : 1;
        }
    }
}
