import { _decorator, Component, Label, Node } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { CombatCard, OwnedCard } from '../../core/SurvivalGame';
import { effectSummary } from '../../core/content/CardCatalog';
import { ButtonAction } from '../ui/ButtonAction';
import { PILE_TITLES, type CombatPile } from './BattlePileModel';
import { inventoryCardView } from './InventoryViewModel';
import { SelectableCard } from './SelectableCard';

const { ccclass, property } = _decorator;
type ReaderSelection =
    | { from: 'bag'; card: Readonly<OwnedCard>; runBattleDeck: boolean; neededForSynthesis: boolean }
    | { from: CombatPile; card: Readonly<CombatCard> };

/** All three collections use this reader inside the same inventory popup. */
@ccclass('CardReader')
export class CardReader extends Component {
    @property(Node) cardHost: Node = null!;
    @property(Label) title: Label = null!;
    @property(Label) body: Label = null!;
    @property(ButtonAction) toggle: ButtonAction = null!;
    @property(ButtonAction) discard: ButtonAction = null!;
    @property(ButtonAction) details: ButtonAction = null!;
    @property(ButtonAction) back: ButtonAction = null!;

    show(game: GameReadModel, selection: ReaderSelection | null, expanded: boolean): void {
        this.node.active = !!selection;
        if (!selection) return;
        const definition = game.content.cards[selection.card.kind];
        const supply = definition.role === 'supply';
        const field = !!game.scenario.fieldDeck;
        let status: string, effect: string, hint = '', neededForSynthesis = false;
        let packedWeight: number | undefined;
        if (selection.from === 'bag') {
            const owned = selection.card;
            const state = inventoryCardView(owned, game);
            status = state.status;
            effect = state.effect;
            hint = state.toggleHint;
            neededForSynthesis = selection.neededForSynthesis;
            packedWeight = owned.packedWeight;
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
            status = selection.card.temporary ? name + ' · 临时' : name;
            effect = effectSummary(definition, game.content.cards);
            this.toggle.node.active = false;
            this.discard.node.active = false;
            this.back.setText('返回' + name);
        }
        const face = this.cardHost.getComponentInChildren(SelectableCard)!;
        // The body shows the card's source. The area below the face holds the details button.
        face.show(selection.card.kind, game, 'reader-card', false, '', false, '',
            neededForSynthesis, packedWeight);
        face.card?.setExpanded(expanded);
        this.title.string = definition.name;
        this.body.string = field && !supply
            ? `${status} · ${definition.cost} 体力\n\n${effect}\n${definition.text}`
            : [status, effect, hint].filter(Boolean).join('\n\n');
        this.details.node.active = !supply;
        this.details.setText(expanded ? '查看卡面' : '完整说明');
    }
}
