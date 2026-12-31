import { Event, Node, Vec2 } from 'cc';
import type { BagZone } from '../../core/queries/SupplySlots';
export const ACTION_EVENT = 'game-ui-action';
export const CARD_DROP_EVENT = 'game-ui-card-drop';
export const CARD_AIM_EVENT = 'game-ui-card-aim';
export const CARD_TOOLTIP_EVENT = 'game-ui-card-tooltip';
export interface ButtonActionEvent {
    id: string;
    payload: string;
    drop?: { zone: BagZone; slot: number };
}
export interface CardDrop {
    id: string;
    point: Vec2;
    freeDrag?: { start: Vec2; top: number };
    accept: () => void;
}
export interface CardAim {
    id: string;
    active: boolean;
    origin: Vec2;
    point: Vec2;
}
export interface CardTooltipItem {
    readonly kind: 'detail' | 'generated' | 'keyword';
    readonly title: string;
    readonly meta?: string;
    readonly status?: string;
    readonly statusTone?: 'ready' | 'unmet';
    readonly body: string;
}
export interface CardTooltipRequest {
    anchor: Node;
    /** When there is room, keep this neighbouring readout clear as well. */
    keepClear?: Node;
    entries: readonly CardTooltipItem[];
    reduced?: boolean;
    immediate?: boolean;
    active: boolean;
}
export class ActionInputEvent extends Event {
    constructor(readonly detail: ButtonActionEvent) {
        super(ACTION_EVENT, true);
    }
}
export class CardDropInputEvent extends Event {
    constructor(readonly detail: CardDrop) {
        super(CARD_DROP_EVENT, true);
    }
}
export class CardAimInputEvent extends Event {
    constructor(readonly detail: CardAim) {
        super(CARD_AIM_EVENT, true);
    }
}
export class CardTooltipInputEvent extends Event {
    constructor(readonly detail: CardTooltipRequest) {
        super(CARD_TOOLTIP_EVENT, true);
    }
}
export function dispatchAction(node: Node, detail: ButtonActionEvent): void {
    node.dispatchEvent(new ActionInputEvent(detail));
}
export function dispatchCardDrop(node: Node, detail: CardDrop): void {
    node.dispatchEvent(new CardDropInputEvent(detail));
}
export function dispatchCardAim(node: Node, detail: CardAim): void {
    node.dispatchEvent(new CardAimInputEvent(detail));
}
export function dispatchCardTooltip(node: Node, detail: CardTooltipRequest): void {
    node.dispatchEvent(new CardTooltipInputEvent(detail));
}
