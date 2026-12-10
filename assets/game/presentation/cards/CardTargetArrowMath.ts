import {
    quadraticBezierPoint,
    quadraticBezierTangent,
    type Point2D,
} from './CardMotionCurves';

export interface TargetArrowNode {
    readonly x: number;
    readonly y: number;
    readonly tx: number;
    readonly ty: number;
    readonly scale: number;
    readonly alpha: number;
}

export interface TargetArrowHead {
    readonly x: number;
    readonly y: number;
    readonly tx: number;
    readonly ty: number;
}

export interface TargetArrowGeometry {
    readonly origin: Point2D;
    readonly control: Point2D;
    readonly tip: Point2D;
    readonly distance: number;
    readonly nodes: readonly TargetArrowNode[];
    readonly head: TargetArrowHead;
}

/** Targeted ("指示性") cards are combat cards that require choosing a living enemy slot. */
export function isTargetedCardEffect(effectType: string | undefined): boolean {
    return effectType === 'damage';
}

/**
 * Builds an arched Slay-the-Spire style quadratic Bezier control point:
 * launches steeply upward from the top rim of the aimed card before curving smoothly into the pointer.
 */
export function targetArrowControlPoint(origin: Point2D, tip: Point2D): Point2D {
    const dx = tip.x - origin.x;
    const dy = tip.y - origin.y;
    const dist = Math.hypot(dx, dy);
    const lift = Math.min(185, Math.max(64, dist * 0.28 + Math.max(0, -dy * 0.35)));
    return {
        x: origin.x + dx * 0.22,
        y: Math.max(origin.y + 42, Math.max(origin.y, tip.y) + lift * 0.62),
    };
}

/**
 * Samples evenly spaced, forward-flowing segmented chevron links along the aiming arc
 * plus the exact tangent-aligned spearhead at the cursor tip.
 */
export function sampleTargetArrow(
    origin: Point2D,
    tip: Point2D,
    flowPhase = 0
): TargetArrowGeometry {
    const control = targetArrowControlPoint(origin, tip);
    const dx = tip.x - origin.x;
    const dy = tip.y - origin.y;
    const distance = Math.hypot(dx, dy);
    const phase = ((flowPhase % 1) + 1) % 1;

    const headTan =
        distance < 2
            ? { x: 0, y: 1 }
            : quadraticBezierTangent(origin, control, tip, 1);

    const head: TargetArrowHead = {
        x: tip.x,
        y: tip.y,
        tx: headTan.x,
        ty: headTan.y,
    };

    const nodes: TargetArrowNode[] = [];
    if (distance >= 26) {
        const count = Math.min(16, Math.max(5, Math.round(distance / 30)));
        const tipClearanceSq = 25 * 25;
        for (let i = 0; i < count; i++) {
            const rawT = (i + phase) / count;
            // Map cleanly into [0.05, 0.90] so segments fade in at card top and never crowd the spearhead.
            const t = 0.05 + rawT * 0.85;
            const pt = quadraticBezierPoint(origin, control, tip, t);
            const remX = tip.x - pt.x;
            const remY = tip.y - pt.y;
            if (remX * remX + remY * remY < tipClearanceSq) continue;

            const tan = quadraticBezierTangent(origin, control, tip, t);
            const fadeIn = Math.min(1, (t - 0.04) / 0.14);
            const fadeOut = Math.min(1, (0.94 - t) / 0.12);
            const alpha = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));
            const scale = 0.56 + 0.44 * t;
            nodes.push({
                x: pt.x,
                y: pt.y,
                tx: tan.x,
                ty: tan.y,
                scale,
                alpha,
            });
        }
    }

    return { origin, control, tip, distance, nodes, head };
}

/** Computes a balanced visual lock-reticle rectangle around a target enemy's local bounds. */
export function clampReticleSize(width: number, height: number): { width: number; height: number } {
    return {
        width: Math.min(232, Math.max(108, width * 0.72)),
        height: Math.min(256, Math.max(128, height * 0.76)),
    };
}
