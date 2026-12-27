import type motion from '../../../config/presentation/motion.json';
import type { VitalEffect, VitalIcon } from '../ui/BattleVitalModel';

export type StatusTiming = typeof motion.status;
export type StatusChange = 'gain' | 'stack' | 'decay';
const unit = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => {
    const u = unit(t);
    return u * u * (3 - 2 * u);
};
const wave = (t: number, peak: number) =>
    t < peak ? smooth(t / peak) : 1 - smooth((t - peak) / (1 - peak));

/** B handles changes to the row. C responds to a hit, independently of a change in stacks. */
export function statusPose(
    icon: VitalIcon,
    change: StatusChange,
    age: number,
    sinceUse: number,
    t: StatusTiming
) {
    let scale = 1,
        digit = 1,
        lift = 0,
        bump = 0,
        alpha = 1,
        angle = 0,
        split = 0;
    const p = age / (change === 'gain' ? t.gain : t.stack);
    if (p < 1) {
        if (change === 'gain') {
            const beat = wave(p, 0.34),
                arrival = smooth(p / 0.38);
            scale += t.scale * beat - 0.27 * (1 - arrival);
            lift = -t.rise * (1.6 * (1 - arrival) + 0.28 * beat);
            alpha = p < 0 ? 0 : 0.26 + 0.74 * arrival;
            digit += t.digit * 0.54 * wave(p, 0.43);
            bump = t.rise * (0.36 * wave(p, 0.43) - (1 - arrival));
        } else if (change === 'stack') {
            scale += t.scale * 0.38 * wave(p, 0.34);
            digit += t.digit * wave(p, 0.22);
            bump = t.rise * wave(p, 0.22);
            lift = bump * 0.25;
        } else {
            const beat = wave(p, 0.27);
            digit -= t.digit * 0.4 * beat;
            bump = -t.rise * 0.68 * beat;
            alpha -= 0.18 * beat;
        }
    }
    if (sinceUse >= 0 && sinceUse < t.trigger) {
        const f = sinceUse / t.trigger;
        const attack = wave(f, 0.22),
            returning = wave((f - 0.2) / 0.8, 0.26);
        scale += t.triggerScale * (-0.7 * attack + 0.82 * returning);
        lift += t.triggerRise * (-0.58 * attack + 0.6 * returning);
        if (icon === 'vulnerable') split = t.split * attack;
        if (icon === 'weak') angle = -t.angle * (attack - 0.35 * returning);
        if (icon === 'strength') lift += t.triggerRise * 0.9 * returning;
    }
    // Preserve the gap to the health line and keep the count clear of the enlarged silhouette.
    lift = Math.min(lift, Math.max(0, 4 - 12 * Math.max(0, scale - 1)));
    const nudge = Math.max(0, scale - 1) * 9 + Math.max(0, digit - 1) * 3;
    return {
        scale,
        digit,
        lift,
        bump,
        angle,
        split,
        nudge,
        opacity: Math.round(255 * unit(alpha)),
    };
}

export function statusExit(age: number, t: StatusTiming) {
    const p = smooth(age / t.exit);
    return { opacity: Math.round(255 * (1 - p)), scale: 1 - 0.34 * p, y: -t.rise * 1.8 * p };
}

export interface StatusTrack extends VitalEffect {
    index: number;
    x: number;
    change: StatusChange;
    at: number;
    moveAt: number;
    offset: number;
    usedAt: number;
}

export function statusShift(row: StatusTrack, now: number, t: StatusTiming) {
    return row.offset * (1 - smooth((now - row.moveAt) / t.slide));
}

/** One list per holder. Reusing a cell or repainting the same amount never restarts the effect. */
export function arrangeStatuses(
    previous: readonly StatusTrack[],
    effects: readonly VitalEffect[],
    first: number,
    step: number,
    now: number,
    t: StatusTiming,
    instant = false
): StatusTrack[] {
    const removed = previous.some((old) => !effects.some((e) => e.icon === old.icon));
    return effects.map(({ icon, amount }, index) => {
        const old = previous.find((e) => e.icon === icon);
        const x = first + index * step;
        const row: StatusTrack = {
            icon,
            amount,
            index,
            x,
            change: 'gain',
            at: -Infinity,
            moveAt: -Infinity,
            offset: 0,
            usedAt: -Infinity,
        };
        if (instant) return row;
        if (!old) {
            row.at = now + (previous[index] ? t.slide * 0.53 : 0);
            return row;
        }
        row.usedAt = old.usedAt;
        row.change = old.amount === amount ? old.change : amount > old.amount ? 'stack' : 'decay';
        row.at = old.amount === amount ? old.at : now;
        if (old.x !== x) {
            row.offset = old.x + statusShift(old, now, t) - x;
            row.moveAt = now + (removed ? t.exit * 0.29 : 0);
        } else {
            row.offset = old.offset;
            row.moveAt = old.moveAt;
        }
        return row;
    });
}
