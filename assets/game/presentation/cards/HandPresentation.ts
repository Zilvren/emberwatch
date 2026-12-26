import { activeEffects } from '../../core/state/SuitState';
import motion from '../../../config/presentation/motion.json';
import { chargesRage } from '../../core/content/CardCatalog';
import {
    _decorator,
    Component,
    EventMouse,
    game as engine,
    instantiate,
    Node,
    Prefab,
    Tween,
    UIOpacity,
    UITransform,
    Vec2,
    Vec3,
} from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { battleEnemies, bloodErosionDamage } from '../../core/queries/BattleQueries';
import { DeckStackGraphic } from '../primitives/DeckStackGraphic';
import { dispatchAction } from '../ui/UIEvents';
import { CardInteraction } from './CardInteraction';
import { CardLightBeamLayer } from './CardLightBeamLayer';
import { isTargetedCardEffect } from './CardTargetArrowMath';
import {
    cardFlightAngle,
    cardMidpointVisibility,
    classifyEndTurnFate,
    discardArcPlan,
    drawArcPlan,
    easeFlightProgress,
    battleHandSlots,
    hoverNeighborOffsets,
    isPointInCardLocalRect,
    pickHoveredCardId,
    quadraticBezierPoint,
    HandSlotMotion,
    RESHUFFLE_LEAD_SECONDS,
    shouldAnimateReshuffle,
    VANISH_SECONDS,
    type CardFlightPlan,
    type HandHoverCandidate,
    type HandSlotPose,
    type Point2D,
} from './CardMotionCurves';
import { CardPresentation } from './CardPresentation';
import { suitHandContext } from './SuitCardContext';
import { phrases } from '../InterfaceText';
const say = phrases('HandPresentation');
const { ccclass, property } = _decorator;

export type HandCardSound = 'card-draw' | 'card-discard';

const MAX_CARD_POOL = 10;
const MAX_FRAME_STEP = 0.033;

type ActiveCardFlight =
    | {
          kind: 'draw';
          id: string;
          card: CardPresentation;
          plan: CardFlightPlan;
          slot: HandSlotMotion;
          opacity: UIOpacity | null;
          epoch: number;
          elapsed: number;
          started: boolean;
          wasVisible: boolean;
      }
    | {
          kind: 'discard';
          id: string;
          card: CardPresentation;
          plan: CardFlightPlan;
          opacity: UIOpacity | null;
          epoch: number;
          elapsed: number;
          started: boolean;
          wasVisible: boolean;
          onFinish: () => void;
      }
    | {
          kind: 'vanish';
          id: string;
          card: CardPresentation;
          startX: number;
          startY: number;
          startZ: number;
          startScale: number;
          duration: number;
          opacity: UIOpacity | null;
          epoch: number;
          elapsed: number;
          onFinish: () => void;
      };

interface ScheduledPulse {
    delay: number;
    elapsed: number;
    epoch: number;
    pile: Node | null;
    kind: 'draw' | 'discard';
}

@ccclass('HandPresentation')
export class HandPresentation extends Component {
    @property(Prefab) cardTemplate: Prefab | null = null;
    @property(Node) dragLayer: Node | null = null;
    @property spacing = motion.cards.spacing;
    @property fanCurve = motion.cards.fanCurve;
    @property fanAngle = motion.cards.fanAngle;
    @property hoverLift = motion.cards.hoverLift;
    @property hoverScale = motion.cards.hoverScale;
    drawPileNode: Node | null = null;
    discardPileNode: Node | null = null;
    onCardSound?: (kind: HandCardSound) => void;
    private cards = new Map<string, CardPresentation>();
    private cardPool: CardPresentation[] = [];
    private resolvingIds = new Set<string>();
    private instantiatedCount = 0;
    private poolReuseCount = 0;
    private readonly slotsById = new Map<string, HandSlotMotion>();
    private dealingIds = new Set<string>();
    private readonly queuedDraws = new Set<string>();
    private flights: ActiveCardFlight[] = [];
    private scheduledPulses: ScheduledPulse[] = [];
    private beamLayer: CardLightBeamLayer | null = null;
    private discarding = false;
    private motionEpoch = 0;
    private prevDrawCount = -1;
    private prevDiscardCount = -1;
    private lastDrawAnimatedCount = 0;
    private lastDiscardAnimatedCount = 0;
    private lastReshuffleAnimated = false;
    private layoutKey = '';
    private availableWidth = Infinity;
    private game: GameReadModel | null = null;
    private selected = '';
    private aimedCard = '';
    private aimedSlot?: number;
    private locked = false;
    private reduced = false;
    private battle: GameReadModel['battle'] = null;
    private canvas: HTMLCanvasElement | null = null;
    private rightCancelActive = false;
    private lastPointerUI: Vec2 | null = null;
    private hoveredId = '';
    private focusedCard = '';
    private reflowing = false;
    private readonly hoverScratch = new Vec3();

    onEnable(): void {
        if (typeof window === 'undefined') return;
        this.canvas = engine.canvas;
        this.canvas?.addEventListener('mousedown', this.onRightDown, true);
        this.canvas?.addEventListener('contextmenu', this.onContextMenu, true);
        this.canvas?.addEventListener('pointerleave', this.onCanvasPointerLeave, true);
        window.addEventListener('mouseup', this.onRightUp, true);
    }

    onDisable(): void {
        this.stopAllMotions();
        this.resolvingIds.clear();
        this.hoveredId = '';
        this.focusedCard = '';
        this.lastPointerUI = null;
        this.canvas?.removeEventListener('mousedown', this.onRightDown, true);
        this.canvas?.removeEventListener('contextmenu', this.onContextMenu, true);
        this.canvas?.removeEventListener('pointerleave', this.onCanvasPointerLeave, true);
        if (typeof window !== 'undefined') window.removeEventListener('mouseup', this.onRightUp, true);
        this.canvas = null;
        this.rightCancelActive = false;
    }

    onDestroy(): void {
        this.stopAllMotions();
        for (const card of this.cardPool) {
            if (card.isValid && card.node?.isValid) card.node.destroy();
        }
        this.cardPool.length = 0;
        this.beamLayer?.dispose();
        this.beamLayer = null;
    }

    update(dt: number): void {
        if (
            !this.flights.length &&
            !this.scheduledPulses.length &&
            !this.beamLayer?.activeCount &&
            !this.reflowing
        ) {
            return;
        }
        // Single shared frame clock (capped at 33ms) keeps card transforms & light beams in 1:1 sub-pixel lockstep.
        const step = Math.max(0, Math.min(MAX_FRAME_STEP, dt));
        const pendingCallbacks: (() => void)[] = [];
        const moving = this.reflowing;
        if (moving) this.tickReflow(step);
        this.tickFlights(step, pendingCallbacks);
        this.tickScheduledPulses(step);
        this.beamLayer?.tick(step);
        if (moving && !this.discarding && this.lastPointerUI) this.syncPointerHover();
        for (const cb of pendingCallbacks) cb();
    }

    private tickReflow(step: number): void {
        this.reflowing = false;
        for (const [id, slot] of this.slotsById) {
            if (!slot.moving) continue;
            slot.tick(step);
            if (slot.moving) this.reflowing = true;
            // Flying and dragged cards have their own transforms until they return to the fan.
            const card = this.cards.get(id);
            if (this.dealingIds.has(id) || !card?.isValid || card.node.parent !== this.node) continue;
            this.placeCard(card, slot);
        }
    }

    private placeCard(card: CardPresentation, slot: HandSlotMotion): void {
        card.node.setPosition(slot.x, slot.y, 0);
        card.node.setScale(slot.scale, slot.scale, 1);
        card.node.angle = slot.angle;
        card.getComponent(CardInteraction)?.syncHandPose();
    }

    private ensureBeamLayer(): CardLightBeamLayer {
        if (!this.beamLayer) this.beamLayer = new CardLightBeamLayer(this.node);
        return this.beamLayer;
    }

    private canRightClickCancel(): boolean {
        return (
            this.node.activeInHierarchy &&
            !this.locked &&
            !this.discarding &&
            this.game?.phase === 'battle' &&
            !this.game.battle?.cardChoice &&
            !activeEffects(this.game.battle)?.choice
        );
    }

    // Slay the Spire 2 ergonomics: right-click cancels drag or deselects active attack card.
    private onRightDown = (event: MouseEvent): void => {
        if (event.button !== EventMouse.BUTTON_RIGHT || !this.canRightClickCancel()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        this.rightCancelActive = true;
        let cancelled = false;
        for (const card of this.cards.values()) {
            if (card.getComponent(CardInteraction)?.cancelActive()) cancelled = true;
        }
        if (this.selected) {
            dispatchAction(this.node, { id: 'card-cancel', payload: '' });
            cancelled = true;
        }
        if (cancelled) {
            for (const card of this.cards.values()) card.emitTooltip(false, this.reduced);
            this.syncPointerHover(true);
        }
    };

    private onRightUp = (event: MouseEvent): void => {
        if (event.button !== EventMouse.BUTTON_RIGHT || !this.rightCancelActive) return;
        this.rightCancelActive = false;
        event.preventDefault();
        event.stopImmediatePropagation();
    };

    private onContextMenu = (event: MouseEvent): void => {
        if (!this.canRightClickCancel()) return;
        event.preventDefault();
    };

    private onCanvasPointerLeave = (): void => {
        this.updatePointerHover(null);
    };

    /**
     * Authoritative capture-phase pointer hover evaluation.
     * Bypasses Cocos NodeEventProcessor's stale previousMouseIn on pooled nodes,
     * dropped MOUSE_ENTER during draw flights, and stationary-cursor reflow misses.
     */
    updatePointerHover(point: Vec2 | null): void {
        this.focusedCard = '';
        if (point) {
            if (!this.lastPointerUI) this.lastPointerUI = point.clone();
            else this.lastPointerUI.set(point);
        } else {
            this.lastPointerUI = null;
        }
        this.syncPointerHover();
    }

    private localHit(node: Node, point: Vec2): Vec3 | null {
        if (!node.isValid || !node.activeInHierarchy) return null;
        const transform = node.getComponent(UITransform);
        if (!transform) return null;
        this.hoverScratch.set(point.x, point.y, 0);
        const local = transform.convertToNodeSpaceAR(this.hoverScratch);
        return isPointInCardLocalRect(
            local.x,
            local.y,
            transform.width,
            transform.height,
            transform.anchorX,
            transform.anchorY
        ) ? local : null;
    }

    private syncFanOrder(): void {
        const hand = (this.game?.battle?.hand ?? []).filter((entry) => !this.resolvingIds.has(entry.id));
        if (this.beamLayer?.node.isValid) this.beamLayer.node.setSiblingIndex(0);
        const offset = this.beamLayer ? 1 : 0;
        hand.forEach((entry, i) => {
            const card = this.cards.get(entry.id);
            if (!card?.isValid || !card.node?.isValid || card.node.parent !== this.node) return;
            card.node.setSiblingIndex(offset + i);
        });
        const raise = (id: string) => {
            if (!id || this.resolvingIds.has(id)) return;
            const card = this.cards.get(id);
            if (card?.isValid && card.node?.isValid && card.node.parent === this.node) {
                card.node.setSiblingIndex(this.node.children.length - 1);
            }
        };
        if (this.selected && this.selected !== this.hoveredId) raise(this.selected);
        if (this.hoveredId) raise(this.hoveredId);
    }

    get acceptingFocus(): boolean {
        return !this.locked && !this.discarding && !this.dealingIds.size && !this.queuedDraws.size;
    }

    focusCard(id: string): void {
        this.lastPointerUI = null;
        this.focusedCard = id;
        this.syncPointerHover();
    }

    private syncPointerHover(forceOrder = false): void {
        for (const card of this.cards.values()) {
            if (card.isValid && card.getComponent(CardInteraction)?.hasActiveGesture()) return;
        }
        const canHover =
            this.node.activeInHierarchy &&
            !this.locked &&
            !this.discarding &&
            this.game?.phase === 'battle' &&
            !this.game.battle?.cardChoice &&
            !!this.lastPointerUI &&
            this.lastPointerUI.y >= this.node.worldPosition.y;

        let nextHoveredId = this.acceptingFocus && this.cards.has(this.focusedCard)
            ? this.focusedCard : '';
        if (canHover && this.lastPointerUI) {
            const hand = this.game?.battle?.hand ?? [];
            const candidates: HandHoverCandidate[] = [];
            for (const entry of hand) {
                if (this.resolvingIds.has(entry.id) || this.dealingIds.has(entry.id)) continue;
                const card = this.cards.get(entry.id);
                if (!card?.isValid || !card.node?.isValid || !card.node.activeInHierarchy) continue;
                const base = this.localHit(card.node, this.lastPointerUI);
                // Use the stationary name band even as the actual label rises.
                // Its visible portion belongs to the frontmost resting card.
                const insideName = !!base && base.y <= card.restingTitleTop();
                const insideLifted =
                    entry.id === this.hoveredId &&
                    !!card.visualRoot &&
                    !!this.localHit(card.visualRoot, this.lastPointerUI);
                candidates.push({ id: entry.id, insideBase: !!base, insideLifted, insideName });
            }
            nextHoveredId = pickHoveredCardId(candidates, this.hoveredId);
        }

        const changed = nextHoveredId !== this.hoveredId;
        this.hoveredId = nextHoveredId;
        const activeHand = (this.game?.battle?.hand ?? []).filter(
            (entry) => !this.resolvingIds.has(entry.id) && !this.dealingIds.has(entry.id)
        );
        const hoveredIndex = nextHoveredId ? activeHand.findIndex((entry) => entry.id === nextHoveredId) : -1;
        const activeSlots = activeHand
            .map((entry) => this.slotsById.get(entry.id)?.target)
            .filter((slot): slot is HandSlotPose => !!slot);
        const sampleCard = activeHand.length ? this.cards.get(activeHand[0].id) : undefined;
        const cardWidth = sampleCard?.node.getComponent(UITransform)?.width ?? 174;
        const pushes =
            hoveredIndex >= 0 && activeSlots.length === activeHand.length
                ? hoverNeighborOffsets(activeSlots, hoveredIndex, cardWidth, this.hoverScale)
                : [];
        const pushById = new Map<string, number>();
        activeHand.forEach((entry, index) => pushById.set(entry.id, pushes[index] ?? 0));
        for (const [id, card] of this.cards) {
            if (this.resolvingIds.has(id) || !card.isValid || !card.node?.isValid) continue;
            card.node.getComponent(CardInteraction)?.setExternalHover(id === nextHoveredId, pushById.get(id) ?? 0);
        }
        if (changed || forceOrder) {
            this.syncFanOrder();
        }
    }

    refresh(
        game: GameReadModel,
        selected: string,
        locked: boolean,
        reduced: boolean,
        restoring = false
    ): void {
        const sameBattle = this.battle === game.battle;
        if (this.discarding && sameBattle) {
            this.game = game;
            this.selected = selected;
            this.locked = locked;
            this.reduced = reduced;
            return;
        }
        if (!sameBattle) {
            this.aimedCard = '';
            this.aimedSlot = undefined;
            this.stopAllMotions();
            this.resolvingIds.clear();
            for (const card of this.cards.values()) this.recycleCard(card);
            this.cards.clear();
            this.slotsById.clear();
            this.layoutKey = '';
            this.battle = game.battle;
            this.prevDrawCount = -1;
            this.prevDiscardCount = -1;
        } else if (restoring || (reduced && !this.reduced)) {
            this.stopAllMotions();
        }
        this.game = game;
        this.selected = selected;
        this.locked = locked;
        this.reduced = reduced;
        const hand = game.battle?.hand ?? [];
        const firstTarget = game.battle && battleEnemies(game.battle).find((member) => member.hp > 0);
        const ids = hand.map((c) => c.id);
        const key = ids.filter((id) => !this.resolvingIds.has(id)).join('|');
        const rageWeaponEquipped =
            !!game.battle &&
            (game.battle.weapons ?? (game.battle.weapon ? [game.battle.weapon] : [])).some(
                (weapon) => chargesRage(game.content.cards[weapon.kind])
            );

        for (const [id, card] of this.cards) {
            if (this.resolvingIds.has(id)) continue;
            if (ids.indexOf(id) < 0) {
                this.cancelFlightForId(id);
                this.dealingIds.delete(id);
                this.slotsById.delete(id);
                this.cards.delete(id);
                this.recycleCard(card);
            }
        }

        const newlyDrawnIds = new Set<string>();
        const instantiatedBefore = this.instantiatedCount;
        hand.forEach((entry) => {
            if (this.resolvingIds.has(entry.id)) return;
            let card = this.cards.get(entry.id);
            if (!card) {
                card = this.acquireCard(entry.id);
                this.cards.set(entry.id, card);
                newlyDrawnIds.add(entry.id);
            }
            const suit = suitHandContext(game, entry, this.aimedCard === entry.id ? this.aimedSlot : undefined);
            card.configure(
                entry.kind,
                game.cardBlocked(entry),
                selected === entry.id ? say('target') : '',
                entry.id,
                game.content.cards,
                say('costUnit'),
                {
                    field: true,
                    labyrinth: true,
                    suit,
                    labyrinthCatalog: game.content.catalog.labyrinth,
                    profession: game.profession,
                    bloodErosionDamage: firstTarget ? bloodErosionDamage(firstTarget) : 0,
                    damage:
                        !suit && game.content.cards[entry.kind].effect.type === 'damage' &&
                        !(
                            game.battle?.rage !== undefined &&
                            !!game.content.cards[entry.kind].effect.rage &&
                            game.battle.rage >= game.content.cards[entry.kind].effect.rage!.threshold
                        )
                            ? game.attackDamage(entry.kind)
                            : undefined,
                    cost: suit?.preview?.cost ?? game.cardCost(entry.kind, entry.id),
                    conditionState: suit && game.content.cards[entry.kind].suit === undefined
                        ? undefined : game.cardConditionState(entry),
                    reduced,
                    rageReady:
                        rageWeaponEquipped &&
                        !!game.content.cards[entry.kind].effect.rage &&
                        game.battle.rage !== undefined &&
                        game.battle.rage >= game.content.cards[entry.kind].effect.rage!.threshold,
                }
            );
            card.setSelected(selected === entry.id);
            if (!newlyDrawnIds.has(entry.id) && !this.dealingIds.has(entry.id)) {
                card.node.getComponent(CardInteraction)?.sync();
            }
        });
        const instantiatedNow = this.instantiatedCount - instantiatedBefore;

        const drawCount = game.battle?.draw.length ?? 0;
        const discardCount = game.battle?.discard.length ?? 0;
        const shouldReshuffle =
            sameBattle &&
            !reduced &&
            !restoring &&
            shouldAnimateReshuffle(
                this.prevDrawCount,
                this.prevDiscardCount,
                drawCount,
                discardCount,
                newlyDrawnIds.size
            );
        const reshuffleCards = Math.min(5, Math.max(2, this.prevDiscardCount));
        this.prevDrawCount = drawCount;
        this.prevDiscardCount = discardCount;

        if (key !== this.layoutKey || newlyDrawnIds.size > 0) {
            if (shouldReshuffle) {
                this.animateReshuffle(reshuffleCards);
            }
            if (newlyDrawnIds.size > 0 && reduced && !restoring) {
                this.onCardSound?.('card-draw');
            }
            // Brief 40ms GPU settle buffer ONLY on cold prefab instantiation (Battle 1 Turn 1);
            // Turn 2+ pooled draws launch with 0ms latency and zero instantiate() stutter.
            const settleLead = instantiatedNow > 0 ? 0.04 : 0;
            this.arrange(
                newlyDrawnIds,
                reduced || restoring,
                (shouldReshuffle ? RESHUFFLE_LEAD_SECONDS : 0) + settleLead
            );
        }
        this.layoutKey = key;
        this.syncPointerHover(true);
    }

    hasEndTurnDiscard(game: GameReadModel): boolean {
        const b = game.battle;
        if (!b || !b.hand.length) return false;
        const retained = b.calm?.retained;
        return b.hand.some((entry) => entry.id !== retained && this.cards.has(entry.id));
    }

    /**
     * Sweeps non-retained hand cards along snappy arcs into the bottom-right discard pile
     * (temporary weapon cards vanish upward like embers; retained cards glide to center).
     */
    playEndTurnDiscard(game: GameReadModel, reduced: boolean, onComplete: () => void): void {
        const b = game.battle;
        if (!b || reduced || !this.discardPileNode || !this.hasEndTurnDiscard(game)) {
            this.discarding = false;
            onComplete();
            return;
        }
        this.stopAllMotions();
        this.discarding = true;
        this.locked = true;
        const epoch = this.motionEpoch;
        const destination = this.pilePointInHand(this.discardPileNode);
        const retainedId = b.calm?.retained;

        const toDiscard: { id: string; card: CardPresentation; start: HandSlotPose }[] = [];
        const toVanish: { id: string; card: CardPresentation }[] = [];
        const toRetain: CardPresentation[] = [];

        for (const entry of b.hand) {
            const card = this.cards.get(entry.id);
            if (!card) continue;
            card.emitTooltip(false, reduced);
            card.setHovered(false);
            card.setSelected(false);
            card.getComponent(CardInteraction)?.cancelGesture();
            const isFist = !!game.content.cards[entry.kind]?.fist;
            const suitRetained = (activeEffects(b)?.turn.retained.indexOf(entry.id) ?? -1) >= 0;
            const fate = classifyEndTurnFate(entry, suitRetained ? entry.id : retainedId, isFist);
            if (fate !== 'retain') {
                this.slotsById.delete(entry.id);
                card.getComponent(CardInteraction)?.resetPose();
            }
            if (fate === 'retain') {
                toRetain.push(card);
            } else if (fate === 'vanish') {
                toVanish.push({ id: entry.id, card });
            } else {
                const start: HandSlotPose = {
                    x: card.node.position.x,
                    y: card.node.position.y,
                    angle: card.node.angle,
                    scale: card.node.scale.x,
                };
                toDiscard.push({ id: entry.id, card, start });
            }
        }

        if (!toDiscard.length && !toVanish.length) {
            this.discarding = false;
            onComplete();
            return;
        }

        // Right-to-left cascading sweep into the bottom-right discard pile
        toDiscard.sort((a, bItem) => bItem.start.x - a.start.x);
        this.lastDiscardAnimatedCount = toDiscard.length;

        let remaining = toDiscard.length + toVanish.length;
        const finishOne = () => {
            if (!this.isValid || this.motionEpoch !== epoch) return;
            remaining -= 1;
            if (remaining <= 0) {
                this.discarding = false;
                this.layoutKey = '';
                onComplete();
            }
        };

        // Retained cards form their own fan while the others leave.
        if (toRetain.length) {
            const slots = this.handSlots(toRetain.length, toRetain[0]);
            toRetain.forEach((kept, i) => {
                kept.getComponent(CardInteraction)?.setExternalHover(false);
                this.moveSlot(kept.cardId, slots[i], false);
            });
        }

        // Non-fist temporary weapon cards drift gently upward and dissolve like embers
        for (const item of toVanish) {
            const { id, card } = item;
            const opacity = this.visualOpacity(card);
            const startPos = card.node.position;
            this.flights.push({
                kind: 'vanish',
                id,
                card,
                startX: startPos.x,
                startY: startPos.y,
                startZ: startPos.z,
                startScale: card.node.scale.x,
                duration: VANISH_SECONDS,
                opacity,
                epoch,
                elapsed: 0,
                onFinish: finishOne,
            });
        }

        // Discarded cards shrink to invisible near the arc midpoint and pour as smoky-gray light beams into discardPile
        const beams = this.ensureBeamLayer();
        toDiscard.forEach((item, orderIndex) => {
            const { id, card, start } = item;
            const plan = discardArcPlan(start, destination, orderIndex);
            const opacity = this.visualOpacity(card);
            if (opacity) opacity.opacity = 255;
            beams.spawnBeam({
                start: plan.start,
                control: plan.control,
                end: plan.end,
                tone: 'discard',
                delay: plan.delay,
                duration: plan.duration,
                tailLength: 0.44,
                rippleOnArrive: true,
            });
            this.flights.push({
                kind: 'discard',
                id,
                card,
                plan,
                opacity,
                epoch,
                elapsed: 0,
                started: false,
                wasVisible: true,
                onFinish: finishOne,
            });
        });
    }

    fitWidth(width: number): void {
        if (this.availableWidth === width) return;
        this.availableWidth = width;
        if (!this.discarding) {
            this.arrange(new Set(), this.reduced, 0);
        }
    }

    cancelGestures(): void {
        for (const card of this.cards.values()) card.getComponent(CardInteraction)?.cancelGesture();
    }

    private handSlots(count: number, card: CardPresentation): HandSlotPose[] {
        return battleHandSlots(count, this.availableWidth, card.node.getComponent(UITransform)!, {
            ...motion.cards,
            fanCurve: this.fanCurve,
            fanAngle: this.fanAngle,
            hoverScale: this.hoverScale,
        });
    }

    private moveSlot(id: string, target: HandSlotPose, instant: boolean): HandSlotMotion {
        let slot = this.slotsById.get(id);
        if (!slot) {
            slot = new HandSlotMotion(target);
            this.slotsById.set(id, slot);
        } else {
            slot.moveTo(target, instant);
        }
        if (slot.moving) this.reflowing = true;
        return slot;
    }

    /** Make room for each incoming card as its beam starts, including after a reshuffle. */
    private layoutFan(instant: boolean, launchingId?: string): void {
        const hand = (this.game?.battle?.hand ?? []).filter(
            ({ id }) => !this.resolvingIds.has(id) && !this.queuedDraws.has(id)
        );
        const first = hand.length && this.cards.get(hand[0].id);
        if (!first) return;
        const slots = this.handSlots(hand.length, first);
        hand.forEach(({ id }, i) => {
            const target = slots[i];
            this.moveSlot(id, target, instant || id === launchingId);
            if (this.game?.battle?.suit) {
                this.cards.get(id)?.setVisibleStrip(112 * (1 + (target.textWidthRatio ?? 1)));
            }
        });
    }

    private arrange(newlyDrawnIds: ReadonlySet<string>, instant: boolean, baseDelay: number): void {
        const hand = (this.game?.battle?.hand ?? []).filter((entry) => !this.resolvingIds.has(entry.id));
        if (!hand.length) return;
        const firstCard = this.cards.get(hand[0].id);
        if (!firstCard) return;
        const canFlyDraw = !instant && !!this.drawPileNode && newlyDrawnIds.size > 0;
        const drawOrigin = canFlyDraw ? this.pilePointInHand(this.drawPileNode!) : null;
        if (canFlyDraw && newlyDrawnIds.size > 1) {
            // Reserve the first arrival immediately so playing a draw card never makes the
            // remaining hand grow for a single frame. Later arrivals follow the deal cadence.
            const destinations = this.handSlots(hand.length, firstCard);
            let first = true;
            hand.forEach(({ id }, i) => {
                if (!newlyDrawnIds.has(id)) return;
                if (!first) {
                    this.queuedDraws.add(id);
                    this.moveSlot(id, destinations[i], true);
                }
                first = false;
            });
        }
        this.layoutFan(instant);
        if (newlyDrawnIds.size > 0) {
            this.lastDrawAnimatedCount = canFlyDraw ? newlyDrawnIds.size : 0;
        }
        const epoch = this.motionEpoch;
        const beams = canFlyDraw ? this.ensureBeamLayer() : null;
        if (this.beamLayer?.node.isValid) this.beamLayer.node.setSiblingIndex(0);
        let staggerIndex = 0;

        hand.forEach((entry, i) => {
            const card = this.cards.get(entry.id);
            const slot = this.slotsById.get(entry.id);
            if (!card || !slot) return;
            if (card.getComponent(CardInteraction)?.hasActiveGesture()) return;
            if (card.node.parent !== this.node) card.node.setParent(this.node);
            card.node.setSiblingIndex(this.beamLayer ? i + 1 : i);

            if (newlyDrawnIds.has(entry.id)) {
                if (!canFlyDraw || !drawOrigin) {
                    Tween.stopAllByTarget(card.node);
                    card.node.active = true;
                    this.placeCard(card, slot);
                    card.getComponent(CardInteraction)?.sync();
                    const opacity = this.visualOpacity(card);
                    if (opacity) opacity.opacity = 255;
                    if (!instant) card.playDraw(false);
                    return;
                }

                const plan = drawArcPlan(drawOrigin, slot, staggerIndex++, baseDelay);
                const opacity = this.visualOpacity(card);
                this.dealingIds.add(entry.id);
                Tween.stopAllByTarget(card.node);
                // Keep card.node.active = true during flight (zero onEnable/onDisable tree-walk hitch at midpoint,
                // and preserves condition-gem breathing tweens); opacity=0 + micro-scale hides cleanly with 0 draw cost.
                card.node.active = true;
                card.node.setPosition(plan.start.x, plan.start.y, 0);
                card.node.setScale(0.001, 0.001, 1);
                card.node.angle = plan.startAngle;
                if (opacity) opacity.opacity = 0;

                beams?.spawnBeam({
                    start: plan.start,
                    control: plan.control,
                    end: slot,
                    tone: 'draw',
                    delay: plan.delay,
                    duration: plan.duration,
                    tailLength: 0.48,
                    rippleOnStart: true,
                });

                this.flights.push({
                    kind: 'draw',
                    id: entry.id,
                    card,
                    plan,
                    slot,
                    opacity,
                    epoch,
                    elapsed: 0,
                    started: false,
                    wasVisible: false,
                });
                return;
            }

            if (this.dealingIds.has(entry.id)) return;
            this.placeCard(card, slot);
            card.getComponent(CardInteraction)?.sync();
        });
        this.syncPointerHover(true);
    }

    private animateReshuffle(cardCount: number): void {
        if (!this.drawPileNode || !this.discardPileNode) return;
        const start = this.pilePointInHand(this.discardPileNode);
        const end = this.pilePointInHand(this.drawPileNode);
        const beams = this.ensureBeamLayer();
        const epoch = this.motionEpoch;
        this.lastReshuffleAnimated = true;
        this.pulsePile(this.discardPileNode, 'draw');

        const streamCount = Math.min(4, Math.max(2, cardCount));
        for (let i = 0; i < streamCount; i++) {
            const control: Point2D = {
                x: (start.x + end.x) * 0.5 + (i - (streamCount - 1) / 2) * 34,
                y: Math.max(start.y, end.y) + 152 + i * 18,
            };
            beams.spawnBeam({
                start,
                control,
                end,
                tone: 'reshuffle',
                delay: i * motion.flight.reshuffleGap,
                duration: motion.flight.reshuffleTime,
                tailLength: 0.42,
                widthScale: 0.88,
                rippleOnStart: i === 0,
                rippleOnArrive: i === streamCount - 1,
            });
        }
        this.scheduledPulses.push({
            delay: motion.flight.reshuffleTime + (streamCount - 1) * motion.flight.reshuffleGap,
            elapsed: 0,
            epoch,
            pile: this.drawPileNode,
            kind: 'discard',
        });
    }

    private tickFlights(step: number, pendingCallbacks: (() => void)[]): void {
        for (let i = this.flights.length - 1; i >= 0; i--) {
            const flight = this.flights[i];
            if (flight.epoch !== this.motionEpoch || !flight.card.isValid || !flight.card.node?.isValid) {
                this.flights.splice(i, 1);
                continue;
            }

            if (flight.kind === 'draw') {
                flight.elapsed += step;
                const activeTime = flight.elapsed - flight.plan.delay;
                if (activeTime <= 0) continue;

                if (!flight.started) {
                    flight.started = true;
                    if (this.queuedDraws.delete(flight.id)) this.layoutFan(false, flight.id);
                    this.pulsePile(this.drawPileNode, 'draw');
                    this.onCardSound?.('card-draw');
                }

                const normT = Math.min(1, activeTime / flight.plan.duration);
                if (normT >= 1) {
                    this.flights.splice(i, 1);
                    this.dealingIds.delete(flight.id);
                    this.placeCard(flight.card, flight.slot);
                    if (flight.opacity) flight.opacity.opacity = 255;
                    flight.card.node.getComponent(CardInteraction)?.sync();
                    this.syncPointerHover(true);
                    continue;
                }

                const eased = easeFlightProgress('draw', normT);
                const vis = cardMidpointVisibility('draw', eased);
                if (!vis.visible) {
                    if (flight.wasVisible) {
                        flight.wasVisible = false;
                        flight.card.node.setScale(0.001, 0.001, 1);
                        if (flight.opacity) flight.opacity.opacity = 0;
                    }
                    continue;
                }
                flight.wasVisible = true;
                const pt = quadraticBezierPoint(
                    flight.plan.start,
                    flight.plan.control,
                    flight.slot,
                    eased
                );
                flight.card.node.setPosition(pt.x, pt.y, 0);
                const scale = vis.scale * flight.slot.scale;
                flight.card.node.setScale(scale, scale, 1);
                flight.card.node.angle = cardFlightAngle(
                    'draw',
                    eased,
                    flight.plan.startAngle,
                    flight.slot.angle
                );
                if (flight.opacity) flight.opacity.opacity = vis.opacity;
                continue;
            }

            if (flight.kind === 'discard') {
                flight.elapsed += step;
                const activeTime = flight.elapsed - flight.plan.delay;
                if (activeTime <= 0) continue;

                if (!flight.started) {
                    flight.started = true;
                    flight.card.node.setSiblingIndex(this.node.children.length - 1);
                    this.onCardSound?.('card-discard');
                }

                const normT = Math.min(1, activeTime / flight.plan.duration);
                if (normT >= 1) {
                    this.flights.splice(i, 1);
                    this.pulsePile(this.discardPileNode, 'discard');
                    this.cards.delete(flight.id);
                    this.recycleCard(flight.card);
                    pendingCallbacks.push(flight.onFinish);
                    continue;
                }

                const eased = easeFlightProgress('discard', normT);
                const vis = cardMidpointVisibility('discard', eased);
                if (!vis.visible) {
                    if (flight.wasVisible) {
                        flight.wasVisible = false;
                        flight.card.node.setScale(0.001, 0.001, 1);
                        if (flight.opacity) flight.opacity.opacity = 0;
                    }
                    continue;
                }
                flight.wasVisible = true;
                const pt = quadraticBezierPoint(
                    flight.plan.start,
                    flight.plan.control,
                    flight.plan.end,
                    eased
                );
                flight.card.node.setPosition(pt.x, pt.y, 0);
                const scale = vis.scale * flight.plan.startScale;
                flight.card.node.setScale(scale, scale, 1);
                flight.card.node.angle = cardFlightAngle(
                    'discard',
                    eased,
                    flight.plan.startAngle,
                    flight.plan.endAngle
                );
                if (flight.opacity) flight.opacity.opacity = vis.opacity;
                continue;
            }

            // Vanish flight (temporary non-fist weapon cards dissolve upward)
            flight.elapsed += step;
            const normT = Math.min(1, flight.elapsed / flight.duration);
            if (normT >= 1) {
                this.flights.splice(i, 1);
                this.cards.delete(flight.id);
                this.recycleCard(flight.card);
                pendingCallbacks.push(flight.onFinish);
                continue;
            }
            const u = 1 - (1 - normT) * (1 - normT);
            flight.card.node.setPosition(flight.startX, flight.startY + 28 * u, flight.startZ);
            const s = flight.startScale * (1 - 0.18 * u);
            flight.card.node.setScale(s, s, 1);
            if (flight.opacity) flight.opacity.opacity = Math.round(255 * (1 - u));
        }
    }

    private tickScheduledPulses(step: number): void {
        for (let i = this.scheduledPulses.length - 1; i >= 0; i--) {
            const pulse = this.scheduledPulses[i];
            if (pulse.epoch !== this.motionEpoch) {
                this.scheduledPulses.splice(i, 1);
                continue;
            }
            pulse.elapsed += step;
            if (pulse.elapsed >= pulse.delay) {
                this.scheduledPulses.splice(i, 1);
                this.pulsePile(pulse.pile, pulse.kind);
            }
        }
    }

    private acquireCard(id: string): CardPresentation {
        let card: CardPresentation | undefined;
        while (this.cardPool.length > 0 && !card) {
            const candidate = this.cardPool.pop()!;
            if (candidate.isValid && candidate.node?.isValid) {
                card = candidate;
                this.poolReuseCount += 1;
            }
        }
        if (!card) {
            if (!this.cardTemplate) throw new Error('Hand card prefab is not assigned.');
            const node = instantiate(this.cardTemplate);
            this.node.addChild(node);
            card = node.getComponent(CardPresentation)!;
            this.instantiatedCount += 1;
        }
        if (card.node.parent !== this.node) {
            card.node.setParent(this.node);
        }
        card.resetMotion();
        card.cardId = id;
        card.node.setScale(1, 1, 1);
        card.node.angle = 0;
        const opacity = this.visualOpacity(card);
        if (opacity) opacity.opacity = 255;
        card.node.active = true;
        this.bindInput(card);
        return card;
    }

    private recycleCard(card: CardPresentation): void {
        if (!card.isValid || !card.node?.isValid) return;
        Tween.stopAllByTarget(card.node);
        card.resetMotion();
        card.emitTooltip(false, this.reduced);
        card.setHovered(false);
        card.setSelected(false);
        card.setExpanded(false);
        card.getComponent(CardInteraction)?.resetPose();
        card.cardId = '';
        const opacity = this.visualOpacity(card);
        if (opacity) opacity.opacity = 255;
        card.node.setScale(1, 1, 1);
        card.node.angle = 0;
        if (card.node.parent !== this.node) {
            card.node.setParent(this.node);
        }
        if (this.cardPool.length < MAX_CARD_POOL) {
            card.node.active = false;
            this.cardPool.push(card);
        } else {
            card.node.destroy();
        }
    }

    private cancelFlightForId(id: string): void {
        this.queuedDraws.delete(id);
        for (let i = this.flights.length - 1; i >= 0; i--) {
            if (this.flights[i].id === id) this.flights.splice(i, 1);
        }
    }

    private pilePointInHand(pile: Node): Point2D {
        const handTransform = this.node.getComponent(UITransform);
        const anchor = pile.getChildByName('CanvasDeck') ?? pile;
        if (!handTransform) return { x: 0, y: 0 };
        const local = handTransform.convertToNodeSpaceAR(anchor.worldPosition);
        return { x: local.x, y: local.y };
    }

    private pulsePile(pile: Node | null, kind: 'draw' | 'discard'): void {
        pile?.getComponentInChildren(DeckStackGraphic)?.pulse(kind, this.reduced);
    }

    private visualOpacity(card: CardPresentation): UIOpacity | null {
        // Reuse the prefab's native Motion UIOpacity (shared with Card_Play / Card_Enter) instead of nesting a second UIOpacity.
        const target = card.node.getChildByName('Motion') ?? card.visualRoot ?? card.node;
        return target.getComponent(UIOpacity) ?? target.addComponent(UIOpacity);
    }

    private stopAllMotions(): void {
        this.motionEpoch += 1;
        for (const flight of this.flights) {
            if (flight.kind === 'draw' && flight.card.isValid && flight.card.node?.isValid) {
                flight.card.node.active = true;
                this.placeCard(flight.card, flight.slot);
                if (flight.opacity) flight.opacity.opacity = 255;
            }
        }
        this.flights.length = 0;
        this.scheduledPulses.length = 0;
        for (const card of this.cards.values()) {
            if (card.node?.isValid) Tween.stopAllByTarget(card.node);
        }
        this.beamLayer?.clear();
        this.dealingIds.clear();
        this.queuedDraws.clear();
        this.discarding = false;
        this.hoveredId = '';
        this.reflowing = false;
        this.layoutKey = '';
    }

    inspectMotion(): {
        dealing: number;
        discarding: boolean;
        activeBeams: number;
        lastDrawCount: number;
        lastDiscardCount: number;
        lastReshuffled: boolean;
        pooledCards: number;
        instantiatedCount: number;
        poolReuseCount: number;
    } {
        return {
            dealing: this.dealingIds.size,
            discarding: this.discarding,
            activeBeams: this.beamLayer?.activeCount ?? 0,
            lastDrawCount: this.lastDrawAnimatedCount,
            lastDiscardCount: this.lastDiscardAnimatedCount,
            lastReshuffled: this.lastReshuffleAnimated,
            pooledCards: this.cardPool.length,
            instantiatedCount: this.instantiatedCount,
            poolReuseCount: this.poolReuseCount,
        };
    }

    beginResolving(id: string): CardPresentation | null {
        const card = this.cards.get(id) ?? null;
        if (!card) return null;
        this.resolvingIds.add(id);
        this.cancelFlightForId(id);
        this.dealingIds.delete(id);
        this.slotsById.delete(id);
        this.layoutKey = '';
        this.arrange(new Set(), this.reduced, 0);
        return card;
    }

    endResolving(id: string): void {
        if (!this.resolvingIds.delete(id)) return;
        this.layoutKey = '';
        const card = this.cards.get(id);
        if (!card) return;
        const stillInHand = !!this.game?.battle?.hand.some((entry) => entry.id === id);
        if (!stillInHand) {
            this.cards.delete(id);
            this.slotsById.delete(id);
            this.recycleCard(card);
        } else {
            this.arrange(new Set(), this.reduced, 0);
        }
    }

    getCard(id: string): CardPresentation | null {
        return this.cards.get(id) ?? null;
    }

    /** Keep the hand pose and hover timer intact when dragging across different targets. */
    previewTarget(id: string, slot?: number): void {
        const game = this.game;
        if (!game?.battle?.suit) return;
        const target = slot !== undefined && slot >= 0 ? slot : undefined;
        const next = target === undefined ? '' : id;
        if (next === this.aimedCard && target === this.aimedSlot) return;
        const previous = this.aimedCard;
        this.aimedCard = next;
        this.aimedSlot = target;
        for (const cardId of new Set([previous, next])) {
            if (!cardId || this.resolvingIds.has(cardId)) continue;
            const entry = game.battle.hand.find(c => c.id === cardId);
            if (!entry) continue;
            const context = suitHandContext(game, entry, cardId === next ? target : undefined);
            if (context) this.cards.get(cardId)?.previewSuitTarget(game.content.cards, context);
        }
    }

    entries(): CardPresentation[] {
        return [...this.cards.values()].filter((card) => !this.resolvingIds.has(card.cardId));
    }

    setLocked(value: boolean): void {
        if (this.locked === value) return;
        this.locked = value;
        this.syncPointerHover();
    }

    private bindInput(card: CardPresentation): void {
        const input =
            card.node.getComponent(CardInteraction) ?? card.node.addComponent(CardInteraction);
        input.setup(card, {
            enabled: () =>
                !this.locked &&
                !this.discarding &&
                !this.dealingIds.has(card.cardId) &&
                !this.resolvingIds.has(card.cardId) &&
                this.game?.phase === 'battle',
            selected: () => this.selected === card.cardId,
            reduced: () => this.reduced,
            dragLayer: () => this.dragLayer,
            lift: () => this.hoverLift,
            zoom: () => this.hoverScale,
            handSlot: () => this.slotsById.get(card.cardId),
            externalHover: true,
            onReturn: () => this.syncPointerHover(true),
            dragMode: () => {
                const entry = this.game?.battle?.hand.find((c) => c.id === card.cardId);
                if (!entry || !this.game) return 'hold';
                const targeted = this.game.suitPreview?.(entry)?.target ??
                    isTargetedCardEffect(this.game.content.cards[entry.kind]?.effect.type);
                if (!targeted) return 'free';
                return this.game.cardBlocked(entry) ? 'hold' : 'aim';
            },
            focus: () => {
                if (this.node.parent)
                    this.node.setSiblingIndex(this.node.parent.children.length - 1);
            },
        });
    }
}
