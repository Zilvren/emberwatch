import { testIllustration } from './SuitArt';
import { fallbackArt } from './CardAppearance';
import { pigment } from '../Palette';
import artwork from '../../../config/presentation/artwork.json';
import { _decorator, Color, Component, Label, Node, Sprite, SpriteFrame, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { CardKind, OwnedCard } from '../../core/RulesTypes';
import { ButtonAction } from '../ui/ButtonAction';
import { effectSummary } from '../../core/content/CardCatalog';
import { phrases } from '../InterfaceText';
const say = phrases('InventoryRowPresentation');
const { ccclass, property } = _decorator;
const order: CardKind[] = artwork.inventoryOrder;
@ccclass('InventoryRowPresentation')
export class InventoryRowPresentation extends Component {
    @property(Label) nameLabel: Label | null = null;
    @property(Label) weightLabel: Label | null = null;
    @property(Label) statusLabel: Label | null = null;
    @property(Label) detailLabel: Label | null = null;
    @property(Sprite) artwork: Sprite | null = null;
    @property(Node) cashGlyph: Node | null = null;
    @property({ type: [SpriteFrame] }) illustrations: SpriteFrame[] = [];
    @property artworkSize = 40;
    @property(ButtonAction) toggle: ButtonAction | null = null;
    @property(ButtonAction) discard: ButtonAction | null = null;
    refresh(card: Readonly<OwnedCard> | undefined, game: GameReadModel): void {
        this.node.active = !!card;
        if (!card) return;
        const definition = game.content.cards[card.kind];
        if (this.nameLabel) this.nameLabel.string = card.boundMove ? definition.name + ' · ' + game.content.cards[card.boundMove].name : definition.name;
        if (this.weightLabel) this.weightLabel.string = '';
        if (this.detailLabel)
            this.detailLabel.string = effectSummary(definition, game.content.cards);
        if (this.statusLabel)
            this.statusLabel.string =
                definition.role === 'supply'
                    ? (card.zone === 'base' ? say('bag') : say('safe'))
                    : card.kind === 'cash'
                      ? say('notDrawn')
                      : card.selected
                        ? say('selected')
                        : say('carried');
        if (this.artwork) {
            this.artwork.node.active = true;
            this.artwork.spriteFrame =
                testIllustration(fallbackArt(definition)) ?? this.illustrations[order.indexOf(fallbackArt(definition))] ?? this.illustrations[2];
            const rect = this.artwork.spriteFrame?.rect;
            if (rect) {
                const scale = this.artworkSize / Math.max(rect.width, rect.height);
                this.artwork
                    .getComponent(UITransform)
                    ?.setContentSize(rect.width * scale, rect.height * scale);
            }
        }
        if (this.cashGlyph) this.cashGlyph.active = false;
        if (this.statusLabel)
            this.statusLabel.color = new Color().fromHEX(
                card.zone === 'overflow' ? pigment.InventoryRowPresentation.refreshStatusLabelColor : card.selected ? pigment.InventoryRowPresentation.refreshStatusLabelColor2 : pigment.InventoryRowPresentation.refreshStatusLabelColor3
            );
        if (this.toggle) {
            this.toggle.node.active = game.phase === 'rest' && card.kind !== 'cash' && definition.role !== 'supply';
            this.toggle.actionId = 'toggle-' + card.id;
            this.toggle.setText(card.selected ? say('deselect') : say('select'));
            this.toggle.setEnabled(card.zone === 'base');
        }
        if (this.discard) {
            this.discard.actionId = 'discard-' + card.id;
            this.discard.setText(
                card.kind === 'attack' || card.kind === 'dodge'
                    ? say('required')
                    : card.kind === 'cash' && game.phase !== 'rest'
                      ? say('campOnly')
                      : game.phase !== 'rest' && game.phase !== 'rewards'
                        ? say('readonly')
                        : say('discard')
            );
            this.discard.setEnabled(
                (game.phase === 'rest' || game.phase === 'rewards') &&
                    card.kind !== 'attack' &&
                    card.kind !== 'dodge' &&
                    (card.kind !== 'cash' || game.phase === 'rest')
            );
        }
    }
}
