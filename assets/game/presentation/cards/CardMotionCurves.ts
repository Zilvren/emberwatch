import motion from '../../core/content/motion.json';
export interface Point2D {
    readonly x: number;
    readonly y: number;
}

export interface HandSlotPose {
    readonly x: number;
    readonly y: number;
    readonly angle: number;
}

export interface CardFlightPlan {
    readonly delay: number;
    readonly duration: number;
    readonly start: Point2D;
    readonly control: Point2D;
    readonly end: Point2D;
    readonly startScale: number;
    readonly endScale: number;
    readonly startAngle: number;
    readonly endAngle: number;
}

export interface CardMidpointState {
    readonly visible: boolean;
    readonly scale: number;
    readonly opacity: number;
}

export interface BeamWindow {
    readonly tail: number;
    readonly head: number;
    readonly alpha: number;
}

export type EndTurnCardFate = 'discard' | 'vanish' | 'retain';

export const DRAW_STAGGER_SECONDS = motion.flight.drawSpacing;
export const DRAW_FLIGHT_SECONDS = motion.flight.drawTime;
export const REFLOW_SECONDS = motion.flight.reflowTime;
export const DISCARD_STAGGER_SECONDS = motion.flight.discardSpacing;
export const DISCARD_FLIGHT_SECONDS = motion.flight.discardTime;
export const VANISH_SECONDS = motion.flight.vanishTime;
export const RESHUFFLE_LEAD_SECONDS = motion.flight.reshuffleLead;

/** Balanced smooth easing curves shared 1:1 between card transforms and light-beam progression. */
export function easeFlightProgress(mode: 'draw' | 'discard' | 'reshuffle', normT: number): number {
    const t = Math.max(0, Math.min(1, normT));
    if (mode === 'draw') {
        // Gentle ease-out sine: avoids 3x initial jump so beam glides smoothly across ~14+ frames before bloom
        return Math.sin(t * Math.PI * 0.5);
    }
    if (mode === 'discard') {
        // Smooth ease-in-out quad: card shrinks gracefully through midpoint, then stream zips into discardPile
        return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) * 0.5;
    }
    return 0.5 - 0.5 * Math.cos(t * Math.PI);
}

/** Computes the exact fan resting slot for each hand card index. */
export function handFanSlots(
    count: number,
    cardWidth: number,
    spacing: number,
    availableWidth: number,
    fanCurve: number,
    fanAngle: number
): HandSlotPose[] {
    if (count <= 0) return [];
    const middle = (count - 1) / 2;
    const step = Math.min(
        cardWidth + spacing,
        (availableWidth - cardWidth - 22) / Math.max(1, count - 1)
    );
    const slots: HandSlotPose[] = [];
    for (let i = 0; i < count; i++) {
        slots.push({
            x: (i - middle) * step,
            y: -Math.abs(i - middle) * fanCurve,
            angle: (middle - i) * fanAngle,
        });
    }
    return slots;
}

/** Measure height up from the canvas edge. Use the same spread as a five-card
 * fan for larger hands, so the outer cards never roll over onto the controls. */
export function battleHandSlots(
    count: number,
    availableWidth: number,
    face: { width: number; height: number; titleDrop: number; titleHeight: number },
    fan: { spacing: number; fanCurve: number; fanAngle: number }
): HandSlotPose[] {
    if (count <= 0) return [];
    const half = (count - 1) / 2;
    const span = Math.min(2, half);
    const curve = Math.min(fan.fanCurve * span * span, 26);
    const angle = Math.min(fan.fanAngle * span, 14);
    const radians = angle * Math.PI / 180;
    const { width, height, titleDrop, titleHeight } = face;
    const projectedWidth = width * Math.cos(radians) + height * Math.sin(radians);
    const slots = handFanSlots(
        count, width, fan.spacing, availableWidth - Math.max(0, projectedWidth - width),
        0, half ? angle / half : 0
    );
    // The card template owns the title. Allow ordinary occlusion in a packed
    // hand instead of moving or shrinking individual titles to fit the gaps.
    const floor = titleDrop + titleHeight / 2 + 6;
    // Profile the highest corner of each tilted card. A curve through card
    // centers alone lets the inner corners at the ends poke above the middle.
    const top = (a: number) => (height * Math.cos(a) + width * Math.sin(a)) / 2;
    const crest = floor + top(radians) + curve;
    return slots.map((slot, i) => {
        const t = half ? Math.abs(i - half) / half : 0;
        const y = crest - curve * t ** 3 - top(radians * t);
        return { ...slot, y };
    });
}

/** A configured lift adds space below the fully revealed card, including its zoom. */
export function handRevealLift(slotY: number, height: number, scale: number, lift: number): number {
    return Math.max(0, height * scale / 2 - slotY) + lift;
}

/** Evaluates a quadratic Bezier curve at normalized progress t in [0, 1]. */
export function quadraticBezierPoint(p0: Point2D, p1: Point2D, p2: Point2D, t: number): Point2D {
    const u = Math.max(0, Math.min(1, t));
    const inv = 1 - u;
    return {
        x: inv * inv * p0.x + 2 * inv * u * p1.x + u * u * p2.x,
        y: inv * inv * p0.y + 2 * inv * u * p1.y + u * u * p2.y,
    };
}

/** Unit tangent vector of a quadratic Bezier curve at normalized progress t in [0, 1]. */
export function quadraticBezierTangent(p0: Point2D, p1: Point2D, p2: Point2D, t: number): Point2D {
    const u = Math.max(0, Math.min(1, t));
    const dx = 2 * (1 - u) * (p1.x - p0.x) + 2 * u * (p2.x - p1.x);
    const dy = 2 * (1 - u) * (p1.y - p0.y) + 2 * u * (p2.y - p1.y);
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
}

const DRAW_EMERGE_START = motion.flight.drawReveal;
const DISCARD_VANISH_END = motion.flight.discardHide;

/**
 * Midpoint shrink/emerge morph curve:
 * - draw: card stays hidden while the pale-white beam travels the first ~40% of the arc,
 *   then blooms smoothly from tiny/invisible around the midpoint into full hand size.
 * - discard: card shrinks and fades smoothly to invisible right around the midpoint (~52%),
 *   handing off into the smoky-gray light beam that pours into the discard pile.
 */
export function cardMidpointVisibility(mode: 'draw' | 'discard', progress: number): CardMidpointState {
    const t = Math.max(0, Math.min(1, progress));
    if (mode === 'draw') {
        if (t <= DRAW_EMERGE_START) {
            return { visible: false, scale: 0.04, opacity: 0 };
        }
        const p = (t - DRAW_EMERGE_START) / (1 - DRAW_EMERGE_START);
        const easedScale = 1 - (1 - p) * (1 - p);
        const opacity = Math.min(255, Math.round(255 * Math.min(1, p / 0.46)));
        return {
            visible: true,
            scale: 0.04 + 0.96 * easedScale,
            opacity,
        };
    }

    if (t >= DISCARD_VANISH_END) {
        return { visible: false, scale: 0.04, opacity: 0 };
    }
    const p = t / DISCARD_VANISH_END;
    const easedShrink = p * p;
    return {
        visible: true,
        scale: Math.max(0.04, 1 - 0.96 * easedShrink),
        opacity: Math.max(0, Math.round(255 * (1 - easedShrink))),
    };
}

/**
 * Visible-window tilt angle in Cocos CCW degrees (+angle tilts card top/head LEFT):
 * - draw: blooms out of the draw beam tilted clearly head-left (+34 deg), then smoothly straightens upright into hand fan.
 * - discard: sweeps right from upright into head-left aerodynamic drag (+34 deg) while shrinking into the discard beam.
 */
export function cardFlightAngle(
    mode: 'draw' | 'discard',
    progress: number,
    startAngle: number,
    endAngle: number
): number {
    const t = Math.max(0, Math.min(1, progress));
    if (mode === 'draw') {
        if (t <= DRAW_EMERGE_START) return startAngle;
        const p = (t - DRAW_EMERGE_START) / (1 - DRAW_EMERGE_START);
        const u = p * p * (3 - 2 * p); // smoothstep: holds left tilt through bloom, gently straightens to rest
        return startAngle + (endAngle - startAngle) * u;
    }
    if (t >= DISCARD_VANISH_END) return endAngle;
    const p = t / DISCARD_VANISH_END;
    const u = 1 - Math.pow(1 - p, 1.35); // immediate rightward drag tilt toward head-left before vanishing at midpoint
    return startAngle + (endAngle - startAngle) * u;
}

/** Computes active ribbon [tail, head] segment along [0, 1] as beam travels and retracts cleanly into target. */
export function beamWindow(normalizedTime: number, tailLength = 0.46, retractSpan = 0.42): BeamWindow {
    if (normalizedTime <= 0) return { tail: 0, head: 0, alpha: 0 };
    const head = Math.min(1, normalizedTime);
    const tail = Math.min(1, Math.max(0, normalizedTime - tailLength));
    if (tail >= head) return { tail: 1, head: 1, alpha: 0 };
    const alpha =
        normalizedTime <= 1
            ? Math.min(1, normalizedTime / 0.14)
            : Math.max(0, 1 - (normalizedTime - 1) / retractSpan);
    return { tail, head, alpha };
}

/** Builds a soaring fan-deal arc emerging from the bottom-left draw pile into a target hand slot. */
export function drawArcPlan(
    origin: Point2D,
    target: HandSlotPose,
    staggerIndex: number,
    baseDelay = 0
): CardFlightPlan {
    const dx = target.x - origin.x;
    const lift = motion.flight.drawLift + Math.min(54, Math.abs(dx) * 0.065);
    return {
        delay: baseDelay + Math.max(0, staggerIndex) * DRAW_STAGGER_SECONDS,
        duration: DRAW_FLIGHT_SECONDS,
        start: { x: origin.x, y: origin.y },
        control: {
            x: origin.x + dx * motion.flight.drawArc,
            y: Math.max(origin.y, target.y) + lift,
        },
        end: { x: target.x, y: target.y },
        startScale: 0.04,
        endScale: 1,
        startAngle: motion.flight.turnAngle,
        endAngle: target.angle,
    };
}

/** Mirrors CombatRules.endTurn hand fate classification: retained cards stay, non-fist temporary cards vanish, others discard. */
export function classifyEndTurnFate(
    card: { readonly id: string; readonly temporary?: boolean },
    retainedId: string | null | undefined,
    isFist: boolean
): EndTurnCardFate {
    if (retainedId && card.id === retainedId) return 'retain';
    if (card.temporary && !isFist) return 'vanish';
    return 'discard';
}

/** Builds a snappy swooping arc from a hand card slot into the bottom-right discard pile. */
export function discardArcPlan(
    start: HandSlotPose,
    destination: Point2D,
    orderIndex: number
): CardFlightPlan {
    const dx = destination.x - start.x;
    return {
        delay: Math.max(0, orderIndex) * DISCARD_STAGGER_SECONDS,
        duration: DISCARD_FLIGHT_SECONDS,
        start: { x: start.x, y: start.y },
        control: {
            x: start.x + dx * motion.flight.discardArc,
            y: Math.max(start.y, destination.y) + motion.flight.discardLift,
        },
        end: { x: destination.x, y: destination.y },
        startScale: 1,
        endScale: 0.04,
        startAngle: start.angle,
        endAngle: motion.flight.turnAngle,
    };
}

/** Detects whether a draw triggered recycling the discard pile back into the draw pile. */
export function shouldAnimateReshuffle(
    prevDrawCount: number,
    prevDiscardCount: number,
    nextDrawCount: number,
    nextDiscardCount: number,
    drawnCount: number
): boolean {
    if (drawnCount <= 0 || prevDrawCount < 0 || prevDiscardCount <= 0) return false;
    return nextDiscardCount < prevDiscardCount && nextDrawCount + drawnCount > prevDrawCount;
}

export interface HandHoverCandidate {
    readonly id: string;
    readonly insideBase: boolean;
    readonly insideLifted: boolean;
    readonly insideName?: boolean;
}

/** Tests whether a local point (centered anchor 0.5, 0.5) falls inside a card's hit rectangle. */
export function isPointInCardLocalRect(
    localX: number,
    localY: number,
    width: number,
    height: number,
    anchorX = 0.5,
    anchorY = 0.5
): boolean {
    if (width <= 0 || height <= 0) return false;
    const minX = -width * anchorX;
    const maxX = width * (1 - anchorX);
    const minY = -height * anchorY;
    const maxY = height * (1 - anchorY);
    return localX >= minX && localX <= maxX && localY >= minY && localY <= maxY;
}

/**
 * Selects the single hand card under the cursor with anti-flicker hysteresis on lifted visuals:
 * 1) A visible neighbor's name wins over the old card's invisible resting rectangle.
 *    Otherwise keep the currently hovered card while inside its base rect.
 * 2) Otherwise picks the topmost (rightmost in fan order) card whose base rect contains the pointer.
 * 3) If outside all base rects, keeps the currently hovered card while the pointer stays on its lifted visual.
 */
export function pickHoveredCardId(
    candidates: readonly HandHoverCandidate[],
    currentHoveredId: string
): string {
    if (!candidates.length) return '';
    for (let i = candidates.length - 1; i >= 0; i--) {
        if (candidates[i].insideName) return candidates[i].id;
    }
    if (currentHoveredId) {
        const current = candidates.find((item) => item.id === currentHoveredId);
        if (current?.insideBase) return current.id;
    }
    for (let i = candidates.length - 1; i >= 0; i--) {
        if (candidates[i].insideBase) return candidates[i].id;
    }
    if (currentHoveredId) {
        const current = candidates.find((item) => item.id === currentHoveredId);
        if (current?.insideLifted) return current.id;
    }
    return '';
}
