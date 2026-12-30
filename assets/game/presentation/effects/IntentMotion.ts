import type motion from '../../../config/presentation/motion.json';

export type IntentSettings = typeof motion.intent;
const radians = Math.PI / 180;
const restAngle = 43;
const grip = 14;
const clamp = (t: number) => Math.max(0, Math.min(1, t));
function smooth(t: number): number {
    const u = clamp(t);
    return u * u * (3 - 2 * u);
}

export function intentReturn(age: number, settings: IntentSettings): number {
    return smooth(age / settings.returnTime);
}

/** One pose mirrored across the center of the 04A icon. The native contact callback owns the hit. */
export function intentPose(elapsed: number, sinceHit: number | null, s: IntentSettings) {
    const ready = sinceHit === null ? smooth(elapsed / s.opening) : 1;
    // Even a long windup must leave the two tips apart until the attack lands.
    const approach = (12 - s.openAngle) / (s.impact - s.openAngle);
    const strike = sinceHit === null ? approach * clamp((elapsed - s.opening) / s.swing) ** 2 : 1;
    const release = sinceHit === null ? 0 : clamp((sinceHit - s.bind) / s.rebound);
    const bounce = Math.sin(release * Math.PI) * (1 - 0.25 * release);
    const pull = ready * (1 - strike);
    const angle =
        restAngle * (1 - ready) +
        s.openAngle * pull +
        s.impact * strike -
        s.kick * bounce -
        (s.impact - restAngle) * smooth(release);
    const span = grip * Math.sin(restAngle * radians) * (1 - pull) + s.reach * pull + bounce * 1.5;
    const height =
        -grip * Math.cos(restAngle * radians) + s.lift * pull - 1.35 * strike + bounce * 1.2;
    const x = span - grip * Math.sin(angle * radians);
    const y = height + grip * Math.cos(angle * radians);
    const opacity = sinceHit === null ? 1 : 1 - smooth((sinceHit - s.bind) / (s.exit - s.bind));
    const light = sinceHit === null ? 0 : 1 - clamp(sinceHit / s.flashTime);
    const contact = light ? height + span / Math.tan(angle * radians) : 0;
    return { x, y, angle, opacity, light, contact, flash: s.flash * light };
}

/** Short, ivory facets centered at the actual intersection of the two blade axes. */
export function intentGlints(pose: ReturnType<typeof intentPose>) {
    if (!pose.light || !pose.flash) return [];
    const facet = (angle: number, length: number, width: number) => {
        const x = Math.cos(angle * radians),
            y = Math.sin(angle * radians);
        const w = width * pose.light,
            h = pose.contact;
        return [
            [-x * length, h - y * length],
            [y * w, h - x * w],
            [x * length, h + y * length],
            [-y * w, h + x * w],
        ];
    };
    return [facet(22, pose.flash, 2.1), facet(112, pose.flash * 0.83, 1.65)];
}
