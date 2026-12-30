import { fallbackArt, illustrationKey } from './CardAppearance';
import motion from '../../../config/presentation/motion.json';
import { pigment } from '../Palette';
import { _decorator, Color, Component, EventTouch, Graphics, instantiate, Label, Node, Sprite, SpriteAtlas,
    SpriteFrame, UIOpacity, UITransform, Vec3 } from 'cc';
import { ART_IDS, type CardDefinition } from '../../core/content/CardCatalog';
import type { GameReadModel } from '../../core/GameReadModel';
import type { OwnedCard } from '../../core/RulesTypes';
import { SLOT_COUNT } from '../../core/queries/SupplySlots';
import { ButtonAction } from '../ui/ButtonAction';
import { PaperPanel } from '../primitives/PaperPanel';
import { ButtonPresentation } from '../ui/ButtonPresentation';
import { dispatchAction } from '../ui/UIEvents';
import type { UiState } from '../ui/UiState';
import { place } from '../ui/CampRoomLayout';
import { supplyTransferView } from './InventoryViewModel';
import { cardIllustration } from './CardPresentation';
import { type BagCell, layoutSupplyBag } from './SupplyBagLayout';
import { phrases } from '../InterfaceText';
const say = phrases('SupplyBagPanel');
const { ccclass, property } = _decorator;

function fitArt(sprite: Sprite, frame: SpriteFrame, w: number, h: number): void {
    sprite.spriteFrame = frame;
    const { width, height } = frame.originalSize;
    const factor = Math.min(w / width, h / height);
    sprite.node.getComponent(UITransform)!.setContentSize(width * factor, height * factor);
}

/** A single instance per occupied slot; identical pickups retain separate identities and hit targets. */
class SupplyTile {
    readonly action: ButtonAction;
    private readonly surface: Node;
    private readonly art: Sprite;
    private readonly outline: Node;
    constructor(readonly node: Node) {
        this.action = node.getComponent(ButtonAction)!;
        this.surface = node.getComponent(ButtonPresentation)!.surface!;
        this.art = this.surface.getChildByName('Item')!.getComponent(Sprite)!;
        this.outline = this.surface.getChildByName('Selection')!;
        // The shared paper theme also paints the selection overlay. Keep the selected item visible.
        this.outline.getComponent(PaperPanel)!.fill.a = 0;
    }
    show(card: Readonly<OwnedCard>, def: CardDefinition, frame: SpriteFrame, cell: BagCell, selected: boolean): void {
        const w = Math.max(1, cell.width - 7), h = Math.max(1, cell.height - 7);
        place(this.node, cell.x, cell.y, w, h);
        this.surface.getComponent(UITransform)!.setContentSize(w, h);
        this.node.getChildByName('KeyboardFocus')!.getComponent(UITransform)!.setContentSize(w + 2, h + 2);
        this.outline.getComponent(UITransform)!.setContentSize(Math.max(1, w - 2), Math.max(1, h - 2));
        this.outline.active = selected;
        this.action.payload = card.id;
        this.action.setText(card.foil ? say('foil', def.name) : def.name);
        const caption = this.action.caption!;
        const compact = w < 64 || h < 62;
        const textOnly = compact && fallbackArt(def) === 'test' && !illustrationKey(def);
        this.art.node.active = !textOnly;
        caption.node.active = !compact || textOnly;
        caption.color = new Color().fromHEX(pigment.CardPresentation[def.rarity ?? 'common']);
        caption.enableWrapText = textOnly;
        caption.overflow = Label.Overflow.SHRINK;
        caption.fontSize = textOnly ? 14 : 18;
        caption.lineHeight = textOnly ? 16 : 21;
        if (textOnly) place(caption.node, 0, 0, w - 4, h - 4);
        else if (!compact) place(caption.node, 0, -h / 2 + 14, w - 7, 25);
        this.art.node.setPosition(0, compact ? 0 : 11);
        fitArt(this.art, frame, Math.max(1, w - 12), Math.max(1, h - (compact ? 8 : 32)));
    }
}
interface Gesture { pointer: number; id: string; tile: SupplyTile; home: BagCell; start: Vec3; dragging: boolean }

@ccclass('SupplyBagPanel')
export class SupplyBagPanel extends Component {
    @property([Node]) zones: Node[] = [];
    @property(Node) detail: Node = null!;
    @property(Node) tileTemplate: Node = null!;
    @property(Node) inputSurface: Node = null!;
    @property(Graphics) highlight: Graphics = null!;
    @property(Label) title: Label = null!;
    @property(Label) hint: Label = null!;
    @property(Label) itemName: Label = null!;
    @property(Label) itemStats: Label = null!;
    @property(Label) itemText: Label = null!;
    @property(Sprite) illustration: Sprite = null!;
    @property(SpriteFrame) satchel: SpriteFrame = null!;
    @property(SpriteAtlas) illustrations: SpriteAtlas = null!;
    @property(SpriteAtlas) craftArt: SpriteAtlas | null = null;
    @property([SpriteFrame]) cardArt: SpriteFrame[] = [];
    @property(ButtonAction) sort: ButtonAction = null!;
    @property(ButtonAction) transfer: ButtonAction = null!;
    @property(ButtonAction) discard: ButtonAction = null!;
    private readonly tiles = new Map<string, SupplyTile>();
    private cells: BagCell[] = [];
    private gesture: Gesture | null = null;
    private game?: GameReadModel;
    private ui?: UiState;
    private advice = '';

    onEnable(): void {
        this.inputSurface.on(Node.EventType.TOUCH_START, this.press, this);
        this.inputSurface.on(Node.EventType.TOUCH_MOVE, this.move, this);
        this.inputSurface.on(Node.EventType.TOUCH_END, this.release, this);
        this.inputSurface.on(Node.EventType.TOUCH_CANCEL, this.cancel, this);
        if (typeof window !== 'undefined') window.addEventListener('blur', this.cancel);
    }
    onDisable(): void {
        this.inputSurface.targetOff(this);
        if (typeof window !== 'undefined') window.removeEventListener('blur', this.cancel);
        this.cancel();
    }
    fitWindow(width: number, height: number): void {
        this.cancel();
        this.cells = layoutSupplyBag(this.node, this.zones, this.detail, width, height);
        if (this.game && this.ui && this.node.activeInHierarchy) this.render(this.game, this.ui);
    }
    private art(card: CardDefinition): SpriteFrame {
        const art = fallbackArt(card);
        return cardIllustration(this.illustrations, this.cardArt, illustrationKey(card) ?? card.id,
            art, ART_IDS.indexOf(art), this.craftArt).frame ?? this.satchel;
    }
    render(game: GameReadModel, ui: UiState): void {
        if (!this.cells.length) this.fitWindow(1440, 900);
        this.cancel();
        this.game = game;
        this.ui = ui;
        const slots = game.supplySlots, rest = game.phase === 'rest';
        this.title.string = rest ? say('organize') : say('bag');
        this.advice = rest ? say('dragHint') : say('tapHint');
        this.hint.string = this.advice;
        this.zones[0].getChildByName('Load')!.getComponent(Label)!.string = say('weight') + game.baseWeight + ' / ' + SLOT_COUNT.base;
        this.zones[1].getChildByName('Load')!.getComponent(Label)!.string = say('weight') + game.overflowWeight + ' / ' + SLOT_COUNT.overflow;
        this.sort.node.active = rest;
        this.sort.setText(ui.bagSort === 'original' ? say('sortName') : ui.bagSort === 'name' ? say('sortWeight') : say('sortOrder'));
        const present = new Set<string>();
        for (const cell of this.cells) {
            const card = slots[cell.zone][cell.slot];
            if (!card) continue;
            present.add(card.id);
            let tile = this.tiles.get(card.id);
            if (!tile) {
                const node = instantiate(this.tileTemplate);
                this.tileTemplate.parent!.addChild(node);
                node.active = true;
                tile = new SupplyTile(node);
                this.tiles.set(card.id, tile);
            }
            const def = game.content.cards[card.kind];
            tile.show(card, def, this.art(def), cell, card.id === ui.inspectedCard);
        }
        for (const [id, tile] of this.tiles) if (!present.has(id)) {
            tile.node.active = false;
            tile.node.destroy();
            this.tiles.delete(id);
        }
        const card = present.has(ui.inspectedCard) ? game.cards.find(c => c.id === ui.inspectedCard) : undefined;
        const def = card && game.content.cards[card.kind];
        fitArt(this.illustration, def ? this.art(def) : this.satchel, 108, 104);
        this.itemName.string = def ? (card?.foil ? say('foil', def.name) : def.name) : (present.size ? say('details') : say('empty'));
        this.itemStats.string = card && def ? say('weight') + (card.packedWeight ?? def.weight) + say('value') + (def.supplyValue ?? 1) + say('unit')
            : present.size ? say('choose') : say('noItems');
        this.itemText.string = def?.text ?? '';
        this.transfer.node.active = !!card && game.phase !== 'failure' && game.phase !== 'shelter';
        this.discard.node.active = !!card && (rest || game.phase === 'rewards');
        if (card) {
            const move = supplyTransferView(card, game);
            this.transfer.actionId = move.actionId;
            this.transfer.payload = this.discard.payload = card.id;
            this.transfer.setText(move.blocked || move.label);
            this.transfer.setEnabled(!move.blocked);
        }
    }
    get dropCells(): readonly BagCell[] { return this.cells; }
    previewDrop(id: string, cell?: BagCell): void {
        this.highlight.clear();
        if (!cell) {
            this.hint.string = this.advice;
            return;
        }
        this.drawDrop(id, cell, false);
    }
    private point(event: EventTouch): Vec3 {
        const p = event.getUILocation();
        return this.node.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(p.x, p.y, 0));
    }
    private at(p: Vec3): BagCell | undefined {
        return this.cells.find(c => Math.abs(p.x - c.x) < c.width / 2 && Math.abs(p.y - c.y) < c.height / 2);
    }
    private press(event: EventTouch): void {
        if (this.gesture || !this.game) return;
        const start = this.point(event), home = this.at(start);
        const card = home && this.game.supplySlots[home.zone][home.slot];
        const pointer = event.getID();
        if (!home || !card || pointer === null) return;
        const tile = this.tiles.get(card.id)!;
        this.gesture = { pointer, id: card.id, tile, home, start, dragging: false };
    }
    private move(event: EventTouch): void {
        const hold = this.gesture;
        if (!hold || event.getID() !== hold.pointer || this.game?.phase !== 'rest') return;
        const p = this.point(event);
        if (!hold.dragging && Vec3.distance(p, hold.start) < motion.cards.stockThreshold) return;
        if (!hold.dragging) {
            hold.dragging = true;
            hold.tile.node.setSiblingIndex(-1);
            hold.tile.node.getComponent(UIOpacity)!.opacity = 185;
        }
        hold.tile.node.setPosition(p.x + hold.home.x - hold.start.x, p.y + hold.home.y - hold.start.y + motion.cards.stockLift);
        const cell = this.at(p);
        this.highlight.clear();
        if (!cell) { this.hint.string = say('cancel'); return; }
        this.drawDrop(hold.id, cell, true);
    }
    private drawDrop(id: string, cell: BagCell, dragging: boolean): void {
        const reason = this.game!.supplyDropBlocked(id, cell.zone, cell.slot);
        this.highlight.strokeColor = new Color().fromHEX(reason ? pigment.SupplyBagPanel.moveHighlightStrokeColor : pigment.SupplyBagPanel.moveHighlightStrokeColor2);
        this.highlight.lineWidth = 4;
        this.highlight.rect(cell.x - cell.width / 2 + 2, cell.y - cell.height / 2 + 2, cell.width - 4, cell.height - 4);
        this.highlight.stroke();
        if (!dragging) {
            this.hint.string = reason || '';
            return;
        }
        const target = this.game!.supplySlots[cell.zone][cell.slot];
        this.hint.string = reason || (target && target.id !== id ? say('swap') :
            cell.zone === 'base' ? say('store') : say('safe'));
    }
    private release(event: EventTouch): void {
        const hold = this.gesture;
        if (!hold || event.getID() !== hold.pointer) return;
        const cell = this.at(this.point(event));
        this.resetGesture();
        if (!cell) return;
        const same = cell.zone === hold.home.zone && cell.slot === hold.home.slot;
        if (!hold.dragging && same) dispatchAction(this.node, { id: 'supply-inspect', payload: hold.id });
        else if (hold.dragging && !same) {
            dispatchAction(this.node, { id: 'supply-drop', payload: hold.id, drop: { zone: cell.zone, slot: cell.slot } });
        }
    }
    private cancel = (event?: EventTouch | Event): void => {
        if (event instanceof EventTouch && event.getID() !== this.gesture?.pointer) return;
        this.resetGesture();
    };
    private resetGesture(): void {
        const hold = this.gesture;
        if (!hold) return;
        this.gesture = null;
        hold.tile.node.setPosition(hold.home.x, hold.home.y);
        hold.tile.node.getComponent(UIOpacity)!.opacity = 255;
        this.highlight.clear();
        this.hint.string = this.advice;
    }
}
