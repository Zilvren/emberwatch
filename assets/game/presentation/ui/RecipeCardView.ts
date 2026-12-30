import { testIllustration } from '../cards/SuitArt';
import { fallbackArt, illustrationKey } from '../cards/CardAppearance';
import artwork from '../../../config/presentation/artwork.json';
import { pigment } from '../Palette';
import { _decorator, Color, Component, Label, Node, Sprite, SpriteAtlas, UITransform } from 'cc';
import type { CardDefinition } from '../../core/content/CardCatalog';
import { ButtonAction } from './ButtonAction';
const { ccclass, property } = _decorator;

export interface RecipeTile {
    card: CardDefinition;
    action: 'recipe-pick' | 'recipe-card' | 'recipe-link';
    payload: string;
    description: string;
    quantity?: string;
    mark?: 'ready' | 'partial' | 'missing' | 'crafted';
    selected?: boolean;
}

const badge = {
    ready: ['ic-' + artwork.controls['recipe-ready'], pigment.RecipeCardView.ready],
    partial: ['ic-' + artwork.controls['recipe-partial'], pigment.RecipeCardView.partial],
    missing: ['ic-' + artwork.controls['recipe-missing'], pigment.RecipeCardView.missing],
    crafted: ['ic-' + artwork.controls['recipe-crafted'], pigment.RecipeCardView.crafted],
};
const grades = {
    common: { tint: pigment.RecipeCardView.tint, marks: 1, frame: 'common' },
    rare: { tint: pigment.RecipeCardView.tint2, marks: 2, frame: 'rare' },
    scarce: { tint: pigment.RecipeCardView.tint3, marks: 3, frame: 'legendary' },
};

@ccclass('RecipeCardView')
export class RecipeCardView extends Component {
    @property(SpriteAtlas) items: SpriteAtlas = null!;
    @property(SpriteAtlas) originalArt: SpriteAtlas = null!;
    @property(SpriteAtlas) frames: SpriteAtlas = null!;
    @property(SpriteAtlas) symbols: SpriteAtlas = null!;
    @property(Sprite) artwork: Sprite = null!;
    @property(Sprite) paper: Sprite = null!;
    @property(Sprite) stock: Sprite = null!;
    @property(Node) ranks: Node = null!;
    @property(Sprite) border: Sprite = null!;
    @property(Sprite) mark: Sprite = null!;
    @property(Node) markSeal: Node = null!;
    @property(Node) selection: Node = null!;
    @property(Node) counter: Node = null!;
    @property(Label) quantity: Label = null!;

    private caption?: Label;
    private tileCaption(): Label {
        if (this.caption) return this.caption;
        const name = new Node('RecipeName');
        name.layer = this.node.layer;
        name.parent = this.node;
        name.setPosition(0, -36, 0);
        name.addComponent(UITransform).setContentSize(116, 44);
        const label = name.addComponent(Label);
        label.fontSize = 17;
        label.lineHeight = 19;
        label.overflow = Label.Overflow.SHRINK;
        label.isBold = true;
        label.enableOutline = true;
        label.outlineWidth = 2;
        label.outlineColor = Color.BLACK;
        return this.caption = label;
    }

    show(tile: RecipeTile): void {
        const action = this.getComponent(ButtonAction)!;
        action.actionId = tile.action;
        action.payload = tile.payload;
        action.setText(tile.description);
        const { card } = tile;
        const caption = this.tileCaption();
        caption.enableWrapText = false;
        caption.string = tile.action === 'recipe-pick' ? tile.description.replace(' · ', '\n') : card.name;
        const key = illustrationKey(card);
        const chosen = key
            ? this.originalArt.getSpriteFrame(key) ?? this.items.getSpriteFrame(key)
            : null;
        this.artwork.spriteFrame = chosen ?? this.items.getSpriteFrame(card.id) ??
            this.originalArt.getSpriteFrame(card.id) ?? testIllustration(fallbackArt(card)) ?? this.originalArt.getSpriteFrame(fallbackArt(card)) ??
            this.originalArt.getSpriteFrame('rummage');
        const rarity = card.rarity ?? 'common';
        const grade = grades[rarity === 'red' ? 'scarce' : rarity];
        this.border.spriteFrame = this.frames.getSpriteFrame(grade.frame);
        this.stock.spriteFrame = this.frames.getSpriteFrame(grade.frame + '-paper');
        this.paper.color = new Color().fromHEX(grade.tint);
        const count = grade.marks;
        this.ranks.active = !tile.quantity;
        this.ranks.children.forEach((pip, i) => {
            pip.active = i < count;
            pip.setPosition((i - (count - 1) / 2) * 12, 0);
        });
        this.selection.active = !!tile.selected;
        this.counter.active = !!tile.quantity;
        this.quantity.string = tile.quantity ?? '';
        this.quantity.color = new Color().fromHEX(tile.mark === 'missing' ? pigment.RecipeCardView.showQuantityColor : pigment.RecipeCardView.showQuantityColor2);
        this.markSeal.active = !!tile.mark;
        if (tile.mark) {
            const [symbol, tint] = badge[tile.mark];
            this.mark.spriteFrame = this.symbols.getSpriteFrame(symbol);
            this.mark.color = new Color().fromHEX(tint);
        }
    }

    place(x: number, y: number, width: number): void {
        this.node.setPosition(x, y);
        this.node.setScale(width / 128, width / 128, 1);
    }
}
