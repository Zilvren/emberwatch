import type { HandSlotPose } from './CardMotionCurves';
import hud from '../../../config/presentation/battle-hud.json';

const style = hud.magician;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const out = (v: number) => 1 - (1 - clamp(v)) ** 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function smooth(v: number) {
    const t = clamp(v);
    return t * t * (3 - 2 * t);
}

export function exchangeDuration(count: number, returning: boolean) {
    return returning
        ? style.pickerRestoreTime
        : style.pickerStackTime +
              style.pickerDealTime +
              Math.max(0, count - 1) * style.pickerStagger;
}

/** The temporary fan starts only after the real cards have gathered. */
export function handExchange(elapsed: number, count: number, returning: boolean, undo = false) {
    const duration = exchangeDuration(count, returning);
    const time = clamp(elapsed / duration);
    const age = elapsed - style.pickerStackTime;
    return {
        // gatheredPose already eases each slot. On undo, use the whole exit beat for the fan
        // instead of compressing the longest travel into a second, front-loaded ease.
        stacked: returning
            ? undo ? 1 - time : 1 - out((time - 0.27) / 0.73)
            : smooth(elapsed / style.pickerStackTime),
        controls: returning ? 1 - smooth(time / 0.5) : smooth((age / style.pickerDealTime) * 1.5),
        card: (index: number) =>
            returning
                ? 1 - smooth((time - 0.03 * (count - index - 1)) / 0.56)
                : out((age - index * style.pickerStagger) / style.pickerDealTime),
    };
}

/** Always sample the current hand slot. Nothing here mutates a card or a stored pose. */
export function gatheredPose(
    slot: HandSlotPose,
    index: number,
    count: number,
    amount: number,
    deckX: number,
    scale: number
) {
    const distance = index - (count - 1) / 2;
    const t = smooth((amount - (count > 1 ? (0.095 * index) / (count - 1) : 0)) / 0.905);
    return {
        x: mix(slot.x, deckX + distance * style.pickerStackStep, t),
        y: mix(slot.y, 82 + distance * 2.8, t) - Math.sin(t * Math.PI) * 13,
        angle: mix(slot.angle, 7 - distance * 1.7, t),
        scale: mix(slot.scale ?? 1, scale, t),
    };
}
export function arrivingPose(
    slot: HandSlotPose,
    index: number,
    count: number,
    t: number
) {
    if (t >= 1) return { x: slot.x, y: slot.y, angle: slot.angle, scale: slot.scale ?? 1, alpha: 255 };
    const scale = mix(0.79, slot.scale ?? 1, t);
    return {
        x: mix((index - (count - 1) / 2) * 13, slot.x, t),
        y: mix(-118, slot.y, t) + Math.sin(t * Math.PI) * 8,
        scale,
        angle: slot.angle * t,
        alpha: Math.round(255 * clamp(t * 2.4)),
    };
}
