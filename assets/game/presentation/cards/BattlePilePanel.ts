import { _decorator, Component, instantiate, Label, Node, Prefab, ScrollView, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { UiState } from '../ui/UiState';
import { ButtonAction } from '../ui/ButtonAction';
import { SelectableCard } from './SelectableCard';
import { BattlePile, battlePileEntries, type CombatPile, isCombatPile, PILE_PAGE_SIZE, PILE_TITLES } from './BattlePileModel';
import type { CardReader } from './CardReader';
import { cardGridHeight, placeGridCard } from './CardGridLayout';
const { ccclass, property } = _decorator;
const GRID_COLUMNS = 4;
// Keep the quantity and temporary-card label below each face visible above the following row.
const GRID_ROW_HEIGHT = 368;

@ccclass('BattlePilePanel')
export class BattlePilePanel extends Component {
    @property(Prefab) cardPrefab: Prefab | null = null;
    @property(ScrollView) pileScroll: ScrollView = null!;
    @property({type:[Node]}) holders: Node[] = [];
    @property(Label) title: Label | null = null;
    @property(Label) hint: Label | null = null;
    @property(Label) pageLabel: Label | null = null;
    @property(Node) emptyBag: Node | null = null;
    @property(Node) closeButton: Node | null = null;
    @property(ButtonAction) previous: ButtonAction | null = null;
    @property(ButtonAction) next: ButtonAction | null = null;
    private openPile: CombatPile | null = null;

    onDisable(): void {
        this.openPile = null;
    }

    render(game: GameReadModel, pile: BattlePile, ui: Readonly<UiState>, reader: CardReader | null): void {
        const entries = battlePileEntries(game, pile);
        const scrolling = isCombatPile(pile), supply = !scrolling, selection = ui.pileSelection;
        const readerEntry = scrolling && ui.cardReaderOpen ? entries[selection] : undefined;
        const pages = supply ? Math.max(1, Math.ceil(entries.length / PILE_PAGE_SIZE)) : 1;
        const current = Math.min(Math.max(ui.pilePage, 0), pages - 1);
        const start = current * PILE_PAGE_SIZE;
        const visible = supply ? entries.slice(start, start + PILE_PAGE_SIZE) : entries;
        const count = entries.reduce((sum, entry) => sum + entry.count, 0);
        const emptyBag = supply && count === 0;
        const columns = Math.min(entries.length, PILE_PAGE_SIZE);
        const width = supply ? (emptyBag ? 640 : Math.max(540, columns * 294 + 126)) : 1008;
        const height = emptyBag ? 478 : supply && pages === 1 ? 560 : 650;
        if (this.emptyBag) this.emptyBag.active = emptyBag;
        this.getComponent(UITransform)?.setContentSize(width, height);
        if (this.closeButton) {
            this.closeButton.active = !readerEntry;
            this.closeButton.setPosition(width / 2 - 46, height / 2 - 46);
        }
        if (this.title) {
            this.title.node.active = !readerEntry;
            this.title.node.setPosition(0, height / 2 - (emptyBag ? 74 : 61));
            this.title.string = PILE_TITLES[pile] + (supply ? '' : '　' + count);
        }
        if (this.hint) {
            this.hint.node.active = !readerEntry;
            this.hint.node.setPosition(0, emptyBag ? -165 : 218);
            this.hint.string = emptyBag ? '暂无物资卡' : supply ? '' : !count ? '牌堆为空' :
                (pile === 'draw-pile' ? '同名牌归组 · 按牌名排列' : '按弃置顺序排列 · 最近的在前') +
                (entries.length > GRID_COLUMNS ? ' · 滚动浏览' : '');
        }
        if (this.pageLabel) this.pageLabel.string = pages > 1 ? `${current + 1} / ${pages}` : '';
        for (const button of [this.previous, this.next]) {
            if (button) button.node.active = pages > 1;
        }
        this.previous?.setEnabled(current > 0);
        this.next?.setEnabled(current + 1 < pages);

        const scroll = this.pileScroll, content = scroll.content!;
        scroll.node.active = scrolling && count > 0 && !readerEntry;
        this.holders.forEach((host, i) => { host.active = supply && i < visible.length; });
        if (scrolling) reader?.show(game, readerEntry ? { from: pile, card: readerEntry } : null, ui.cardReaderDetails);
        if (readerEntry) return;
        const gridColumns = Math.min(GRID_COLUMNS, Math.max(1, visible.length));
        if (scrolling) {
            const viewportHeight = scroll.getComponent(UITransform)!.height;
            content.getComponent(UITransform)!.height = cardGridHeight(visible.length, gridColumns, viewportHeight, GRID_ROW_HEIGHT);
            for (let i = visible.length; i < content.children.length; i++) content.children[i].active = false;
        }
        visible.forEach((entry, i) => {
            const index = start + i;
            const host = scrolling ? content : this.holders[i];
            const view = this.cardAt(host, scrolling ? i : 0);
            if (scrolling) placeGridCard(view.node, i, gridColumns, GRID_ROW_HEIGHT);
            else {
                host.setPosition((i - (visible.length - 1) / 2) * 295, supply && pages === 1 ? -24 : 4);
                const scale = supply && index === selection ? 1.06 : 1;
                view.node.setScale(scale, scale, 1);
            }
            const badge = [pile === 'discard-pile' ? '' : '×' + entry.count, entry.temporary ? '临时' : ''].filter(Boolean).join(' · ');
            view.show(entry.kind, game, 'pile-inspect-' + index, index === selection, badge, true, '', false, entry.packedWeight);
            if (supply) view.card?.setExpanded(index === selection);
        });
        if (scroll.node.active && this.openPile !== pile) {
            scroll.stopAutoScroll();
            scroll.scrollToTop(0);
        }
        this.openPile = scrolling ? pile : null;
    }

    private cardAt(parent: Node, slot: number): SelectableCard {
        let node = parent.children[slot];
        if (!node) {
            node = instantiate(this.cardPrefab!);
            parent.addChild(node);
        }
        node.active = true;
        return node.getComponent(SelectableCard)!;
    }
}
