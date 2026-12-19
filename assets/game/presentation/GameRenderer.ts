import type { SaveIndicator } from '../application/RunPersistence';
import artwork from '../core/content/artwork.json';
import { SCREEN_KEYS } from './ui/ViewBindings';
import { instantiate, Node, Rect, UITransform, Vec2 } from 'cc';
import { NativeViewWriter } from './ui/NativeViewWriter';
import { PopupPresenter } from './ui/PopupPresenter';
import { RewardScreenPresenter } from './cards/RewardScreenPresenter';
import type { GameReadModel } from '../core/GameReadModel';
import { nodeDefinition } from '../core/content/GameScenario';
import { WHITEBOX_ECHO_ID, resolveEnemySpec } from '../core/content/LabyrinthEnemies';
import { expeditionRoomId } from '../core/content/ExpeditionMap';
import { extractionRoomId } from '../core/content/ExtractionMap';
import { battleEnemies } from '../core/queries/BattleQueries';
import type { SceneBindings } from './ui/GameView';
import { ActorPresentation } from './actors/ActorPresentation';
import { WhiteboxActor } from './actors/WhiteboxActor';
import { HandPresentation } from './cards/HandPresentation';
import { MapPointPresentation } from './map/MapPointPresentation';
import { ButtonAction } from './ui/ButtonAction';
import { UIProgress } from './ui/UIProgress';
import type { UiState } from './ui/UiState';
import { StatusBar } from './ui/StatusBar';
import { RouteMap } from './map/RouteMap';
import { shelterSummary } from './ui/ShelterSummaryModel';
import { SceneAtmosphere } from './effects/SceneAtmosphere';
import { TideBattleLayout } from './ui/TideBattleLayout';
import { BattleControls } from './ui/BattleControls';
import type { battleWindowLayout } from './ui/BattleWindowLayout';
import { DeckStackGraphic } from './primitives/DeckStackGraphic';
import { chargesRage, generatedCards, RAGE_LIMIT } from '../core/content/CardCatalog';
import { atGateCamp, campJournalPage, warehousePage } from './ui/CampViewModel';
import { CampSkillTree } from './ui/CampSkillTree';
import { CampRelicShop } from './ui/CampRelicShop';
import { CampWarehouse } from './ui/CampWarehouse';
import { CampTaskJournal } from './ui/CampTaskJournal';
import { CampAtmosphere } from './effects/CampAtmosphere';
import { phrases } from '../core/content/GameText';
const say = phrases('GameRenderer');
/** Native view binding only. No game commands, storage or input subscriptions. */
export class GameRenderer extends NativeViewWriter {
    private readonly popups: PopupPresenter;
    private readonly rewards: RewardScreenPresenter;
    hero: ActorPresentation | null = null;
    enemy: ActorPresentation | null = null;
    opponents: ActorPresentation[] = [];
    enemyTargetAt(point: Vec2): number { return this.battleLayout.targetAt(point); }
    enemyTargetBox(slot: number): Rect | null { return this.battleLayout.targetWorldBox(slot); }
    activeScreen: Node | null = null;
    revision = -1;
    private lookApplied = false;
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
        synthesisView: () => { blocked: string; canUndo: boolean } = () => ({
            blocked: '',
            canUndo: false,
        }),
        private readonly saveIndicator: () => SaveIndicator | undefined = () => undefined
    ) {
        super(game);
        this.battleLayout = new TideBattleLayout(scene.screens.battle);
        this.popups = new PopupPresenter(
            game,
            ui,
            scene.popups,
            this,
            synthesisView,
            isMuted
        );
        this.rewards = new RewardScreenPresenter(game, ui, this);
    }
    render(restoring = false): void {
        const g = this.game;
        if (g.phase === 'failure') return;
        const discovery = !!g.battle?.cardChoice;
        if (!this.lookApplied) {
            this.lookApplied = true;
            for (const key of SCREEN_KEYS) {
                const root = this.scene.screens[key];
                root.getComponentInChildren(SceneAtmosphere)?.setLook('labyrinth');
                for (const actor of root.getComponentsInChildren(ActorPresentation)) actor.setLook('labyrinth');
            }
        }
        if (!discovery && this.hiddenCombatUi.length) {
            for (const node of this.hiddenCombatUi) node.active = true;
            this.hiddenCombatUi = [];
        }
        const camp = atGateCamp(g);
        if (!camp) this.ui.campPage = null;
        const screenKey = camp ? this.ui.campPage ?? 'camp' : discovery ? 'rewards' : g.phase;
        if (g.phase !== 'rewards' && !discovery) {
            this.ui.rewardSelection = -1;
            this.ui.rewardContext = '';
            this.ui.rewardPage = 0;
        }
        const previous = this.activeScreen;
        for (const phase of SCREEN_KEYS)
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
                const page = warehousePage(g, this.ui.stockPage, this.ui.warehouseTab);
                this.ui.stockPage = page.current;
                if (page.items.indexOf(this.ui.warehouseKind) < 0) this.ui.warehouseKind = '';
                screen.getComponentInChildren(CampWarehouse)!.render(g, page, this.ui.warehouseKind, this.ui.warehouseTab);
            }
            else if (screenKey === 'camp-journal') {
                const journal = screen.getComponentInChildren(CampTaskJournal)!;
                if (previous !== screen) {
                    const book = this.scene.screens.camp.getComponentInChildren(CampAtmosphere)!.journalArt!;
                    journal.openFrom(book.node.worldPosition, this.ui.reduced);
                } else if (this.ui.reduced) journal.finishOpening();
                this.text(screen, campJournalPage(g));
                journal.setMuted(this.isMuted());
            }
            this.popups.render();
            this.hand?.setLocked(true);
            this.revision = g.revision;
            return;
        }
        if (g.phase !== 'map') this.ui.selectedGateEdgeId = '';
        if (g.phase === 'map') {
            const recipes = screen.getChildByName('recipe-open');
            if (recipes) recipes.active = true;
            const initial = g.scenario.nodes[g.scenario.fixedNodeId];
            const fee = initial.type === 'scavenge' ? initial.cost : 0;
            const salvage =
                initial.type === 'scavenge'
                    ? say('supplies', initial.supplies[0] === initial.supplies[1] ? initial.supplies[0] : initial.supplies.join('–'))
                    : '';
            this.text(screen, {
                'banner/text2':
                    g.canChooseMapExit
                        ? say('cleared')
                    : g.currentNode === 'return'
                        ? g.expeditionMap?.deferredRewards
                            ? say('deferred')
                            : say('returning')
                        : g.expeditionMap
                          ? say('choosePath')
                          : say('lightedPath'),
                'map/text0': say('progress', g.visited.length, g.usableCards.length),
                'map/text1': say('discovery'),
                'map/fixedReward': say('fixedNode', fee ? say('fee', fee) : '', salvage),
            });
            const map = screen.getComponentInChildren(RouteMap);
            if (map) map.refresh(g, false, this.ui.selectedGateEdgeId);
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
            this.renderBattle(battle, restoring);
            if (discovery) {
                this.hiddenCombatUi = battle.children.filter(
                    (node) => node.name !== 'World' && node.active
                );
                for (const node of this.hiddenCombatUi) node.active = false;
            }
        }
        if (g.phase === 'rewards' || discovery) this.rewards.render(screen);
        if (g.phase === 'rest') {
            const room = nodeDefinition(g.scenario, g.currentNode, g.expeditionMap, g.extractionMap);
            const packed = g.cards.filter(card => card.zone === 'base' && g.content.cards[card.kind].role === 'supply').length;
            const secured = g.cards.filter(card => card.zone === 'overflow').length;
            this.text(screen, {
                'rest/title': room?.title ?? say('rest'),
                'rest/day': say('restDay', g.day),
                'rest/health': say('health', g.health, g.maxHealth),
                'rest/recovery': g.health === g.maxHealth ? say('fullHealth') : say('restore', Math.min(g.maxHealth - g.health, room?.type === 'rest' ? room.restoreHealth : 0)),
                'rest/pack': say('packing', packed, secured),
                'rest/extraction': say('leave', packed + secured),
            });
            screen.getChildByName('RestControls')!.active = !this.ui.overlay;
        }
        if (g.phase === 'shelter') {
            const summary = shelterSummary(g);
            this.text(screen, summary.values);
            this.button(screen, 'shelter-repair', summary.repairCaption, summary.repairEnabled,undefined,summary.exchangeValue);
            for (const action of screen.getComponentsInChildren(ButtonAction))
                if (action.actionId === 'shelter-repair')
                    action.node.active = summary.repairVisible;
            this.button(screen, 'shelter-done', summary.doneCaption);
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
            round: g.phase === 'battle' && !g.battle?.cardChoice ? g.battle?.turn : undefined,
            deckCount: g.usableCards.length,
            saveStatus: this.saveStatus(),
            saveIndicator: this.saveIndicator(),
            muted: this.isMuted(),
            actionsEnabled: !this.ui.busy && !this.ui.overlay,
            recipesVisible: g.phase === 'map' || g.phase === 'battle',
            rulesNotice: '',
        });
    }
    renderBattle(screen: Node, restoring = false): void {
        if (this.scene.hud.active) this.renderStatusBar();
        const g = this.game,
            b = g.battle!,
            world = screen.getChildByName('World')!;
        const rageWeaponEquipped = (b.weapons ?? (b.weapon ? [b.weapon] : []))
            .some((weapon) => chargesRage(g.content.cards[weapon.kind]));
        const gauge = screen.getChildByName('StaminaGauge');
        if (gauge) gauge.active = true;
        screen.getComponent(BattleControls)!.setStamina(b.stamina, b.maxStamina);
        const room = g.extractionMap
            ? extractionRoomId(g.extractionMap.map, g.currentNode)
            : expeditionRoomId(g.expeditionMap, g.currentNode);
        const firstLayer = (g.extractionMap?.stage ?? g.expeditionMap?.stage) === 1;
        const region = firstLayer && artwork.firstLayer === 'surface' ? 'surface' : 'underground';
        const boss = g.extractionMap ? g.currentNode === g.extractionMap.map.bossNodeId : g.currentNode === 'lampCourt';
        world.getComponent(SceneAtmosphere)?.setRoom(room, boss ? 'court' : 'labyrinth', region);
        const actors = world.getComponentsInChildren(ActorPresentation);
        const members = battleEnemies(b);
        const formation: ActorPresentation[] = [];
        for (const member of members) {
            const id = resolveEnemySpec(g.scenario.enemies, member.enemy).actorId;
            let template = actors.find(candidate => candidate.actorId === id);
            if (!template && id === WHITEBOX_ECHO_ID) {
                template = this.createWhiteboxEnemy(world, id);
                actors.push(template);
            }
            if (!template) throw new Error('缺少敌人表现绑定：' + id);
            let actor = actors.find(candidate => candidate.actorId === id && formation.indexOf(candidate) < 0);
            if (!actor) {
                const node = instantiate(template.node);
                node.name = id + '-companion';
                node.parent = world;
                actor = node.getComponent(ActorPresentation)!;
                actors.push(actor);
            }
            actor.whitebox?.syncEnemy(member);
            formation.push(actor);
        }
        this.opponents = formation;
        for (const actor of actors)
            if (actor.actorId !== 'player')
                actor.node.active =
                    (members[this.opponents.indexOf(actor)]?.hp ?? 0) > 0 ||
                    (actor.motion === 'death' && actor.isPlayingAction);
        this.enemy = this.opponents[members.findIndex(member => member.hp > 0)];
        this.battleLayout.show(this.opponents[0], this.opponents[1]);
        const calm = b.calm;
        const strength = g.strength;
        const fists = b.fist;
        const status = [
            ...members.map((member) => {
                if (!member.hp || !member.echo) return '';
                return member.intent === 'prepare'
                    ? `当回合回响：护甲+${member.intentArmor ?? 0} · 攻+${member.intentGrowth ?? 0}`
                    : `当回合回响：多段 ${member.attack}×${Math.max(1, member.hits ?? 1)}`;
            }),
            ...members.map((member) =>
                member.hp && (member.armor ?? 0) > 0 ? `敌方护甲 ${member.armor}` : ''
            ),
            ...members.map((member, slot) => {
                if (!member.hp || !member.bloodErosionTurns) return '';
                const name = members.length === 1 ? say('enemy') : slot === 0 ? say('front') : say('rear');
                return say('erosion', name, member.bloodErosionTurns);
            }),
            calm?.freeSkill ? say('freeSkill') : '',
            calm?.calibrated ? say('calibrated') : '',
            rageWeaponEquipped && b.rage !== undefined
                ? RAGE_LIMIT > 8
                    ? say('rageCount', b.rage, RAGE_LIMIT)
                    : say('rageMeter', '●'.repeat(b.rage), '○'.repeat(Math.max(0, RAGE_LIMIT - b.rage)))
                : '',
            strength ? say('strength', strength) : '',
            fists?.damageBonus ? say('fistDamage', fists.damageBonus) : '',
            fists?.blockBonus ? say('fistBlock', fists.blockBonus) : '',
            fists?.counters.length ? say('counters', fists.counters.length) : '',
        ].filter(Boolean).join(' · ');
        const statusLabel = screen.getChildByName('banner-text2');
        if (statusLabel) {
            statusLabel.active = !!status;
        }
        this.battleLayout.renderOpponents(g,
            !this.ui.busy && !this.ui.overlay && !this.ui.selectedCard && !b.cardChoice);
        this.text(screen, {
            'banner/text0': `ENCOUNTER / ROUND ${b.turn}`,
            'banner/text2': status,
            'battle/text2': say('target'),
            'battle/text3': `${g.health}/${g.maxHealth}`,
            'battle/text4': String(b.block),
            'battle/text6': say('lowHealth'),
            'battle/text8': '',
            'drawPile/text0': b.draw.length,
            'discardPile/text0': b.discard.length,
            'battle/stamina-hint':say('staminaHint',b.maxStamina),
            'battle/stamina-value': b.stamina,
            'battle/stamina-maximum': b.maxStamina,
        });
        screen.getChildByName('PlayerVitals')!.getChildByName('CriticalWarning')!.active = g.lowHealth;
        screen.getChildByName('drawPile')!.getComponentInChildren(DeckStackGraphic)!.setCount(b.draw.length);
        screen.getChildByName('discardPile')!.getComponentInChildren(DeckStackGraphic)!.setCount(b.discard.length);
        screen.getChildByName('WeaponSlot')!.active = !!b.weapon;
        if (b.weapon) {
            const equipped = b.weapons ?? [b.weapon];
            const weapons = equipped.map((weapon) => {
                const definition = this.game.content.cards[weapon.kind];
                const products = generatedCards(definition.effect).map(id => this.game.content.cards[id].name).join('、');
                const interval = definition.generateEvery ?? 1;
                const start = b.weaponTurns?.[weapon.id] ?? b.equippedTurn;
                const remaining = interval - ((b.turn - start) % interval);
                return { name: definition.name, products, interval, remaining };
            });
            const pattern = weapons.every(item => item.interval === 1)
                ? (b.turn === b.equippedTurn ? say('nextGeneration') : say('everyTurn')) + weapons.map(item => item.products).join(' · ')
                : weapons.map(item => say('countdown', item.remaining, item.products)).join(' · ');
            this.text(screen, {
                'battle/text7': weapons.map(item => `${item.name}：${item.products}`).join(' · '),
                'battle/text8': pattern,
            });
        }
        screen.getChildByName('TargetGuide')!.active = !!this.ui.selectedCard;
        for (const progress of screen.getComponentsInChildren(UIProgress))
            if (progress.key === 'health') progress.setRatio(g.health / g.maxHealth);
        this.hand?.refresh(
            g,
            this.ui.selectedCard,
            this.ui.busy || !!this.ui.overlay,
            this.ui.reduced,
            restoring
        );
        this.button(screen, 'end-turn', calm?.deferred === 'scheduled' ? say('bonusTurn') : say('endTurn'),
            !this.ui.busy && !this.ui.overlay && !b.cardChoice);
        const canReadPiles = !this.ui.busy && !this.ui.overlay && !b.cardChoice;
        this.button(screen, 'draw-pile', say('drawPile'), canReadPiles);
        this.button(screen, 'discard-pile', say('discardPile'), canReadPiles);
    }
    private createWhiteboxEnemy(world: Node, actorId: string): ActorPresentation {
        const node = new Node(actorId);
        node.layer = world.layer;
        node.parent = world;
        node.setPosition(324, -172, 0);
        node.addComponent(UITransform).setContentSize(280, 340);

        const impact = new Node('ImpactAnchor');
        impact.layer = world.layer;
        impact.parent = node;
        impact.setPosition(0, 148, 0);

        const intent = new Node('IntentAnchor');
        intent.layer = world.layer;
        intent.parent = node;
        intent.setPosition(0, 358, 0);

        const vitals = new Node('VitalsAnchor');
        vitals.layer = world.layer;
        vitals.parent = node;
        vitals.setPosition(240, 95, 0);

        const targetBounds = new Node('TargetBounds');
        targetBounds.layer = world.layer;
        targetBounds.parent = node;
        targetBounds.setPosition(0, 148, 0);
        targetBounds.addComponent(UITransform).setContentSize(250, 290);

        const whitebox = node.addComponent(WhiteboxActor);
        const actor = node.addComponent(ActorPresentation);
        actor.actorId = actorId;
        actor.whitebox = whitebox;
        actor.impactAnchor = impact;
        return actor;
    }
}
