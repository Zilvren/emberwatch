import { _decorator, Component, EventMouse, Label, Node, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { CardKind } from '../../core/RulesTypes';
import { ButtonAction } from '../ui/ButtonAction';
import { CardPresentation } from './CardPresentation';
import type { SuitFaceContext } from './SuitFace';
import type { CardViewOptions } from './CardViewModel';
import { phrases } from '../InterfaceText';
const say = phrases('SelectableCard');
const { ccclass, property } = _decorator;

export type CardInstanceOptions = Pick<CardViewOptions, 'boundMove' | 'temporary' | 'damage' | 'cost' | 'foil'> & { reduced?: boolean };

/** A full native card with one explicit selection intent and the shared hover tooltip. */
@ccclass('SelectableCard')
export class SelectableCard extends Component {
    @property(CardPresentation) card: CardPresentation | null = null;
    @property(ButtonAction) action: ButtonAction | null = null;
    @property(Label) badge: Label | null = null;
    hoverTooltipEnabled = true;
    private focused = false;
    get highlighted(): boolean { return this.focused; }
    onEnable(): void {
        this.node.on(Node.EventType.MOUSE_ENTER, this.enter, this, true);
        this.node.on(Node.EventType.MOUSE_LEAVE, this.leave, this, true);
    }
    onDisable(): void {
        this.focused = false;
        this.card?.setHovered(false);
        this.card?.emitTooltip(false);
        this.node.targetOff(this);
    }
    private enter(): void {
        this.focused = true;
        this.card?.setHovered(true);
        if (this.hoverTooltipEnabled && this.card) this.card.emitTooltip(true);
    }
    setFocused(active: boolean): void {
        if (active) this.enter();
        else {
            this.focused = false;
            this.card?.setHovered(false);
            this.card?.emitTooltip(false);
        }
    }
    private leave(event: EventMouse): void {
        const bounds = this.getComponent(UITransform);
        // The card and its children share one hover area even when Cocos switches targets.
        if (!bounds?.hitTest(event.getLocation(), event.windowId)) {
            this.setFocused(false);
        }
    }
    show(
        kind: CardKind,
        game: GameReadModel,
        id: string,
        selected: boolean,
        status = '',
        enabled = true,
        blocked = '',
        neededForSynthesis = false,
        packedWeight?: number,
        suit?: SuitFaceContext,
        instance?: CardInstanceOptions
    ): void {
        this.card?.configure(
            kind,
            blocked,
            '',
            id,
            game.content.cards,
            say('costUnit'),
            {
                field: true,
                labyrinth: true,
                labyrinthCatalog: game.content.catalog.labyrinth,
                profession: game.profession,
                neededForSynthesis,
                packedWeight,
                suit,
                ...instance,
            }
        );
        this.card?.setSelected(selected);
        if (this.badge) {
            this.badge.string = status;
            this.badge.node.active = !!status;
        }
        const visual = this.card?.visualRoot?.getComponent(UITransform),
            bounds = this.getComponent(UITransform);
        if (visual && bounds)
            bounds.setContentSize(visual.width, visual.height + (status ? 43 : 0));
        if (this.action) {
            this.action.actionId = id;
            this.action.setEnabled(enabled);
        }
    }
}
