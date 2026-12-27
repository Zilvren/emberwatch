import type motion from '../../../config/presentation/motion.json';
import type { VitalHit } from './VitalTimeline';

export type NumberSettings = typeof motion.numbers;
type Contact = Pick<VitalHit, 'slot' | 'index' | 'count' | 'loss' | 'absorbed' | 'guard'>;
export const damageFont = 'Cambria, Georgia, "Noto Serif SC", SimSun, serif';
export type NumberLane = 0 | 1 | 2;
export interface NumberPose {
    lane: NumberLane;
    x: number;
    y: number;
    size: number;
    color: 'vitalBreak' | 'vitalHit' | 'vitalGuard';
    last: boolean;
}

const unit = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => 1 - (1 - unit(x)) ** 3;
function smooth(x: number) {
    const u = unit(x);
    return u * u * (3 - 2 * u);
}

/** Occupants belong to one target, oldest first. A fresh command can overlap a previous combo. */
export function numberPose(
    hit: Contact,
    occupied: readonly NumberLane[],
    c: NumberSettings
): NumberPose {
    const hero = hit.slot < 0;
    const last = !hero && hit.count > 1 && hit.index === hit.count - 1;
    const solo = hit.count === 1 && !occupied.length;
    // A completely blocked opening strike has no readout. Start the first visible loss at the hero.
    const requested: NumberLane =
        hero && !occupied.length ? 0 : hit.count > 1 ? (hit.index % 2 ? 1 : 0) : solo ? 0 : 2;
    const lane =
        occupied.indexOf(requested) < 0
            ? requested
            : (([0, 1, 2] as const).find((n) => occupied.indexOf(n) < 0) ?? occupied[0]);
    let x = solo ? c.normalX : lane === 0 ? c.firstX : lane === 1 ? c.secondX : c.thirdX;
    let y = solo ? c.normalY : lane === 0 ? c.firstY : lane === 1 ? c.secondY : c.thirdY;
    if (hero) {
        x = c.heroX;
        y = c.heroY + (lane === 1 ? c.firstY - c.secondY : lane === 2 ? c.thirdY - c.secondY : 0);
    }
    return {
        lane,
        x,
        y,
        last,
        size: hit.loss ? (last ? c.finisher : c.number) : c.guard,
        color: !hit.loss
            ? 'vitalGuard'
            : !hero && hit.absorbed > 0 && !hit.guard
              ? 'vitalBreak'
              : 'vitalHit',
    };
}

/** Time is measured from the live hit, independently of the render rate or the next card. */
export function numberFrame(pose: NumberPose, age: number, c: NumberSettings, reduced = false) {
    const press =
        age <= c.inTime
            ? ease(age / c.inTime)
            : 1 - smooth((age - c.inTime) / (c.settle - c.inTime));
    const move = reduced ? 0 : ease(age / c.life);
    return {
        x: pose.x + move * (pose.last ? c.lastDrift : c.drift),
        y: pose.y + move * c.rise,
        scale: reduced ? 1 : 1 + c.pop * press,
        opacity: age < 0 ? 0 : Math.round(255 * (1 - smooth((age - c.still) / (c.life - c.still)))),
    };
}
