import { NativeViewWriter } from './ui/NativeViewWriter';
import { PopupPresenter } from './ui/PopupPresenter';
import { RewardScreenPresenter } from './cards/RewardScreenPresenter';
import { instantiate, Node, Vec2 } from 'cc';
import type { GameReadModel } from '../core/GameReadModel';
import { nodeDefinition, nodeTitle } from '../core/content/GameScenario';
import { expeditionRoomId, labyrinthRegion, nextMapNodes } from '../core/content/ExpeditionMap';
import { battleEnemies, isLabyrinthEnemy } from '../core/content/LabyrinthEnemies';
import type { SceneBindings } from './ui/GameView';
import { ActorPresentation } from './actors/ActorPresentation';
import { HandPresentation } from './cards/HandPresentation';
import { MapPointPresentation } from './map/MapPointPresentation';
import { ButtonAction } from './ui/ButtonAction';
import { UIProgress } from './ui/UIProgress';
import type { UiState } from './ui/UiState';
import { StatusBar } from './ui/StatusBar';
import { RouteMap } from './map/RouteMap';
import { shelterSummary } from './ui/ShelterSummaryModel';
import { rulesNotice } from './ui/RulesNoticeModel';
import { SceneAtmosphere } from './effects/SceneAtmosphere';
import { TideBattleLayout } from './ui/TideBattleLayout';
import type { battleWindowLayout } from './ui/BattleWindowLayout';
import { DeckStackGraphic } from './primitives/DeckStackGraphic';
import { generatedCards } from '../core/content/CardCatalog';
import { atGateCamp, warehousePage } from './ui/CampViewModel';
import { CampSkillTree } from './ui/CampSkillTree';
import { CampRelicShop } from './ui/CampRelicShop';
import { CampWarehouse } from './ui/CampWarehouse';
import { CampTaskJournal } from './ui/CampTaskJournal';
import { CampAtmosphere } from './effects/CampAtmosphere';
/** Native view binding only. No game commands, storage or input subscriptions. */
export class GameRenderer extends NativeViewWriter {
    private readonly popups: PopupPresenter;
    private readonly rewards: RewardScreenPresenter;
    hero: ActorPresentation | null = null;
    enemy: ActorPresentation | null = null;
    opponents: ActorPresentation[] = [];
    enemyTargetAt(point: Vec2): number { return this.battleLayout.targetAt(point); }
    activeScreen: Node | null = null;
    revision = -1;
    private look: 'legacy' | 'labyrinth' | null = null;
    private hiddenCombatUi: Node[] = [];
    private readonly battleLayout: TideBattleLayout;
    fitEncounterWindow(frame: ReturnType<typeof battleWindowLayout>): void {
        this.battleLayout.fitWindow(frame);
        this.rewards.fitWindow(this.scene.screens.rewards, frame.width * frame.scale, frame.height * frame.scale);
    }
    constructor(
        game: GameReadModel,
        private readonly ui: UiState,
        private readonly scene: SceneBindings,
        private readonly hand: HandPresentation | null,
        private readonly isMuted: () => boolean,
        private readonly saveStatus: () => string,
        private readonly newGameRuleset: () => string = () => 'stamina-v1',
        synthesisView: () => { blocked: string; canUndo: boolean } = () => ({
            blocked: '',
            canUndo: false,
        }),
        private readonly fieldUpdateAvailable: () => boolean = () => false,
        private readonly newGameDestination: () => string = () => '退潮盐原'
    ) {
        super(game);
        this.battleLayout = new TideBattleLayout(scene.screens.battle);
        this.popups = new PopupPresenter(
            game,
            ui,
            scene.popups,
            this,
            newGameRuleset,
            synthesisView,
            fieldUpdateAvailable,
            newGameDestination,
            isMuted
        );
        this.rewards = new RewardScreenPresenter(game, ui, this);
    }
    render(): void {
        const g = this.game;
        const discovery = !!g.battle?.discovery || !!g.battle?.cardChoice;
        const look = g.scenario.labyrinth ? 'labyrinth' : 'legacy';
        if (this.look !== look) {
            this.look = look;
            for (const key of Object.keys(this.scene.screens)) {
                const root = this.scene.screens[key];
                root.getComponentInChildren(SceneAtmosphere)?.setLook(look);
                for (const actor of root.getComponentsInChildren(ActorPresentation)) actor.setLook(look);
            }
        }
        if (!discovery && this.hiddenCombatUi.length) {
            for (const node of this.hiddenCombatUi) node.active = true;
            this.hiddenCombatUi = [];
        }
        const camp = atGateCamp(g);
        if (!camp) this.ui.campPage = null;
        const screenKey = camp ? this.ui.campPage ?? 'camp' : discovery
            ? 'rewards'
            : g.phase === 'journal' && g.currentJournal?.id !== 'departure'
              ? 'day2'
              : g.phase;
        if (g.phase !== 'rewards' && !discovery) {
            this.ui.rewardSelection = -1;
            this.ui.rewardContext = '';
            this.ui.rewardPage = 0;
        }
        const previous = this.activeScreen;
        for (const phase of Object.keys(this.scene.screens))
            this.scene.screens[phase].active =
                phase === screenKey || (discovery && phase === 'battle');
        this.activeScreen = this.scene.screens[screenKey];
        const screen = this.activeScreen;
        this.scene.hud.active = screenKey === 'battle';
        const actors = (discovery ? this.scene.screens.battle : screen).getComponentsInChildren(ActorPresentation);
        this.hero = actors.find((actor) => actor.actorId === 'player') ?? null;
        this.hero?.setArmed(g.phase === 'battle' && !!g.battle?.weapon);
        if (camp) {
            if (screenKey === 'camp') screen.getChildByName('CampControls')!.active = !this.ui.overlay;
            else if (screenKey === 'camp-keeper') {
                const counter = screen.getChildByName('PageContent')!;
                counter.active = !this.ui.overlay;
                if (counter.active) counter.getComponent(CampRelicShop)!.render(g, this.ui.shopRelic);
            } else if (screenKey === 'camp-skills') screen.getComponentInChildren(CampSkillTree)!.render(g, this.ui.campSkill);
            else if (screenKey === 'camp-warehouse') {
                const page = warehousePage(g, this.ui.stockPage);
                this.ui.stockPage = page.current;
                if (page.items.indexOf(this.ui.warehouseKind) < 0) this.ui.warehouseKind = '';
                screen.getComponentInChildren(CampWarehouse)!.render(g, page, this.ui.warehouseKind);
            }
            else if (screenKey === 'camp-journal') {
                const journal = screen.getComponentInChildren(CampTaskJournal)!;
                if (previous !== screen) {
                    const book = this.scene.screens.camp.getComponentInChildren(CampAtmosphere)!.journalArt!;
                    journal.openFrom(book.node.worldPosition, this.ui.reduced);
                } else if (this.ui.reduced) journal.finishOpening();
                this.text(screen, { 'camp-journal/day': `第 ${g.day} 天` });
                this.button(screen, 'camp-audio', this.isMuted() ? '声音关闭' : '声音开启');
            }
            this.popups.render();
            this.hand?.setLocked(true);
            this.revision = g.revision;
            return;
        }
        if (g.phase === 'journal' && g.currentJournal) {
            const entry = g.currentJournal;
            this.text(screen, {
                'journal/text0': 'SURVIVAL JOURNAL / 关键记录',
                'journal/text1': `第 ${entry.day} 天 · ${entry.title}`,
                'journal/text2': entry.body,
                'journal/text3': `物资 ${g.supplies} · 血量 ${g.health}/${g.maxHealth} · 战斗牌 ${g.usableCards.length} 张`,
                'journal/text4': g.scenario.fieldDeck
                    ? '目的地 · ' + g.scenario.title
                    : '余烬之中，仍有人守夜。',
                'journal/text5': '',
                'journal/text6': '',
            });
            this.button(
                screen,
                'journal-start',
                g.pendingJournalCount > 1
                    ? '下一篇日志'
                    : entry.id === 'departure'
                      ? g.scenario.fieldDeck
                          ? '前往' + g.scenario.title
                          : '整备出发'
                      : '返回避难所'
            );
        }
        if (g.phase === 'map') {
            const recipes = screen.getChildByName('recipe-open');
            if (recipes) recipes.active = !g.scenario.labyrinth;
            const initial = g.scenario.nodes[g.scenario.fixedNodeId];
            const fee =
                initial.type === 'scavenge'
                    ? (g.scenario.scavengeFees?.[g.scenario.fixedNodeId] ?? initial.cost)
                    : 0;
            const salvage =
                initial.type === 'scavenge'
                    ? `${initial.supplies[0] === initial.supplies[1] ? initial.supplies[0] : initial.supplies.join('–')} 物资` +
                        (g.scenario.fieldDeck ? '' : ` + ${initial.cardReward === 'fixed' ? g.content.cards[g.content.catalog.fixedReward].name : '随机物品'}`)
                    : '';
            this.text(screen, {
                'banner/text2':
                    g.canChooseMapExit ? '关底已清。可以继续探索，或携带战利品返回营地。'
                    : g.currentNode === 'return'
                        ? g.expeditionMap?.deferredRewards
                            ? '可以回到当前地点领取奖励，也可以返回营地。'
                            : '路已走完。正在自动返回避难所……'
                        : g.expeditionMap
                          ? '沿路线向上探索。点击亮起的地点继续。'
                          : '前往亮起的地点。全程无法主动撤离。',
                'map/text0': `已走过 ${g.visited.length} 处 · 本局战斗牌 ${g.usableCards.length} 张`,
                'map/text1': g.scenario.labyrinth ? '战后或搜刮时可以发现卡牌。' : '',
                'map/fixedReward': `${fee ? `支付 ${fee} 物资 → ` : ''}${salvage}\n完成固定搜刮后，才能选择后续路线。`,
            });
            const map = screen.getComponentInChildren(RouteMap);
            if (map) map.refresh(g);
            else {
                screen.getChildByName('RouteGraph')!.active = g.fixedDone;
                screen.getChildByName('InitialHint')!.active = !g.fixedDone;
                screen
                    .getComponentsInChildren(MapPointPresentation)
                    .forEach((point) => point.refresh(g));
                for (const route of Object.keys(g.scenario.routes))
                    this.button(screen, 'route-' + route, undefined, g.currentNode === 'choice');
            }
        }
        if (g.phase === 'battle' && !this.hiddenCombatUi.length) {
            const battle = this.scene.screens.battle;
            this.renderBattle(battle);
            if (discovery) {
                this.hiddenCombatUi = battle.children.filter(
                    (node) => node.name !== 'World' && node.active
                );
                for (const node of this.hiddenCombatUi) node.active = false;
            }
        }
        if (g.phase === 'rewards' || discovery) this.rewards.render(screen);
        if (g.phase === 'rest') {
            const cash = g.cards.some((c) => c.kind === 'cash');
            this.text(screen, {
                'banner/text2': '进入时已恢复最多 2 点血量。',
                'rest/text0': g.scenario.runDeck ? '合成' : '整理背包',
                'rest/text1': g.scenario.runDeck
                    ? '使用本局卡组里的材料。\n可以连续合成。'
                    : '可以在这里整理带回的物品。',
                'rest/text2': g.scenario.runDeck ? '本局卡组' : '出手卡组',
                'rest/text3': g.scenario.runDeck
                    ? `${g.usableCards.length} 张战斗牌 · 本局使用\n搜刮的物资卡放在行囊里。`
                    : `${g.usableCards.length} 张可用牌`,
                'rest/text5': `血量 ${g.health}/${g.maxHealth}  ·  物资 ${g.supplies}`,
            });
            this.button(
                screen,
                'rest-cash',
                cash
                    ? `丢弃${g.content.cards.cash.name}`
                    : '现金已丢弃',
                cash
            );
            for (const action of screen.getComponentsInChildren(ButtonAction)) {
                if (action.actionId === 'rest-cash')
                    action.node.active = !g.scenario.runDeck && !g.scenario.fieldDeck;
                if (action.actionId === 'rest-synthesis') action.node.active = !!g.scenario.runDeck;
                if (action.actionId === 'rest-bag')
                    action.setText(g.scenario.runDeck ? '查看本局卡组' : '整理出手卡组');
            }
            if (g.scenario.fieldDeck) {
                const exits = g.expeditionMap ? nextMapNodes(g.expeditionMap, g.currentNode) : [];
                const nextId = g.expeditionMap
                    ? exits[0]
                    : g.scenario.routes[g.route!]?.[g.pathIndex + 1];
                const next = nextId ? nodeDefinition(g.scenario, nextId, g.expeditionMap) : undefined;
                const randomEncounter = next?.type === 'battle' && g.scenario.labyrinth && g.expeditionMap;
                const enemy = next?.type === 'battle' && !randomEncounter ? g.scenario.enemies[next.enemyId] : null;
                const enemyPlan = g.scenario.labyrinth && next?.type === 'battle' && isLabyrinthEnemy(next.enemyId)
                    ? g.content.catalog.labyrinth?.enemyActions?.[next.enemyId]
                    : undefined;
                this.text(screen, {
                    'banner/text1': nodeTitle(g.scenario, g.currentNode, g.expeditionMap),
                    'banner/text2': g.scenario.labyrinth ? '岩壁挡住了风。可以在这里恢复血量。'
                        : '舱壳隔开了盐风。通往潮闸的最后一段路就在窗外。',
                    'rest/text0': '血量状况',
                    'rest/text1': `休息后血量 ${g.health} / ${g.maxHealth}`,
                    'rest/text2': '本局战斗牌',
                    'rest/text3': `${g.usableCards.length} 张战斗牌 · 其中 ${g.usableCards.filter((c) => c.found).length} 张为本次发现\n` +
                        (g.scenario.labyrinth ? `随身物资卡 ${g.carriedCards.length} 张` : '下一场战斗会重新洗牌。'),
                    'rest/text4': exits.length > 1
                        ? `前方有 ${exits.length} 条路线 · 返回地图选择`
                        : randomEncounter && next
                          ? `下一站 · ${next.title}\n${next.icon === 'elite' ? '精英遭遇' : '随机普通遭遇'}`
                        : enemy
                          ? `下一站 · ${enemy.title}\n生命 ${enemy.hp} · 普攻 ${enemyPlan?.attack ?? enemy.attack} · 重击 ${enemyPlan?.strongAttack ?? enemy.strongAttack}`
                          : '下一站 · ' + (nextId ? nodeTitle(g.scenario, nextId, g.expeditionMap) : '避难所'),
                    'rest/text5': '',
                });
                this.button(screen, 'rest-bag', '查看本局战斗牌');
            }
        }
        if (g.phase === 'shelter') {
            const summary = shelterSummary(g);
            this.text(screen, summary.values);
            this.button(screen, 'shelter-repair', summary.repairCaption, summary.repairEnabled);
            for (const action of screen.getComponentsInChildren(ButtonAction))
                if (action.actionId === 'shelter-repair')
                    action.node.active = summary.repairVisible;
            this.button(screen, 'shelter-done', summary.doneCaption);
        }
        if (g.phase === 'failure') {
            // The failure screen owns a separate actor instance. Carry the battle's final pose across the cut.
            if (g.scenario.labyrinth && g.health === 0 && this.hero && this.hero.motion !== 'death')
                this.hero.playAction('death', true);
            this.text(screen, {
                'journal/text1':
                    g.scenario.kind === 'tutorial'
                        ? '第 1 天 · 再试一次'
                        : `第 ${g.day} 天 · 还不是终点`,
                'journal/text2': g.scenario.runDeck
                    ? `${g.failureReason}\n\n本局卡组和行囊已清空。下次出发使用固定初始卡组。`
                    : `${g.failureReason}\n\n返回营地后恢复初始血量，重新出发。\n${g.scenario.kind === 'tutorial' ? '教学仍停留在第 1 天。' : '一天过去了，关键记录仍然保留。'}` +
                        (g.scenario.labyrinth ? '\n随身物资卡已遗失，已入库的物资卡仍在仓库。' : ''),
                'journal/text3': `物资 ${g.supplies} · 血量 ${g.health} · 战斗牌 ${g.usableCards.length} 张`,
                'journal/text5': '',
            });
            this.button(screen, 'journal-start', '返回避难所');
        }
        this.popups.render();
        this.hand?.setLocked(discovery || this.ui.busy || !!this.ui.overlay);
        this.revision = g.revision;
    }
    private renderStatusBar(): void {
        const g = this.game;
        this.scene.hud.getComponent(StatusBar)?.render({
            day: g.day,
            supplies: g.supplies,
            health: g.health,
            healthMax: g.maxHealth,
            healthVisible: g.phase !== 'battle',
            round: g.phase === 'battle' && !g.battle?.discovery && !g.battle?.cardChoice ? g.battle?.turn : undefined,
            deckCount: g.usableCards.length,
            saveStatus: this.saveStatus(),
            muted: this.isMuted(),
            actionsEnabled: !this.ui.busy && !this.ui.overlay,
            recipesVisible: !g.scenario.labyrinth && (g.phase === 'map' || g.phase === 'battle'),
            rulesNotice: rulesNotice(
                g.scenario.ruleset,
                this.newGameRuleset(),
                this.fieldUpdateAvailable(),
                this.newGameDestination()
            ).caption,
        });
    }
    renderBattle(screen: Node): void {
        if (this.scene.hud.active) this.renderStatusBar();
        const g = this.game,
            b = g.battle!,
            world = screen.getChildByName('World')!;
        const shieldSpearEquipped = (b.weapons ?? (b.weapon ? [b.weapon] : []))
            .some((weapon) => (g.content.cards[weapon.kind].weaponSlots ?? 1) === 2);
        const gauge = screen.getChildByName('StaminaGauge');
        if (gauge) gauge.active = g.scenario.battleResource === 'stamina';
        if (g.scenario.labyrinth) {
            const room = expeditionRoomId(g.expeditionMap, g.currentNode);
            world.getComponent(SceneAtmosphere)?.setRoom(room, room === 'lampCourt' ? 'court' : 'labyrinth', labyrinthRegion(g.expeditionMap));
        }
        const actors = world.getComponentsInChildren(ActorPresentation);
        const members = battleEnemies(b);
        const formation: ActorPresentation[] = [];
        for (const member of members) {
            const id = g.scenario.enemies[member.enemy].actorId;
            const template = actors.find(candidate => candidate.actorId === id);
            if (!template) throw new Error('缺少敌人表现绑定：' + id);
            let actor = actors.find(candidate => candidate.actorId === id && formation.indexOf(candidate) < 0);
            if (!actor) {
                const node = instantiate(template.node);
                node.name = id + '-companion';
                node.parent = world;
                actor = node.getComponent(ActorPresentation)!;
                actors.push(actor);
            }
            formation.push(actor);
        }
        this.opponents = formation;
        for (const actor of actors)
            if (actor.actorId !== 'player')
                actor.node.active = (members[this.opponents.indexOf(actor)]?.hp ?? 0) > 0;
        this.enemy = this.opponents[members.findIndex(member => member.hp > 0)];
        this.battleLayout.show(this.opponents[0], !!g.scenario.fieldDeck, !!g.scenario.labyrinth, this.opponents[1]);
        const calm = b.calm;
        const strength = g.strength;
        const fists = b.fist;
        const status = [
            ...members.map((member, slot) => {
                if (!member.hp || !member.bloodErosionTurns) return '';
                const name = members.length === 1 ? '敌方' : slot === 0 ? '前排' : '后排';
                return `${name}蚀血 ${member.bloodErosionTurns} 回合`;
            }),
            calm?.freeSkill ? '下张技能免费' : '',
            calm?.calibrated ? '已校准' : '',
            shieldSpearEquipped && b.rage !== undefined
                ? `盾矛蓄势 ${'●'.repeat(b.rage)}${'○'.repeat(5 - b.rage)}`
                : '',
            strength ? `力量 +${strength}` : '',
            fists?.damageBonus ? `拳伤 +${fists.damageBonus}/段` : '',
            fists?.blockBonus ? `拳牌格挡 +${fists.blockBonus}/张` : '',
            fists?.counters.length ? `待反击 ${fists.counters.length} 次` : '',
        ].filter(Boolean).join(' · ');
        const statusLabel = screen.getChildByName('banner-text2');
        if (statusLabel) {
            statusLabel.active = !!status;
        }
        this.battleLayout.renderOpponents(g,
            !this.ui.busy && !this.ui.overlay && !this.ui.selectedCard && !b.discovery && !b.cardChoice);
        this.text(screen, {
            'banner/text0': `ENCOUNTER / ROUND ${b.turn}`,
            'banner/text2': status,
            'battle/text2': '点击敌人 · 打出攻击',
            'battle/text3': `${g.health}/${g.maxHealth}`,
            'battle/text4': String(b.block),
            'battle/text6': '血量偏低',
            'battle/text8': b.turn === b.equippedTurn ? '下回合生成挥砍' : '每回合生成挥砍',
            'drawPile/text0': b.draw.length,
            'discardPile/text0': b.discard.length,
            'battle/stamina-value': `${b.stamina}/${b.maxStamina}`,
        });
        screen.getChildByName('PlayerVitals')!.getChildByName('CriticalWarning')!.active = g.lowHealth;
        screen.getChildByName('drawPile')!.getComponentInChildren(DeckStackGraphic)!.setCount(b.draw.length);
        screen.getChildByName('discardPile')!.getComponentInChildren(DeckStackGraphic)!.setCount(b.discard.length);
        screen.getChildByName('WeaponSlot')!.active = !!b.weapon;
        if (b.weapon) {
            const equipped = b.weapons ?? [b.weapon];
            const names = equipped.map((weapon) => {
                const definition = this.game.content.cards[weapon.kind];
                return `${definition.name}：${generatedCards(definition.effect).map((id) => this.game.content.cards[id].name).join('、')}`;
            });
            this.text(screen, {
                'battle/text7': names.join(' · '),
                'battle/text8': `${b.turn === b.equippedTurn ? '下回合起生成' : '每回合生成'}${names.map((name) => name.split('：')[1] ?? '').join(' · ')}`,
            });
        }
        screen.getChildByName('TargetGuide')!.active = !!this.ui.selectedCard;
        for (const progress of screen.getComponentsInChildren(UIProgress))
            if (progress.key === 'health') progress.setRatio(g.health / g.maxHealth);
        this.hand?.refresh(
            g,
            this.ui.selectedCard,
            this.ui.busy || !!this.ui.overlay,
            this.ui.reduced
        );
        this.button(screen, 'end-turn', calm?.deferred === 'scheduled' ? '进入额外回合' : '结束回合',
            !this.ui.busy && !this.ui.overlay && !b.discovery && !b.cardChoice);
        const canReadPiles = !this.ui.busy && !this.ui.overlay && !b.discovery && !b.cardChoice;
        this.button(screen, 'draw-pile', '查看抽牌堆', canReadPiles);
        this.button(screen, 'discard-pile', '查看弃牌堆', canReadPiles);
    }
}
