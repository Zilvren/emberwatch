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

export function chipDuration(count: number, t: StatusTiming) {
    return count <= 0 ? 0 : t.chipFall + (count - 1) * t.chipGap + t.chipSettle;
}

type ChipBatch = { start: number; count: number };
export interface ChipGain {
    batches: ChipBatch[];
    firstAt: number;
    numberAt: number;
    from: number;
    to: number;
    lastLanding: number;
}

/** The counter is presentation only. Its slope decreases while the chip cadence stays fixed. */
export function chipReadout(gain: ChipGain, now: number, t: StatusTiming): number {
    if (now >= gain.lastLanding) return gain.to;
    const p = unit((now - gain.numberAt) / (gain.lastLanding - gain.numberAt));
    const progress = p + t.chipCountEase * p * (1 - p);
    return gain.from + Math.floor((gain.to - gain.from) * progress);
}

/** Append new earnings without resetting chips in flight. One span can represent any quantity. */
export function queueChips(
    previous: ChipGain | undefined,
    at: number,
    count: number,
    balance: number,
    first: boolean,
    t: StatusTiming
): ChipGain {
    if (count <= 0) return previous ?? {
        batches: [], firstAt: -Infinity, numberAt: at, from: balance, to: balance, lastLanding: at,
    };
    const batches = previous?.batches.filter((b) => b.start + chipDuration(b.count, t) > at) ?? [];
    const last = batches[batches.length - 1];
    const start = last ? Math.max(at, last.start + last.count * t.chipGap) : at;
    const remaining = previous ? previous.to - chipReadout(previous, at, t) : 0;
    if (last && start > at)
        batches[batches.length - 1] = { start: last.start, count: last.count + count };
    else batches.push({ start, count });
    return {
        batches,
        firstAt: first ? at : (previous?.firstAt ?? -Infinity),
        numberAt: at,
        from: Math.max(0, balance - count - remaining),
        to: balance,
        lastLanding: start + (count - 1) * t.chipGap + t.chipFall,
    };
}

/** 03 high drop. Evaluate only chips currently in the air or landing, regardless of the total. */
export function chipGainPose(now: number, gain: ChipGain, t: StatusTiming) {
    if (!gain.batches.length || now < gain.numberAt || now >= gain.lastLanding + t.chipSettle) return;
    let pressure = 0,
        kick = 0;
    const drops: { x: number; y: number; angle: number; scale: number; opacity: number }[] = [];
    for (const batch of gain.batches) {
        const age = now - batch.start;
        const start = Math.max(0, Math.floor((age - t.chipFall - t.chipSettle) / t.chipGap));
        const end = Math.min(batch.count - 1, Math.floor(age / t.chipGap));
        for (let i = start; i <= end; i++) {
            const elapsed = age - i * t.chipGap;
            if (elapsed <= 0) continue;
            const contact = elapsed - t.chipFall;
            const q = unit(contact / t.chipSettle);
            pressure += Math.sin(q * Math.PI * 2.3) * (1 - q) ** 1.7;
            kick = Math.max(kick, Math.sin(Math.PI * q) ** 1.25);
            if (contact >= 0.058) continue;
            const p = unit(elapsed / t.chipFall);
            drops.push({
                // Top chip in the existing 44-unit illustration, rotated by -0.25 rad in source space.
                x: -0.99,
                y: 3.88 + t.chipHeight * (1 - p * (0.18 + 0.82 * p)),
                angle: (i % 2 ? 1 : -1) * t.chipTilt * (1 - smooth(p)),
                scale: 0.92 + 0.08 * smooth(p / 0.56),
                opacity: Math.round(255 * smooth(elapsed / 0.054) * (1 - smooth(contact / 0.058))),
            });
        }
    }
    pressure = Math.max(-1, Math.min(1, pressure));
    const arrive = smooth((now - gain.firstAt) / 0.115);
    const base = 0.8 + 0.2 * arrive;
    const lift = -pressure * t.chipPress;
    for (const chip of drops) chip.y += lift;
    return {
        drops,
        scale: base * (1 + 0.09 * pressure),
        scaleY: base * (1 - 0.17 * pressure),
        lift: lift - 3 * (1 - arrive),
        angle: -3.5 * pressure,
        digit: 1 + kick * t.chipBounce,
        bump: kick * 2.25,
        nudge: kick * 1.5,
        opacity: Math.round(255 * (0.28 + 0.72 * arrive)),
        split: 0,
    };
}

/** Paired cut-paper frames follow the intact tickets, omitting the chip stack. */
export function tornTicketFrames(index: number, badges: readonly string[]) {
    const chips = badges.indexOf('chips');
    const first = 24 + badges.length + 2 * (index > chips ? index - 1 : index);
    return [first, first + 1] as const;
}

/** The client and the workshop use the same normalized time on the 03 tear. */
export function wagerTearPose(age: number, t: StatusTiming) {
    const ms = 460 * unit(age / t.tearDuration);
    const fade = smooth((ms - 20) / 150);
    const digit = { x: 0, y: -3.8 * fade, angle: 0, scale: 1 - .18 * fade, alpha: 1 - fade, shade: 0 };
    if (ms < 76) {
        const k = Math.sin(Math.PI * ms / 76);
        const whole = { x: 0, y: -.85 * k, angle: -2 * k, scale: 1.01 - .08 * k, alpha: 1, shade: .14 * k };
        return { digit, whole };
    }
    const u = unit((ms - 76) / 384);
    const snap = 1 - Math.pow(1 - unit((ms - 76) / 125), 3);
    const x = (4 * snap + 1.3 * u) * t.tearDrift / 5.3;
    const drop = t.tearDrop / 21;
    const top = { x: -x, y: 3.15 * snap - 15.5 * u * u * drop, angle: 13 * snap + 12 * u,
        scale: 1 - .14 * u, alpha: 1 - smooth((u - .29) / .71), shade: smooth((u - .09) / .75) };
    const bottom = { x, y: -(3 * snap + 18 * u * u) * drop, angle: -12 * snap - 24 * u,
        scale: 1 - .12 * u, alpha: 1 - smooth((u - .21) / .73), shade: smooth(u / .75) };
    return { digit, top, bottom };
}

export interface StatusTrack extends VitalEffect {
    index: number;
    x: number;
    y: number;
    change: StatusChange;
    at: number;
    moveAt: number;
    offset: number;
    usedAt: number;
    income?: ChipGain;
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
    instant = false,
    positions?: readonly {x:number; y:number}[]
): StatusTrack[] {
    const removed = previous.some((old) => !effects.some((e) => e.icon === old.icon));
    return effects.map(({ icon, amount }, index) => {
        const old = previous.find((e) => e.icon === icon);
        const x = positions?.[index].x ?? first + index * step;
        const y = positions?.[index].y ?? 0;
        const row: StatusTrack = {
            icon,
            amount,
            index,
            x,
            y,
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
        if (icon === 'chips' && old.amount === amount) row.income = old.income;
        row.change = old.amount === amount ? old.change : amount > old.amount ? 'stack' : 'decay';
        row.at = old.amount === amount ? old.at : now;
        // A change of row must not slide across unrelated status icons.
        if (old.y !== y) return row;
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
