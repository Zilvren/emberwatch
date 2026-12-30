import { SingleCardView } from './SingleCardView';
import { Node, Prefab, ScrollView, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { pageSizes } from '../ui/PageSettings';
import { ScrollArea } from '../ui/ScrollArea';
import { cardGridLayout } from './CardGridLayout';
import type { SelectableCard } from './SelectableCard';
import { printCard, showPrint, type BrowseCard } from './CardPrint';
/** Shared card collections use real prints and original ordering. The index always identifies one copy. */
export class CardBrowser {
    private detail?: SingleCardView;
    private items: readonly BrowseCard[] = [];
    private readonly area: ScrollArea;
    private readonly cards: SelectableCard[] = [];
    constructor(
        parent: Node | ScrollView,
        private readonly source: Prefab,
        name = 'CardScroll'
    ) {
        this.area = new ScrollArea(parent, name);
    }
    render(
        game: GameReadModel,
        key: string,
        items: readonly BrowseCard[],
        w: number,
        h: number,
        y: number,
        columns = pageSizes.columns,
        x = 0
    ) {
        this.items = items;
        this.closeDetail();
        const layout = cardGridLayout(
            items.length,
            w,
            h,
            columns,
            items.some((c) => !!c.status)
        );
        this.area.fit(key, w, h, layout.length, x, y);
        items.forEach((item, i) => {
            const card =
                this.cards[i] ??
                (this.cards[i] = printCard(this.source, this.area.content, 'Entry' + i));
            card.node.active = true;
            showPrint(card, game, item);
            const visual = card.card?.visualRoot ?? card.node;
            const size = layout.cardWidth / Math.max(1, visual.getComponent(UITransform)!.width);
            card.node.setScale(size, size, 1);
            card.node.setPosition(layout.x(i), layout.y(i));
        });
        for (let i = items.length; i < this.cards.length; i++) this.cards[i].node.active = false;
    }
    /** Pass an index, not a kind. Duplicate cards can have different suits, temporary status or packed weights. */
    inspect(
        game: GameReadModel,
        index: number,
        host: Node,
        options: {
            bound?: boolean;
            interactive?: boolean;
            tooltip?: boolean;
            width?: number;
            y?: number;
            action?: string;
        } = {}
    ): boolean {
        const item = this.items[index];
        if (!item) return false;
        this.hide();
        if (!this.detail?.node?.isValid || (this.detail.node.parent !== host && !options.bound)) {
            this.detail = new SingleCardView(host, options.bound ? undefined : this.source);
        }
        this.detail.show(
            game,
            { ...item, selected: false, action: options.action ?? item.action },
            options
        );
        return true;
    }
    closeDetail() {
        if (!this.detail) return;
        if (this.detail.node?.isValid) this.detail.node.active = false;
        this.area.root.active = true;
    }
    reset() {
        this.area.reset();
    }
    cardAt(i: number) {
        return this.cards[i];
    }
    hide() {
        this.area.scroll.stopAutoScroll();
        this.area.root.active = false;
    }
    dispose() {
        this.area.dispose();
    }
}
