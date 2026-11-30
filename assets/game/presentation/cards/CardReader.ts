import { _decorator, Component, Label, Node, UIOpacity } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { OwnedCard } from '../../core/SurvivalGame';
import { effectSummary } from '../../core/content/CardCatalog';
import { ButtonAction } from '../ui/ButtonAction';
import { PILE_TITLES, type CombatPile, type PileEntry } from './BattlePileModel';
import { inventoryCardView } from './InventoryViewModel';
import { SelectableCard } from './SelectableCard';

const { ccclass, property } = _decorator;
type ReaderSelection =
    | { from: 'bag'; card: Readonly<OwnedCard>; runBattleDeck: boolean; neededForSynthesis: boolean }
    | { from: CombatPile; card: PileEntry };

/** The inventory prefab owns one reader. The open collection supplies its card and hosts its focus group. */
@ccclass('CardReader')
export class CardReader extends Component {
    @property(Node) cardHost: Node = null!;
    @property(Label) title: Label = null!;
    @property(Label) body: Label = null!;
    @property(UIOpacity) bagBackdrop: UIOpacity = null!;
    @property(ButtonAction) toggle: ButtonAction = null!;
    @property(ButtonAction) discard: ButtonAction = null!;
    @property(ButtonAction) details: ButtonAction = null!;
    @property(ButtonAction) back: ButtonAction = null!;

    mount(host: Node): void {
        if (this.node.parent === host) return;
        this.node.active = false;
        this.node.setParent(host);
    }

    show(game: GameReadModel, selection: ReaderSelection | null, expanded: boolean): void {
        this.node.active = !!selection;
        if (!selection) return;
        const card = selection.card, definition = game.content.cards[card.kind];
        const supply = definition.role === 'supply';
        const field = !!game.scenario.fieldDeck;
        let status: string, effect: string, hint = '';
        if (selection.from === 'bag') {
            const owned = selection.card, state = inventoryCardView(owned, game);
            status = state.status;
            effect = state.effect;
            hint = state.toggleHint;
            this.toggle.actionId = 'toggle-' + owned.id;
            this.toggle.setText(state.toggleLabel);
            this.toggle.node.active = !field && !game.scenario.runDeck && game.phase === 'rest';
            this.toggle.setEnabled(state.canToggle);
            this.discard.actionId = 'discard-' + owned.id;
            this.discard.setText(state.discardLabel);
            this.discard.node.active = (!field && !selection.runBattleDeck) || (supply && state.canDiscard);
            this.discard.setEnabled(state.canDiscard);
            this.back.setText('返回行囊');
        } else {
            const name = PILE_TITLES[selection.from];
            status = [name, selection.from === 'draw-pile' ? '×' + selection.card.count : '',
                selection.card.temporary ? '临时' : ''].filter(Boolean).join(' · ');
            effect = effectSummary(definition, game.content.cards);
            this.toggle.node.active = false;
            this.discard.node.active = false;
            this.back.setText('返回' + name);
        }
        // Piles already supply the tablet behind the reader. Its input surface stays active in every collection.
        this.bagBackdrop.opacity = selection.from === 'bag' ? 255 : 0;
        const face = this.cardHost.getComponentInChildren(SelectableCard)!;
        // The body already shows the source and quantity. The area below this large face holds the details button.
        face.show(card.kind, game, 'reader-card', false, '', false, '',
            selection.from === 'bag' && selection.neededForSynthesis, card.packedWeight);
        face.card?.setExpanded(expanded);
        this.title.string = definition.name;
        this.body.string = field && !supply
            ? `${status} · ${definition.cost} 体力\n\n${effect}\n${definition.text}`
            : [status, effect, hint].filter(Boolean).join('\n\n');
        this.details.node.active = !supply;
        this.details.setText(expanded ? '查看卡面' : '完整说明');
    }
}
