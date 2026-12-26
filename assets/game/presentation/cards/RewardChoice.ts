import { _decorator, Component, Node } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { CardKind } from '../../core/RulesTypes';
import { ButtonAction } from '../ui/ButtonAction';
import { CardPresentation } from './CardPresentation';
import { phrases } from '../InterfaceText';
const say = phrases('RewardChoice');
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
                taken ? say('taken') : blocked,
                '',
                '',
                game.content.cards,
                say('costUnit'),
                {
                    field: true,
                    labyrinth: true,
                    labyrinthCatalog: game.content.catalog.labyrinth,
                    profession: game.profession,
                }
            );
        if (this.claim) {
            this.claim.actionId = 'claim-card-' + index;
            this.claim.setText(
                taken
                    ? say('cardTaken')
                    : game.rewardZone(kind) === 'overflow'
                      ? say('safe')
                      : say('select')
            );
            this.claim.setEnabled(!taken && !blocked);
        }
    }
}
