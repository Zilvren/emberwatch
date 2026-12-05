import { _decorator, Component, Node } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { CardKind } from '../../core/SurvivalGame';
import { ButtonAction } from '../ui/ButtonAction';
import { CardPresentation } from './CardPresentation';
const { ccclass, property } = _decorator;
@ccclass('RewardChoice')
export class RewardChoice extends Component {
    @property(Node) cardRoot: Node | null = null;
    @property(ButtonAction) claim: ButtonAction | null = null;
    refresh(kind: CardKind | undefined, index: number, game: GameReadModel): void {
        this.node.active = !!kind;
        if (!kind) return;
        const taken = !!game.rewards?.cardTaken,
            blocked = game.rewardCardBlocked(kind);
        this.cardRoot
            ?.getComponent(CardPresentation)
            ?.configure(
                kind,
                taken ? '奖励已处理' : blocked,
                '',
                '',
                game.content.cards,
                '体力',
                {
                    field: true,
                    labyrinth: true,
                    labyrinthCatalog: game.content.catalog.labyrinth,
                }
            );
        if (this.claim) {
            this.claim.actionId = 'claim-card-' + index;
            this.claim.setText(
                taken
                    ? '卡牌已领取'
                    : game.rewardZone(kind) === 'overflow'
                      ? '领取 · 安全箱'
                      : '选择这张卡'
            );
            this.claim.setEnabled(!taken && !blocked);
        }
    }
}
