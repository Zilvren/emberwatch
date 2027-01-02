import { activeEffects } from '../core/state/SuitState';
import interfaceStyle from '../../config/presentation/theme.json';
import motion from '../../config/presentation/motion.json';
import { installGameContent } from '../core/content/ContentRegistry';
import { exposeSessionDiagnostics } from './dev/SessionDiagnostics';
import { bindScene, type SceneBindings } from './ui/GameView';
import {
    _decorator,
    Color,
    Component,
    director,
    EffectAsset,
    EventMouse,
    game as engine,
    Graphics,
    Input,
    input,
    instantiate,
    JsonAsset,
    Label,
    Node,
    Prefab,
    SpriteFrame,
    SpriteAtlas,
    sys,
    tween,
    Tween,
    UIOpacity,
    UITransform,
    Vec2,
    Vec3,
    view,
} from 'cc';
import { GameCommand, GameSession } from '../application/GameSession';
import { loadGameContent } from '../infrastructure/GameContentLoader';
import type { GameReadModel } from '../core/GameReadModel';
import { battleEnemies } from '../core/queries/BattleQueries';
import {
    HERO,
    isActiveAttackStrike,
    planVitalHits,
    VitalTimeline,
    type VitalHit,
} from './effects/VitalTimeline';
import { DamageNumbers } from './effects/DamageNumbers';
import { warmGuardStencil } from './effects/GuardAssembly';
import { StrikeFlash } from './effects/StrikeFlash';
import { strikesPerEvent } from './effects/StrikeSeries';
import type { CardKind } from '../core/content/CardCatalog';
import { ActorPresentation } from './actors/ActorPresentation';
import { GameAudio } from './audio/GameAudio';
import { NativeGameAudio } from './audio/NativeGameAudio';
import { WebViewport } from './platform/WebViewport';
import { readResolution, saveResolution } from './platform/DisplayResolution';
import { ResolutionPicker } from './ui/ResolutionPicker';
import { HandPresentation } from './cards/HandPresentation';
import { CardHoverTooltip } from './cards/CardHoverTooltip';
import { CardPresentation } from './cards/CardPresentation';
import { CardResolveShowcase } from './cards/CardResolveShowcase';
import { CardTargetArrowLayer } from './cards/CardTargetArrowLayer';
import { isTargetedCardEffect } from './cards/CardTargetArrowMath';
import { DeckStackGraphic } from './primitives/DeckStackGraphic';
import { GameRenderer } from './GameRenderer';
import { cardReward, isVictory } from './cards/VictoryModel';
import { InventoryGrid } from './cards/InventoryGrid';
import { RewardSelection } from './cards/RewardSelection';
import { DefeatScreen } from './cards/DefeatScreen';
import { BattlePilePanel } from './cards/BattlePilePanel';
import { alpha } from './cards/RewardElements';
import { TurnBanner } from './ui/TurnBanner';
import { PlayerControls } from './ui/PlayerControls';
import { GamepadNavigation } from './ui/GamepadNavigation';
import { RelicChestPanel } from './ui/RelicChestPanel';
import { BattleControls } from './ui/BattleControls';
import { MapPointPresentation } from './map/MapPointPresentation';
import { ButtonAction } from './ui/ButtonAction';
import { StatusBar } from './ui/StatusBar';
import { battleWindowLayout } from './ui/BattleWindowLayout';
import { ModalPanel } from './ui/ModalPanel';
import { SceneAtmosphere } from './effects/SceneAtmosphere';
import { CAMP_PAGES } from './ui/CampViewModel';
import { fitCampRoom } from './ui/CampRoomLayout';
import { EntrySelection } from './ui/EntrySelection';
import { CampSkillTree } from './ui/CampSkillTree';
import { SuitConsole } from './ui/SuitConsole';
import { CampfireMenu } from './ui/CampfireMenu';
import { prepareSuitArt, prepareSuitDividers, prepareTestIllustration } from './cards/SuitArt';
import { prepareStartingRelicArt } from './ui/StartingRelicArt';
import { prepareTerrace } from './map/TerraceArt';
import { prepareBattleHud } from './ui/BattleHudArt';
import { prepareMagicianArt } from './ui/MagicianArt';
import { ExpeditionBar } from './ui/ExpeditionBar';
import { GateCampLayout } from './ui/GateCampLayout';
import { CampClassSelection } from './ui/CampClassSelection';
import campArt from '../../config/presentation/camp-presentation.json';
import { fitRestSite } from './ui/RestSiteLayout';
import { SupplyBagPanel } from './cards/SupplyBagPanel';
import { RecipePanel } from './ui/RecipePanel';
import { prepareExpeditionArt } from './ExpeditionArt';
import { prepareRewardArt } from './cards/RewardSprites';
import { prepareSurfaceLight } from './actors/ShoulderLighting';
import { FOUR_SUIT_SCENARIO } from '../core/content/GameScenario';
import { suitCard } from '../core/content/SuitCards';
import { FourSuitSaves, JourneySlots } from '../infrastructure/FourSuitSaves';
import { previewSuitCard } from './dev/EncounterPreview';
import { RouteMap } from './map/RouteMap';
import { ParchmentOnionMap } from './map/ParchmentOnionMap';
import type { Journey } from './map/TerraceJourney';
import { installLabyrinthInterface, installScreenText } from './ui/LabyrinthInterface';
import { UiActionRouter } from './ui/UiActionRouter';
import { atGateCamp } from '../core/content/GateCamp';
import {
    ACTION_EVENT,
    ActionInputEvent,
    CARD_AIM_EVENT,
    CardAimInputEvent,
    CARD_DROP_EVENT,
    type CardDrop,
    CardDropInputEvent,
    CARD_TOOLTIP_EVENT,
    CardTooltipInputEvent,
} from './ui/UIEvents';
import { initialUiState } from './ui/UiState';
import { phrases } from './InterfaceText';
import { TitleScreen, addSaveAndReturn } from './ui/TitleScreen';
import { installInterfaceText } from './platform/InterfaceTextRenderer';
const say = phrases('GameDirector');
const titleText = phrases('TitleScreen');
const soundPreference = 'the-end.audio.muted';
const nativeRuntime = globalThis as typeof globalThis & {
    theEndMonitorRefreshRate?: () => number;
    theEndEnableAsyncLocalStorage?: (storage: Storage) => boolean;
    theEndFlushStorage?: () => void;
};
const { ccclass, property } = _decorator;

/** Scene controller. All fixed layout, art, controls and clips live in native assets. */

@ccclass('GameDirector')
export class GameDirector extends Component {
    @property(Prefab) titleTemplate: Prefab = null!;
    @property(EffectAsset) interfaceTextEffect: EffectAsset | null = null;
    private releaseInterfaceText?: () => void;
    private title?: TitleScreen;
    private readonly ui = initialUiState();
    private renderer!: GameRenderer;
    private campLayout!: GateCampLayout;
    private mapBar?: ExpeditionBar;
    private relicChest?: RelicChestPanel;
    private compass?: SuitConsole;
    private turnBanner?: TurnBanner;
    private campfire?: CampfireMenu;
    private router!: UiActionRouter;
    private controls?: PlayerControls;
    private gamepad?: GamepadNavigation;
    private padTarget?: number;
    private cardTooltip?: CardHoverTooltip;
    private targetArrow?: CardTargetArrowLayer;
    private resolveShowcase?: CardResolveShowcase;
    private readonly vitalTimeline = new VitalTimeline();
    private readonly damageNumbers = new DamageNumbers();
    private readonly strikeFlash = new StrikeFlash();
    private pendingPlayImpact: (() => void) | null = null;
    private journey?: Journey;
    private draggingTarget = false;
    private get dragAimActive(): boolean { return this.draggingTarget; }
    private set dragAimActive(active: boolean) {
        if (active === this.draggingTarget) return;
        this.draggingTarget = active;
        this.renderer?.setAiming(active);
    }
    private lastPointerUI = new Vec2(720, 450);
    private get hero(): ActorPresentation | null {
        return this.renderer?.hero ?? null;
    }
    private get enemy(): ActorPresentation | null {
        return this.renderer?.enemy ?? null;
    }
    private refresh(restoring = false): void {
        if (restoring || this.game.phase !== 'battle' || this.ui.overlay) this.turnBanner?.clear();
        if (this.game.phase === 'failure') {
            this.returnAfterDefeat();
            return;
        }
        const previousScreen = this.renderer.activeScreen;
        this.renderer.render(restoring);
        this.campLayout.render(this.game, !!this.ui.overlay);
        this.campfire?.render(this.game, !!this.ui.overlay);
        this.mapBar?.render(this.game, !!this.ui.overlay || !!this.game.extractionMap?.relicOffer);
        this.relicChest?.render(this.game, this.ui.selectedChestRelic);
        this.refreshCompass();
        const camp = atGateCamp(this.game);
        this.audio.setCampAmbience(camp);
        this.audio.labyrinth.update(this.game, restoring);
        if (camp && !this.ui.overlay && !this.ui.campPage &&
            (previousScreen !== this.scene.screens.rest || this.session.saveWarning))
            this.message(this.session.saveWarning);
        if (previousScreen && previousScreen !== this.renderer.activeScreen) {
            this.clearPlayFeedback();
            if (previousScreen === this.scene.screens.battle) this.renderer.resetVitals();
        }
        this.controls?.refresh(this.game, this.audio.muted);
        this.cardTooltip?.refresh();
        this.syncSelectedTargetArrow();
        this.syncActorMotionPreference();
        this.placeToast();
        this.gamepad?.invalidate();
    }
    private clearPlayFeedback(): void {
        this.cardTooltip?.hide();
        this.dragAimActive = false;
        this.targetArrow?.hide();
        this.pendingPlayImpact = null;
        this.vitalTimeline.clear();
        this.damageNumbers.clear();
        this.strikeFlash.clear();
        this.resolveShowcase?.abort();
        for (const effect of this.effectsRoot?.children ?? []) {
            Tween.stopAllByTarget(effect);
            const opacity = effect.getComponent(UIOpacity);
            if (opacity) Tween.stopAllByTarget(opacity);
            effect.active = false;
            effect.destroy();
        }
    }
    private refreshBattle(screen: Node): void {
        this.renderer.renderBattle(screen);
        this.refreshCompass();
        this.controls?.refresh(this.game, this.audio.muted, [this.scene.hud, screen]);
    }
    private refreshCompass(): void {
        this.compass?.render(this.game, this.ui.busy || !!this.ui.overlay);
        if (this.compass?.blocked) {
            this.hand?.setLocked(true);
            this.cardTooltip?.hide();
        }
    }
    private syncActorMotionPreference(): void {
        for (const actor of this.renderer.activeScreen?.getComponentsInChildren(
            ActorPresentation
        ) ?? [])
            actor.setReducedMotion(this.ui.reduced);
    }
    private attackKind(kind: CardKind): boolean {
        const def = suitCard(kind);
        if (!def) return isTargetedCardEffect(this.game.content.cards[kind]?.effect.type);
        const card = this.game.battle?.hand.find(c => c.kind === kind);
        return (card && this.game.suitPreview(card)?.target) ?? def.target;
    }
    @property(Node) hud: Node | null = null;
    @property(Node) screensRoot: Node | null = null;
    @property(Node) popupRoot: Node | null = null;
    @property(Node) effectsRoot: Node | null = null;
    @property(Node) dragLayer: Node | null = null;
    @property(Node) toastRoot: Node | null = null;
    @property(Label) toastLabel: Label | null = null;
    @property(Node) defeatTransition: Node = null!;
    @property({
        type: [Node],
        tooltip: 'GameView 标识的屏幕根节点，顺序任意',
    })
    screenRoots: Node[] = [];
    private scene!: SceneBindings;
    private browseTemplate!: Prefab;
    @property({
        type: [Node],
        tooltip: 'GameView 标识的弹窗根节点，顺序任意',
    })
    popupRoots: Node[] = [];
    @property(Prefab) floatTemplate: Prefab | null = null;
    @property(SpriteFrame) labyrinthPaper: SpriteFrame | null = null;
    @property(JsonAsset) interfaceTheme: JsonAsset | null = null;
    @property(SpriteAtlas) controlIcons: SpriteAtlas | null = null;
    @property(SpriteFrame) shelterArtwork: SpriteFrame | null = null;
    private game!: GameReadModel;
    private session!: GameSession;
    private releaseDiagnostics?: () => void;
    private audio = sys.isNative ? new NativeGameAudio() : new GameAudio();
    private toastTime = 0;
    private defeatTween?: Tween<{ opacity: number }>;
    private defeat?: DefeatScreen;
    private motionQuery: MediaQueryList | null = null;
    private motionChanged = (event: MediaQueryListEvent) => {
        this.ui.reduced = event.matches;
        if (event.matches) this.strikeFlash.clear();
        if (!this.renderer) return;
        this.syncActorMotionPreference();
        // A hit may already advance the rules phase while its animation finishes.
        // Existing completion callbacks own that screen switch.
        if (!this.ui.busy) this.refresh();
    };
    private hand: HandPresentation | null = null;
    onLoad(): void {
        if (sys.isNative) nativeRuntime.theEndEnableAsyncLocalStorage?.(sys.localStorage);
        try { this.audio.muted = sys.localStorage.getItem(soundPreference) === '1'; }
        catch { /* Audio remains available when platform preferences are disabled. */ }
        this.audio.listenForActivation();
        this.message(say('loading'));
        this.motionQuery = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
        if (!this.motionQuery?.matches) warmGuardStencil(this.node);
        void this.initialize().catch((error) => {
            this.title?.dispose();
            this.title = undefined;
            this.message(say('initialization', String(error)));
            this.toastTime = 0;
            console.error('[the end] initialization', error);
        });
    }
    private toggleAudio(): void {
        this.audio.muted = !this.audio.muted;
        try { sys.localStorage.setItem(soundPreference, this.audio.muted ? '1' : '0'); }
        catch { /* Keep the current session's volume preference. */ }
    }
    private chooseJourney(display: WebViewport): Promise<GameSession> {
        const slots = new JourneySlots(sys.localStorage);
        this.message('');
        const root = instantiate(this.titleTemplate);
        this.node.addChild(root);
        return new Promise(resolve => {
            this.title = new TitleScreen(root, {
                display,
                reduced: () => this.motionQuery?.matches ?? false,
                slots: () => slots.list(),
                start: (id, action) => {
                    const session = slots.open(id, action);
                    nativeRuntime.theEndFlushStorage?.();
                    resolve(session);
                },
                muted: () => this.audio.muted,
                toggleAudio: () => this.toggleAudio(),
                tap: () => this.audio.play('tap'),
                resolution: id => {
                    if (display.setResolution(id) && !saveResolution(sys.localStorage,id))
                        throw new Error(say('resolutionUnsaved'));
                },
            });
        });
    }
    private saveAndReturn(): void {
        if (this.ui.busy || this.ui.overlay !== 'settings') return;
        if (!this.session.checkpoint()) {
            this.message(this.session.saveWarning);
            return;
        }
        nativeRuntime.theEndFlushStorage?.();
        this.ui.busy = true;
        const failed = () => {
            this.ui.busy = false;
            this.message(titleText('returnFailed'));
        };
        if (!director.loadScene(this.node.scene!.name, error => {
            if (error && this.isValid) failed();
        })) failed();
    }
    private async initialize(): Promise<void> {
        const query =
            sys.isNative || typeof location === 'undefined' || typeof URLSearchParams === 'undefined'
                ? null
                : new URLSearchParams(location.search);
        // Only isolated authoring sessions load the dynamic catalogs over HTTP.
        const studio = query?.get('cards') === 'studio' && query.get('save') === 'off' &&
            query.has('workshop');
        const { cards, enemies } = await loadGameContent(studio);
        if (!this.isValid) return;
        installGameContent(cards, enemies);
        const seed = query?.get('seed') ?? null;
        const saving =
            query?.get('save') !== 'off' &&
            (seed === null || query?.get('save') === 'on');
        const trial = studio && seed !== null && query.get('preview') === 'encounter'
            ? query.get('trialCard') : null;
        const viewport = this.getComponent(WebViewport)!;
        viewport.restoreResolution(readResolution(sys.localStorage));
        this.releaseInterfaceText = installInterfaceText(
            this.node, this.interfaceTextEffect, this.screensRoot?.getComponentInChildren(HandPresentation)?.node
        );
        // Explicit seed / save overrides are used by isolated authoring and replay tools.
        const normalLaunch = saving && seed === null && !query?.has('save');
        this.session = normalLaunch ? await this.chooseJourney(viewport) : new GameSession(
            seed === null ? undefined : Number(seed),
            saving ? new FourSuitSaves(sys.localStorage) : undefined,
            FOUR_SUIT_SCENARIO,
            false,
            trial ? previewSuitCard(trial) : undefined
        );
        if (!saving && seed !== null && query?.get('save') === 'off' && query.get('preview') === 'map') {
            this.session.execute({ type: 'start', tier: 'standard' });
        } else if (!saving && seed !== null && query?.get('preview') === 'encounter') {
            const enemy = query.get('enemy');
            if (enemy && query.get('save') === 'off') {
                const partner = query.get('partner') || undefined;
                this.session.execute({ type: 'start', tier: 'standard' });
                const preview = this.session.execute({ type: 'preview-enemy', enemy, partner });
                if (!preview.ok) this.message(preview.message);
            }
        }
        this.game = this.session.view;
        await Promise.all([
            prepareExpeditionArt(), prepareSurfaceLight(), prepareSuitArt(), prepareSuitDividers(), prepareTestIllustration(),
            prepareStartingRelicArt(), prepareBattleHud(), prepareMagicianArt(), prepareTerrace(), prepareRewardArt(),
        ]);
        if (!this.isValid) return;
        this.ui.reduced = this.motionQuery?.matches ?? false;
        this.motionQuery?.addEventListener('change', this.motionChanged);
        // Desktop displays use VSync / rAF pacing. Keep the software frame cap above
        // the monitor refresh rate so engine sleep loops don't fight swapchain VSync.
        if (sys.isBrowser && !sys.isMobile) {
            engine.frameRate = 240;
        } else if (sys.isNative && !sys.isMobile) {
            const hz = nativeRuntime.theEndMonitorRefreshRate?.() ?? 0;
            engine.frameRate = hz > 0 ? Math.min(360, Math.max(240, Math.ceil(hz * 1.25))) : 240;
        } else {
            engine.frameRate = 120;
        }
        this.scene = bindScene(this.hud, this.screenRoots, this.popupRoots, this.game.scenario);
        const picker = this.scene.popups.settings.getComponentInChildren(ResolutionPicker)!;
        picker.bind(viewport);
        this.browseTemplate = this.scene.popups.inventory.getComponent(InventoryGrid)!.cardPrefab!;
        this.scene.screens.rewards.getComponent(RewardSelection)!.browseTemplate = this.browseTemplate;
        installScreenText(this.scene, this.defeatTransition);
        if (normalLaunch) addSaveAndReturn(this.scene.popups.settings);
        const lighting = query?.get('campLight') ?? campArt.lighting;
        this.campLayout = new GateCampLayout(this.scene.screens.camp, lighting === 'night');
        if (this.controlIcons) this.controls = new PlayerControls(this.node, this.controlIcons);
        const paper = this.browseTemplate.data.getComponent(CardPresentation)?.vellumMap;
        this.cardTooltip = new CardHoverTooltip(this.node, paper);
        this.targetArrow = new CardTargetArrowLayer(this.dragLayer ?? this.node);
        this.resolveShowcase = new CardResolveShowcase(this.dragLayer ?? this.node);
        if (this.floatTemplate) this.damageNumbers.warm(this.floatTemplate, 4);
        if (this.interfaceTheme) {
            // Reuse the native shared JsonAsset. Workshop supplies this exact module for the current run.
            this.interfaceTheme.json = interfaceStyle;
            installLabyrinthInterface(this.scene, this.interfaceTheme, this.shelterArtwork);
        }
        this.hand = this.scene.screens.battle.getComponentInChildren(HandPresentation);
        if (this.hand) {
            const { spacing, fanAngle, fanCurve, hoverLift, hoverScale } = motion.cards;
            Object.assign(this.hand, { spacing, fanAngle, fanCurve, hoverLift, hoverScale });
            this.hand.dragLayer = this.dragLayer;
            this.hand.drawPileNode = this.scene.screens.battle.getChildByName('drawPile');
            this.hand.discardPileNode = this.scene.screens.battle.getChildByName('discardPile');
            this.hand.onCardSound = (kind) => this.audio.play(kind);
        }
        this.renderer = new GameRenderer(
            this.game,
            this.ui,
            this.scene,
            this.hand,
            () => this.audio.muted,
            () => this.session.saveStatus,
            () => ({
                blocked: this.session.synthesisBlocked,
                canUndo: this.session.canUndoSynthesis,
            }),
            () => this.session.saveIndicator
        );
        // Sample after hand updates (which can start the first attack) and before the actor's contact tween.
        this.schedule((dt: number) => {
            if (this.renderer.activeScreen === this.scene.screens.battle)
                this.renderer.tickIntents(this.ui.reduced ? Infinity : dt);
        }, 0);
        this.turnBanner = new TurnBanner(this.scene.screens.battle);
        this.router = new UiActionRouter(this.session, this.ui, {
            act: (command, sound) => this.act(command, sound),
            refresh: () => this.refresh(),
            playCard: (id, target) => this.playCard(id, target),
            enemyTurn: () => this.enemyTurn(),
            message: (text, routine) => this.message(text, routine),
            sound: (name) => this.audio.play(name),
            toggleAudio: () => this.toggleAudio(),
            saveAndReturn: () => this.saveAndReturn(),
            setResolution: (id) => {
                if (!viewport.setResolution(id)) return;
                if (!saveResolution(sys.localStorage, id)) this.message(say('resolutionUnsaved'));
            },
        });
        this.mapBar = new ExpeditionBar(this.scene.screens.map);
        const recipeButton = this.scene.screens.map.getChildByName('recipe-open')!;
        for (const screen of [this.scene.screens.rest, this.scene.screens.rewards]) {
            const button = instantiate(recipeButton);
            button.parent = screen;
        }
        this.compass = new SuitConsole(
            this.scene.screens.battle,
            this.hand,
            id => this.resolveSuit(id),
            () => this.gamepad?.invalidate(),
            () => this.ui.reduced,
            stacked => this.cancelSuitPlay(stacked)
        );
        this.campfire = new CampfireMenu(this.scene.screens.rest, this.browseTemplate, command => this.act(command));
        this.relicChest = new RelicChestPanel(this.scene.screens.map,
            this.scene.screens.battle.getComponent(BattleControls)!.relicAtlas);
        this.gamepad = new GamepadNavigation({
            root: this.node, scene: this.scene, ui: this.ui, game: this.game,
            hand: this.hand, compass: this.compass, campfire: this.campfire,
            screen: () => this.defeat?.root ?? this.renderer.activeScreen,
            aim: slot => {
                this.padTarget = slot;
                this.scene.screens.battle.getChildByName('TargetGuide')!.active =
                    slot === undefined && !!this.ui.selectedCard;
                this.syncSelectedTargetArrow();
            },
        });
        this.node.on(ACTION_EVENT, this.onActionInput, this);
        this.node.on(CARD_DROP_EVENT, this.onDropInput, this);
        this.node.on(CARD_AIM_EVENT, this.onAimInput, this);
        this.node.on(CARD_TOOLTIP_EVENT, this.onTooltipInput, this);
        // Browser pointer capture already covers both the canvas and UI hits. Listening
        // to the synthesized mouse move as well would resolve the same hover twice.
        if (!sys.isNative && typeof window !== 'undefined' && 'PointerEvent' in window) {
            window.addEventListener('pointermove', this.onDomPointerMove, true);
        } else {
            input.on(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
        }
        if (sys.isNative) {
            // UI hits consume mouse moves before the global input listener sees them.
            this.node.on(Node.EventType.MOUSE_MOVE, this.onMouseMove, this, true);
        }
        if(this.toastLabel?.string===say('loading'))this.message('');
        this.refresh(this.session.restored);
        this.fitHudToWindow();
        if (this.title) {
            const title = this.title;
            const finish = () => {
                title.dispose();
                this.title = undefined;
            };
            if (this.ui.reduced) finish();
            else tween(title.root.getComponent(UIOpacity)!).to(0.24, { opacity: 0 }).call(finish).start();
        }
        if (this.game.battle?.pendingEnemy !== undefined) this.enemyTurn();
        view.on('canvas-resize', this.fitHudToWindow, this);
        if (!this.scene.screens.camp.active && !this.defeatTransition.active && this.session.saveWarning)
            this.message(this.session.saveWarning);
        this.releaseDiagnostics = exposeSessionDiagnostics(query, this.game, () => this.snapshot());
    }
    onDestroy(): void {
        this.releaseInterfaceText?.();
        this.title?.dispose();
        this.renderer?.releaseRewards();
        this.gamepad?.dispose();
        this.releaseDiagnostics?.();
        this.renderer?.breeze.clear();
        view.off('canvas-resize', this.fitHudToWindow, this);
        this.node.off(ACTION_EVENT, this.onActionInput, this);
        this.node.off(CARD_DROP_EVENT, this.onDropInput, this);
        this.node.off(CARD_AIM_EVENT, this.onAimInput, this);
        this.node.off(CARD_TOOLTIP_EVENT, this.onTooltipInput, this);
        input.off(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
        if (sys.isNative) {
            this.node.off(Node.EventType.MOUSE_MOVE, this.onMouseMove, this, true);
        } else if (typeof window !== 'undefined') {
            window.removeEventListener('pointermove', this.onDomPointerMove, true);
        }
        this.compass?.dispose();
        this.cardTooltip?.dispose();
        this.targetArrow?.dispose();
        this.pendingPlayImpact = null;
        this.vitalTimeline.clear();
        this.damageNumbers.dispose();
        this.strikeFlash.clear();
        this.resolveShowcase?.dispose();
        this.motionQuery?.removeEventListener('change', this.motionChanged);
        this.defeatTween?.stop();
        this.defeat?.dispose();
        this.audio.dispose();
    }
    private fitHudToWindow(): void {
        const bounds = view.getViewportRect(), design = view.getVisibleSize();
        const scaleX = view.getScaleX(), scaleY = view.getScaleY();
        if (scaleX <= 0 || scaleY <= 0) return;
        const width = design.width + 2 * bounds.x / scaleX;
        const height = design.height + 2 * bounds.y / scaleY;
        if (width <= 0 || height <= 0) return;
        this.gamepad?.invalidate();
        const transition = this.defeatTransition;
        transition.getComponent(UITransform)!.setContentSize(width, height);
        if (transition.active) this.drawDefeatCurtain(transition.getComponent(Graphics)!.fillColor.a);
        this.defeat?.fit();
        this.scene.popups.inventory.getComponent(InventoryGrid)!.fitWindow(width,height);
        this.scene.popups['battle-pile'].getComponentInChildren(BattlePilePanel)?.fitWindow(width,height);
        const unitsPerPixel = view.getDevicePixelRatio() / scaleX;
        const cover = Math.max(width / 1440, height / 900), content = Math.min(width / 1320, height / 790);
        this.campLayout.fit(width, height, unitsPerPixel);
        this.mapBar?.fit(width, height);
        this.scene.screens.map.getChildByName('recipe-open')?.setPosition(width / 2 - 90, 90 - height / 2);
        this.scene.screens.rest.getChildByName('recipe-open')?.setPosition(width / 2 - 90, height / 2 - 146);
        this.relicChest?.fit(width,height);
        fitRestSite(this.scene.screens.rest, width, height);
        this.scene.popups['supply-bag'].getComponentInChildren(SupplyBagPanel)!.fitWindow(width, height);
        this.scene.popups.recipes?.getComponent(RecipePanel)?.fitWindow(width, height);
        for (const key of CAMP_PAGES) {
            const page = this.scene.screens[key];
            if (key === 'camp-class') {
                page.getComponent(CampClassSelection)!.fitWindow(width, height);
                continue;
            }
            const surface = page.getChildByName('PageContent')!;
            page.getChildByName('Room')!.setScale(cover, cover, 1);
            if (key === 'camp-skills') {
                surface.getComponent(CampSkillTree)!.fitWindow(width, height, unitsPerPixel);
                continue;
            }
            if (key === 'camp-journal') surface.setScale(content, content, 1);
            else fitCampRoom(surface, width, height);
        }
        if (this.ui.campPage && this.ui.campPage !== 'camp-journal' && !this.ui.overlay)
            this.renderer.render();
        const frame = battleWindowLayout(width, height, height / unitsPerPixel);
        this.renderer.fitEncounterWindow(frame);
        this.compass?.fit(frame.width, frame.height);
        const hud = this.scene.hud.getComponent(UITransform)!;
        hud.node.setScale(frame.scale, frame.scale, 1);
        hud.width = frame.width;
        hud.node.setPosition(0, (height - hud.height * frame.scale) / 2);
        this.controls?.fitWindow(width, height);
        this.cardTooltip?.fitWindow(width, height, unitsPerPixel);
        this.placeToast();
        for (const modal of this.popupRoot?.getComponentsInChildren(ModalPanel) ?? [])
            modal.backdrop?.getComponent(UITransform)?.setContentSize(width, height);
        this.scene.popups.entry.getComponentInChildren(EntrySelection)?.fitWindow(width,height);
    }
    private placeToast(): void {
        const hud = this.scene.hud.getComponent(UITransform)!;
        const belowHud = hud.node.position.y - (hud.height / 2 + 29) * hud.node.scale.y;
        const y = this.ui.overlay ? 388 : this.game.phase === 'map' || cardReward(this.game) ? -416 :
            this.game.phase === 'battle' ? belowHud : 345;
        this.toastRoot?.setPosition(0, y);
        if (
            (this.ui.overlay === 'map' || this.game?.extractionMap?.relicOffer || (this.game?.phase === 'battle' && !this.ui.overlay)) &&
            this.toastRoot &&
            !this.session?.saveWarning
        )
            this.toastRoot.active = false;
    }
    lateUpdate(dt: number): void {
        this.compass?.tick(dt);
        const opening = this.ui.rewardOpening;
        this.renderer?.tickRewards(dt);
        if (opening && !this.ui.rewardOpening) this.gamepad?.invalidate();
        if (!this.turnBanner?.active) return;
        const battle = this.game.battle;
        if (this.game.phase !== 'battle' || !battle || this.ui.reduced || this.ui.overlay ||
            this.compass?.blocked || battle.cardChoice) {
            this.turnBanner.clear();
            return;
        }
        this.turnBanner.tick(dt, battle.turn, this.ui.busy);
    }
    update(dt: number): void {
        this.title?.update(dt);
        if (!this.renderer) return;
        if (this.journey && this.journey(dt, this.ui.reduced)) {
            this.journey = undefined;
            this.ui.busy = false;
            this.refresh();
        }
        this.renderer.breeze.update(dt, this.ui.reduced);
        if (this.renderer.activeScreen === this.scene.screens.battle) {
            const elapsed = this.ui.reduced ? Infinity : dt;
            this.renderer.tickVitals(elapsed);
            this.strikeFlash.tick(elapsed);
            this.vitalTimeline.advance(elapsed);
            this.damageNumbers.update(dt, this.ui.reduced);
        }
        const previousPhase = this.game.phase;
        if (!this.ui.busy) this.session.advanceTime(dt);
        if (previousPhase === 'map' && this.game.phase === 'shelter')
            this.message(say('camp'));
        if (this.defeat && !this.defeatTween) {
            if(this.defeat.tick(dt,this.ui.reduced) && this.ui.busy) {
                this.ui.busy=false;
                this.gamepad?.invalidate();
            }
        } else if (this.game.revision !== this.renderer.revision && !this.ui.busy) this.refresh();
        this.gamepad?.update(dt, this.dragAimActive);
        if (this.toastTime > 0) {
            this.toastTime -= dt;
            if (this.toastTime <= 0 && this.toastRoot) this.toastRoot.active = false;
        }
        this.cardTooltip?.tick(dt);
        if (!this.dragAimActive && this.ui.selectedCard && this.targetArrow?.isActive) {
            this.syncSelectedTargetArrow(false);
        }
        this.targetArrow?.tick(dt);
        this.resolveShowcase?.tick(dt);
    }
    private message(text: string, routine = false): void {
        if (this.game?.phase === 'battle' && !this.ui.overlay) text = this.session?.saveWarning ?? '';
        else if (routine && (this.game?.phase === 'map' || cardReward(this.game))) text = this.session?.saveWarning ?? '';
        if (this.toastLabel) this.toastLabel.string = text;
        if (this.toastRoot) this.toastRoot.active = !!text;
        this.toastTime = motion.feedback.toast;
    }
    private drawDefeatCurtain(opacity: number): void {
        const { width, height } = this.defeatTransition.getComponent(UITransform)!;
        const curtain = this.defeatTransition.getComponent(Graphics)!;
        curtain.clear();
        curtain.fillColor = new Color(0, 0, 0, Math.round(opacity));
        curtain.rect(-width / 2, -height / 2, width, height);
        curtain.fill();
    }
    private returnAfterDefeat(): void {
        const transition = this.defeatTransition;
        if (transition.active) return;
        const reduced = this.ui.reduced;
        const startsBlack = reduced || !this.renderer.activeScreen;
        const curtain = { opacity: startsBlack ? 255 : 0 };
        const caption = transition.getComponentInChildren(UIOpacity)!;

        this.ui.busy = true;
        this.cardTooltip?.hide();
        this.dragAimActive = false;
        this.targetArrow?.hide();
        this.pendingPlayImpact = null;
        this.vitalTimeline.clear();
        this.damageNumbers.clear();
        this.strikeFlash.clear();
        this.renderer.resetVitals();
        this.resolveShowcase?.abort();
        this.audio.labyrinth.update(this.game, false);
        if (this.ui.overlay === 'recipes') this.session.execute({ type: 'close-recipes' });
        this.ui.overlay = null;
        this.ui.campPage = null;
        this.ui.selectedCard = '';
        for (const popup of this.popupRoots) popup.active = false;
        this.hand?.setLocked(true);
        this.message('');
        transition.setSiblingIndex(this.node.children.length - 1);
        transition.active = true;
        caption.opacity = reduced ? 255 : 0;
        this.drawDefeatCurtain(curtain.opacity);

        if (this.game.defeatLoot) {
            caption.opacity = 0;
            this.drawDefeatCurtain(0);
            this.defeat = new DefeatScreen(transition, this.game, this.scene, this.browseTemplate,
                this.renderer.battleBackdrop, id=>this.defeatAction(id), this.ui.reduced);
            this.defeat.tick(0,startsBlack);
            return;
        }

        const fadeCurtain = {
            easing: 'sineInOut' as const,
            onUpdate: () => this.drawDefeatCurtain(curtain.opacity),
        };
        const sequence = tween(curtain);
        if (!startsBlack) sequence.to(motion.feedback.defeatFadeIn, { opacity: 255 }, fadeCurtain);
        if (!reduced) sequence.then(tween(caption).to(motion.feedback.captionIn, { opacity: 255 }, { easing: 'sineInOut' }));
        sequence.delay(motion.feedback.hold);
        if (!reduced) sequence.then(tween(caption).to(motion.feedback.captionOut, { opacity: 0 }, { easing: 'sineInOut' }));
        sequence.call(() => {
            caption.opacity = 0;
            this.session.execute({ type: 'retry' });
            this.refresh();
        });
        if (!reduced) sequence.to(motion.feedback.defeatFadeOut, { opacity: 0 }, fadeCurtain);
        this.defeatTween = sequence.call(() => {
            transition.active = false;
            this.defeatTween = undefined;
            this.ui.busy = false;
            this.refresh();
        }).start();
    }
    private defeatAction(id: string): void {
        const screen=this.defeat;
        if(!screen||this.ui.busy||this.defeatTween)return;
        this.gamepad?.invalidate();
        if(!screen.handle(id))return;
        this.ui.busy=true;
        const veil={opacity:0};
        const finish=()=>{
            this.defeatTransition.active=false;
            this.defeatTween=undefined;
            this.ui.busy=false;
            this.refresh();
        };
        const enterCamp=()=>{
            screen.dispose();this.defeat=undefined;
            this.session.execute({type:'retry'});
            this.refresh();
        };
        if(this.ui.reduced){enterCamp();finish();return}
        this.defeatTween=tween(veil)
            .to(motion.feedback.captionOut,{opacity:255},{easing:'sineInOut',onUpdate:()=>{
                alpha(screen.root,1-veil.opacity/255);this.drawDefeatCurtain(veil.opacity);
            }})
            .call(enterCamp)
            .to(motion.feedback.defeatFadeOut,{opacity:0},{easing:'sineInOut',onUpdate:()=>this.drawDefeatCurtain(veil.opacity)})
            .call(finish).start();
    }
    private act(command: GameCommand, sound: 'tap' | 'loot' | 'heal' = 'tap'): void {
        const result = this.session.execute(command);
        this.audio.play(result.ok ? sound : 'tap');
        if (result.ok && this.ui.overlay === 'recipes') {
            this.scene.popups.recipes.getComponent(RecipePanel)
                ?.showCrafted(command.type === 'synthesize' ? command.recipeId : '');
            this.message(this.session.saveWarning);
        } else this.message(result.message, result.ok);
        this.ui.selectedCard = '';
        if (result.ok && !this.ui.reduced && this.game.extractionMap) {
            const key = command.type === 'breach-gate' ? 'gate-' + command.edgeId
                : command.type === 'enter-node' && command.id ? 'node-' + command.id : '';
            if (key) {
                const map = this.scene.screens.map.getComponentInChildren(ParchmentOnionMap);
                this.journey = map?.startJourney(key);
                if (this.journey) {
                    this.ui.busy = true;
                    this.cardTooltip?.hide();
                    return;
                }
            }
        }
        this.refresh();
    }
    private onActionInput(event: ActionInputEvent): void {
        event.propagationStopped = true;
        if (this.defeat) return this.defeatAction(event.detail.id);
        if (this.compass?.blocked || this.campfire?.blocked) return;
        if (this.campfire && this.game.phase === 'rest' && !this.ui.overlay && !this.ui.busy) {
            if (event.detail.id === 'rest-synthesis') return this.campfire.open();
            if (event.detail.id === 'rest-heal') return this.campfire.open('heal');
        }
        this.router.handle(event.detail);
    }
    private onDropInput(event: CardDropInputEvent): void {
        event.propagationStopped = true;
        this.onCardDrop(event.detail);
    }
    private onAimInput(event: CardAimInputEvent): void {
        event.propagationStopped = true;
        const detail = event.detail;
        if (!detail.active || this.ui.busy || this.ui.overlay || this.compass?.blocked || this.game.phase !== 'battle') {
            this.hand?.previewTarget('', undefined);
            this.dragAimActive = false;
            this.syncSelectedTargetArrow();
            return;
        }
        this.dragAimActive = true;
        this.lastPointerUI.set(detail.point);
        const slot = this.renderer.enemyTargetAt(detail.point);
        this.hand?.previewTarget(detail.id, slot >= 0 ? slot : undefined);
        const box = slot >= 0 ? this.renderer.enemyTargetBox(slot) : null;
        this.targetArrow?.show(detail.id, detail.origin, detail.point, slot, box, this.ui.reduced, true);
    }
    private onMouseMove(event: EventMouse): void {
        this.lastPointerUI.set(event.getUILocation());
        this.hand?.updatePointerHover(this.lastPointerUI);
        if (!this.dragAimActive) this.syncSelectedTargetArrow();
    }
    // Capture-phase DOM pointermove bypasses Cocos NodeEventProcessor._handleMouseMove swallowing on buttons/cards/enemies.
    private onDomPointerMove = (event: PointerEvent): void => {
        const canvas = engine.canvas;
        if (!canvas) return;
        const scaleX = view.getScaleX(),
            scaleY = view.getScaleY();
        if (scaleX <= 0 || scaleY <= 0) return;
        const rect = canvas.getBoundingClientRect();
        const dpr = view.getDevicePixelRatio();
        const vp = view.getViewportRect();
        const vx = dpr * (event.clientX - rect.left);
        const vy = dpr * (rect.top + rect.height - event.clientY);
        this.lastPointerUI.set((vx - vp.x) / scaleX, (vy - vp.y) / scaleY);
        this.hand?.updatePointerHover(this.lastPointerUI);
        if (!this.dragAimActive) this.syncSelectedTargetArrow();
    };
    private syncSelectedTargetArrow(redrawNow = true): void {
        if (this.dragAimActive) return;
        if (
            !this.ui.selectedCard ||
            this.ui.busy ||
            this.ui.overlay ||
            this.game?.phase !== 'battle' ||
            this.game.battle?.cardChoice || this.compass?.blocked
        ) {
            this.hand?.previewTarget('', undefined);
            this.targetArrow?.hide();
            return;
        }
        const card = this.hand?.getCard(this.ui.selectedCard);
        const anchor = card?.node.activeInHierarchy
            ? card.tooltipAnchor.getComponent(UITransform)?.getBoundingBoxToWorld()
            : null;
        if (!card || !anchor) {
            this.hand?.previewTarget('', undefined);
            this.targetArrow?.hide();
            return;
        }
        const origin = new Vec2(anchor.center.x, anchor.yMax - 4);
        const slot = this.padTarget ?? this.renderer.enemyTargetAt(this.lastPointerUI);
        this.hand?.previewTarget(card.cardId, slot >= 0 ? slot : undefined);
        const box = slot >= 0 ? this.renderer.enemyTargetBox(slot) : null;
        this.targetArrow?.show(
            card.cardId,
            origin,
            this.padTarget !== undefined && box ? box.center : this.lastPointerUI,
            slot,
            box,
            this.ui.reduced,
            false,
            redrawNow
        );
    }
    private onTooltipInput(event: CardTooltipInputEvent): void {
        event.propagationStopped = true;
        if (this.ui.busy) this.cardTooltip?.hide();
        else this.cardTooltip?.handle(event.detail);
    }
    private onCardDrop(event: CardDrop): void {
        this.dragAimActive = false;
        this.targetArrow?.hide();
        if (this.ui.busy || this.ui.overlay || this.compass?.blocked) return;
        const card = this.game.battle?.hand.find((c) => c.id === event.id);
        if (!card) return;
        const targeted = this.game.suitPreview(card)?.target ?? this.attackKind(card.kind);
        const slot = targeted ? this.renderer.enemyTargetAt(event.point) : undefined;
        const inside = slot !== undefined ? !event.freeDrag && slot >= 0 : this.renderer.acceptsFreeCard(event);
        const blocked = this.game.cardBlocked(card);
        if (inside && !blocked) {
            event.accept();
            this.playCard(event.id, slot);
        } else {
            if (inside && blocked) this.message(blocked);
            this.ui.selectedCard = '';
            this.refresh();
        }
    }
    private flushPendingPlayImpact(): void {
        const hit = this.pendingPlayImpact;
        this.pendingPlayImpact = null;
        hit?.();
        this.vitalTimeline.finish();
    }
    private cancelSuitPlay(stacked: boolean): void {
        if (!this.game.canCancelSuitPlay || this.ui.busy || this.ui.overlay) return;
        const result = this.session.execute({ type: 'cancel-suit-play' });
        if (result.ok) {
            this.ui.selectedCard = '';
            this.clearPlayFeedback();
            this.renderer.resetVitals();
            this.hand?.prepareChoiceReturn(stacked);
            this.message(this.session.saveWarning);
        }
        this.refresh(result.ok);
    }
    private resolveSuit(id: string): void {
        const b = this.game.battle;
        if (!activeEffects(b)?.choice || this.ui.busy || this.ui.overlay) return;
        this.flushPendingPlayImpact();
        const result = this.session.execute({ type: 'resolve-combat-choice', id });
        if (!result.ok) this.message(result.message);
        else {
            this.audio.play('tap');
            this.message(this.session.saveWarning);
            this.playHits(this.prepareHits());
        }
        this.refresh();
    }
    /** The rules have already settled. Delay only the affected meters until the actor makes contact. */
    private prepareHits(): VitalHit[] {
        this.vitalTimeline.finish();
        const hits = planVitalHits(this.game.lastCombatEvents, motion.vitals, {
            matches: kind => suitCard(kind)?.code === '06',
            gap: motion.breakthrough.gap,
            seriesGap: motion.breakthrough.seriesGap,
            strokes: kind => strikesPerEvent(suitCard(kind)?.type, this.game.content.cards[kind]?.effect),
        });
        for (const hit of hits) {
            if (!hit.index) this.renderer.combatMeter(hit.slot)?.hold();
        }
        return hits;
    }
    private playHits(hits: readonly VitalHit[], done?: () => void): void {
        let pending = 1;
        const complete = () => { if (--pending === 0) done?.(); };
        const heroHurt = hits.some(hit => hit.slot === HERO && hit.loss > 0);
        this.vitalTimeline.start(hits, hit => {
            const player = hit.slot === HERO;
            const actor = player ? this.hero : this.renderer.opponents[hit.slot];
            const meter = this.renderer.combatMeter(hit.slot);
            if (!this.ui.reduced && hit.uses) {
                for (const use of hit.uses) this.renderer.combatMeter(use.slot)?.triggerStatus(use.icon);
            }
            meter?.impact(hit, this.ui.reduced);
            if (!actor || !actor.node.isValid) return;
            if (!this.ui.reduced && isActiveAttackStrike(hit, this.game.content.cards)) {
                // Long chains use all three number lanes. Keep those readouts in front of the cuts.
                const layer = hit.series && hit.series.count >= 3
                    ? this.effectsRoot ?? this.dragLayer
                    : this.dragLayer ?? this.effectsRoot;
                const body = actor.node.getComponent(UITransform);
                if (layer && body && actor.node.activeInHierarchy) {
                    this.strikeFlash.hit(layer, (actor.impactAnchor ?? actor.node).worldPosition, body,
                        hit.slot, hit.doubleCut, hit.series);
                }
            }
            const last = hit.index === hit.count - 1;
            if (this.ui.reduced && !last) return;
            const loss = this.ui.reduced ? hits.reduce((sum,item) => item.slot === hit.slot ? sum + item.loss : sum,0) : hit.loss;
            const dead = hit.hp === 0;
            // Counters and self-recoil occur inside the enemy's attack. Its completion still owns the death animation.
            if (!hit.counter && (loss > 0 || (!player && hit.absorbed))) {
                if (dead || (player && last && done)) {
                    pending++;
                    actor.playAction(dead ? 'death' : 'hurt', this.ui.reduced, undefined, () => {
                        if (dead && actor.node.isValid && !player) {
                            meter?.dismissDefeated();
                            actor.node.active = false;
                        }
                        complete();
                    });
                } else actor.playAction('hurt', this.ui.reduced);
            }
            if (player && !loss) {
                if (!heroHurt && last) this.effect('text', actor, say('blocked'), hit);
                return;
            }
            const caption = loss > 0 ? say('hitLoss', loss) : say('armorStops', hit.absorbed);
            if (loss || hit.absorbed) {
                const visibleHit = loss === hit.loss ? hit : { ...hit, loss };
                this.effect(loss ? 'attack' : 'text', actor, caption, visibleHit);
            }
        }, complete, this.ui.reduced);
    }
    private playCard(id: string, targetSlot?: number): void {
        const g = this.game,
            b = g.battle,
            card = b?.hand.find((c) => c.id === id);
        if (this.ui.busy || !b || !card) return;
        const members = battleEnemies(b);
        const slot = targetSlot ?? members.findIndex((member) => member.hp > 0);
        const victim = members[slot],
            actor = this.renderer.opponents[slot];
        if (!victim?.hp || !actor) return;
        const reason = g.cardBlocked(card);
        if (reason) {
            this.message(reason);
            return;
        }

        // Flush any un-fired visual hit from a previous rapid-fire play so floating numbers never drop.
        this.flushPendingPlayImpact();

        this.ui.selectedCard = '';
        this.cardTooltip?.hide();
        this.dragAimActive = false;
        this.targetArrow?.hide();

        const run = g.run;
        const cardKind = card.kind;
        const suitDefinition = suitCard(cardKind);
        const isAttack = suitDefinition ? suitDefinition.type === 'attack' : this.attackKind(cardKind);
        const cardEffectType = g.content.cards[cardKind].effect.type;

        // Claim card node before commit so HandPresentation keeps it alive for center showcase & gray-beam exit.
        const presentation = this.hand?.beginResolving(id) ?? null;

        // Commit immediately through the Slay-the-Spire CombatActionQueue so stamina, hand, glows & draws stay authoritative.
        const result = this.session.execute({ type: 'play-card', id, target: targetSlot });
        if (!result.ok) {
            this.hand?.endResolving(id);
            this.message(result.message);
            this.refresh();
            return;
        }

        if (g.phase === 'failure') {
            this.hand?.endResolving(id);
            this.ui.busy = false;
            this.refresh();
            return;
        }
        const keptInHand =
            g.battle?.pendingEquip === id ||
            !!g.battle?.hand.some((entry) => entry.id === id);
        if (keptInHand) {
            this.hand?.endResolving(id);
            this.message(activeEffects(g.battle)?.choice ? '' : result.message);
            this.refresh();
            return;
        }

        const events = g.lastCombatEvents;
        const hits = this.prepareHits();
        let drew = false;
        let equipped = false;
        let disposed: 'discard' | 'equipped' | 'exhausted' = 'discard';
        for (const item of events) {
            if (item.type === 'draw-cards' && item.drawn > 0) drew = true;
            else if (item.type === 'equip-weapon') equipped = true;
            else if (item.type === 'card-disposed') disposed = item.destination;
        }
        const battleEnded = g.phase !== 'battle';
        const choiceOpened = !!(g.battle?.cardChoice || activeEffects(g.battle)?.choice);

        this.message(choiceOpened ? '' : result.message, battleEnded);
        this.audio.play(isAttack ? 'attack' : cardEffectType === 'heal' ? 'heal' : 'block');

        const battleScreen = this.scene.screens.battle;
        const discardPile = battleScreen.getChildByName('discardPile');
        const exitTargetWorld =
            disposed === 'discard'
                ? (discardPile?.getChildByName('CanvasDeck') ?? discardPile)?.worldPosition ?? null
                : disposed === 'equipped'
                  ? battleScreen.getChildByName('WeaponSlot')?.worldPosition ?? null
                  : null;

        // Battle victory: briefly lock only during enemy death & quick card fade before switching to Rewards screen.
        if (battleEnded) {
            this.ui.busy = true;
            let pending = 1;
            const finishVictory = () => {
                if (--pending || g.run !== run || !this.isValid) return;
                this.ui.busy = false;
                this.refresh();
            };
            if (presentation && this.resolveShowcase && !this.ui.reduced) {
                pending++;
                this.resolveShowcase.present(presentation, {
                    destination: disposed,
                    targetWorld: exitTargetWorld,
                    quickFade: true,
                    reduced: false,
                    onDone: () => {
                        this.hand?.endResolving(id);
                        finishVictory();
                    },
                });
            } else {
                this.hand?.endResolving(id);
            }
            const fireDeath = () => {
                if (g.run !== run || !this.isValid) return;
                pending++;
                this.playHits(hits, finishVictory);
            };
            if (this.hero) {
                this.hero.playAction(isAttack ? 'attack' : 'prepare', this.ui.reduced, fireDeath, finishVictory);
            } else {
                fireDeath();
                finishVictory();
            }
            return;
        }

        // Post-play choice modal opened: clear showcase so the 3-card choice screen is unobstructed.
        if (choiceOpened) {
            this.playHits(hits);
            this.resolveShowcase?.abort();
            this.hand?.endResolving(id);
            this.refresh();
            return;
        }

        // Standard asynchronous card play: keep ui.busy = false so the next card can be played immediately!
        if (presentation && this.resolveShowcase && !this.ui.reduced) {
            this.resolveShowcase.present(presentation, {
                destination: disposed,
                targetWorld: exitTargetWorld,
                quickFade: false,
                reduced: false,
                onArrive:
                    disposed === 'discard'
                        ? () =>
                              discardPile
                                  ?.getComponentInChildren(DeckStackGraphic)
                                  ?.pulse('discard', this.ui.reduced)
                        : undefined,
                onDone: () => {
                    this.hand?.endResolving(id);
                },
            });
        } else {
            this.hand?.endResolving(id);
        }

        const fireVisualHit = () => {
            if (g.run !== run || !this.isValid) return;
            this.playHits(hits);
            if (equipped) this.effect('text', this.hero, say('weaponReady'));
            else if (!isAttack && drew) this.effect('text', this.hero, say('draw'));
        };

        // Only an ordinary play in the same encounter reaches this path. Choices,
        // defeat and rewards above still perform the full screen transition.
        if (this.renderer.activeScreen === battleScreen && !this.ui.overlay && g.battle === b) {
            this.hero?.setArmed(!!b.weapon);
            this.refreshBattle(battleScreen);
            this.gamepad?.invalidate();
            if (this.toastRoot?.active) this.placeToast();
        } else this.refresh();
        if (this.hero) {
            this.pendingPlayImpact = fireVisualHit;
            this.hero.playAction(isAttack ? 'attack' : 'prepare', this.ui.reduced, () => {
                if (this.pendingPlayImpact === fireVisualHit) {
                    this.pendingPlayImpact = null;
                    fireVisualHit();
                }
            });
        } else {
            fireVisualHit();
        }
    }
    private enemyTurn(): void {
        const g = this.game,
            b = g.battle;
        if (this.ui.busy || !b || b.cardChoice || activeEffects(b)?.choice) return;
        const run = g.run;
        const startingTurnEnd = b.pendingEnemy === undefined;
        const executeEnemyPhase = () => {
            if (!this.isValid || g.run !== run || !g.battle) return;
            const battle = g.battle;
            if (battle.calm?.deferred === 'scheduled') {
                this.ui.busy = false;
                this.act({ type: 'end-turn' });
                return;
            }
            const members = battleEnemies(battle),
                slot = battle.pendingEnemy ?? members.findIndex((member) => member.hp > 0);
            const member = members[slot],
                actor = this.renderer.opponents[slot],
                turn = battle.turn;
            const attacking = member.intent === 'attack',
                oldHp = member.hp;
            // One cue belongs to the enemy action, independently of hit count or damage.
            const clash = attacking && actor && !this.ui.reduced ? this.renderer.intentClash(slot) : undefined;
            this.audio.play(attacking ? 'enemy' : 'block');
            let pending = 1;
            let counterKill = false;
            const complete = () => {
                if (--pending || !this.isValid) return;
                if (counterKill && actor) {
                    counterKill = false;
                    pending = 1;
                    actor.playAction('death', this.ui.reduced, undefined, complete);
                    return;
                }
                this.ui.busy = false;
                if (g.battle?.pendingEnemy !== undefined) this.enemyTurn();
                else this.refresh();
            };
            const impact = () => {
                if (run !== g.run || !this.isValid) return;
                const result = this.session.execute({ type: 'enemy-action', slot, turn });
                if (!result.ok) {
                    clash?.reset();
                    return;
                }
                const turnEvents = g.lastCombatEvents;
                if (attacking) {
                    clash?.contact();
                    const hits = this.prepareHits();
                    pending++;
                    this.playHits(hits, complete);
                } else {
                    const prepEv = turnEvents.find(
                        (item) => item.type === 'enemy-prepare-action' && item.enemySlot === slot
                    );
                    const prepText =
                        prepEv && prepEv.type === 'enemy-prepare-action'
                            ? `护甲 +${prepEv.armorGained} · 攻 +${prepEv.attackGained}`
                            : say('prepare');
                    this.effect('text', actor, prepText);
                }
                const counterDamage = oldHp - member.hp;
                counterKill = counterDamage > 0 && member.hp === 0 && g.phase !== 'failure';
                this.message(result.message, isVictory(g));
            };
            clash?.begin();
            if (actor)
                actor.playAction(
                    attacking ? 'attack' : 'prepare',
                    this.ui.reduced,
                    impact,
                    complete,
                    this.hero
                );
            else {
                impact();
                complete();
            }
        };

        this.flushPendingPlayImpact();
        this.resolveShowcase?.flushActiveToExit();
        this.ui.busy = true;
        this.ui.selectedCard = '';
        this.cardTooltip?.hide();
        this.dragAimActive = false;
        this.targetArrow?.hide();
        this.refreshBattle(this.scene.screens.battle);

        if (startingTurnEnd && !this.ui.reduced && b.calm?.deferred !== 'scheduled')
            this.turnBanner?.begin(b.turn);
        if (startingTurnEnd && !this.ui.reduced && this.hand?.hasEndTurnDiscard(g)) {
            this.hand.playEndTurnDiscard(g, this.ui.reduced, executeEnemyPhase);
        } else {
            executeEnemyPhase();
        }
    }
    private effect(
        kind: 'attack' | 'text',
        actor: ActorPresentation | null,
        text: string,
        hit?: VitalHit
    ): void {
        if (kind === 'attack')
            this.renderer.activeScreen
                ?.getChildByName('World')
                ?.getComponent(SceneAtmosphere)
                ?.impact(this.ui.reduced);
        if (!actor || !this.effectsRoot || !this.floatTemplate) return;
        const anchor = actor.impactAnchor ?? actor.node;
        const bounds = this.effectsRoot.getComponent(UITransform)!;
        const position = bounds.convertToNodeSpaceAR(anchor.worldPosition);
        const floating = hit ? this.damageNumbers.acquire(this.floatTemplate) : instantiate(this.floatTemplate);
        const number = floating.getComponentInChildren(Label)!;
        number.string = text;
        if (hit) this.damageNumbers.show(floating, number, hit, position, bounds, this.ui.reduced);
        else floating.setPosition(position);
        this.effectsRoot.addChild(floating);
    }
    private bounds(node: Node): { x: number; y: number; width: number; height: number } {
        const box = node.getComponent(UITransform)!.getBoundingBoxToWorld(),
            root = this.node.getComponent(UITransform)!;
        const low = root.convertToNodeSpaceAR(new Vec3(box.xMin, box.yMin, 0)),
            high = root.convertToNodeSpaceAR(new Vec3(box.xMax, box.yMax, 0));
        return { x: low.x + 720, y: 450 - high.y, width: high.x - low.x, height: high.y - low.y };
    }
    private snapshot(): object {
        const g = this.game;
        const hits = this.node
            .getComponentsInChildren(ButtonAction)
            .filter(
                (a) =>
                    a.node.activeInHierarchy && (!this.defeat || a.actionId.startsWith('defeat-')) &&
                    a.actionId !== 'defeat-print' && (!a.getComponent(MapPointPresentation) || a.enabled)
            )
            .map((a) => ({
                id: a.actionId,
                payload: a.payload,
                caption: a.caption?.string,
                ...this.bounds(a.node),
                enabled: a.enabled && !this.ui.busy,
            }));
        if (g.phase === 'battle' && !g.battle?.cardChoice && !this.compass?.blocked)
            for (const card of this.hand?.entries() ?? [])
                hits.push({
                    id: 'card-' + card.cardId,
                    payload: card.cardId,
                    caption: undefined,
                    ...this.bounds(card.node),
                    enabled: !this.ui.busy && !this.ui.overlay,
                });
        return {
            phase: g.phase,
            ready: true,
            gamepad: this.gamepad?.inspect(),
            reducedMotion: this.ui.reduced,
            scenario: g.scenario.id,
            saveStatus: this.session.saveStatus,
            saveWarning: this.session.saveWarning,
            statusBar: this.hud?.getComponent(StatusBar)?.inspect(),
            sceneMotion: this.renderer.activeScreen
                ?.getChildByName('World')
                ?.getComponent(SceneAtmosphere)
                ?.inspect(),
            busy: this.ui.busy || !!this.compass?.moving,
            overlay: this.ui.overlay,
            campPage: this.ui.campPage,
            profession: g.profession,
            selectedProfession: this.ui.selectedProfession,
            synthesisBlocked: this.session.synthesisBlocked,
            canUndoSynthesis: this.session.canUndoSynthesis,
            inventoryMode: this.ui.deckEdit ? 'deck' : 'inspect',
            inventoryReader: this.ui.bagReader,
            inspectedCard: this.ui.inspectedCard,
            inventoryFilter: this.ui.bagFilter,
            rewardSelection: this.ui.rewardSelection,
            scenarioVersion: g.scenario.version,
            entryTier: g.entryTier,
            decision: activeEffects(g.battle)?.choice?.title,
            suitFace: g.battle?.suit?.face,
            deckActions: !!this.campfire?.blocked,
            relicOffer: this.game.extractionMap?.relicOffer,
            selectedChestRelic: this.ui.selectedChestRelic,
            stamina: g.battle?.stamina,
            maxStamina: g.battle?.maxStamina,
            strength: g.strength,
            selectedCard: this.ui.selectedCard,
            day: g.day,
            supplies: g.supplies,
            health: g.health,
            lowHealth: g.lowHealth,
            baseWeight: g.baseWeight,
            overflowWeight: g.overflowWeight,
            currentNode: g.currentNode,
            route: g.route,
            hand: g.battle?.hand.map((c) => ({
                id: c.id,
                kind: c.kind,
                blocked: g.cardBlocked(c),
            })),
            heroPose: this.hero?.pose,
            heroRenderer: this.hero?.rendererKind,
            heroRig: this.hero?.inspectRig(),
            heroMotion: this.hero?.motion,
            heroArmed: this.hero?.isArmed,
            enemyMotion: this.enemy?.motion,
            enemyRig: this.enemy?.inspectRig(),
            routeMap: this.scene.screens.map.getComponentInChildren(RouteMap)?.inspect(),
            handMotion: this.hand?.inspectMotion(),
            targetArrow: this.targetArrow?.inspect(),
            resolvingCard: this.resolveShowcase?.inspect(),
            lastCombatEvents: g.lastCombatEvents,
            tooltip: this.cardTooltip?.inspect(),
            effects: this.effectsRoot?.children.length ?? 0,
            hits,
        };
    }
}
