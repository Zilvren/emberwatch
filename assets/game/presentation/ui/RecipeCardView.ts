import { _decorator, Color, Component, Label, Node, Sprite, SpriteAtlas } from 'cc';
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
    ready: ['ic-check', '#b8ddbb'],
    partial: ['ic-warning', '#f5cc85'],
    missing: ['ic-close', '#ffaaa0'],
    crafted: ['ic-check', '#ffe29c'],
};
const grades = {
    common: { tint: '#ded1bd', marks: 1, frame: 'common' },
    rare: { tint: '#c4cfd4', marks: 2, frame: 'rare' },
    scarce: { tint: '#e4cfac', marks: 3, frame: 'legendary' },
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

    show(tile: RecipeTile): void {
        const action = this.getComponent(ButtonAction)!;
        action.actionId = tile.action;
        action.payload = tile.payload;
        action.setText(tile.description);
        const { card } = tile;
        this.artwork.spriteFrame = this.items.getSpriteFrame(card.id) ??
            this.originalArt.getSpriteFrame(card.id) ?? this.originalArt.getSpriteFrame(card.art) ??
            this.originalArt.getSpriteFrame('rummage');
        const rarity = card.rarity ?? 'common';
        const grade = grades[rarity];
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
        this.quantity.color = new Color().fromHEX(tile.mark === 'missing' ? '#ffb8aa' : '#fff0ce');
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
