import { ease, gradient, LightBrush, mix, sequence } from './LightBrush';
import { rewardClips } from './RewardArt';

const period = rewardClips.scarce.duration;
const cycle = (t: number) => ((t % period) + period) % period;

// Sample the approved cubic paths by distance. Fixed step counts keep each dust
// seed attached to the same point even on platforms without SVG path metrics.
function stroke(path: number[], steps: number, start: number, duration: number, life: number,
    weight = 1, join = '') {
    const curve = [{ x: path[0], y: path[1], distance: 0 }];
    let distance = 0;
    for (let i = 0; i < path.length - 2; i += 6) {
        for (let j = 1; j <= 96; j++) {
            const t = j / 96, v = 1 - t;
            const a = v ** 3, b = 3 * v * v * t, c = 3 * v * t * t, d = t ** 3;
            const x = a * path[i] + b * path[i + 2] + c * path[i + 4] + d * path[i + 6];
            const y = a * path[i + 1] + b * path[i + 3] + c * path[i + 5] + d * path[i + 7];
            const prev = curve[curve.length - 1];
            distance += Math.hypot(x - prev.x, y - prev.y);
            curve.push({ x, y, distance });
        }
    }
    let k = 1;
    const points = Array.from({ length: steps + 1 }, (_, i) => {
        const s = distance * (i / steps);
        while (curve[k].distance < s) k++;
        const a = curve[k - 1], b = curve[k], t = (s - a.distance) / (b.distance - a.distance);
        return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) };
    });
    return { points, steps, start, duration, life, weight, from: join.includes('in'), to: join.includes('out') };
}

function scatter({ points, steps, weight }: ReturnType<typeof stroke>, index: number) {
    const random = sequence(671 + index * 251);
    const dust = [];
    for (let i = 0; i < steps; i += 2.4 + random() * 5) {
        const p = points[Math.floor(i)];
        const count = random() < .48 ? 3 : 2;
        for (let n = 0; n < count; n++) {
            const spread = n ? 3 + random() * 6 : 1.15;
            dust.push({
                u: i / steps, x: p.x + spread * (random() * 2 - 1), y: p.y + spread * (random() * 2 - 1),
                r: (n ? 1.7 + random() * 2.25 : 2.9 + random() * 2.6) * Math.sqrt(weight),
                dx: (random() - .5) * (n ? 19 : 9), dy: (n ? 9 : 4) + random() * 10,
                wink: random() * 2 * Math.PI, span: .8 + random() * .45, strength: n ? .71 : 1,
            });
        }
    }
    return dust;
}

export function goldTrails(brush: LightBrush) {
    const bead = gradient([[0, 'ffffff'], [.1, 'fffde4'], [.17, 'ffed87'],
        [.25, 'ffbf38a0'], [.52, 'ffaa2540'], [1, 'ff930000']], true);
    const strokes = [
        stroke([-121,-161, -144,-147,-157,-116,-137,-83, -114,-46,-145,-21,-156,-38,
            -169,-59,-137,-76,-129,-45, -119,-7,-173,4,-153,47, -144,67,-123,73,-125,100,
            -127,127,-146,144,-136,174], 833, -2.26, 3.92, 1.44),
        stroke([-139,-87, -158,-71,-177,-28,-151,-19, -138,-14,-128,-25,-135,-32], 200, -1.39, .89, 1.05, .63),
        stroke([120,-157, 173,-100,107,-69,141,-12], 281, -2.61, 1.59, 1.28, 1, 'out'),
        stroke([141,-12, 164,22,174,30,140,78], 185, -1.02, 1.09, 1.39, 1, 'in-out'),
        stroke([141,-12, 159,24,110,27,140,78], 175, -1.02, 1.09, 1.32, .85),
        stroke([140,78, 157,114,115,131,133,166, 139,179,145,183,147,194], 225, .07, 1.24, 1.19, 1, 'in'),
        stroke([141,1, 153,17,135,29,143,48], 89, -.85, .7, .91, .52),
        stroke([-83,171, -58,175,-65,205,-38,200, -27,198,-34,184,-43,190, -55,199,-28,213,7,216],
            265, 1.22, 1.65, .93, .77),
        stroke([60,-218, 46,-205,56,-186,79,-185, 100,-184,114,-182,124,-158], 196, 1.63, 1.18, .83, .72),
    ].map((s, i) => ({ ...s, dust: scatter(s, i) }));

    return (t: number) => {
        for (const { points, steps, start, duration, weight, from, to, life, dust } of strokes) {
            const phase = cycle(t - start);
            const light = Math.cos((t + (points[0].x < 0 ? .12 : -.25)) * 4 * Math.PI / period);
            const reveal = ease(-.91, .77, light);
            for (const g of dust) {
                const age = cycle(phase - g.u * duration), v = age / (life * g.span);
                if (v >= 1) continue;
                const drift = ease(.12, .9, v);
                const wink = .6 + .4 * Math.sin(g.wink + age * 8);
                const fade = ease(0, .07, age) * ease(1, .36, v) * (from ? 1 : ease(0, .09, g.u));
                const r = g.r * (.85 + .24 * wink);
                brush.stamp(bead, g.x + drift * g.dx, g.y + drift * g.dy, r, r,
                    fade * g.strength * wink * (.18 + .82 * reveal));
            }
            if (phase >= duration) continue;
            const u = phase / duration, p = points[Math.round(steps * u)];
            const glow = (from ? 1 : ease(0, .09, u)) * (to ? 1 : ease(1, .9, u));
            brush.stamp(bead, p.x, p.y, 9 * weight, 9 * weight, glow * (.46 + .54 * reveal));
            brush.stamp(bead, p.x, p.y, 5 * weight, 5 * weight, glow * .83);
        }
        for (let i = 0; i < 34; i++) {
            const u = cycle(t * (i % 3 ? 2 : 1) + i * 1.83) / period;
            const drift = Math.sin(i * 21 + u * 4.4);
            const side = i >= 14;
            const x = (side ? (i % 2 ? 1 : -1) * (119 + i * 17 % 43) : i * 89 % 217 - 106) + drift * 6;
            const y = side ? -193 + (i * 43 % 299) + 99 * u : (i < 8 ? 165 : -222) + u * 55;
            const r = 3.7 + i * 29 % 5;
            brush.stamp(bead, x, y, r, r, Math.sin(Math.PI * u) * (.75 + .25 * drift));
        }
        const phase = (t + 2.4) % 2.4;
        return .74 + .26 * (phase < 1.28 ? ease(1.28, .08, phase) : ease(1.4, 2.32, phase));
    };
}
