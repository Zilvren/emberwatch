import { inkColor, pigment } from '../Palette';
import { pageSizes } from '../ui/PageSettings';
import { Node, Sprite, UITransform, Label } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { expeditionBackdrop } from '../ExpeditionArt';
import { surfaceBattleTitle } from '../IllustrationCatalog';
import { isSuitScenario } from '../../core/content/SuitExpedition';
import { battlefieldCrop, battleWindowLayout } from '../ui/BattleWindowLayout';
import { arrangeRewards } from './RewardLayout';
import { applySerifFont } from './CardFaceAssets';
import { nodeTitle } from '../../core/content/GameScenario';
import { resolveEnemySpec } from '../../core/content/LabyrinthEnemies';
import { expeditionRoomId, labyrinthRegion } from '../../core/content/ExpeditionMap';
import { SceneAtmosphere } from '../effects/SceneAtmosphere';
import type { UiState } from '../ui/UiState';
import type { NativeViewWriter } from '../ui/NativeViewWriter';
import { RewardSelection } from './RewardSelection';
import { phrases } from '../InterfaceText';
const say = phrases('RewardScreenPresenter');
export class RewardScreenPresenter {
    private plate?: Sprite;
    get backdrop(): Sprite | undefined { return this.plate; }
    private width = 1440;
    private height = 900;

    private arrange(screen: Node): void {
        if (!isSuitScenario(this.game.scenario)) return;
        const viewport = arrangeRewards(
            screen,
            this.width,
            this.height,
            this.game.rewards?.cards.length === 1
        );
        this.fitPlate(viewport.width);
    }

    private fitPlate(width: number): void {
        const sprite = this.plate;
        if (!sprite?.spriteFrame) return;
        const size = sprite.spriteFrame.originalSize;
        const frame = battleWindowLayout(this.width, this.height);
        const crop = battlefieldCrop(frame, size.width / size.height, width);
        sprite.node.setPosition(0, crop.y);
        sprite.getComponent(UITransform)!.setContentSize(crop.width, crop.height);
    }

    private background(screen: Node): void {
        if (!this.plate) {
            const node = new Node('ExpeditionView');
            node.parent = screen;
            node.layer = screen.layer;
            node.setSiblingIndex(0);
            node.addComponent(UITransform);
            this.plate = node.addComponent(Sprite);
            this.plate.sizeMode = Sprite.SizeMode.CUSTOM;
            this.plate.color = inkColor(pigment.RewardScreenPresenter.plateTint);
            applySerifFont(screen.getChildByName('RewardHeading')!.getComponent(Label));
        }
        this.plate.node.active = true;
        this.plate.spriteFrame = expeditionBackdrop(this.game);
    }
    constructor(
        private readonly game: GameReadModel,
        private readonly ui: UiState,
        private readonly view: NativeViewWriter
    ) {}
    fitWindow(screen: Node, width: number, height: number): void {
        this.width = width;
        this.height = height;
        screen.getComponent(UITransform)!.setContentSize(width, height);
        screen.getChildByName('World')!.getComponent(SceneAtmosphere)?.fitBackdrop(width, height);
        for (const name of ['SceneEdgeShade', 'RewardScrim'])
            screen.getChildByName(name)!.getComponent(UITransform)!.setContentSize(width, height);
        this.arrange(screen);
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
        const suits = isSuitScenario(g.scenario);
        world.active = !choice && !suits;
        if (suits && !choice) this.background(screen);
        else if (this.plate) this.plate.node.active = false;
        if (world.active && g.rewards)
            world
                .getComponent(SceneAtmosphere)
                ?.setRoom(
                    expeditionRoomId(g.expeditionMap, g.rewards.source),
                    'labyrinth',
                    labyrinthRegion(g.expeditionMap)
                );
        const b = g.battle;
        const reward = g.rewards;
        const nextKind = reward?.nextCards?.[0];
        const otherReward =
            nextKind &&
            (g.content.cards[nextKind].role === 'supply' ? say('supply') : say('battle'));
        const context = choice
            ? (choice.mode === 'warrior' ? choice.action : choice.mode) + ':' + choice.ids.join(',')
            : reward!.source + ':' + reward!.cards.join(',');
        if (this.ui.rewardContext !== context) {
            this.ui.rewardContext = context;
            this.ui.rewardPage = 0;
            this.ui.rewardSelection = -1;
        }
        this.view.text(screen, {
            'rewards/text0': b
                ? say(
                      'turn',
                      resolveEnemySpec(g.scenario.enemies, b.enemy).title,
                      b.calm?.deferred
                          ? say('deferred')
                          : b.intent === 'attack'
                            ? say('attack') + g.incomingDamage
                            : say('prepare'),
                      b.stamina
                  )
                : say(
                      'received',
                      (suits ? surfaceBattleTitle(g, reward!.source) : undefined) ??
                          nodeTitle(g.scenario, reward!.source, g.expeditionMap, g.extractionMap),
                      reward!.supplies
                  ),
        });
        if (choice && choice.ids.length > pageSizes.choices) {
            const previous = screen.getChildByName('claim-supplies')!;
            const next = screen.getChildByName('reward-bag')!;
            previous.active = next.active = true;
            this.view.button(screen, 'claim-supplies', say('previous'), this.ui.rewardPage > 0);
            this.view.button(
                screen,
                'reward-bag',
                say('next'),
                (this.ui.rewardPage + 1) * pageSizes.choices < choice.ids.length
            );
        }
        if (nodeDiscovery && otherReward) {
            screen.getChildByName('claim-supplies')!.active = true;
            this.view.button(screen, 'claim-supplies', say('view', otherReward), true);
        }
        if (
            nodeDiscovery &&
            reward?.cards.some(
                (kind) =>
                    g.content.cards[kind].role === 'supply' && g.rewardZone(kind) === 'overflow'
            )
        ) {
            screen.getChildByName('reward-bag')!.active = true;
            this.view.button(screen, 'reward-bag', say('organize'), true);
        }
        screen
            .getComponent(RewardSelection)!
            .refresh(g, this.ui.rewardSelection, choice ? this.ui.rewardPage : 0, canReadDetails, this.ui.reduced);
        const cancelsPlay = (choice?.mode === 'warrior' && !!choice.sourceId) || choice?.mode === 'switch-stance' || choice?.mode === 'recover-stamina';
        const discoveryChoice =
            choice?.mode === 'deck-discovery' || choice?.mode === 'fist-discovery';
        const canResume = nodeDiscovery && !!g.expeditionMap;
        this.view.button(
            screen,
            'rewards-done',
            cancelsPlay
                ? say('cancel')
                : canResume
                  ? say('skipReturn')
                  : !choice || discoveryChoice
                    ? say('skipDiscovery')
                    : say('skip'),
            true,
            'secondary'
        );
        this.arrange(screen);
    }
}
