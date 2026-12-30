import limits from '../../../config/gameplay/limits.json';
import motion from '../../../config/presentation/motion.json';
export interface Point2D {
    readonly x: number;
    readonly y: number;
}

export interface HandSlotPose {
    readonly x: number;
    readonly y: number;
    readonly angle: number;
    readonly scale?: number;
    readonly focusShift?: number;
    readonly textWidthRatio?: number;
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

/** Bottom-anchored fan. The whole face scales together, including its resting hit area. */
export function battleHandSlots(
    count: number,
    availableWidth: number,
    face: { width: number; height: number },
    fan = motion.cards
): HandSlotPose[] {
    if (count <= 0) return [];
    const { width, height } = face;
    const half = (count - 1) / 2;
    const span = Math.min(1, (count - 1) / Math.max(1, limits.combat.handLimit - 1));
    const maxAngle = count <= 1 ? 0 : Math.min(15, Math.max(8, fan.fanAngle)) * Math.pow(span, 0.58);
    const arcDrop = count <= 1 ? 0 : Math.min(72, Math.max(36, fan.fanCurve)) * Math.pow(span, 0.58);
    const rad = Math.PI / 180;
    const side = (a: number) => (width * Math.cos(a) + height * Math.abs(Math.sin(a))) / 2;
    const outer = side(maxAngle * rad);
    const { handPadding, handHeight, handSinkRatio, hoverScale, handSingleScale, handFullScale } = fan;
    const room = availableWidth - handPadding * 2;

    // A gentle decrease from the second card, with more compression near the hand limit.
    const density = span * (1 + span) / 2;
    const preferredScale = handSingleScale + (handFullScale - handSingleScale) * density;
    // Use the full symmetric lane between draw and discard piles instead of bunching early;
    // only overlap as much as needed once cards fill the available width.
    const targetStepRatio = 0.94;
    const minStepRatio = 0.48;
    const crestFactor = Math.max(0.5, 1 - handSinkRatio);

    const maxScaleForWidth = room / (2 * half * width * minStepRatio + 2 * outer);
    const scale = Math.min(preferredScale, maxScaleForWidth, (handHeight - handPadding) / (height * crestFactor), hoverScale);
    const maxStep = half > 0 ? Math.max(0, (room - 2 * outer * scale) / (2 * half)) : 0;
    const step = half > 0 ? Math.min(width * scale * targetStepRatio, maxStep) : 0;
    const crestY = height * (0.5 - handSinkRatio) * scale;

    const tMin = half && count % 2 === 0 ? 0.5 / half : 0;
    const raw = Array.from({ length: count }, (_, i) => {
        const t = half ? (half - i) / half : 0;
        const angle = t * maxAngle;
        return {
            x: (i - half) * step,
            y: crestY - arcDrop * Math.max(0, t * t - tMin * tMin) * scale,
            angle,
        };
    });

    // Keep raised outer cards clear of the right-side End Turn button when hovered.
    const focusLimit = Math.max(0, (room - width * Math.max(1, hoverScale)) / 2 - 22);
    return raw.map((slot, index) => {
        const next = raw[index + 1];
        let textWidthRatio = 1;
        if (next) {
            const other = next.angle * rad;
            const relative = (slot.angle - next.angle) * rad;
            // Measure how much of the upper card strip clears the tilted right neighbor
            // so status badges (当令 / 临时 / 保留) stay visible without shrinking body text.
            const projectedStep =
                ((next.x - slot.x) * Math.cos(other) + (next.y - slot.y) * Math.sin(other)) / scale;
            const safePx =
                (projectedStep - width / 2 - 2.5 - 0.14 * height * Math.abs(Math.sin(relative))) /
                Math.cos(relative);
            textWidthRatio = Math.max(-0.5, Math.min(1, (safePx * 2) / width));
        }
        const focusX = Math.max(-focusLimit, Math.min(focusLimit, slot.x));
        return {
            x: slot.x,
            y: slot.y,
            angle: slot.angle,
            scale,
            focusShift: focusX - slot.x,
            textWidthRatio,
        };
    });
}

/**
 * One moving destination per card, shared by the resting node, the draw arc and its beam.
 * Each layout change adds a smooth displacement over the same short time window.
 * Older displacements finish on schedule, so a second play never resets the current velocity.
 */
export class HandSlotMotion implements HandSlotPose {
    x = 0;
    y = 0;
    angle = 0;
    scale = 1;
    focusShift = 0;
    private readonly changes: { from: HandSlotPose; elapsed: number }[] = [];

    constructor(public target: HandSlotPose) {
        this.sample();
    }

    get moving(): boolean {
        return this.changes.length > 0;
    }

    moveTo(next: HandSlotPose, instant = false): void {
        const prev = this.target;
        this.target = next;
        if (instant || REFLOW_SECONDS <= 0) {
            this.changes.length = 0;
            this.sample();
            return;
        }
        if (prev.x === next.x && prev.y === next.y && prev.angle === next.angle &&
            prev.scale === next.scale && prev.focusShift === next.focusShift) return;
        // Claiming a played card and drawing its replacement can happen in the same frame.
        if (this.changes[this.changes.length - 1]?.elapsed !== 0) {
            this.changes.push({ from: prev, elapsed: 0 });
        }
    }

    tick(dt: number): void {
        if (!this.moving) return;
        for (const change of this.changes) change.elapsed += dt;
        while (this.changes.length && this.changes[0].elapsed >= REFLOW_SECONDS) this.changes.shift();
        this.sample();
    }

    private sample(): void {
        let to = this.target;
        this.x = to.x;
        this.y = to.y;
        this.angle = to.angle;
        this.scale = to.scale ?? 1;
        this.focusShift = to.focusShift ?? 0;
        for (let i = this.changes.length - 1; i >= 0; --i) {
            const { from, elapsed } = this.changes[i];
            const t = elapsed / REFLOW_SECONDS;
            const remaining = 1 - t * t * (3 - 2 * t);
            this.x += (from.x - to.x) * remaining;
            this.y += (from.y - to.y) * remaining;
            this.angle += (from.angle - to.angle) * remaining;
            this.scale += ((from.scale ?? 1) - (to.scale ?? 1)) * remaining;
            this.focusShift += ((from.focusShift ?? 0) - (to.focusShift ?? 0)) * remaining;
            to = from;
        }
    }
}

/** Slay the Spire-style horizontal neighbor parting around a hovered hand card. */
export function hoverNeighborOffsets(
    slots: readonly HandSlotPose[],
    hoveredIndex: number,
    cardWidth: number,
    hoverScale = motion.cards.hoverScale
): number[] {
    if (hoveredIndex < 0 || hoveredIndex >= slots.length || slots.length <= 1) {
        return slots.map(() => 0);
    }
    const hovered = slots[hoveredIndex];
    const step = Math.abs(slots[1].x - slots[0].x);
    const focusedHalf = (cardWidth * Math.max(1, hoverScale)) / 2;
    const restHalf = (cardWidth * (hovered.scale ?? 1)) / 2;
    const overlap = Math.max(0, focusedHalf + restHalf * 0.85 - step);
    const basePush = Math.min(58, Math.max(14, overlap * 0.78));
    return slots.map((_, index) => {
        if (index === hoveredIndex) return 0;
        const distance = Math.abs(index - hoveredIndex);
        const direction = index < hoveredIndex ? -1 : 1;
        return direction * basePush * Math.pow(0.56, distance - 1);
    });
}

/** Anchor focus to the whole viewport. The crest of a full fan can already
 * sit above the focused center; extending from there would mask enemy HP. */
export function handRevealLift(slotY: number, height: number, scale: number, lift: number): number {
    return height * scale / 2 + lift - slotY;
}

export function handFocusScale(rest: number, zoom: number, reduced: boolean): number {
    return Math.max(rest, reduced ? 1 : zoom);
}

/** Only the final displacement counts, so bringing the card back always cancels. */
export function freeCardInPlayArea(
    start: Point2D,
    point: Point2D,
    top: number,
    area: { xMin: number; xMax: number; yMin: number; yMax: number },
    scale: number
): boolean {
    const rise = point.y - start.y;
    if (rise < motion.cards.dragPlayRise * scale) return false;
    if (point.x < area.xMin || point.x > area.xMax || point.y > area.yMax) return false;
    if (point.y >= area.yMin) return true;
    // Below the normal boundary, allow the card to lead the pointer on an upward drag.
    return top >= area.yMin && Math.abs(point.x - start.x) <= 2 * rise;
}

const DRAG_FREQUENCY = 25; // radians per second

/** Exact damped spring step for one axis of the card face, including a still pointer. */
class DragAxis {
    value = 0;
    private velocity = 0;
    private pointerSpeed = 0;

    get idle(): boolean {
        return !this.pointerSpeed && !this.value && !this.velocity;
    }

    step(delta: number, dt: number, blend: number, decay: number, cosine: number, sine: number): void {
        // Average coalesced movement before limiting it, including frames between touch events.
        this.pointerSpeed += (delta / dt - this.pointerSpeed) * blend;
        if (!delta && Math.abs(this.pointerSpeed) < 1) this.pointerSpeed = 0;
        const target = Math.tanh(this.pointerSpeed / 1050);
        const gap = this.value - target;
        const speed = this.velocity;
        this.value = target + gap * cosine + (speed + decay * gap) * sine;
        this.velocity = speed * cosine - (decay * speed + DRAG_FREQUENCY ** 2 * gap) * sine;
        if (!target && Math.abs(this.value) < 0.002 && Math.abs(this.velocity) < 0.05) {
            this.value = this.velocity = 0;
        }
    }
}

/** Only the artwork trails the pointer. Hit testing and release use the original gesture. */
export class CardDragMotion {
    private readonly horizontal = new DragAxis();
    private readonly vertical = new DragAxis();
    private readonly decay: number;
    private readonly frequency: number;
    private lastX = 0;
    private lastY = 0;
    offsetX = 0;
    offsetY = 0;
    angle = 0;

    constructor(private readonly settings = motion.cards) {
        // First overshoot relative to the preceding lean. Zero is critically damped.
        const loss = -Math.log(Math.max(1, settings.dragRebound) / 100);
        const damping = settings.dragRebound ? loss / Math.hypot(Math.PI, loss) : 1;
        this.decay = DRAG_FREQUENCY * damping;
        this.frequency = DRAG_FREQUENCY * Math.sqrt(1 - damping * damping);
    }

    /** Sample once per frame, independently of the number of pointer events. */
    step(x: number, y: number, dt: number): boolean {
        if (dt <= 0) return false;
        const dx = x - this.lastX, dy = y - this.lastY;
        if (!dx && !dy && this.horizontal.idle && this.vertical.idle) return false;
        this.lastX = x;
        this.lastY = y;
        const blend = 1 - Math.exp(-dt / 0.022);
        const envelope = Math.exp(-this.decay * dt);
        const cosine = envelope * Math.cos(this.frequency * dt);
        const sine = envelope * (this.frequency ? Math.sin(this.frequency * dt) / this.frequency : dt);
        this.horizontal.step(dx, dt, blend, this.decay, cosine, sine);
        this.vertical.step(dy, dt, blend, this.decay, cosine, sine);

        const lean = this.horizontal.value;
        const lift = this.vertical.value;
        const scale = this.settings.dragInertia / Math.max(1, Math.hypot(lean, lift));
        this.offsetX = -lean * scale;
        this.offsetY = -lift * scale;
        this.angle = -Math.max(-1, Math.min(1, lean)) * this.settings.dragTilt;
        return true;
    }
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
        endScale: target.scale ?? 1,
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
        startScale: start.scale ?? 1,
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
