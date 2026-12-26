import interfaceStyle from '../../config/presentation/theme.json';
import motion from '../../config/presentation/motion.json';
import { installGameContent } from '../core/content/ContentRegistry';
import { exposeSessionDiagnostics } from './dev/SessionDiagnostics';
import { bindScene, type SceneBindings } from './ui/GameView';
import {
    _decorator,
    Color,
    Component,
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
import { battleEnemies, intentDamage } from '../core/queries/BattleQueries';
import { suitIncomingDamage } from '../core/queries/SuitQueries';
import type { CardKind } from '../core/content/CardCatalog';
import { SaveRepository } from '../infrastructure/SaveRepository';
import { ActorPresentation } from './actors/ActorPresentation';
import { GameAudio } from './audio/GameAudio';
import { NativeGameAudio } from './audio/NativeGameAudio';
import { WebViewport } from './platform/WebViewport';
import { readResolution, saveResolution } from './platform/DisplayResolution';
import { ResolutionPicker } from './ui/ResolutionPicker';
import { HandPresentation } from './cards/HandPresentation';
import { CardHoverTooltip } from './cards/CardHoverTooltip';
import { CardResolveShowcase } from './cards/CardResolveShowcase';
import { CardTargetArrowLayer } from './cards/CardTargetArrowLayer';
import { isTargetedCardEffect } from './cards/CardTargetArrowMath';
import { DeckStackGraphic } from './primitives/DeckStackGraphic';
import { GameRenderer } from './GameRenderer';
import { PlayerControls } from './ui/PlayerControls';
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
import { prepareSuitArt, prepareSuitDividers } from './cards/SuitArt';
import { prepareStartingRelicArt } from './ui/StartingRelicArt';
import { prepareTerrace } from './map/TerraceArt';
import { prepareBattleHud } from './ui/BattleHudArt';
import { ExpeditionBar } from './ui/ExpeditionBar';
import { GateCampLayout } from './ui/GateCampLayout';
import { CampClassSelection } from './ui/CampClassSelection';
import campArt from '../../config/presentation/camp-presentation.json';
import { fitRestSite } from './ui/RestSiteLayout';
import { SupplyBagPanel } from './cards/SupplyBagPanel';
import { RecipePanel } from './ui/RecipePanel';
import { ringImpact } from './effects/TideResonance';
import { prepareExpeditionArt } from './ExpeditionArt';
import { prepareSurfaceLight } from './actors/ShoulderLighting';
import { FOUR_SUIT_SCENARIO, ASHEN_LABYRINTH_SCENARIO } from '../core/content/GameScenario';
import { isSuitScenario } from '../core/content/SuitExpedition';
import { suitCard } from '../core/content/SuitCards';
import { FourSuitSaves } from '../infrastructure/FourSuitSaves';
import { enterEncounterPreview, previewSuitCard, trialContent } from './dev/EncounterPreview';
import { RouteMap } from './map/RouteMap';
import { installLabyrinthInterface, installScreenText } from './ui/LabyrinthInterface';
import { UiActionRouter } from './ui/UiActionRouter';
import { atGateCamp } from '../core/content/GateCamp';
import {
    ACTION_EVENT,
    ActionInputEvent,
    CARD_AIM_EVENT,
    CardAimInputEvent,
    CARD_DROP_EVENT,
    CardDropInputEvent,
    CARD_TOOLTIP_EVENT,
    CardTooltipInputEvent,
} from './ui/UIEvents';
import { initialUiState } from './ui/UiState';
import { phrases } from './InterfaceText';
const say = phrases('GameDirector');
const { ccclass, property } = _decorator;

/** Scene controller. All fixed layout, art, controls and clips live in native assets. */

@ccclass('GameDirector')
export class GameDirector extends Component {
    private readonly ui = initialUiState();
    private renderer!: GameRenderer;
    private waitingForDie = false;
    private campLayout!: GateCampLayout;
    private mapBar?: ExpeditionBar;
    private compass?: SuitConsole;
    private campfire?: CampfireMenu;
    private router!: UiActionRouter;
    private controls?: PlayerControls;
    private cardTooltip?: CardHoverTooltip;
    private targetArrow?: CardTargetArrowLayer;
    private resolveShowcase?: CardResolveShowcase;
    private pendingPlayImpact: (() => void) | null = null;
    private dragAimActive = false;
    private lastPointerUI = new Vec2(720, 450);
    private get hero(): ActorPresentation | null {
        return this.renderer?.hero ?? null;
    }
    private get enemy(): ActorPresentation | null {
        return this.renderer?.enemy ?? null;
    }
    private refresh(restoring = false): void {
        if (this.game.phase === 'failure') {
            this.returnAfterDefeat();
            return;
        }
        const previousScreen = this.renderer.activeScreen;
        this.renderer.render(restoring);
        if (this.renderer.presentingDie) {
            this.waitingForDie = true;
            this.ui.busy = true;
        }
        this.campLayout.render(this.game, !!this.ui.overlay);
        this.campfire?.render(this.game, !!this.ui.overlay);
        this.mapBar?.render(this.game, !!this.ui.overlay);
        this.compass?.render(this.game, this.ui.busy || !!this.ui.overlay);
        if (this.compass?.blocked) {
            this.hand?.setLocked(true);
            this.cardTooltip?.hide();
        }
        const camp = atGateCamp(this.game);
        this.audio.setCampAmbience(camp);
        this.audio.labyrinth.update(this.game, restoring);
        if (camp && !this.ui.overlay && !this.ui.campPage &&
            (previousScreen !== this.scene.screens.rest || this.session.saveWarning))
            this.message(this.session.saveWarning);
        if (previousScreen && previousScreen !== this.renderer.activeScreen) {
            this.cardTooltip?.hide();
            this.dragAimActive = false;
            this.targetArrow?.hide();
            this.pendingPlayImpact = null;
            this.resolveShowcase?.abort();
            for (const effect of this.effectsRoot?.children ?? []) {
                Tween.stopAllByTarget(effect);
                const opacity = effect.getComponent(UIOpacity);
                if (opacity) Tween.stopAllByTarget(opacity);
                effect.active = false;
                effect.destroy();
            }
        }
        this.controls?.refresh(this.game, this.audio.muted);
        this.cardTooltip?.refresh();
        this.syncSelectedTargetArrow();
        this.syncActorMotionPreference();
        this.placeToast();
    }
    private refreshBattle(screen: Node): void {
        this.renderer.renderBattle(screen);
        this.compass?.render(this.game, this.ui.busy || !!this.ui.overlay);
        this.controls?.refresh(this.game, this.audio.muted);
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
    @property({
        type: [Node],
        tooltip: 'GameView 标识的弹窗根节点，顺序任意',
    })
    popupRoots: Node[] = [];
    @property(Prefab) floatTemplate: Prefab | null = null;
    @property(Prefab) attackTemplate: Prefab | null = null;
    @property(Prefab) healTemplate: Prefab | null = null;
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
    private motionQuery: MediaQueryList | null = null;
    private motionChanged = (event: MediaQueryListEvent) => {
        this.ui.reduced = event.matches;
        if (!this.renderer) return;
        this.syncActorMotionPreference();
        // A hit may already advance the rules phase while its animation finishes.
        // Existing completion callbacks own that screen switch.
        if (!this.ui.busy) this.refresh();
    };
    private hand: HandPresentation | null = null;
    onLoad(): void {
        this.audio.listenForActivation();
        this.message(say('loading'));
        void this.initialize().catch((error) => {
            this.message(say('initialization', String(error)));
            this.toastTime = 0;
            console.error('[the end] initialization', error);
        });
    }
    private async initialize(): Promise<void> {
        const query =
            sys.isNative || typeof location === 'undefined' || typeof URLSearchParams === 'undefined'
                ? null
                : new URLSearchParams(location.search);
        const { cards, enemies } = await loadGameContent(query?.get('cards') === 'live');
        if (!this.isValid) return;
        installGameContent(cards, enemies);
        const seed = query?.get('seed') ?? null;
        const classic = query?.get('campaign') === 'classic' || query?.get('cards') === 'live';
        const saving =
            query?.get('save') !== 'off' &&
            (seed === null || query?.get('save') === 'on');
        const mapSynthesis = query?.get('save') === 'off' && query?.get('mapCraft') === '1';
        const workshopTrial = !saving && seed !== null && query?.has('workshop') &&
            query.get('preview') === 'encounter' && query.get('save') === 'off';
        let trial;
        if (query && workshopTrial) {
            if (classic) trial = trialContent(query.getAll('trialCard'));
            else if (query.get('trialCard')) trial = previewSuitCard(query.get('trialCard')!);
        }
        this.session = new GameSession(
            seed === null ? undefined : Number(seed),
            !saving ? undefined : classic ? new SaveRepository(sys.localStorage) : new FourSuitSaves(sys.localStorage),
            classic ? ASHEN_LABYRINTH_SCENARIO : FOUR_SUIT_SCENARIO,
            mapSynthesis,
            trial
        );
        if (!saving && !classic && seed !== null && query?.get('save') === 'off' && query.get('preview') === 'map') {
            this.session.execute({ type: 'start', tier: 'standard' });
        } else if (!saving && seed !== null && query?.get('preview') === 'encounter') {
            const enemy = query.get('enemy');
            if (!classic && enemy && query.get('save') === 'off') {
                const partner = query.get('partner') || undefined;
                this.session.execute({ type: 'start', tier: 'standard' });
                const preview = this.session.execute({ type: 'preview-enemy', enemy, partner });
                if (!preview.ok) this.message(preview.message);
            } else enterEncounterPreview(this.session);
        }
        this.game = this.session.view;
        if (isSuitScenario(this.game.scenario))
            await Promise.all([
                prepareExpeditionArt(), prepareSurfaceLight(), prepareSuitArt(), prepareSuitDividers(),
                prepareStartingRelicArt(), prepareBattleHud(), prepareTerrace(),
            ]);
        if (!this.isValid) return;
        this.motionQuery =
            typeof matchMedia === 'undefined'
                ? null
                : matchMedia('(prefers-reduced-motion: reduce)');
        this.ui.reduced = this.motionQuery?.matches ?? false;
        this.motionQuery?.addEventListener('change', this.motionChanged);
        // Prevent Cocos Web Pacer from dropping 60Hz frames when rAF ticks slightly under 16.67ms,
        // and unlock fluid high-refresh motion on 120Hz/144Hz desktop monitors.
        engine.frameRate = 120;
        const viewport = this.getComponent(WebViewport)!;
        viewport.setResolution(readResolution(sys.localStorage));
        this.scene = bindScene(this.hud, this.screenRoots, this.popupRoots, this.game.scenario);
        const picker = this.scene.popups.settings.getComponentInChildren(ResolutionPicker)!;
        picker.bind(viewport);
        installScreenText(this.scene, this.defeatTransition);
        const lighting = query?.get('campLight') ?? campArt.lighting;
        this.campLayout = new GateCampLayout(this.scene.screens.camp, lighting === 'night');
        if (this.controlIcons) this.controls = new PlayerControls(this.node, this.controlIcons);
        this.cardTooltip = new CardHoverTooltip(this.node);
        this.targetArrow = new CardTargetArrowLayer(this.dragLayer ?? this.node);
        this.resolveShowcase = new CardResolveShowcase(this.dragLayer ?? this.node);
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
            this.audio.labyrinth,
            () => this.audio.muted,
            () => this.session.saveStatus,
            () => ({
                blocked: this.session.synthesisBlocked,
                canUndo: this.session.canUndoSynthesis,
            }),
            () => this.session.saveIndicator
        );
        this.router = new UiActionRouter(this.session, this.ui, {
            act: (command, sound) => this.act(command, sound),
            refresh: () => this.refresh(),
            playCard: (id, target) => this.playCard(id, target),
            enemyTurn: () => this.enemyTurn(),
            message: (text, routine) => this.message(text, routine),
            sound: (name) => this.audio.play(name),
            toggleAudio: () => {
                this.audio.muted = !this.audio.muted;
            },
            setResolution: (id) => {
                if (viewport.resolution === id) return;
                viewport.setResolution(id);
                if (!saveResolution(sys.localStorage, viewport.resolution)) this.message(say('resolutionUnsaved'));
            },
            healEffect: () => this.effect('heal', this.hero, say('healed')),
        });
        if (isSuitScenario(this.game.scenario)) {
            this.mapBar = new ExpeditionBar(this.scene.screens.map);
            this.compass = new SuitConsole(this.scene.screens.battle,
                id => this.resolveSuit(id), () => this.refresh());
            this.campfire = new CampfireMenu(this.scene.screens.rest, command => this.act(command));
        }
        this.node.on(ACTION_EVENT, this.onActionInput, this);
        this.node.on(CARD_DROP_EVENT, this.onDropInput, this);
        this.node.on(CARD_AIM_EVENT, this.onAimInput, this);
        this.node.on(CARD_TOOLTIP_EVENT, this.onTooltipInput, this);
        input.on(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
        if (typeof window !== 'undefined') {
            window.addEventListener('pointermove', this.onDomPointerMove, true);
        }
        this.refresh(this.session.restored);
        this.fitHudToWindow();
        if (this.game.battle?.pendingEnemy !== undefined) this.enemyTurn();
        view.on('canvas-resize', this.fitHudToWindow, this);
        if (!this.scene.screens.camp.active && !this.defeatTransition.active && this.session.saveWarning)
            this.message(this.session.saveWarning);
        this.releaseDiagnostics = exposeSessionDiagnostics(query, this.game, () => this.snapshot());
    }
    onDestroy(): void {
        this.releaseDiagnostics?.();
        this.renderer?.breeze.clear();
        view.off('canvas-resize', this.fitHudToWindow, this);
        this.node.off(ACTION_EVENT, this.onActionInput, this);
        this.node.off(CARD_DROP_EVENT, this.onDropInput, this);
        this.node.off(CARD_AIM_EVENT, this.onAimInput, this);
        this.node.off(CARD_TOOLTIP_EVENT, this.onTooltipInput, this);
        input.off(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
        if (typeof window !== 'undefined') {
            window.removeEventListener('pointermove', this.onDomPointerMove, true);
        }
        this.compass?.dispose();
        this.cardTooltip?.dispose();
        this.targetArrow?.dispose();
        this.pendingPlayImpact = null;
        this.resolveShowcase?.dispose();
        this.motionQuery?.removeEventListener('change', this.motionChanged);
        this.defeatTween?.stop();
        this.audio.dispose();
    }
    private fitHudToWindow(): void {
        const bounds = view.getViewportRect(), design = view.getVisibleSize();
        const scaleX = view.getScaleX(), scaleY = view.getScaleY();
        if (scaleX <= 0 || scaleY <= 0) return;
        const width = design.width + 2 * bounds.x / scaleX;
        const height = design.height + 2 * bounds.y / scaleY;
        if (width <= 0 || height <= 0) return;
        const transition = this.defeatTransition;
        transition.getComponent(UITransform)!.setContentSize(width, height);
        if (transition.active) this.drawDefeatCurtain(transition.getComponent(Graphics)!.fillColor.a);
        const unitsPerPixel = view.getDevicePixelRatio() / scaleX;
        const cover = Math.max(width / 1440, height / 900), content = Math.min(width / 1320, height / 790);
        this.campLayout.fit(width, height, unitsPerPixel);
        this.mapBar?.fit(width, height);
        fitRestSite(this.scene.screens.rest, width, height);
        this.scene.popups['supply-bag'].getComponentInChildren(SupplyBagPanel)!.fitWindow(width, height);
        this.scene.popups.recipes?.getComponentInChildren(RecipePanel)?.fitWindow(width, height);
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
        const frame = battleWindowLayout(width, height);
        this.renderer.fitEncounterWindow(frame);
        this.compass?.fit(frame.width, frame.height);
        const hud = this.scene.hud.getComponent(UITransform)!;
        hud.node.setScale(frame.scale, frame.scale, 1);
        hud.width = frame.width;
        hud.node.setPosition(0, (height - hud.height * frame.scale) / 2);
        this.controls?.fitWindow(width, height);
        this.cardTooltip?.fitWindow(width, height);
        this.placeToast();
        for (const modal of this.popupRoot?.getComponentsInChildren(ModalPanel) ?? [])
            modal.backdrop?.getComponent(UITransform)?.setContentSize(width, height);
        this.scene.popups.entry.getComponentInChildren(EntrySelection)?.fitWindow(width,height);
    }
    private placeToast(): void {
        const hud = this.scene.hud.getComponent(UITransform)!;
        const belowHud = hud.node.position.y - (hud.height / 2 + 29) * hud.node.scale.y;
        const y = this.ui.overlay ? 388 : this.game.phase === 'map' ? -416 :
            this.game.phase === 'battle' ? belowHud : 345;
        this.toastRoot?.setPosition(0, y);
        if (
            (this.ui.overlay === 'map' || (this.game?.phase === 'battle' && !this.ui.overlay)) &&
            this.toastRoot &&
            !this.session?.saveWarning
        )
            this.toastRoot.active = false;
    }
    update(dt: number): void {
        if (!this.renderer) return;
        this.renderer.breeze.update(dt, this.ui.reduced);
        // The hand deals alongside the die. The reveal only gates player input.
        if (this.waitingForDie && (!this.renderer.presentingDie || this.ui.reduced)) {
            this.waitingForDie = false;
            this.ui.busy = false;
            this.refresh();
        }
        const previousPhase = this.game.phase;
        if (!this.ui.busy) this.session.advanceTime(dt);
        if (previousPhase === 'map' && this.game.phase === 'shelter')
            this.message(say('camp'));
        if (this.game.revision !== this.renderer.revision && !this.ui.busy) this.refresh();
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
        else if (routine && this.game?.phase === 'map') text = this.session?.saveWarning ?? '';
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
    private act(command: GameCommand, sound: 'tap' | 'loot' | 'heal' = 'tap'): void {
        const result = this.session.execute(command);
        this.audio.play(result.ok ? sound : 'tap');
        if (result.ok && this.ui.overlay === 'recipes') {
            this.scene.popups.recipes.getComponentInChildren(RecipePanel)
                ?.showCrafted(command.type === 'synthesize' ? command.recipeId : '');
            this.message(this.session.saveWarning);
        } else this.message(result.message, result.ok);
        this.ui.selectedCard = '';
        this.refresh();
    }
    private onActionInput(event: ActionInputEvent): void {
        event.propagationStopped = true;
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
            this.targetArrow?.hide();
            return;
        }
        const origin = new Vec2(anchor.center.x, anchor.yMax - 4);
        const slot = this.renderer.enemyTargetAt(this.lastPointerUI);
        this.hand?.previewTarget(card.cardId, slot >= 0 ? slot : undefined);
        const box = slot >= 0 ? this.renderer.enemyTargetBox(slot) : null;
        this.targetArrow?.show(
            card.cardId,
            origin,
            this.lastPointerUI,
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
    private onCardDrop(event: { id: string; point: Vec2; accept: () => void }): void {
        this.dragAimActive = false;
        this.targetArrow?.hide();
        if (this.ui.busy || this.ui.overlay || this.compass?.blocked) return;
        const card = this.game.battle?.hand.find((c) => c.id === event.id),
            screen = this.scene.screens.battle;
        if (!card) return;
        const attack = this.attackKind(card.kind);
        const slot = attack ? this.renderer.enemyTargetAt(event.point) : undefined;
        const inside = slot !== undefined ? slot >= 0 :
            screen.getChildByName('PlayArea')?.getComponent(UITransform)?.getBoundingBoxToWorld().contains(event.point);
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
    }
    private resolveSuit(id: string): void {
        const b = this.game.battle;
        if (!b?.suit?.choice || this.ui.busy || this.ui.overlay) return;
        const result = this.session.execute({ type: 'resolve-combat-choice', id });
        if (!result.ok) this.message(result.message);
        else {
            this.audio.play('tap');
            this.message(this.session.saveWarning);
            this.showAdditionalHits(-1);
        }
        this.refresh();
    }
    private showAdditionalHits(primary: number): void {
        const damage = new Map<number, number>();
        let lost = 0;
        for (const event of this.game.lastCombatEvents) {
            if (event.type === 'damage-enemy' && event.enemySlot !== primary)
                damage.set(event.enemySlot, (damage.get(event.enemySlot) ?? 0) + event.amount);
            if (event.type === 'enemy-attack') lost += event.hpLoss;
        }
        if (lost) this.effect('attack', this.hero, '−' + lost);
        for (const [slot, amount] of damage) {
            const actor = this.renderer.opponents[slot];
            if (!actor || !amount) continue;
            const alive = this.game.battle && battleEnemies(this.game.battle)[slot]?.hp;
            actor.playAction(alive ? 'hurt' : 'death', this.ui.reduced);
            this.effect('attack', actor, '−' + amount);
        }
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

        const oldHp = victim.hp,
            oldHealth = g.health,
            run = g.run;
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
            this.message(g.battle?.suit?.choice ? '' : result.message);
            this.refresh();
            return;
        }

        const events = g.lastCombatEvents;
        let eventDamage = 0;
        let eventArmorBlocked = 0;
        let eventHeal = 0;
        let drew = false;
        let equipped = false;
        let disposed: 'discard' | 'equipped' | 'exhausted' = 'discard';
        for (const item of events) {
            if (item.type === 'damage-enemy' && item.enemySlot === slot) {
                eventDamage += item.amount;
                eventArmorBlocked += item.armorBlocked ?? 0;
            } else if (item.type === 'heal-player') eventHeal += item.amount;
            else if (item.type === 'draw-cards' && item.drawn > 0) drew = true;
            else if (item.type === 'equip-weapon') equipped = true;
            else if (item.type === 'card-disposed') disposed = item.destination;
        }
        if (b.suit) this.showAdditionalHits(slot);
        const dealt = eventDamage || Math.max(0, oldHp - victim.hp);
        const healed = eventHeal || Math.max(0, g.health - oldHealth);
        const battleEnded = g.phase !== 'battle';
        const choiceOpened = !!(g.battle?.cardChoice || g.battle?.suit?.choice);

        this.message(choiceOpened ? '' : result.message);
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
                if (isAttack || dealt > 0) {
                    pending++;
                    actor.playAction('death', this.ui.reduced, undefined, finishVictory);
                    this.effect('attack', actor, `−${dealt}`);
                }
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

        const killedThisEnemy = victim.hp === 0;
        const fireVisualHit = () => {
            if (g.run !== run || !this.isValid) return;
            if (isAttack || dealt > 0 || eventArmorBlocked > 0) {
                actor.playAction(
                    killedThisEnemy ? 'death' : 'hurt',
                    this.ui.reduced,
                    undefined,
                    killedThisEnemy
                        ? () => {
                              if (this.isValid && actor.node?.isValid && victim.hp === 0) {
                                  actor.node.active = false;
                              }
                          }
                        : undefined
                );
                const hitText =
                    eventArmorBlocked > 0 && dealt === 0
                        ? `护甲抵挡 ${eventArmorBlocked}`
                        : eventArmorBlocked > 0 && dealt > 0
                          ? `破甲 −${dealt}`
                          : `−${dealt}`;
                this.effect(dealt > 0 ? 'attack' : 'text', actor, hitText);
            }
            if (healed > 0) this.effect('heal', this.hero, say('healAmount', healed));
            else if (equipped) this.effect('text', this.hero, say('weaponReady'));
            else if (!isAttack && drew) this.effect('text', this.hero, say('draw'));
        };

        if (killedThisEnemy) {
            fireVisualHit();
            this.refresh();
            if (this.hero) this.hero.playAction(isAttack ? 'attack' : 'prepare', this.ui.reduced);
            return;
        }

        this.refresh();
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
        if (this.ui.busy || !b || b.cardChoice || b.suit?.choice) return;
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
                damage = Math.max(0, (battle.suit?suitIncomingDamage(battle.suit,member):intentDamage(member)) - battle.block),
                oldHp = member.hp;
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
                if (!result.ok) return;
                const turnEvents = g.lastCombatEvents;
                if (attacking) {
                    let hpLoss = 0, hits = 0;
                    for (const event of turnEvents) {
                        if (event.type === 'enemy-attack' && event.enemySlot === slot) {
                            hpLoss += event.hpLoss;
                            hits += event.hits ?? 1;
                        }
                    }
                    if (!hits) hpLoss = damage;
                    if (hpLoss && this.hero) {
                        pending++;
                        this.hero.playAction(
                            g.phase === 'failure' ? 'death' : 'hurt',
                            this.ui.reduced,
                            undefined,
                            complete
                        );
                    }
                    this.effect(
                        hpLoss ? 'attack' : 'text',
                        this.hero,
                        hpLoss ? (hits > 1 ? `−${hpLoss} (${hits}段)` : `−${hpLoss}`) : say('blocked')
                    );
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
                if (counterDamage > 0) this.effect('attack', actor, `−${counterDamage}`);
                this.message(result.message);
            };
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

        if (startingTurnEnd && !this.ui.reduced && this.hand?.hasEndTurnDiscard(g)) {
            this.hand.playEndTurnDiscard(g, this.ui.reduced, executeEnemyPhase);
        } else {
            executeEnemyPhase();
        }
    }
    private effect(
        kind: 'attack' | 'heal' | 'text',
        actor: ActorPresentation | null,
        text: string
    ): void {
        if (kind === 'attack')
            this.renderer.activeScreen
                ?.getChildByName('World')
                ?.getComponent(SceneAtmosphere)
                ?.impact(this.ui.reduced);
        const template =
            kind === 'attack'
                ? this.attackTemplate
                : kind === 'heal'
                  ? this.healTemplate
                  : null;
        if (!actor || !this.effectsRoot || !this.floatTemplate || (kind !== 'text' && !template)) return;
        const anchor = actor.impactAnchor ?? actor.node;
        const position = this.effectsRoot
            .getComponent(UITransform)!
            .convertToNodeSpaceAR(anchor.worldPosition);
        if (kind === 'attack') {
            if (actor !== this.hero) ringImpact(this.effectsRoot, position, this.ui.reduced);
        } else if (template) {
            const effect = instantiate(template);
            effect.setPosition(position);
            this.effectsRoot.addChild(effect);
        }
        const floating = instantiate(this.floatTemplate);
        floating.getComponentInChildren(Label)!.string = text;
        floating.setPosition(position);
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
                    a.node.activeInHierarchy && (!a.getComponent(MapPointPresentation) || a.enabled)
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
            reducedMotion: this.ui.reduced,
            scenario: g.scenario.id,
            saveStatus: this.session.saveStatus,
            saveWarning: this.session.saveWarning,
            statusBar: this.hud?.getComponent(StatusBar)?.inspect(),
            sceneMotion: this.renderer.activeScreen
                ?.getChildByName('World')
                ?.getComponent(SceneAtmosphere)
                ?.inspect(),
            busy: this.ui.busy,
            overlay: this.ui.overlay,
            campPage: this.ui.campPage,
            synthesisBlocked: this.session.synthesisBlocked,
            canUndoSynthesis: this.session.canUndoSynthesis,
            inventoryMode: this.ui.deckEdit ? 'deck' : 'inspect',
            inventoryReader: this.ui.bagReader,
            inspectedCard: this.ui.inspectedCard,
            inventoryFilter: this.ui.bagFilter,
            rewardSelection: this.ui.rewardSelection,
            scenarioVersion: g.scenario.version,
            entryTier: g.entryTier,
            decision: g.battle?.suit?.choice?.title,
            suitFace: g.battle?.suit?.face,
            deckActions: !!this.campfire?.blocked,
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
