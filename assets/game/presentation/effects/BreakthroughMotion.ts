import type motion from '../../../config/presentation/motion.json';
import { drawStrike, type CutPath, type CutSettings, type DrawFacet } from './StrikeMotion';

export type DoubleCut = 'light' | 'opening' | 'heavy';
export type DoubleSettings = typeof motion.breakthrough;
export interface Blade {
    cut: CutSettings;
    rapid?: boolean;
    part?: DoubleCut;
    core: number;
    gap: number;
    crossing: number;
}

// A falling cut followed by a steeper rising cut clears both number lanes.
// Reflections and quarter turns keep the center in the original impact disk.
export function doublePath(p: CutPath, part: DoubleCut): CutPath {
    const reverse = p.angle > 90 && p.angle < 270 ? 180 : 0;
    const slope = Math.abs(p.angle - reverse);
    return part === 'heavy'
        ? { x: p.y, y: p.x, angle: reverse + Math.min(73, slope + 14) }
        : { x: -p.x, y: -p.y, angle: reverse - Math.max(32, slope - 6) };
}

export function bladeProfile(base: CutSettings, c: DoubleSettings, part?: DoubleCut): Blade {
    if (!part) return { cut: base, core: 1, gap: 0, crossing: 0 };
    const heavy = part === 'heavy';
    const speed = heavy ? c.heavyTime : c.lightTime;
    return {
        part,
        core: heavy ? c.heavyCore : 1,
        gap: c.gap,
        crossing: c.crossing,
        cut: {
            ...base,
            width: base.width * (heavy ? c.heavyWidth : c.lightWidth),
            span: base.span * (heavy ? c.heavyLength : c.lightLength),
            reach: base.reach * speed,
            tailStart: base.tailStart * speed + (heavy ? c.heavyHold : 0),
            life: base.life * speed,
            glint: base.glint * speed,
        },
    };
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** Advance the original ivory blade. When a second contact is real, keep only a narrowing
 * first edge until it arrives. Measure the crossing from that contact, even on a late frame. */
export function drawBlade(
    age: number,
    size: number,
    blade: Blade,
    draw: DrawFacet,
    followAt = Infinity
): boolean {
    const { cut, part, gap, crossing, core } = blade;
    const paired = part === 'opening';
    if (age < 0 || !Number.isFinite(age)) return false;
    // On a long run the core keeps moving at the common speed. Only a thin trailing edge
    // bridges the last two cuts, so the penultimate blade never stops to wait.
    if (paired && blade.rapid && age > cut.tailStart) {
        const release = Math.max(0, age - Math.min(followAt, gap + 0.025));
        const fade = clamp(release / crossing);
        const coast = clamp((age - cut.tailStart) / Math.max(0.001, gap - cut.tailStart));
        const echo = 4 * coast * (1 - 0.75 * coast) * (1 - fade);
        const span = size * cut.span;
        const tail = (-0.5 + 0.22 * coast + 0.75 * fade * fade) * span;
        if (echo > 0.01)
            draw('strikeIvory', 0.51 * echo, 0.5 * span, tail, (size * cut.width) / 860);
        if (age >= cut.life) return echo > 0.01;
    }
    if (!paired || blade.rapid) {
        if (age >= cut.life) return false;
        if (!part) drawStrike(age, size, cut, draw);
        else
            drawStrike(age, size, cut, (tone, alpha, front, back, radius) =>
                draw(tone, alpha, front, back, radius * (tone === 'strikeCore' ? core : 1))
            );
        return true;
    }
    const since = age - followAt;
    const release = since / crossing;
    if (release >= 2.25 || (!Number.isFinite(followAt) && age > gap + cut.life)) return false;
    if (age <= cut.tailStart) {
        drawStrike(age, size, cut, draw);
        return true;
    }
    const coast = clamp((Math.min(age, followAt) - cut.tailStart) / (gap - cut.tailStart));
    const cross = clamp(release);
    const out = clamp((release - 1) / 1.25);
    const trail = 0.135 * coast + 0.115 * cross * cross + 0.75 * out * (0.5 + 0.5 * out);
    const time = cut.tailStart + (cut.life - cut.tailStart) * trail;
    const weight = 1 - 0.25 * coast - 0.18 * cross;
    const visibility = 1 - 0.2 * coast - 0.27 * cross;
    drawStrike(time, size, cut, (tone, alpha, front, back, radius) => {
        // The moving glint exits early, leaving no fixed X behind the finishing cut.
        const fade = tone === 'strikeCore' ? 1 - coast : 1;
        draw(tone, alpha * visibility * fade, front, back, radius * weight);
    });
    return true;
}
