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
import type { OwnedCard } from '../../core/SurvivalGame';
import type { UiState } from '../ui/UiState';
import { ButtonAction } from '../ui/ButtonAction';
import { inventoryCardView, visibleInventory } from './InventoryViewModel';
import { SelectableCard } from './SelectableCard';
import { CardReader } from './CardReader';
import { combatPileCards, isCombatPile, PILE_TITLES } from './BattlePileModel';
import { cardGridHeight, placeGridCard } from './CardGridLayout';
import { missingSynthesisMaterials } from '../../core/content/RecipeCatalog';
const { ccclass, property } = _decorator;
const COLUMNS = 5;
interface GridEntry {
    card: Readonly<Pick<OwnedCard, 'id' | 'kind' | 'packedWeight'>>;
    status: string;
    selected: boolean;
    neededForSynthesis?: boolean;
}

@ccclass('InventoryGrid')
export class InventoryGrid extends Component {
    @property(Prefab) cardPrefab: Prefab | null = null;
    @property(Node) content: Node | null = null;
    @property(ScrollView) scroll: ScrollView | null = null;
    @property(Node) listContent: Node = null!;
    @property(Node) reader: Node | null = null;
    @property(Label) summary: Label | null = null;
    @property(Label) hint: Label | null = null;
    @property(Label) emptyLabel: Label | null = null;
    @property(ButtonAction) modeButton: ButtonAction | null = null;
    @property(ButtonAction) sortButton: ButtonAction | null = null;
    @property({ type: [ButtonAction] }) filters: ButtonAction[] = [];
    private readonly entries = new Map<string, SelectableCard>();
    private filterKey = '';

    onDisable(): void {
        if (isCombatPile(this.filterKey)) this.filterKey = '';
    }

    private renderGrid(game: GameReadModel, cards: GridEntry[], collection: readonly { id: string }[], key: string): void {
        const alive = new Set(collection.map(card => card.id));
        const shown = new Set(cards.map(entry => entry.card.id));
        for (const [id, view] of this.entries) {
            view.node.active = shown.has(id);
            if (!alive.has(id)) {
                view.node.destroy();
                this.entries.delete(id);
            }
        }
        cards.forEach(({card, status, selected, neededForSynthesis}, index) => {
            let view = this.entries.get(card.id);
            if (!view) {
                const node = instantiate(this.cardPrefab!);
                node.parent = this.content!;
                view = node.getComponent(SelectableCard)!;
                this.entries.set(card.id, view);
            }
            view.node.active = true;
            placeGridCard(view.node, index, COLUMNS);
            view.show(card.kind, game, 'inspect-' + card.id, selected, status, true, '', neededForSynthesis, card.packedWeight);
        });
        const height = this.scroll!.getComponent(UITransform)!.height;
        this.content!.getComponent(UITransform)!.height = cardGridHeight(cards.length, COLUMNS, height);
        if (key !== this.filterKey) {
            this.scroll!.stopAutoScroll();
            this.scroll!.scrollToTop(0);
            this.filterKey = key;
        }
    }

    refresh(game: GameReadModel, ui: Readonly<UiState>): void {
        if (!this.content || !this.scroll || !this.cardPrefab) return;
        const title = this.listContent.getChildByName('InventoryTitle')?.getComponent(Label);
        const reader = this.reader?.getComponent(CardReader);
        const pile = isCombatPile(ui.overlay) ? ui.overlay : null;
        for (const button of this.filters) button.node.active = !pile;
        if (this.sortButton) this.sortButton.node.active = !pile;
        if (pile) {
            const cards = combatPileCards(game, pile);
            this.renderGrid(game, cards.map(card => ({
                card, status: card.temporary ? '临时' : '', selected: card.id === ui.inspectedCard,
            })), cards, pile);
            if (title) title.string = PILE_TITLES[pile] + '　' + cards.length;
            if (this.summary) this.summary.string = pile === 'draw-pile' ? '按牌名排列' : '按弃置顺序排列 · 最近的在前';
            if (this.hint) this.hint.string = cards.length ? '点击卡牌查看详情' : '';
            if (this.modeButton) this.modeButton.node.active = false;
            if (this.emptyLabel) {
                this.emptyLabel.string = '牌堆为空';
                this.emptyLabel.node.active = cards.length === 0;
            }
            const selected = ui.cardReaderOpen ? cards.find(card => card.id === ui.inspectedCard) : undefined;
            this.listContent.active = !selected;
            reader?.show(game, selected ? { from: pile, card: selected } : null, ui.cardReaderDetails);
            return;
        }

        const field = !!game.scenario.fieldDeck;
        const runBattleDeck = !!game.scenario.runDeck && ui.bagFilter === 'deck';
        const supplyBag = ui.bagFilter === 'supplies';
        const cards = visibleInventory(game, ui.bagFilter, ui.bagSort);
        const missing = runBattleDeck
            ? missingSynthesisMaterials(game.content.catalog.recipes, game.usableCards)
            : new Set<string>();
        this.renderGrid(game, cards.map(card => ({
            card, status: inventoryCardView(card, game).status,
            selected: ui.deckEdit ? card.selected : ui.inspectedCard === card.id,
            neededForSynthesis: missing.has(card.kind),
        })), game.cards, ui.bagFilter + ':' + ui.bagSort + ':' + ui.deckEdit);
        if (this.summary) {
            if (supplyBag) {
                const packed = cards.filter((card) => card.zone === 'base').length;
                this.summary.string = `行囊 ${packed} 张 · 暂存 ${cards.length - packed} 张`;
            } else this.summary.string = field
                ? `本局战斗牌 ${game.usableCards.length} 张 · 本次发现 ${game.usableCards.filter((card) => card.found).length} 张` +
                    (game.scenario.labyrinth ? ` · 物资卡 ${game.carriedCards.length} 张` : '')
                : runBattleDeck
                  ? `${game.usableCards.length} 张战斗牌 · 本局使用`
                  : `共 ${cards.length} 张`;
        }
        if (this.hint)
            this.hint.string = runBattleDeck
                ? '滚动浏览 · 在配方表查看材料搭配'
                : ui.deckEdit
                  ? '营地编组：点击卡牌加入或移出出战牌组'
                  : supplyBag ? '行囊里的物资卡成功返营后入库，暂存卡需先腾出空间。' : field
                    ? '点击查看牌面 · 本次发现保留至返家'
                    : '滚动浏览 · 点击卡牌查看大图与操作';
        if (this.emptyLabel) {
            this.emptyLabel.node.active = cards.length === 0 && !ui.cardReaderOpen;
            this.emptyLabel.string =
                supplyBag ? '行囊里还没有物资卡' : ui.bagFilter === 'found'
                    ? '这次探索还没有拿取发现牌'
                    : ui.bagFilter === 'overflow'
                      ? '暂存区是空的\n切换「全部卡牌」查看行囊'
                      : ui.bagFilter === 'deck'
                        ? '当前没有出战牌\n切换「全部卡牌」查看可编组的牌'
                        : '行囊里暂时没有卡牌';
        }
        if (this.modeButton) {
            this.modeButton.node.active = !!game.scenario.labyrinth || (!field && !game.scenario.runDeck);
            this.modeButton.actionId = game.scenario.labyrinth ? 'bag-filter-supplies' : 'bag-mode';
            this.modeButton.setText(game.scenario.labyrinth ? '物资行囊' : ui.deckEdit ? '结束编组' : '整理出战牌');
            this.modeButton.setEnabled(!!game.scenario.labyrinth || game.phase === 'rest');
            if (game.scenario.labyrinth) this.modeButton.setVariant(supplyBag ? 'primary' : 'quiet');
        }
        if (title)
            title.string = supplyBag ? '物资行囊' : field ? '本局战斗牌' : runBattleDeck ? '本局卡组' : '行囊 / 本次探索';
        this.sortButton?.setText(
            '排序：' +
                { original: '获得顺序', name: '名称', cost: '费用' }[ui.bagSort]
        );
        this.filters.forEach((button) => {
            if (button.actionId === 'bag-filter-all')
                button.setText(game.scenario.runDeck ? '物资行囊' : '全部卡牌');
            if (
                button.actionId === 'bag-filter-found' ||
                button.actionId === 'bag-filter-overflow'
            ) {
                button.actionId = field ? 'bag-filter-found' : 'bag-filter-overflow';
                button.setText(field ? '本次发现' : '暂存卡牌');
            }
            if (button.actionId === 'bag-filter-deck')
                button.setText(field ? '基础牌' : game.scenario.runDeck ? '本局卡组' : '出战卡牌');
            button.setVariant(
                button.actionId === 'bag-filter-' + ui.bagFilter ? 'primary' : 'quiet'
            );
        });
        const selected = ui.cardReaderOpen ? game.cards.find(card => card.id === ui.inspectedCard) : undefined;
        this.listContent.active = !selected;
        reader?.show(game, selected ? {
            from: 'bag', card: selected, runBattleDeck, neededForSynthesis: missing.has(selected.kind),
        } : null, ui.cardReaderDetails);
    }
}
