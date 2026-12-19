import { pageSizes } from '../ui/PageSettings';
import { Node, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { nodeTitle } from '../../core/content/GameScenario';
import { resolveEnemySpec } from '../../core/content/LabyrinthEnemies';
import { expeditionRoomId, labyrinthRegion } from '../../core/content/ExpeditionMap';
import { SceneAtmosphere } from '../effects/SceneAtmosphere';
import type { UiState } from '../ui/UiState';
import type { NativeViewWriter } from '../ui/NativeViewWriter';
import { RewardSelection } from './RewardSelection';
import { phrases } from '../../core/content/GameText';
const say = phrases('RewardScreenPresenter');
export class RewardScreenPresenter {
    constructor(
        private readonly game: GameReadModel,
        private readonly ui: UiState,
        private readonly view: NativeViewWriter
    ) {}
    fitWindow(screen: Node, width: number, height: number): void {
        screen.getComponent(UITransform)!.setContentSize(width, height);
        screen.getChildByName('World')!.getComponent(SceneAtmosphere)?.fitBackdrop(width, height);
        for (const name of ['SceneEdgeShade', 'RewardScrim'])
            screen.getChildByName(name)!.getComponent(UITransform)!.setContentSize(width, height);
    }
    render(screen: Node): void {
        const g = this.game;
        const nodeDiscovery = !!g.rewards?.discovery;
        const choice = g.battle?.cardChoice;
        const canReadDetails = !this.ui.overlay && !this.ui.busy;
        const leave = screen.getChildByName('rewards-done')!;
        leave.setPosition(370, -289);
        for (const name of ['claim-supplies', 'RewardSupplyAmount', 'reward-bag'])
            screen.getChildByName(name)!.active = false;
        const world = screen.getChildByName('World')!;
        world.active = !choice;
        if (world.active && g.rewards)
            world.getComponent(SceneAtmosphere)?.setRoom(expeditionRoomId(g.expeditionMap, g.rewards.source), 'labyrinth', labyrinthRegion(g.expeditionMap));
        const b = g.battle;
        const reward = g.rewards;
        const nextKind = reward?.nextCards?.[0];
        const otherReward = nextKind && (g.content.cards[nextKind].role === 'supply' ? say('supply') : say('battle'));
        const context = choice ? choice.mode + ':' + choice.ids.join(',')
            : reward!.source + ':' + reward!.cards.join(',');
        if (this.ui.rewardContext !== context) {
            this.ui.rewardContext = context;
            this.ui.rewardPage = 0;
            this.ui.rewardSelection = -1;
        }
        this.view.text(screen, {
            'rewards/text0': b ? say('turn', resolveEnemySpec(g.scenario.enemies, b.enemy).title, b.calm?.deferred ? say('deferred') : b.intent === 'attack' ? say('attack') + g.incomingDamage : say('prepare'), b.stamina)
                : say('received', nodeTitle(g.scenario, reward!.source, g.expeditionMap), reward!.supplies),
        });
        if (choice && choice.ids.length > pageSizes.choices) {
            const previous = screen.getChildByName('claim-supplies')!;
            const next = screen.getChildByName('reward-bag')!;
            previous.active = next.active = true;
            this.view.button(screen, 'claim-supplies', say('previous'), this.ui.rewardPage > 0);
            this.view.button(screen, 'reward-bag', say('next'), (this.ui.rewardPage + 1) * pageSizes.choices < choice.ids.length);
        }
        if (nodeDiscovery && otherReward) {
            screen.getChildByName('claim-supplies')!.active = true;
            this.view.button(screen, 'claim-supplies', say('view', otherReward), true);
        }
        if (nodeDiscovery && reward?.cards.some((kind) =>
            g.content.cards[kind].role === 'supply' && g.rewardZone(kind) === 'overflow')) {
            screen.getChildByName('reward-bag')!.active = true;
            this.view.button(screen, 'reward-bag', say('organize'), true);
        }
        screen.getComponent(RewardSelection)!.refresh(
            g, this.ui.rewardSelection, choice ? this.ui.rewardPage : 0, canReadDetails
        );
        const cancelsPlay = choice?.mode === 'switch-stance' || choice?.mode === 'recover-stamina';
        const discoveryChoice = choice?.mode === 'deck-discovery' || choice?.mode === 'fist-discovery';
        const canResume = nodeDiscovery && !!g.expeditionMap;
        this.view.button(screen, 'rewards-done',
            cancelsPlay ? say('cancel') : canResume ? say('skipReturn')
                : !choice || discoveryChoice ? say('skipDiscovery') : say('skip'), true, 'secondary');
    }
}
