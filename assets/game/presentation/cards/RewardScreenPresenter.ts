import { inkColor, pigment } from '../Palette';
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
import { VictoryScreen } from './VictoryScreen';
import { cardReward, isScavenge } from './VictoryModel';
import { phrases } from '../InterfaceText';
const say = phrases('RewardScreenPresenter');
export class RewardScreenPresenter {
    private victory?: VictoryScreen;
    tick(dt: number): void { this.victory?.tick(dt); }
    release(): void {
        if (!this.victory) return;
        this.victory.dispose();
        this.victory = undefined;
        this.ui.rewardOpening = this.ui.rewardCollapsed = this.ui.rewardPicker = false;
    }
    private plate?: Sprite;
    get backdrop(): Sprite | undefined { return this.plate?.node.active ? this.plate : undefined; }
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
        // Reward screens use a separate scale. Victory navigation places this next to the deck.
        screen.getChildByName('recipe-open')?.setPosition(viewport.width / 2 - 60, viewport.height / 2 - 37);
        this.fitPlate(viewport.width);
        this.victory?.fit();
        screen.getComponent(RewardSelection)?.fitBrowser();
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
    render(screen: Node, mode: 'victory' | 'choice', restoring = false): void {
        const g = this.game;
        const won = mode === 'victory';
        const nodeDiscovery = !!cardReward(g);
        const choice = g.battle?.cardChoice;
        const suits = isSuitScenario(g.scenario);
        const sharedPicker = suits && nodeDiscovery && !choice;
        const field = sharedPicker && isScavenge(g);
        if (!sharedPicker) this.release();
        const canReadDetails = !this.ui.overlay && !this.ui.busy;
        const leave = screen.getChildByName('rewards-done')!;
        leave.setPosition(370, -289);
        for (const name of ['claim-supplies', 'RewardSupplyAmount', 'reward-bag'])
            screen.getChildByName(name)!.active = false;
        const world = screen.getChildByName('World')!;
        world.active = !choice && !suits;
        if (suits && !choice && !field) this.background(screen);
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
            this.ui.rewardSelection = -1;
        }
        const sourceTitle = reward
            ? (suits ? surfaceBattleTitle(g, reward.source) : undefined) ??
              nodeTitle(g.scenario, reward.source, g.expeditionMap, g.extractionMap)
            : '';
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
                : reward?.supplies ? say('received', sourceTitle, reward.supplies) : sourceTitle,
        });
        if (sharedPicker) {
            this.arrange(screen);
            this.victory ??= new VictoryScreen(screen, field ? null : this.plate!.node, g, this.ui);
            this.victory.render(restoring, won || field);
            return;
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
            .refresh(g, this.ui.rewardSelection, canReadDetails, this.ui.reduced);
        if (choice) {
            this.arrange(screen);
            return;
        }
        const canResume = nodeDiscovery && !!g.expeditionMap;
        this.view.button(
            screen,
            'rewards-done',
            canResume ? say('skipReturn') : say('skipDiscovery'),
            true,
            'secondary'
        );
        this.arrange(screen);
    }
}
