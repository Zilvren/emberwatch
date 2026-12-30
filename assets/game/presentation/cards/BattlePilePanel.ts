import { _decorator, Component, Node, Prefab, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { SceneBindings } from '../ui/GameView';
import { CardBrowserPage } from './CardBrowserPage';
import { suitPileContext } from './SuitCardContext';
import { BattlePile, combatPileCards, pileCardInstance, PILE_COLUMNS, PILE_TITLES } from './BattlePileModel';
import { phrases } from '../InterfaceText';
const say = phrases('BattlePilePanel');
const { ccclass, property } = _decorator;

@ccclass('BattlePilePanel')
export class BattlePilePanel extends Component {
    @property(Prefab) cardPrefab: Prefab = null!;
    private browser?: CardBrowserPage;
    private pile?: BattlePile;
    onDisable() {
        this.browser?.dispose();
        this.browser = undefined;
        this.pile = undefined;
    }
    fitWindow(width: number, height: number) {
        this.node.getComponent(UITransform)!.setContentSize(width, height);
        this.browser?.fit();
    }
    lateUpdate() {
        // The open pile should never replay the defeat entrance animation.
        this.browser?.tick(10);
    }
    render(
        game: GameReadModel,
        pile: BattlePile,
        selection: number,
        scene: SceneBindings,
        room?: Node
    ) {
        const page = (this.browser ??= new CardBrowserPage(
            this.node,
            game,
            scene,
            this.cardPrefab,
            room
        ));
        if (this.pile !== pile) {
            this.pile = pile;
            page.show({
                key: pile,
                title: PILE_TITLES[pile],
                columns: PILE_COLUMNS,
                items: combatPileCards(game, pile).map((card, i) => ({
                    kind: card.kind,
                    action: 'pile-inspect-' + i,
                    status: card.temporary ? say('temporary') : '',
                    suit: suitPileContext(game, card),
                    instance: pileCardInstance(game, card),
                })),
                empty: say('empty'),
                backAction: 'modal-close',
            });
            page.tick(10);
        }
        if (selection >= 0) page.inspect(selection);
        else if (page.reading) page.back();
    }
}
