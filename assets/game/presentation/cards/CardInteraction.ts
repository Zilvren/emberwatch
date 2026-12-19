import motion from '../../core/content/motion.json';
import { _decorator, Component, EventTouch, Node, Tween, tween, UITransform, Vec2, Vec3 } from 'cc';
import { dispatchAction, dispatchCardAim, dispatchCardDrop } from '../ui/UIEvents';
import { handRevealLift, type HandSlotPose } from './CardMotionCurves';
import { CardPresentation } from './CardPresentation';
const { ccclass } = _decorator;
export interface CardInputContext {
    enabled: () => boolean;
    selected: () => boolean;
    reduced: () => boolean;
    dragLayer: () => Node | null;
    lift: () => number;
    zoom: () => number;
    handSlot?: () => HandSlotPose | undefined;
    targeted?: () => boolean;
    focus?: () => void;
    externalHover?: boolean;
}

/** Pointer input owns hover and drag state; it never executes a game rule. */
@ccclass('CardInteraction')
export class CardInteraction extends Component {
    private card!: CardPresentation;
    private context!: CardInputContext;
    private visual!: Node;
    private home = new Vec3();
    private homeScale = new Vec3(1, 1, 1);
    private down: Vec2 | null = null;
    private lastPoint: Vec2 | null = null;
    private dragging = false;
    private aiming = false;
    private hovering = false;
    private pointerInside = false;
    private parent: Node | null = null;
    private position = new Vec3();
    private restingScale = new Vec3(1, 1, 1);
    private angle = 0;
    setup(card: CardPresentation, context: CardInputContext): void {
        if (this.context) {
            this.context = context;
            return;
        }
        this.card = card;
        this.context = context;
        this.visual = card.visualRoot ?? this.node.getChildByName('Visual')!;
        this.home = this.visual.position.clone();
        this.homeScale = this.visual.scale.clone();
        if (
            !context.externalHover &&
            (typeof matchMedia === 'undefined' ||
                matchMedia('(hover: hover) and (pointer: fine)').matches)
        ) {
            this.node.on(Node.EventType.MOUSE_ENTER, this.enter, this);
            this.node.on(Node.EventType.MOUSE_MOVE, this.onHoverMove, this);
            this.node.on(Node.EventType.MOUSE_LEAVE, this.leave, this);
        }
        this.node.on(Node.EventType.TOUCH_START, this.onPointerDown, this);
        this.node.on(Node.EventType.TOUCH_MOVE, this.onPointerMove, this);
        this.node.on(Node.EventType.TOUCH_END, this.onPointerUp, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onPointerCancel, this);
    }
    sync(): void {
        if (!this.context || this.dragging) return;
        if (!this.context.externalHover) {
            const enabled = this.context.enabled();
            if (this.pointerInside && enabled && !this.hovering) {
                this.hovering = true;
                this.node.setSiblingIndex(this.node.parent!.children.length - 1);
                this.card.emitTooltip(true, this.context.reduced());
            } else if (!enabled && this.hovering) {
                this.hovering = false;
                this.card.emitTooltip(false, this.context.reduced());
            }
        }
        this.card.setHovered(this.hovering);
        this.card.setSelected(this.context.selected());
        this.pose(this.hovering || this.context.selected());
    }
    setExternalHover(active: boolean): void {
        if (!this.context || this.dragging) return;
        const next = active && this.context.enabled();
        this.pointerInside = next;
        if (this.hovering === next) return;
        this.hovering = next;
        this.card.setHovered(next);
        this.pose(next || this.context.selected());
        this.card.emitTooltip(next, this.context.reduced());
    }
    hasActiveGesture(): boolean {
        return !!this.down || this.dragging;
    }
    // Keep a press on the name captured by the stationary slot while the face
    // rises away from the finger. A raised face also accepts new presses above it.
    private enableRaisedHit(enabled: boolean): void {
        if (!this.context?.handSlot || !this.visual?.isValid) return;
        if (enabled) this.visual.on(Node.EventType.TOUCH_START, this.onPointerDown, this);
        else this.visual.off(Node.EventType.TOUCH_START, this.onPointerDown, this);
    }
    private pose(lifted: boolean): void {
        if (!this.visual) return;
        Tween.stopAllByTarget(this.visual);
        const reduced = this.context.reduced();
        const slot = this.context.handSlot?.();
        const move = lifted && (!!slot || !reduced);
        if (!move) this.enableRaisedHit(false);
        const lowering = slot && !lifted && !reduced && motion.cards.hoverTime > 0 &&
            this.visual.position.y > this.home.y;
        if (slot && !lowering) this.card.setDocked(!lifted);
        const style = (this.card.labyrinthTheme ?? this.card.theme)?.json?.card;
        const bounds = this.node.getComponent(UITransform)!;
        const readingScale = Math.max(
            1,
            Math.min(
                (style?.width ?? 224) / Math.max(1, bounds.width),
                (style?.height ?? 340) / Math.max(1, bounds.height)
            )
        );
        const scale = this.card.expanded ? readingScale : move && !reduced ? this.context.zoom() : 1;
        const lift = this.card.expanded
            ? readingScale > 1
                ? (style?.readingLift ?? 120)
                : 0
            : move
              ? this.revealLift(scale)
              : 0;
        const angle = this.card.expanded || move ? (slot?.angle ?? this.node.angle) : 0;
        const radians = (angle * Math.PI) / 180;
        // Translate along the screen vertical, including at both ends of the fan.
        const position = new Vec3(
            this.home.x + Math.sin(radians) * lift,
            this.home.y + Math.cos(radians) * lift,
            this.home.z
        );
        const size = new Vec3(this.homeScale.x * scale, this.homeScale.y * scale, this.homeScale.z);
        if (reduced || !motion.cards.hoverTime) {
            this.visual.setPosition(position);
            this.visual.setScale(size);
            this.visual.angle = -angle;
            this.enableRaisedHit(move);
            return;
        }
        const transition = tween(this.visual).to(
            motion.cards.hoverTime,
            { position, scale: size, angle: -angle },
            { easing: 'quadOut' }
        );
        if (lowering) transition.call(() => this.card.setDocked(true));
        if (move) transition.call(() => this.enableRaisedHit(true));
        transition.start();
    }
    private revealLift(scale: number): number {
        const slot = this.context.handSlot?.();
        const lift = this.context.lift();
        return slot ? handRevealLift(slot.y, this.node.getComponent(UITransform)!.height, scale, lift) : lift;
    }
    onDisable(): void {
        this.stopAim();
        this.enableRaisedHit(false);
        this.card?.emitTooltip(false, this.context?.reduced?.() ?? false);
        this.down = null;
        this.lastPoint = null;
        this.dragging = false;
        this.hovering = false;
        this.pointerInside = false;
    }
    private enter(): void {
        if (this.context.externalHover) return;
        this.pointerInside = true;
        if (!this.context.enabled()) return;
        this.applyLocalHoverEnter();
    }
    private onHoverMove(): void {
        if (this.context.externalHover) return;
        this.pointerInside = true;
        if (!this.hovering && this.context.enabled()) {
            this.applyLocalHoverEnter();
        }
    }
    private applyLocalHoverEnter(): void {
        this.hovering = true;
        this.card.setHovered(true);
        this.pose(true);
        if (this.node.parent) {
            this.node.setSiblingIndex(this.node.parent.children.length - 1);
        }
        if (!this.dragging) this.card.emitTooltip(true, this.context.reduced());
    }
    private leave(): void {
        if (this.context.externalHover) return;
        this.pointerInside = false;
        this.hovering = false;
        this.card.setHovered(false);
        this.card.emitTooltip(false, this.context.reduced());
        if (!this.dragging) this.pose(this.context.selected());
    }
    private onPointerDown(event: EventTouch): void {
        if (this.down || !this.context.enabled()) return;
        const point = event.getUILocation();
        this.down = point;
        this.lastPoint = point.clone();
        this.dragging = false;
        this.parent = this.node.parent;
        this.position = this.node.position.clone();
        this.restingScale.set(this.node.scale);
        this.angle = this.node.angle;
        this.applyLocalHoverEnter();
    }
    private onPointerMove(event: EventTouch): void {
        const layer = this.context.dragLayer();
        if (!this.down || !this.context.enabled() || !layer) return;
        const point = event.getUILocation();
        this.lastPoint = point.clone();
        if (!this.dragging && point.clone().subtract(this.down).length() < motion.cards.dragThreshold) return;
        if (!this.dragging) {
            this.dragging = true;
            this.aiming = !!this.context.targeted?.();
            this.card.emitTooltip(false, this.context.reduced());
            this.node.setParent(layer, true);
            this.card.setHovered(true);
            Tween.stopAllByTarget(this.visual);
            if (this.aiming) {
                this.card.setSelected(true);
                this.node.angle = 0;
                const zoom = this.context.reduced() ? 1 : this.context.zoom();
                this.visual.setPosition(
                    this.home.x,
                    this.home.y + this.revealLift(zoom) + motion.cards.aimLift,
                    this.home.z
                );
                this.visual.setScale(
                    this.homeScale.x * zoom,
                    this.homeScale.y * zoom,
                    this.homeScale.z
                );
                this.visual.angle = 0;
            } else {
                // Free drags follow the pointer, with only the configured drag offset.
                this.visual.setPosition(this.home);
                this.visual.setScale(this.homeScale);
                this.visual.angle = 0;
            }
        }
        if (this.aiming) {
            dispatchCardAim(this.node, {
                id: this.card.cardId,
                active: true,
                origin: this.aimOrigin(),
                point,
            });
            return;
        }
        const local = layer
            .getComponent(UITransform)!
            .convertToNodeSpaceAR(new Vec3(point.x, point.y));
        this.node.setPosition(local.x, local.y + motion.cards.dragLift);
        this.node.angle = 0;
    }
    private onPointerUp(event?: EventTouch): void {
        if (!this.down) return;
        const raw = event?.getUILocation();
        const dropPoint =
            raw && (raw.x !== 0 || raw.y !== 0)
                ? raw
                : (this.lastPoint ?? this.down);
        this.down = null;
        this.lastPoint = null;
        this.stopAim();
        if (!this.context.enabled()) {
            this.restore();
            return;
        }
        if (!this.dragging) {
            dispatchAction(this.node, { id: 'card-select', payload: this.card.cardId });
            return;
        }
        this.dragging = false;
        let accepted = false;
        dispatchCardDrop(this.node, {
            id: this.card.cardId,
            point: dropPoint,
            accept: () => {
                accepted = true;
            },
        });
        if (!accepted) this.restore();
    }
    // Cocos fires TOUCH_CANCEL instead of TOUCH_END whenever pointer releases outside the node's own bounds,
    // which always happens when aiming a targeted card onto an enemy while the card stays docked above hand.
    private onPointerCancel(event?: EventTouch): void {
        if (this.down && this.dragging && this.context.enabled()) {
            this.onPointerUp(event);
            return;
        }
        this.cancelGesture();
    }
    private aimOrigin(): Vec2 {
        const box = (this.visual ?? this.node)
            .getComponent(UITransform)
            ?.getBoundingBoxToWorld();
        if (!box) return new Vec2(this.node.worldPosition.x, this.node.worldPosition.y);
        return new Vec2(box.center.x, box.yMax - 6);
    }
    private stopAim(): void {
        if (!this.aiming) return;
        this.aiming = false;
        if (this.node?.isValid) {
            dispatchCardAim(this.node, {
                id: this.card?.cardId ?? '',
                active: false,
                origin: Vec2.ZERO,
                point: Vec2.ZERO,
            });
        }
    }
    private restore(): void {
        this.stopAim();
        this.dragging = false;
        if (this.parent?.isValid) {
            this.node.setParent(this.parent);
            this.node.setPosition(this.position);
            this.node.setScale(this.restingScale);
            this.node.angle = this.angle;
        }
        this.hovering = false;
        this.pointerInside = false;
        this.card.setHovered(false);
        this.card.setSelected(this.context.selected());
        this.pose(this.context.selected());
    }
    cancelGesture(): void {
        if (!this.down && !this.aiming) return;
        this.stopAim();
        this.card?.emitTooltip(false, this.context?.reduced?.() ?? false);
        this.down = null;
        this.lastPoint = null;
        this.restore();
    }
    resetPose(): void {
        this.stopAim();
        this.enableRaisedHit(false);
        if (this.context?.handSlot) this.card.setDocked(false);
        this.card?.emitTooltip(false, this.context?.reduced?.() ?? false);
        this.down = null;
        this.lastPoint = null;
        this.dragging = false;
        this.hovering = false;
        this.pointerInside = false;
        if (this.visual?.isValid) {
            Tween.stopAllByTarget(this.visual);
            this.visual.setPosition(this.home);
            this.visual.setScale(this.homeScale);
            this.visual.angle = 0;
        }
    }
    cancelActive(): boolean {
        if (this.dragging || this.down || this.aiming) {
            this.cancelGesture();
            return true;
        }
        return false;
    }
    update(): void {
        if ((this.down || this.aiming) && !this.context.enabled()) this.cancelGesture();
    }
    onDestroy(): void {
        this.stopAim();
        if (this.visual?.isValid) {
            this.visual.targetOff(this);
            Tween.stopAllByTarget(this.visual);
        }
        this.node.targetOff(this);
    }
}
