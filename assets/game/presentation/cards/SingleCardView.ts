import { Node, Prefab, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { printCard, showPrint, setReadOnly, type BrowseCard } from './CardPrint';
import { SelectableCard } from './SelectableCard';

/** One focused print. The caller decides what navigation or actions surround it. */
export class SingleCardView {
    readonly view: SelectableCard;
    constructor(host: Node, prefab?: Prefab) {
        const bound = prefab
            ? printCard(prefab, host, 'FullPrint')
            : (host.getComponent(SelectableCard) ?? host.getComponentInChildren(SelectableCard));
        if (!bound) throw Error('Missing single card view');
        this.view = bound;
    }
    get node() {
        return this.view.node;
    }
    show(
        game: GameReadModel,
        item: BrowseCard,
        options: { width?: number; y?: number; interactive?: boolean; tooltip?: boolean } = {}
    ) {
        this.node.active = true;
        showPrint(this.view, game, item, !!options.interactive);
        if (!options.interactive) setReadOnly(this.view);
        this.view.hoverTooltipEnabled = options.tooltip ?? false;
        this.view.card?.setExpanded(false);
        if (options.width) {
            const visual = this.view.card?.visualRoot ?? this.node;
            const k = options.width / visual.getComponent(UITransform)!.width;
            this.node.setScale(k, k, 1);
            this.node.setPosition(0, options.y ?? 0);
        }
    }
}
