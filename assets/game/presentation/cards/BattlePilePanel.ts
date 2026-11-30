import { _decorator, Component, instantiate, Label, Node, Prefab, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { UiState } from '../ui/UiState';
import { ButtonAction } from '../ui/ButtonAction';
import { SelectableCard } from './SelectableCard';
import { supplyBagEntries, PILE_PAGE_SIZE, PILE_TITLES } from './BattlePileModel';
const { ccclass, property } = _decorator;

/** The compact supply bag groups items of the same packed weight. Combat cards use InventoryGrid. */
@ccclass('BattlePilePanel')
export class BattlePilePanel extends Component {
    @property(Prefab) cardPrefab: Prefab | null = null;
    @property({type:[Node]}) holders: Node[] = [];
    @property(Label) title: Label | null = null;
    @property(Label) hint: Label | null = null;
    @property(Label) pageLabel: Label | null = null;
    @property(Node) emptyBag: Node | null = null;
    @property(Node) closeButton: Node | null = null;
    @property(ButtonAction) previous: ButtonAction | null = null;
    @property(ButtonAction) next: ButtonAction | null = null;

    render(game: GameReadModel, ui: Readonly<UiState>): void {
        const entries = supplyBagEntries(game);
        const pages = Math.max(1, Math.ceil(entries.length / PILE_PAGE_SIZE));
        const current = Math.min(Math.max(ui.pilePage, 0), pages - 1);
        const start = current * PILE_PAGE_SIZE;
        const visible = entries.slice(start, start + PILE_PAGE_SIZE);
        const empty = !entries.length;
        const columns = Math.min(entries.length, PILE_PAGE_SIZE);
        const width = empty ? 640 : Math.max(540, columns * 294 + 126);
        const height = empty ? 478 : pages === 1 ? 560 : 650;
        if (this.emptyBag) this.emptyBag.active = empty;
        this.getComponent(UITransform)?.setContentSize(width, height);
        this.closeButton?.setPosition(width / 2 - 46, height / 2 - 46);
        if (this.title) {
            this.title.node.setPosition(0, height / 2 - (empty ? 74 : 61));
            this.title.string = PILE_TITLES['supply-bag'];
        }
        if (this.hint) {
            this.hint.node.setPosition(0, empty ? -165 : 218);
            this.hint.string = empty ? '暂无物资卡' : '';
        }
        if (this.pageLabel) this.pageLabel.string = pages > 1 ? (current + 1) + ' / ' + pages : '';
        for (const button of [this.previous, this.next]) {
            if (button) button.node.active = pages > 1;
        }
        this.previous?.setEnabled(current > 0);
        this.next?.setEnabled(current + 1 < pages);
        this.holders.forEach((host, i) => {
            const entry = visible[i];
            host.active = !!entry;
            if (!entry) return;
            host.setPosition((i - (visible.length - 1) / 2) * 295, pages === 1 ? -24 : 4);
            let node = host.children[0];
            if (!node) {
                node = instantiate(this.cardPrefab!);
                host.addChild(node);
            }
            const index = start + i, selected = index === ui.pileSelection;
            const view = node.getComponent(SelectableCard)!;
            const scale = selected ? 1.06 : 1;
            node.setScale(scale, scale, 1);
            view.show(entry.kind, game, 'pile-inspect-' + index, selected, '×' + entry.count, true, '', false, entry.packedWeight);
            view.card?.setExpanded(selected);
        });
    }
}
