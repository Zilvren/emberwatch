import { bell, ease, gradient, LightBrush, sequence } from './LightBrush';
import { rewardClips } from './RewardArt';

const tau = Math.PI * 2;
const wrap = (t: number) => t - Math.floor(t);
const sides = [-1, 1];

// Tabulate both axes of the approved cubic. A horizontal ray can be much
// thinner than one pixel vertically, and vice versa.
function starProfile() {
    const width = new Float32Array(1025), height = new Float32Array(1025);
    let row = 0, col = Math.floor(.76 * 1024);
    for (let i = 0; i <= 1024; i++) {
        const t = i / 1024, u = 1 - t;
        const x = .76 * u ** 3 + 3 * .055 * u * u * t + 3 * .042 * u * t * t;
        const y = 3 * .035 * u * u * t + 3 * .1 * u * t * t + t ** 3;
        while (row <= y * 1024) width[row++] = x;
        while (col >= x * 1024) height[col--] = y;
    }
    return { width, height };
}

function highlights(brush: LightBrush) {
    const gold = gradient([[0, 'ffffed'], [.11, 'fff5be'], [.2, 'ffab65b0'],
        [.39, 'ff54284f'], [.68, 'ff222317'], [1, 'f91d1e00']], true);
    const profile = starProfile();
    const c = Math.cos(.18), s = Math.sin(.18);
    return (x: number, y: number, r: number, alpha: number, glint = 0, side = 1) => {
        const a = alpha * ease(201, 182, Math.abs(x)) * ease(226, 209, Math.abs(y));
        if (a < .015) return;
        brush.stamp(gold, x, y, r, r, a);
        if (glint < .06) return;
        const radius = 2 * Math.min(16, r * (.68 + glint));
        const cx = brush.width / 2 + 2 * x, cy = brush.height / 2 - 2 * y;
        const top = Math.max(0, Math.floor(cy - radius)), bottom = Math.min(brush.height, cy + radius);
        const left = Math.max(0, Math.floor(cx - radius)), right = Math.min(brush.width, cx + radius);
        for (let row = top; row < bottom; row++) {
            const dy = cy - row - .5;
            for (let col = left; col < right; col++) {
                const dx = (col + .5 - cx) * side;
                const u = Math.abs(c * dx - s * dy), v = Math.abs(s * dx + c * dy);
                if (v > radius || u > .76 * radius) continue;
                const half = radius * (u > v ? profile.height[Math.round(1024 * u / radius)]
                    : profile.width[Math.round(1024 * v / radius)]);
                const cover = Math.min(1, 2 * half, half + .5 - Math.min(u, v));
                if (cover > 0) brush.add(4 * (row * brush.width + col), 255, 249, 216, cover * a * glint * 255);
            }
        }
    };
}

function stardust(spark: ReturnType<typeof highlights>) {
    const random = sequence(418);
    const grains = Array.from({ length: 238 }, (_, i) => {
        const side = i % 2 ? -1 : 1;
        const vertical = i >= 86;
        return {
            x: vertical ? side * (114 + 56 * random()) : 230 * random() - 115,
            y: vertical ? -198 + 335 * random() : (i < 44 ? 155 : -218) + random() * 24,
            dx: side * (3 + 15 * random()), dy: vertical ? 46 + 61 * random() : 29 + 21 * random(),
            r: 1.9 + 5.5 * random() ** 3, start: random(), speed: 2 + i % 3,
        };
    });
    return (phase: number) => {
        for (const g of grains) {
            const v = wrap(phase * g.speed + g.start);
            const a = Math.sin(Math.PI * v) * (.7 + .28 * Math.cos(tau * (v * 1.7 + g.start)));
            const x = g.x + g.dx * v + 4 * Math.sin(tau * (g.start + v * .75));
            spark(x, g.y + v * g.dy, g.r, a, g.r > 6.8 ? .72 * a : 0);
        }
        for (const side of sides) {
            const v = tau * (phase + side * .16);
            const x = 87 * Math.sin(v), y = side * 172;
            const shine = .5 + .5 * Math.sin(3 * v);
            spark(x, y, 10, .5 + .48 * shine, shine);
            for (let i = 1; i <= 13; i++)
                spark(87 * Math.sin(v - .024 * i), y, 5 - i / 5, .65 - i * .046);
        }
    };
}

function fold(y: number, angle: number, layer: number) {
    const h = (y + 165) / 382;
    const root = ease(-.11, .145, h);
    const low = ease(.4, .08, h), high = ease(.53, .94, h);
    const lift = .5 + .5 * Math.cos(angle - 4.4 * (h - .69));
    const curve = Math.sin(10.6 * h - angle + .5), curl = Math.sin(16 * h - angle + 2.2 * layer);
    const width = (37 + 23 * lift + 16 * curve + 8 * curl) * (.68 + .32 * root + .06 * low);
    const tip = 20 * ease(.83, 1, h) - 5 * high;
    const x = 97 + root * (30 + 21 * lift + 12 * curve + 5 * curl - layer * 9 + 6 * low) + tip;
    const fade = ease(-.09, .087, h) * ease(1, .75 + .11 * lift, h) * (1 + .035 * low - .07 * high);
    return { x, width, alpha: fade * (.32 + .6 * lift) * (layer ? .74 : 1) };
}

export function scarletVeil(brush: LightBrush) {
    const spark = highlights(brush), dust = stardust(spark);
    const ruby = gradient([[0, 'ff5540f0'], [.19, 'ff252787'], [.46, 'fc002931'], [1, 'f2002700']], true);
    const ribbon = gradient([
        [0, '94002f00'], [.21, 'e800382b'], [.39, 'ff003f6e'], [.47, 'ff3e4398'],
        [.49, 'ff9a6d85'], [.51, 'ff1d3273'], [.58, 'f5003246'], [.68, 'ff12348f'],
        [.725, 'ff6848bb'], [.742, 'ffbd79e8'], [.76, 'ff664e9f'], [.79, 'ff14383c'],
        [.856, 'ff204137'], [.865, 'ff8e7246'], [.88, 'ff123435'], [1, 'cd003700'],
    ]);
    // Each row samples the continuous fold at pixel centres, not rounded sprite offsets.
    function weave(side: number, angle: number, layer: number) {
        for (let row = 22; row < 868; row++) {
            const { x, width, alpha } = fold(228 - (row + .5) / 2, angle, layer);
            if (alpha < .01) continue;
            const left = (x - width * .742) * 2, end = Math.min(brush.width / 2, left + width * 2);
            const mid = row * brush.width + brush.width / 2 + (side < 0 ? -1 : 0);
            const scale = 512 / width;
            const covered = Math.abs(row - brush.height / 2) < 312 ? 204 : 0;
            for (let col = Math.max(covered, Math.ceil(left - .5)); col + .5 < end; col++) {
                const j = 4 * Math.floor((col + .5 - left) * scale);
                brush.add(4 * (mid + side * col), ribbon[j], ribbon[j + 1], ribbon[j + 2], ribbon[j + 3] * alpha);
            }
        }
    }
    const random = sequence(537);
    const spray = Array.from({ length: 76 }, (_, i) => {
        const y = -179 + 336 * ((i + random()) / 76);
        const launch = 4.4 * ((y + 165) / 382 - .69) + (random() - .5) * 1.12;
        const { x } = fold(y, launch, 0);
        return {
            x: x + random() * 8 - 4, y, launch, dx: 5 + 31 * random(), dy: 13 + 46 * random(),
            life: .77 + .94 * random(), r: i % 12 === 3 ? 8 : 2.6 + 5 * random() ** 2, star: i % 12 === 3,
        };
    });
    return (t: number) => {
        const phase = wrap(t / rewardClips.red.duration);
        for (const side of sides) {
            const theta = tau * 2 * phase + (side === 1 ? .14 : .78);
            weave(side, theta - 2.72, 1);
            weave(side, theta, 0);
            brush.stamp(ruby, side * 112, 135, 64, 91, .4 + .23 * Math.cos(theta));
            const charge = .5 + .5 * Math.cos(theta + 3);
            brush.stamp(ruby, side * 111, -136, 67, 93, .35 + .32 * charge);
            brush.stamp(ruby, side * 91, -170, 64, 41, .28 + .29 * charge);
            for (const g of spray) {
                const v = wrap((theta - g.launch) / tau) * 3 / g.life;
                if (v >= 1) continue;
                const travel = 1 - (1 - v) ** 3;
                spark(side * (g.x + g.dx * travel), g.y + g.dy * (.6 * travel + .4 * v),
                    g.r * (1 - .38 * v), ease(0, .12, v) * ease(1, .34, v), g.star ? bell((v - .28) / .2) : 0, side);
            }
        }
        dust(phase);
        return .87 + .13 * Math.cos(phase * tau * 2);
    };
}
