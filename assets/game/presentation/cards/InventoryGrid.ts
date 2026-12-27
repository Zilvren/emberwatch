import { pageSizes } from '../ui/PageSettings';
import {
    _decorator,
    Component,
    instantiate,
    Label,
    Node,
    Prefab,
    ScrollView,
    UITransform,
} from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { UiState } from '../ui/UiState';
import { ButtonAction } from '../ui/ButtonAction';
import { inventoryCardView, packedSupplyStacks, supplyTransferView, visibleInventory } from './InventoryViewModel';
import { ShapeGraphic } from '../primitives/ShapeGraphic';
import { SelectableCard } from './SelectableCard';
import { suitReading } from './SuitFace';
import { missingSynthesisMaterials } from '../../core/content/RecipeCatalog';
import { phrases } from '../InterfaceText';
const say = phrases('InventoryGrid');
const { ccclass, property } = _decorator;

@ccclass('InventoryGrid')
export class InventoryGrid extends Component {
    @property(Prefab) cardPrefab: Prefab | null = null;
    @property(Node) content: Node | null = null;
    @property(ScrollView) scroll: ScrollView | null = null;
    @property(Node) reader: Node | null = null;
    @property(Node) readerCardHost: Node | null = null;
    @property(Label) summary: Label | null = null;
    @property(Label) readerTitle: Label | null = null;
    @property(Label) readerBody: Label | null = null;
    @property(Label) hint: Label | null = null;
    @property(Label) emptyLabel: Label | null = null;
    @property(ButtonAction) toggle: ButtonAction | null = null;
    @property(ButtonAction) discard: ButtonAction | null = null;
    @property(ButtonAction) modeButton: ButtonAction | null = null;
    @property(ButtonAction) sortButton: ButtonAction | null = null;
    @property(Node) footerClose: Node | null = null;
    @property(ButtonAction) detailsButton: ButtonAction | null = null;
    @property({ type: [ButtonAction] }) filters: ButtonAction[] = [];
    private readonly entries = new Map<string, SelectableCard>();
    private filterKey = '';
    refresh(game: GameReadModel, ui: Readonly<UiState>): void {
        if (!this.content || !this.cardPrefab) return;
        const supplyBag = ui.bagFilter === 'supplies' || ui.bagFilter === 'overflow';
        const packing = ui.bagFilter === 'supplies' && game.phase === 'rest';
        const cards = visibleInventory(game, ui.bagFilter, ui.bagSort);
        const items = packing ? packedSupplyStacks(cards, game) : cards.map(card => ({ card, count: 1 }));
        const scrim = this.node.getChildByName('InventoryScrim')?.getComponent(ShapeGraphic);
        if (scrim && scrim.fill.a !== (packing ? 186 : 242)) {
            scrim.fill.a = packing ? 186 : 242;
            scrim.redraw();
        }
        const missing = missingSynthesisMaterials(game.content.catalog.recipes, game.usableCards);
        const alive = new Set(game.cards.map((card) => card.id));
        const shown = new Set(items.map(({ card }) => card.id));
        for (const [id, view] of this.entries) {
            view.node.active = shown.has(id);
            if (!alive.has(id)) {
                view.node.destroy();
                this.entries.delete(id);
            }
        }
        items.forEach(({ card, count }, index) => {
            let view = this.entries.get(card.id);
            if (!view) {
                const node = instantiate(this.cardPrefab!);
                node.parent = this.content;
                view = node.getComponent(SelectableCard)!;
                this.entries.set(card.id, view);
            }
            view.node.active = true;
            const row = Math.floor(index / pageSizes.columns);
            const columns = packing ? Math.min(pageSizes.columns, items.length - row * pageSizes.columns) : pageSizes.columns;
            const top = packing && items.length <= pageSizes.columns ? 253 : 174;
            view.node.setPosition(((index % pageSizes.columns) - (columns - 1) / 2) * 224, -top - row * 328);
            view.node.setScale(0.84, 0.84, 1);
            const state = inventoryCardView(card, game);
            view.show(
                card.kind,
                game,
                'inspect-' + card.id,
                ui.inspectedCard === card.id,
                packing ? say('count', state.status, count) : state.status,
                true,
                '',
                missing.has(card.kind),
                card.packedWeight,
                undefined,
                { boundMove: card.boundMove }
            );
        });
        this.content.getComponent(UITransform)!.height = Math.max(
            590,
            Math.ceil(items.length / pageSizes.columns) * 328 + 22
        );
        const key = ui.bagFilter + ':' + ui.bagSort + ':' + ui.deckEdit;
        if (key !== this.filterKey) {
            this.scroll?.scrollToTop(0);
            this.filterKey = key;
        }
        if (this.summary) {
            if (supplyBag) {
                const supplies = game.carriedCards;
                const packed = supplies.filter((card) => card.zone === 'base').length;
                this.summary.string = say('packing', packed, supplies.length - packed);
            } else this.summary.string =
                say('deckSummary', game.usableCards.length, game.usableCards.filter((card) => card.found).length, game.carriedCards.length);
        }
        if (this.hint)
            this.hint.string = supplyBag
                ? say('bagHelp')
                : say('deckHelp');
        if (this.emptyLabel) {
            this.emptyLabel.node.active = cards.length === 0 && !ui.bagReader;
            this.emptyLabel.string =
                ui.bagFilter === 'overflow' ? say('safeEmpty')
                    : supplyBag ? say('bagEmpty') : ui.bagFilter === 'found'
                    ? say('foundEmpty')
                    : say('deckEmpty');
        }
        if (this.modeButton) {
            this.modeButton.node.active = !packing;
            this.modeButton.actionId = 'bag-filter-supplies';
            this.modeButton.setText(say('inventory'));
            this.modeButton.setEnabled(true);
            this.modeButton.setVariant(supplyBag ? 'primary' : 'quiet');
        }
        const title = this.node.getChildByName('InventoryTitle')?.getComponent(Label);
        if (title)
            title.string = packing ? say('organize') : supplyBag ? say('inventory') : say('deck');
        if (this.sortButton) this.sortButton.node.active = !packing || items.length > 1;
        if (this.footerClose) this.footerClose.active = !packing;
        this.sortButton?.setText(
            say('sort') +
                { original: say('ordered'), name: say('byName'), cost: say('byCost'), weight: say('byWeight') }[ui.bagSort]
        );
        this.filters.forEach((button) => {
            button.node.active = !packing;
            if (button.actionId === 'bag-filter-all')
                button.setText(say('all'));
            if (
                button.actionId === 'bag-filter-found' ||
                button.actionId === 'bag-filter-overflow'
            ) {
                const discoveries = !supplyBag;
                button.actionId = discoveries ? 'bag-filter-found' : 'bag-filter-overflow';
                button.setText(discoveries ? say('found') : say('safe'));
            }
            if (button.actionId === 'bag-filter-deck')
                button.setText(say('basic'));
            button.setVariant(
                button.actionId === 'bag-filter-' + ui.bagFilter ? 'primary' : 'quiet'
            );
        });
        const selected = game.cards.find((card) => card.id === ui.inspectedCard);
        if (this.reader) this.reader.active = ui.bagReader && !!selected;
        if (!ui.bagReader || !selected) return;
        const state = inventoryCardView(selected, game);
        const readerView = this.readerCardHost?.getComponentInChildren(SelectableCard);
        if (!readerView)
            throw new Error('Inventory reader is missing its SelectableCard prefab binding.');
        const reading = suitReading(selected.kind, state.status, undefined, game.profession);
        readerView.hoverTooltipEnabled = !!reading;
        readerView?.show(
            selected.kind,
            game,
            'reader-card',
            false,
            state.status,
            false,
            '',
            missing.has(selected.kind),
            selected.packedWeight
        );
        readerView?.card?.setExpanded(false);
        if (this.readerTitle) this.readerTitle.string = state.name;
        if (this.readerBody)
            this.readerBody.string = reading ?? (game.content.cards[selected.kind].role !== 'supply'
                ? say('details', state.status, game.content.cards[selected.kind].cost, state.effect, game.content.cards[selected.kind].text)
                : `${state.status}\n\n${state.effect}\n\n${state.toggleHint}`);
        if (this.toggle) {
            const move = game.content.cards[selected.kind].role === 'supply' ? supplyTransferView(selected, game) : null;
            this.toggle.actionId = move?.actionId ?? 'secure-supply';
            this.toggle.payload = selected.id;
            this.toggle.node.active = !!move && game.phase !== 'shelter' && game.phase !== 'failure';
            this.toggle.setText(move ? move.blocked || move.label : '');
            this.toggle.setEnabled(!!move && !move.blocked);
        }
        if (this.discard) {
            this.discard.node.active = game.content.cards[selected.kind].role === 'supply' && state.canDiscard;
            this.discard.actionId = 'discard-' + selected.id;
            this.discard.setText(state.discardLabel);
            this.discard.setEnabled(state.canDiscard);
        }
        if (this.detailsButton) {
            this.detailsButton.node.active = false;
        }
    }
}
