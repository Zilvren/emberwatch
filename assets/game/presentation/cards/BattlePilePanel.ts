import { _decorator, Component, instantiate, Label, Node, Prefab, ScrollView, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { ButtonAction } from '../ui/ButtonAction';
import { SelectableCard } from './SelectableCard';
import { BattlePile, battlePileEntries, PILE_PAGE_SIZE } from './BattlePileModel';
import { cardGridHeight, placeGridCard } from './CardGridLayout';
const { ccclass, property } = _decorator;
const DRAW_COLUMNS = 4;
// Keep the quantity and temporary-card label below each face visible above the following row.
const DRAW_ROW_HEIGHT = 368;

@ccclass('BattlePilePanel')
export class BattlePilePanel extends Component {
    @property(Prefab) cardPrefab: Prefab | null = null;
    @property(ScrollView) drawScroll: ScrollView = null!;
    @property({type:[Node]}) holders: Node[] = [];
    @property(Label) title: Label | null = null;
    @property(Label) hint: Label | null = null;
    @property(Label) pageLabel: Label | null = null;
    @property(Node) emptyBag: Node | null = null;
    @property(Node) closeButton: Node | null = null;
    @property(ButtonAction) previous: ButtonAction | null = null;
    @property(ButtonAction) next: ButtonAction | null = null;
    private drawOpen = false;

    onDisable(): void {
        this.drawOpen = false;
    }

    render(game: GameReadModel, pile: BattlePile, page: number, selection: number): void {
        const entries = battlePileEntries(game, pile);
        const draw = pile === 'draw-pile', supply = pile === 'supply-bag';
        const pages = draw ? 1 : Math.max(1, Math.ceil(entries.length / PILE_PAGE_SIZE));
        const current = Math.min(Math.max(page, 0), pages - 1);
        const start = current * PILE_PAGE_SIZE;
        const visible = draw ? entries : entries.slice(start, start + PILE_PAGE_SIZE);
        const count = entries.reduce((sum, entry) => sum + entry.count, 0);
        const emptyBag = supply && count === 0;
        const columns = Math.min(entries.length, PILE_PAGE_SIZE);
        const width = supply ? (emptyBag ? 640 : Math.max(540, columns * 294 + 126)) : 1008;
        const height = emptyBag ? 478 : supply && pages === 1 ? 560 : 650;
        if (this.emptyBag) this.emptyBag.active = emptyBag;
        this.getComponent(UITransform)?.setContentSize(width, height);
        this.closeButton?.setPosition(width / 2 - 46, height / 2 - 46);
        if (this.title) {
            this.title.node.setPosition(0, height / 2 - (emptyBag ? 74 : 61));
            this.title.string = supply ? '物资背包' : (draw ? '抽牌堆' : '弃牌堆') + '　' + count;
        }
        if (this.hint) {
            this.hint.node.setPosition(0, emptyBag ? -165 : 218);
            this.hint.string = emptyBag ? '暂无物资卡' : supply ? '' : !count ? '牌堆为空' :
                draw ? '同名牌归组 · 按牌名排列' + (entries.length > DRAW_COLUMNS ? ' · 滚动浏览' : '') :
                '按弃置顺序排列 · 最近的在前';
        }
        if (this.pageLabel) this.pageLabel.string = pages > 1 ? `${current + 1} / ${pages}` : '';
        for (const button of [this.previous, this.next]) {
            if (button) button.node.active = pages > 1;
        }
        this.previous?.setEnabled(current > 0);
        this.next?.setEnabled(current + 1 < pages);

        const scroll = this.drawScroll, content = scroll.content!;
        scroll.node.active = draw && count > 0;
        this.holders.forEach((host, i) => { host.active = !draw && i < visible.length; });
        const gridColumns = Math.min(DRAW_COLUMNS, Math.max(1, visible.length));
        if (draw) {
            const viewportHeight = scroll.getComponent(UITransform)!.height;
            content.getComponent(UITransform)!.height = cardGridHeight(visible.length, gridColumns, viewportHeight, DRAW_ROW_HEIGHT);
            for (let i = visible.length; i < content.children.length; i++) content.children[i].active = false;
        }
        visible.forEach((entry, i) => {
            const index = start + i;
            const host = draw ? content : this.holders[i];
            const view = this.cardAt(host, draw ? i : 0);
            if (draw) placeGridCard(view.node, i, gridColumns, DRAW_ROW_HEIGHT);
            else {
                host.setPosition((i - (visible.length - 1) / 2) * 295, supply && pages === 1 ? -24 : 4);
                const scale = supply && index === selection ? 1.06 : 1;
                view.node.setScale(scale, scale, 1);
            }
            const badge = [draw || supply ? '×' + entry.count : '', entry.temporary ? '临时' : ''].filter(Boolean).join(' · ');
            view.show(entry.kind, game, 'pile-inspect-' + index, index === selection, badge, true, '', false, entry.packedWeight);
            view.card?.setExpanded(index === selection);
        });
        if (scroll.node.active && !this.drawOpen) {
            scroll.stopAutoScroll();
            scroll.scrollToTop(0);
        }
        this.drawOpen = scroll.node.active;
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
