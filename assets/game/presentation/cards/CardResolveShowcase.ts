
import motion from '../../../config/presentation/motion.json';
import { Color, Graphics, Node, Tween, UIOpacity, UITransform, Vec3 } from 'cc';
import type { CardDisposalDestination } from '../../core/state/CombatEvents';
import { CardInteraction } from './CardInteraction';
import { CardLightBeamLayer } from './CardLightBeamLayer';
import {
    cardFlightAngle,
    cardMidpointVisibility,
    easeFlightProgress,
    quadraticBezierPoint,
    type Point2D,
} from './CardMotionCurves';
import { CardPresentation } from './CardPresentation';

export type ResolveShowcasePhase = 'idle' | 'entering' | 'holding' | 'exiting';

export interface ResolvePresentOptions {
    readonly destination: CardDisposalDestination;
    readonly targetWorld?: Vec3 | null;
    readonly quickFade?: boolean;
    readonly reduced?: boolean;
    readonly onArrive?: () => void;
    readonly onDone: () => void;
}

interface ActiveCenterCard {
    readonly card: CardPresentation;
    readonly opacity: UIOpacity | null;
    readonly id: string;
    readonly kind: string;
    readonly destination: CardDisposalDestination;
    readonly quickFade: boolean;
    readonly exitEnd: Point2D;
    readonly onArrive?: () => void;
    readonly onDone: () => void;
    phase: 'entering' | 'holding';
    elapsed: number;
    pulseElapsed: number;
    startX: number;
    startY: number;
    startScale: number;
    startAngle: number;
}

interface ExitingShowcaseCard {
    readonly card: CardPresentation;
    readonly opacity: UIOpacity | null;
    readonly id: string;
    readonly destination: CardDisposalDestination;
    readonly quickFade: boolean;
    readonly start: Point2D;
    readonly control: Point2D;
    readonly end: Point2D;
    readonly startScale: number;
    readonly startAngle: number;
    readonly duration: number;
    readonly onArrive?: () => void;
    readonly onDone: () => void;
    elapsed: number;
    wasVisible: boolean;
}

const ENTER_SECONDS = motion.resolve.enter;
const HOLD_SECONDS = motion.resolve.hold;
const DISCARD_BEAM_SECONDS = motion.resolve.discard;
const EQUIP_EXIT_SECONDS = motion.resolve.equip;
const EXHAUST_EXIT_SECONDS = motion.resolve.exhaust;
const QUICK_EXIT_SECONDS = motion.resolve.quick;
const CENTER_Y = motion.resolve.centerY;
const CENTER_SCALE = motion.resolve.scale;
const MAX_STEP = 0.033;

/**
 * Displays the currently resolving card prominently in the dead-center of the battle arena
 * while supporting asynchronous rapid-fire card plays:
 * - If a new card is played while the previous card is showcasing at center, the previous card
 *   immediately sweeps out into its smoky-gray discard light beam (concurrently in exiting[])
 *   while the newly played card glides into center stage.
 * - Discarded cards shrink to invisible near arc midpoint (with head-left +34 deg tilt) and
 *   pour into discardPile as the exact same low-key smoky-gray light beam as end-turn discard.
 * - Never destroys card nodes; invokes onDone() so HandPresentation returns them cleanly to cardPool.
 */
export class CardResolveShowcase {
    private readonly host: Node;
    private readonly parentTransform: UITransform;
    private readonly auraNode: Node;
    private readonly auraGraphics: Graphics;
    private readonly beamLayer: CardLightBeamLayer;
    private readonly scratchColor = new Color(255, 255, 255, 255);

    private active: ActiveCenterCard | null = null;
    private readonly exiting: ExitingShowcaseCard[] = [];

    constructor(parent: Node) {
        this.host = parent;
        this.parentTransform = parent.getComponent(UITransform) ?? parent.addComponent(UITransform);
        this.beamLayer = new CardLightBeamLayer(parent);

        this.auraNode = new Node('CardResolveAura');
        this.auraNode.layer = parent.layer;
        parent.addChild(this.auraNode);
        this.auraNode.addComponent(UITransform);
        this.auraGraphics = this.auraNode.addComponent(Graphics);
        this.auraGraphics.lineCap = Graphics.LineCap.ROUND;
        this.auraGraphics.lineJoin = Graphics.LineJoin.ROUND;
        this.auraNode.active = false;
    }

    get isActive(): boolean {
        return !!this.active || this.exiting.length > 0 || this.beamLayer.activeCount > 0;
    }

    present(card: CardPresentation, options: ResolvePresentOptions): void {
        if (options.reduced) {
            options.onArrive?.();
            options.onDone();
            return;
        }

        // Asynchronous rapid-fire: seamlessly promote any current center card into its exit light beam!
        if (this.active) {
            this.promoteActiveToExit();
        }

        // The visible face may be raised well above its resting input slot.
        const face = card.visualRoot ?? card.node;
        const position = face.worldPosition.clone();
        const rotation = face.worldRotation.clone();
        const scale = face.worldScale.clone();
        card.emitTooltip(false, false);
        card.setHovered(false);
        card.setSelected(false);
        card.setExpanded(false);
        card.getComponent(CardInteraction)?.resetPose();
        card.resetMotion();
        Tween.stopAllByTarget(card.node);

        // Preserve exact screen position when moving the card into dragLayer for smooth glide to center.
        card.node.setParent(this.host);
        card.node.setWorldPosition(position);
        card.node.setWorldRotation(rotation);
        card.node.setWorldScale(scale);
        card.node.active = true;
        const opacity = this.resolveOpacity(card);
        if (opacity) opacity.opacity = 255;

        const exitEnd = this.resolveExitTarget(options.destination, options.targetWorld);
        this.active = {
            card,
            opacity,
            id: card.cardId,
            kind: card.kind,
            destination: options.destination,
            quickFade: !!options.quickFade,
            exitEnd,
            onArrive: options.onArrive,
            onDone: options.onDone,
            phase: 'entering',
            elapsed: 0,
            pulseElapsed: -1,
            startX: card.node.position.x,
            startY: card.node.position.y,
            startScale: card.node.scale.x || 1,
            startAngle: card.node.angle,
        };

        this.auraNode.active = true;
        this.auraNode.setPosition(0, CENTER_Y, 0);
        this.placeLayers();
        this.drawAura(0.22, 0);
    }

    /** Immediately sends the active center card into its exit beam (e.g., when player clicks End Turn). */
    flushActiveToExit(): void {
        if (this.active) {
            this.promoteActiveToExit();
        }
    }

    tick(dt: number): void {
        if (!this.active && !this.exiting.length && !this.beamLayer.activeCount) return;
        const step = Math.max(0, Math.min(MAX_STEP, dt));
        const completedCallbacks: (() => void)[] = [];

        this.tickActive(step);
        this.tickExiting(step, completedCallbacks);
        this.beamLayer.tick(step);

        for (const cb of completedCallbacks) cb();
    }

    abort(): void {
        const callbacks: (() => void)[] = [];
        if (this.active) {
            callbacks.push(this.active.onDone);
            this.active = null;
        }
        while (this.exiting.length > 0) {
            const item = this.exiting.pop()!;
            callbacks.push(item.onDone);
        }
        this.beamLayer.clear();
        if (this.auraGraphics?.isValid) this.auraGraphics.clear();
        if (this.auraNode?.isValid) this.auraNode.active = false;
        for (const cb of callbacks) cb();
    }

    dispose(): void {
        this.abort();
        this.beamLayer.dispose();
        if (this.auraNode?.isValid) this.auraNode.destroy();
    }

    inspect(): {
        active: boolean;
        cardId: string;
        kind: string;
        phase: ResolveShowcasePhase;
        exitingCount: number;
        activeBeams: number;
    } {
        return {
            active: !!this.active || this.exiting.length > 0,
            cardId: this.active?.id ?? '',
            kind: this.active?.kind ?? '',
            phase: this.active ? this.active.phase : this.exiting.length > 0 ? 'exiting' : 'idle',
            exitingCount: this.exiting.length,
            activeBeams: this.beamLayer.activeCount,
        };
    }

    private tickActive(step: number): void {
        const cur = this.active;
        if (!cur) return;
        if (!cur.card.isValid || !cur.card.node?.isValid) {
            this.active = null;
            this.clearAura();
            cur.onDone();
            return;
        }

        cur.elapsed += step;
        if (cur.phase === 'entering') {
            const t = Math.min(1, cur.elapsed / ENTER_SECONDS);
            const ease = 1 - Math.pow(1 - t, 3);
            cur.card.node.setPosition(
                cur.startX + (0 - cur.startX) * ease,
                cur.startY + (CENTER_Y - cur.startY) * ease,
                0
            );
            const s = cur.startScale + (CENTER_SCALE - cur.startScale) * ease;
            cur.card.node.setScale(s, s, 1);
            cur.card.node.angle = cur.startAngle * (1 - ease);
            this.drawAura(0.22 + 0.65 * ease, 0);

            if (t >= 1) {
                cur.phase = 'holding';
                cur.elapsed = 0;
                cur.pulseElapsed = 0;
            }
            return;
        }

        // Phase: holding in dead-center with subtle settlement pulse
        cur.pulseElapsed += step;
        const pulseT = Math.min(1, cur.pulseElapsed / 0.16);
        const pulseWave = Math.sin(pulseT * Math.PI);
        const scale = CENTER_SCALE + pulseWave * 0.06;
        cur.card.node.setPosition(0, CENTER_Y, 0);
        cur.card.node.setScale(scale, scale, 1);
        cur.card.node.angle = 0;
        this.drawAura(0.86, pulseWave);

        if (cur.elapsed >= HOLD_SECONDS) {
            this.promoteActiveToExit();
        }
    }

    private promoteActiveToExit(): void {
        const cur = this.active;
        if (!cur) return;
        this.active = null;
        this.clearAura();

        if (!cur.card.isValid || !cur.card.node?.isValid) {
            cur.onDone();
            return;
        }

        const start: Point2D = { x: cur.card.node.position.x, y: cur.card.node.position.y };
        const end = cur.exitEnd;
        const dx = end.x - start.x;
        const control: Point2D = {
            x: start.x + dx * 0.52,
            y: Math.max(start.y, end.y) + 64,
        };

        const useGrayBeam = !cur.quickFade && cur.destination === 'discard';
        const duration = cur.quickFade
            ? QUICK_EXIT_SECONDS
            : cur.destination === 'discard'
              ? DISCARD_BEAM_SECONDS
              : cur.destination === 'equipped'
                ? EQUIP_EXIT_SECONDS
                : EXHAUST_EXIT_SECONDS;

        if (useGrayBeam) {
            this.beamLayer.spawnBeam({
                start,
                control,
                end,
                tone: 'discard',
                delay: 0,
                duration,
                tailLength: 0.44,
                rippleOnArrive: true,
            });
        }

        this.exiting.push({
            card: cur.card,
            opacity: cur.opacity,
            id: cur.id,
            destination: cur.destination,
            quickFade: cur.quickFade,
            start,
            control,
            end,
            startScale: cur.card.node.scale.x || CENTER_SCALE,
            startAngle: cur.card.node.angle,
            duration,
            onArrive: cur.onArrive,
            onDone: cur.onDone,
            elapsed: 0,
            wasVisible: true,
        });
    }

    private tickExiting(step: number, completedCallbacks: (() => void)[]): void {
        for (let i = this.exiting.length - 1; i >= 0; i--) {
            const item = this.exiting[i];
            if (!item.card.isValid || !item.card.node?.isValid) {
                this.exiting.splice(i, 1);
                completedCallbacks.push(item.onDone);
                continue;
            }

            item.elapsed += step;
            const normT = Math.min(1, item.elapsed / item.duration);
            if (normT >= 1) {
                this.exiting.splice(i, 1);
                const arrive = item.onArrive;
                const done = item.onDone;
                completedCallbacks.push(() => {
                    arrive?.();
                    done();
                });
                continue;
            }

            if (!item.quickFade && item.destination === 'discard') {
                // Identical midpoint shrink + head-left tilt (+34 deg) + smoky-gray light beam handoff!
                const eased = easeFlightProgress('discard', normT);
                const vis = cardMidpointVisibility('discard', eased);
                if (!vis.visible) {
                    if (item.wasVisible) {
                        item.wasVisible = false;
                        item.card.node.setScale(0.001, 0.001, 1);
                        if (item.opacity) item.opacity.opacity = 0;
                    }
                    continue;
                }
                item.wasVisible = true;
                const pt = quadraticBezierPoint(item.start, item.control, item.end, eased);
                const scaled = vis.scale * item.startScale;
                item.card.node.setPosition(pt.x, pt.y, 0);
                item.card.node.setScale(scaled, scaled, 1);
                item.card.node.angle = cardFlightAngle('discard', eased, item.startAngle, 34);
                if (item.opacity) item.opacity.opacity = vis.opacity;
                continue;
            }

            if (!item.quickFade && item.destination === 'equipped') {
                const ease = normT < 0.5 ? 2 * normT * normT : 1 - Math.pow(-2 * normT + 2, 2) * 0.5;
                const pt = quadraticBezierPoint(item.start, item.control, item.end, ease);
                const scale = item.startScale + (0.24 - item.startScale) * ease;
                item.card.node.setPosition(pt.x, pt.y, 0);
                item.card.node.setScale(scale, scale, 1);
                item.card.node.angle = item.startAngle + (-16 - item.startAngle) * ease;
                if (item.opacity) item.opacity.opacity = Math.max(0, Math.round(255 * (1 - ease * 0.92)));
                continue;
            }

            // Exhausted / quickFade dissolve upward cleanly
            const ease = 1 - (1 - normT) * (1 - normT);
            const driftY = item.destination === 'exhausted' ? 42 * ease : 14 * ease;
            const scale = item.startScale * (1 - 0.16 * ease);
            item.card.node.setPosition(item.start.x, item.start.y + driftY, 0);
            item.card.node.setScale(scale, scale, 1);
            item.card.node.angle = item.startAngle * (1 - ease);
            if (item.opacity) item.opacity.opacity = Math.max(0, Math.round(255 * (1 - ease)));
        }
    }

    private resolveExitTarget(
        destination: CardDisposalDestination,
        targetWorld?: Vec3 | null
    ): Point2D {
        if (targetWorld) {
            const local = this.parentTransform.convertToNodeSpaceAR(targetWorld);
            return { x: local.x, y: local.y };
        }
        return destination === 'equipped'
            ? { x: -560, y: 170 }
            : destination === 'exhausted'
              ? { x: 0, y: CENTER_Y + 52 }
              : { x: 560, y: -300 };
    }

    private placeLayers(): void {
        if (!this.host?.isValid || !this.active?.card.node?.isValid) return;
        this.beamLayer.node.setSiblingIndex(0);
        const last = Math.max(0, this.host.children.length - 1);
        this.auraNode.setSiblingIndex(Math.max(1, last - 1));
        this.active.card.node.setSiblingIndex(last);
    }

    private clearAura(): void {
        if (this.auraGraphics?.isValid) this.auraGraphics.clear();
        if (this.auraNode?.isValid) this.auraNode.active = false;
    }

    private resolveOpacity(card: CardPresentation): UIOpacity | null {
        const target = card.node.getChildByName('Motion') ?? card.visualRoot ?? card.node;
        return target.getComponent(UIOpacity) ?? target.addComponent(UIOpacity);
    }

    private drawAura(intensity: number, pulse: number): void {
        if (!this.auraGraphics?.isValid || !this.auraNode.active) return;
        const g = this.auraGraphics;
        g.clear();
        if (intensity <= 0.02) return;

        const halfW = 104 + pulse * 10;
        const halfH = 156 + pulse * 13;
        const corner = 12;

        this.scratchColor.set(198, 166, 114, Math.round((34 + pulse * 44) * intensity));
        g.strokeColor = this.scratchColor;
        g.lineWidth = 8 + pulse * 4;
        g.roundRect(-halfW - 4, -halfH - 4, (halfW + 4) * 2, (halfH + 4) * 2, corner + 3);
        g.stroke();

        this.scratchColor.set(234, 198, 138, Math.round((92 + pulse * 96) * intensity));
        g.strokeColor = this.scratchColor;
        g.lineWidth = 1.6 + pulse * 0.9;
        g.roundRect(-halfW, -halfH, halfW * 2, halfH * 2, corner);
        g.stroke();
    }
}
