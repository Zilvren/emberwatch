import type { SaveIndicator } from '../application/RunPersistence';
import artwork from '../../config/presentation/artwork.json';
import { SCREEN_KEYS } from './ui/ViewBindings';
import { instantiate, Node, Rect, Vec2 } from 'cc';
import { NativeViewWriter } from './ui/NativeViewWriter';
import { PopupPresenter } from './ui/PopupPresenter';
import { RewardScreenPresenter } from './cards/RewardScreenPresenter';
import { isVictory } from './cards/VictoryModel';
import type { GameReadModel } from '../core/GameReadModel';
import { nodeDefinition } from '../core/content/GameScenario';
import { resolveEnemySpec } from '../core/content/LabyrinthEnemies';
import { expeditionRoomId } from '../core/content/ExpeditionMap';
import { extractionRoomId } from '../core/content/ExtractionMap';
import { campfireHealing } from '../core/queries/ExplorationQueries';
import { battleEnemies } from '../core/queries/BattleQueries';
import type { SceneBindings } from './ui/GameView';
import { ActorPresentation } from './actors/ActorPresentation';
import { isSuitScenario } from '../core/content/SuitExpedition';
import { ShoulderBattle } from './actors/ShoulderBattle';
import { HandPresentation } from './cards/HandPresentation';
import { MapPointPresentation } from './map/MapPointPresentation';
import { ButtonAction } from './ui/ButtonAction';
import { UIProgress } from './ui/UIProgress';
import type { UiState } from './ui/UiState';
import type { CardDrop } from './ui/UIEvents';
import { StatusBar } from './ui/StatusBar';
import { RouteMap } from './map/RouteMap';
import { shelterSummary } from './ui/ShelterSummaryModel';
import { BattleBreeze } from './effects/BattleBreeze';
import { backdropKey } from './ExpeditionArt';
import { SceneAtmosphere } from './effects/SceneAtmosphere';
import { TideBattleLayout } from './ui/TideBattleLayout';
import { BattleControls } from './ui/BattleControls';
import type { battleWindowLayout } from './ui/BattleWindowLayout';
import { DeckStackGraphic } from './primitives/DeckStackGraphic';
import { chargesRage, generatedCards, RAGE_LIMIT } from '../core/content/CardCatalog';
import { atGateCamp, campJournalPage, warehousePage } from './ui/CampViewModel';
import { CampClassSelection } from './ui/CampClassSelection';
import { CampSkillTree } from './ui/CampSkillTree';
import { CampRelicShop } from './ui/CampRelicShop';
import { CampWarehouse } from './ui/CampWarehouse';
import { CampTaskJournal } from './ui/CampTaskJournal';
import { CampAtmosphere } from './effects/CampAtmosphere';
import { phrases } from './InterfaceText';
const say = phrases('GameRenderer');
/** Native view binding only. No game commands, storage or input subscriptions. */
export class GameRenderer extends NativeViewWriter {
    private readonly popups: PopupPresenter;
    private readonly rewards: RewardScreenPresenter;
    hero: ActorPresentation | null = null;
    enemy: ActorPresentation | null = null;
    opponents: ActorPresentation[] = [];
    enemyTargetAt(point: Vec2): number { return this.battleLayout.targetAt(point); }
    acceptsFreeCard(drop: CardDrop): boolean { return this.battleLayout.acceptsFreeCard(drop); }
    enemyTargetBox(slot: number): Rect | null { return this.battleLayout.targetWorldBox(slot); }
    activeScreen: Node | null = null;
    revision = -1;
    private lookApplied = false;
    private hiddenCombatUi: Node[] = [];
    private readonly battleLayout: TideBattleLayout;
    private battleButtons?: ButtonAction[];
    combatMeter(slot: number) { return this.battleLayout.meter(slot); }
    intentClash(slot: number) { return this.battleLayout.intentClash(slot); }
    tickIntents(dt: number): void { this.battleLayout.tickIntents(dt); }
    tickVitals(dt: number): void { this.battleLayout.tickVitals(dt); }
    resetVitals(): void { this.battleLayout.resetVitals(); }
    setAiming(active: boolean): void { this.battleLayout.setAiming(active); }
    private shoulder: ShoulderBattle | null = null;
    get battleBackdrop() { return this.shoulder?.backdrop.node; }
    readonly breeze = new BattleBreeze();
    tickRewards(dt: number): void { this.rewards.tick(dt); }
    releaseRewards(): void { this.rewards.release(); }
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
        const battleWorld = this.scene.screens.battle.getChildByName('World')!;
        if (isSuitScenario(g.scenario)) {
            this.shoulder ??= new ShoulderBattle(battleWorld);
        } else if (this.shoulder) {
            this.shoulder.dispose();
            this.shoulder = null;
            this.lookApplied = false;
        }
        if (!this.lookApplied) {
            this.lookApplied = true;
            for (const key of SCREEN_KEYS) {
                const root = this.scene.screens[key];
                if (key === 'battle' && this.shoulder) continue;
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
        }
        if (g.phase !== 'rewards') this.rewards.release();
        const previous = this.activeScreen;
        for (const phase of SCREEN_KEYS)
            this.scene.screens[phase].active =
                phase === screenKey || (discovery && phase === 'battle');
        this.activeScreen = this.scene.screens[screenKey];
        const screen = this.activeScreen;
        this.scene.hud.active = screenKey === 'battle';
        const actorScreen = discovery ? this.scene.screens.battle : screen;
        this.hero = this.shoulder && actorScreen === this.scene.screens.battle
            ? this.shoulder.hero
            : actorScreen.getComponentsInChildren(ActorPresentation).find(actor => actor.actorId === 'player') ?? null;
        this.hero?.setArmed(g.phase === 'battle' && !!g.battle?.weapon);
        if (camp) {
            if (screenKey === 'camp') screen.getChildByName('CampControls')!.active = !this.ui.overlay;
            else if (screenKey === 'camp-class')
                screen.getComponent(CampClassSelection)!.render(g, this.ui.selectedProfession,
                    this.ui.classRelicOpen, !!this.ui.overlay);
            else if (screenKey === 'camp-keeper') {
                const counter = screen.getChildByName('PageContent')!;
                counter.active = !this.ui.overlay;
                if (counter.active) counter.getComponent(CampRelicShop)!.render(g, this.ui.shopRelic);
            } else if (screenKey === 'camp-skills') screen.getComponentInChildren(CampSkillTree)!.render(g, this.ui.campSkill);
            else if (screenKey === 'camp-warehouse') {
                const page = warehousePage(g, this.ui.stockPage, this.ui.warehouseTab);
                this.ui.stockPage = page.current;
                if (page.items.indexOf(this.ui.warehouseKind) < 0) this.ui.warehouseKind = '';
                screen.getComponentInChildren(CampWarehouse)!.render(g, page, this.ui.warehouseKind, this.ui.warehouseTab, this.ui.reduced);
            }
            else if (screenKey === 'camp-journal') {
                const journal = screen.getComponentInChildren(CampTaskJournal)!;
                if (previous !== screen) {
                    const book = this.scene.screens.camp.getComponentInChildren(CampAtmosphere)!.journalAnchor!;
                    journal.openFrom(book.worldPosition, this.ui.reduced);
                } else if (this.ui.reduced) journal.finishOpening();
                this.text(screen, campJournalPage(g));
                journal.setMuted(this.isMuted());
            }
            this.popups.render(this.scene,this.battleBackdrop);
            this.hand?.setLocked(true);
            this.revision = g.revision;
            return;
        }
        const recipes = screen.getChildByName('recipe-open');
        if (recipes) recipes.active = !!g.content.catalog.recipes.length && !discovery && !this.ui.overlay && !g.extractionMap?.relicOffer;
        if (g.phase === 'map') {
            const initial = g.scenario.nodes[g.scenario.fixedNodeId];
            const fee = initial.type === 'scavenge' ? initial.cost : 0;
            const salvage = initial.type === 'scavenge' ? say('supplies') : '';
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
            this.renderBattle(battle, restoring);
            if (discovery) {
                this.hiddenCombatUi = battle.children.filter(
                    (node) => node.name !== 'World' && node.active
                );
                for (const node of this.hiddenCombatUi) node.active = false;
            }
        }
        if (g.phase === 'rewards' || discovery)
            this.rewards.render(screen, isVictory(g) ? 'victory' : 'choice', restoring);
        // A combat card choice overlays the encounter. Keep its existing room clock.
        if (this.shoulder && (g.phase === 'battle' || g.phase === 'rewards')) {
            const plate = g.phase === 'battle' ? this.shoulder.backdrop : this.rewards.backdrop;
            this.breeze.bind(backdropKey(plate?.spriteFrame ?? null), plate);
        } else {
            this.breeze.clear();
        }
        if (g.phase === 'rest') {
            const room = nodeDefinition(g.scenario, g.currentNode, g.expeditionMap, g.extractionMap);
            const packed = g.cards.filter(card => card.zone === 'base' && g.content.cards[card.kind].role === 'supply').length;
            const secured = g.cards.filter(card => card.zone === 'overflow').length;
            this.text(screen, {
                'rest/title': room?.title ?? say('rest'),
                'rest/day': say('restDay', g.day),
                'rest/health': say('health', g.health, g.maxHealth),
                'rest/recovery': g.health === g.maxHealth ? say('fullHealth') :
                    say('restore', room?.type === 'rest' ? campfireHealing(g, room.restoreHealth, g.maxHealth) : 0),
                'rest/pack': say('packing', packed, secured),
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
        this.popups.render(this.scene,this.battleBackdrop);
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
            recipesVisible: g.content.catalog.recipes.length > 0 && !g.battle?.cardChoice,
            shoulderBattle: !!this.shoulder && g.phase === 'battle',
            stoneRail: g.phase === 'battle' && this.battleLayout.usesStoneRail,
            rulesNotice: '',
        });
    }
    renderBattle(screen: Node, restoring = false): void {
        const g = this.game,
            b = g.battle!,
            world = screen.getChildByName('World')!;
        const rageWeaponEquipped = (b.weapons ?? (b.weapon ? [b.weapon] : []))
            .some((weapon) => chargesRage(g.content.cards[weapon.kind]));
        const gauge = screen.getChildByName('StaminaGauge');
        if (gauge) gauge.active = true;
        const controls = screen.getComponent(BattleControls)!;
        controls.prepareEndTurn();
        controls.setStamina(b.stamina, b.maxStamina);
        const members = battleEnemies(b);
        this.opponents = this.shoulder
            ? this.shoulder.show(g, members)
            : this.showLegacyBattle(world);
        this.enemy = this.opponents[members.findIndex(member => member.hp > 0)];
        const surface = (g.extractionMap?.stage ?? g.expeditionMap?.stage ?? 1) === 1;
        this.battleLayout.show(this.opponents[0], this.opponents[1], this.shoulder, surface);
        if (!this.ui.reduced) this.combatMeter(-1)?.prepareGuard();
        this.battleLayout.renderRelics(g, this.ui.reduced, restoring);
        if (this.scene.hud.active) this.renderStatusBar();
        const locked = this.ui.busy || !!this.ui.overlay;
        const drawCount = b.draw.length;
        const calm = b.calm;
        const strength = g.strength;
        const fists = b.fist;
        const status = [
            ...members.map((member) => {
                if (!member.hp || !member.bloodErosionTurns) return '';
                const name = members.length === 1 ? say('enemy') : resolveEnemySpec(g.scenario.enemies, member.enemy).title;
                return say('erosion', name, member.bloodErosionTurns);
            }),
            calm?.freeSkill ? say('freeSkill') : '',
            calm?.calibrated ? say('calibrated') : '',
            rageWeaponEquipped && b.rage !== undefined
                ? RAGE_LIMIT > 8
                    ? say('rageCount', b.rage, RAGE_LIMIT)
                    : say('rageMeter', '●'.repeat(b.rage), '○'.repeat(Math.max(0, RAGE_LIMIT - b.rage)))
                : '',
            b.warrior?.armor ? say('armor',b.warrior.armor) : '',
            b.warrior?.charges ? say('charged',b.warrior.charges) : '',
            b.warrior?.freeWeapons ? say('armedFree',b.warrior.freeWeapons) : '',
            g.edgeBonus ? say('edge',g.edgeBonus) : '',
            (!this.shoulder || b.warrior) && strength ? say('strength', strength) : '',
            fists?.damageBonus ? say('fistDamage', fists.damageBonus) : '',
            fists?.blockBonus ? say('fistBlock', fists.blockBonus) : '',
            !this.shoulder && fists?.counters.length ? say('counters', fists.counters.length) : '',
        ].filter(Boolean).join(' · ');
        const statusLabel = screen.getChildByName('banner-text2');
        if (statusLabel) {
            statusLabel.active = !!status;
        }
        this.battleLayout.renderCombatants(g,
            !locked && !this.ui.selectedCard && !b.cardChoice, restoring || this.ui.reduced);
        this.text(screen, {
            'banner/text0': `ENCOUNTER / ROUND ${b.turn}`,
            'banner/text2': status,
            'battle/text2': say('target'),
            ...(!this.shoulder ? { 'battle/text3': `${g.health}/${g.maxHealth}`, 'battle/text4': b.block } : {}),
            'battle/text6': say('lowHealth'),
            'battle/text8': '',
            'drawPile/text0': drawCount,
            'discardPile/text0': b.discard.length,
            'battle/stamina-hint':say('staminaHint',b.maxStamina),
            'battle/stamina-value': b.stamina,
        });
        screen.getChildByName('PlayerVitals')!.getChildByName('CriticalWarning')!.active = g.lowHealth;
        screen.getChildByName('drawPile')!.getComponentInChildren(DeckStackGraphic)!.setCount(drawCount);
        screen.getChildByName('discardPile')!.getComponentInChildren(DeckStackGraphic)!.setCount(b.discard.length);
        screen.getChildByName('WeaponSlot')!.active = !!b.weapon;
        if (b.weapon) {
            const equipped = b.weapons ?? [b.weapon];
            const weapons = equipped.map((weapon) => {
                const definition = this.game.content.cards[weapon.kind];
                const products = weapon.boundMove ? g.content.cards[weapon.boundMove].name
                    : definition.effect.warrior?.rule === 'random-fist' ? say('randomMove')
                    : generatedCards(definition.effect).map(id => g.content.cards[id].name).join('、');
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
        if (!this.shoulder) {
            for (const progress of screen.getComponentsInChildren(UIProgress))
                if (progress.key === 'health') progress.setRatio(g.health / g.maxHealth);
        }
        this.hand?.refresh(
            g,
            this.ui.selectedCard,
            locked,
            this.ui.reduced,
            restoring
        );
        // These three authored buttons live for the lifetime of the battle prefab.
        // Never walk the hand, actors and effects once per button on a card play.
        const captions: Record<string, string> = {
            'end-turn': say('endTurn'), 'draw-pile': say('drawPile'), 'discard-pile': say('discardPile'),
        };
        const buttons = this.battleButtons ??= screen.getComponentsInChildren(ButtonAction)
            .filter(action => Object.prototype.hasOwnProperty.call(captions, action.actionId));
        const enabled = !locked && !b.cardChoice;
        for (const action of buttons) {
            action.setText(captions[action.actionId]);
            if (action.enabled !== enabled) action.setEnabled(enabled);
        }
        this.revision = g.revision;
    }
    private showLegacyBattle(world: Node): ActorPresentation[] {
        const g = this.game, members = battleEnemies(g.battle!);
        const room = g.extractionMap
            ? extractionRoomId(g.extractionMap.map, g.currentNode)
            : expeditionRoomId(g.expeditionMap, g.currentNode);
        const firstLayer = (g.extractionMap?.stage ?? g.expeditionMap?.stage) === 1;
        const region = firstLayer && artwork.firstLayer === 'surface' ? 'surface' : 'underground';
        const boss = g.extractionMap ? g.currentNode === g.extractionMap.map.bossNodeId : g.currentNode === 'lampCourt';
        world.getComponent(SceneAtmosphere)?.setRoom(room, boss ? 'court' : 'labyrinth', region);
        const actors = world.getComponentsInChildren(ActorPresentation);
        const formation: ActorPresentation[] = [];
        for (const member of members) {
            const id = resolveEnemySpec(g.scenario.enemies, member.enemy).actorId;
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
        for (const actor of actors)
            if (actor.actorId !== 'player')
                actor.node.active =
                    (members[formation.indexOf(actor)]?.hp ?? 0) > 0 ||
                    (actor.motion === 'death' && actor.isPlayingAction);
        return formation;
    }
}
