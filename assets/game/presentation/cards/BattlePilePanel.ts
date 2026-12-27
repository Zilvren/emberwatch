import motion from '../../../config/presentation/motion.json';
import { _decorator, Component, instantiate, Label, Node, Prefab } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { ButtonAction } from '../ui/ButtonAction';
import { SelectableCard } from './SelectableCard';
import { BattlePile, battlePileEntries, PILE_PAGE_SIZE } from './BattlePileModel';
import { phrases } from '../InterfaceText';
const say = phrases('BattlePilePanel');
const { ccclass, property } = _decorator;

@ccclass('BattlePilePanel')
export class BattlePilePanel extends Component {
    @property(Prefab) cardPrefab: Prefab | null = null;
    @property({type:[Node]}) holders: Node[] = [];
    @property(Label) title: Label | null = null;
    @property(Label) hint: Label | null = null;
    @property(Label) pageLabel: Label | null = null;
    @property(ButtonAction) previous: ButtonAction | null = null;
    @property(ButtonAction) next: ButtonAction | null = null;
    private cards: SelectableCard[] = [];

    render(game: GameReadModel, pile: BattlePile, page: number, selection: number): void {
        const entries = battlePileEntries(game, pile);
        const pages = Math.max(1, Math.ceil(entries.length / PILE_PAGE_SIZE));
        const current = Math.min(Math.max(page, 0), pages - 1);
        const draw = pile === 'draw-pile';
        const count = entries.reduce((sum, entry) => sum + entry.count, 0);
        const visibleCards = Math.min(entries.length - current * PILE_PAGE_SIZE, PILE_PAGE_SIZE);
        if (this.title) this.title.string = (draw ? say('draw') : say('discard')) + '　' + count;
        if (this.hint) this.hint.string = !count ? say('empty') :
            (draw ? say('orderDraw', motion.cards.tooltipDelay) : say('orderDiscard', motion.cards.tooltipDelay));
        if (this.pageLabel) this.pageLabel.string = pages > 1 ? `${current + 1} / ${pages}` : '';
        for (const button of [this.previous, this.next]) {
            if (button) button.node.active = pages > 1;
        }
        this.previous?.setEnabled(current > 0);
        this.next?.setEnabled(current + 1 < pages);
        for (let i = 0; i < this.holders.length; i++) {
            const index = current * PILE_PAGE_SIZE + i, entry = i < visibleCards ? entries[index] : undefined;
            const host = this.holders[i];
            host.active = !!entry;
            if (!entry) continue;
            host.setPosition((i - (visibleCards - 1) / 2) * 295, 4);
            if (!this.cards[i]) {
                const node = instantiate(this.cardPrefab!);
                host.addChild(node);
                this.cards[i] = node.getComponent(SelectableCard)!;
            }
            const view = this.cards[i];
            const badge = [draw ? '×' + entry.count : '', entry.temporary ? say('temporary') : ''].filter(Boolean).join(' · ');
            view.show(entry.kind, game, 'pile-inspect-' + index, index === selection, badge, true,
                '', false, undefined, entry.suit, {
                    boundMove: entry.boundMove, temporary: entry.temporary, damage: entry.damage, cost: entry.cost,
                });
        }
    }
}
