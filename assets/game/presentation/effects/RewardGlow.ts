import { clipIndex, rewardClips, type LightGrade } from './RewardArt';
import { bell, ease, LightBrush, mix } from './LightBrush';
import { goldTrails } from './GoldTrails';
import { scarletVeil } from './ScarletVeil';

function moonTide({ width, height, pixels }: LightBrush) {
    // Only tabulate the right bevel. The left sweep uses this same frame rotated 180 degrees.
    const edge: { i: number; s: number; d: number; mask: number; silver: number; blue: number }[] = [];
    for (let row = 0; row < height / 2 + 160; row++) {
        const y = height / 2 - row - .5;
        for (let col = width / 2 + 62; col < width; col++) {
            const x = col - width / 2 + .5;
            const bevel = Math.hypot(Math.max(0, x - 102), Math.max(0, y - 160)) - 10;
            if (bevel <= -2 || bevel >= 30) continue;
            const s = y <= 160 ? y : x >= 102 ? 160 + 10 * Math.atan2(y - 160, x - 102)
                : 160 + 5 * Math.PI + 102 - x;
            const d = Math.max(0, bevel);
            const mask = ease(-2, -.3, bevel) * ease(62, 88, x) * ease(-160, -134, y) * ease(30, 20, d);
            edge.push({ i: (row * width + col) * 4, s, d, mask, silver: Math.exp(-d / 2.65), blue: Math.exp(-d / 8.2) });
        }
    }
    return (t: number) => {
        const u = (t % 3) / 2.81;
        const alpha = .86 + .14 * Math.cos((t - 1.17) * Math.PI * 2 / 3);
        if (u >= 1) return alpha;
        const pos = mix(-123, 194, mix(u, ease(0, 1, u), .52));
        const strength = ease(0, .14, u) * ease(1, .87, u);
        for (const { i, s, d, mask, silver, blue } of edge) {
            const z = s - pos;
            if (Math.abs(z + 9) > 160) continue;
            const crest = bell(z / 43);
            const ridge = bell((d - 4.4 * crest) / (1.55 + 1.6 * crest)) * crest;
            const ice = silver * bell(z / 25) + .77 * ridge;
            const water = Math.sqrt(blue) * bell((z + 9) / 63);
            pixels[i] = 36 + 50 * blue + 148 * ice;
            pixels[i + 1] = 152 + 62 * blue + 71 * ice;
            pixels[i + 2] = 255;
            pixels[i + 3] = 255 * mask * strength * Math.min(1, .88 * ice + .96 * water);
        }
        return alpha;
    };
}

/** One clock and one detail buffer per visible quality, independent of card count and foil tilt. */
export class RewardGlow {
    readonly brush: LightBrush;
    private readonly draw: (seconds: number) => number;
    private readonly grade: LightGrade;
    index = -1;
    alpha = 255;

    constructor(grade: LightGrade) {
        this.grade = grade;
        const clip = rewardClips[grade];
        this.brush = new LightBrush(clip.width * clip.density, clip.detailHeight * clip.density);
        this.draw = (grade === 'rare' ? moonTide : grade === 'scarce' ? goldTrails : scarletVeil)(this.brush);
    }
    sample(age: number) {
        const index = clipIndex(this.grade, age);
        if (this.index === index) return false;
        const { duration, frames, offset } = rewardClips[this.grade];
        this.brush.pixels.fill(0);
        this.alpha = Math.round(255 * this.draw(duration * index / frames + offset));
        this.index = index;
        return true;
    }
}
