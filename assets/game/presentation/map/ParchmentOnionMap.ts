import { hex, clamp, makeNode, makeSprite, makeLabel } from './MapGraphics';
import { TerrainFilter, terraceFrame } from './TerraceArt';
import { RELIC_CHEST } from '../../core/content/ExpeditionRelics';
import { drawSupplyHint, paintTerrace, TerraceMist } from './TerraceBoard';
import { terraceControls, terraceLegend } from './TerraceControls';
import { inkColor, pigment } from '../Palette';
import motion from '../../../config/presentation/motion.json';
import { MAP_ART, type MapArtKey } from '../IllustrationCatalog';
import {
    _decorator,
    BlockInputEvents,
    Button,
    Component,
    EventMouse,
    EventTouch,
    Graphics,
    Label,
    Mask,
    Node,
    resources,
    Sprite,
    SpriteFrame,
    Texture2D,
    UITransform,
    Vec3,
    view,
} from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { ButtonAction } from '../ui/ButtonAction';
import { PORTRAIT_ZOOM, portraitExits, portraitFocus, type PortraitMapLayout } from './PortraitMapLayout';
import { PortraitParchment } from './PortraitParchment';
import {
    buildParchmentMapView,
    type ParchmentEdgeView,
    type ParchmentMapViewModel,
    type ParchmentNodeView,
} from './ExtractionMapViewModel';
import { phrases } from '../InterfaceText';
const say = phrases('ParchmentOnionMap');

const { ccclass } = _decorator;

const DEFAULT_ZOOM = motion.camera.zoom;
const FALLBACK_MIN_ZOOM = 0.58;
const MAX_ZOOM = motion.camera.zoomMax;
const LINEAR_WHEEL_STEP = motion.camera.wheelStep;
const LINEAR_BUTTON_STEP = motion.camera.buttonStep;
const LINEAR_ZOOM_SPEED = motion.camera.zoomSpeed;
const LINEAR_PAN_SPEED = motion.camera.panSpeed;
const DRAG_THRESHOLD_PX = motion.camera.dragThreshold;

type OnionMapSprites = Record<MapArtKey, SpriteFrame | null>;

function hashUnit(seed: string): number {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    return ((h >>> 0) % 1000) / 1000;
}

@ccclass('ParchmentOnionMap')
export class ParchmentOnionMap extends Component {
    private terrain?: Node;
    private readonly terraceMist = new TerraceMist();
    private readonly terrainFilter = new TerrainFilter();
    private outerFill: Graphics | null = null;
    private stageRoot: Node | null = null;
    private bgSprite: Sprite | null = null;
    private portraitPaper?: PortraitParchment;
    private legendOpen = false;
    private fallbackScrollGfx: Graphics | null = null;
    private scrollViewport: Node | null = null;
    private mapCanvas: Node | null = null;
    private pathsGfx: Graphics | null = null;
    private fogSpritesLayer: Node | null = null;
    private underlayGlowGfx: Graphics | null = null;
    private medallionsLayer: Node | null = null;
    private gatesLayer: Node | null = null;
    private overlayGfx: Graphics | null = null;
    private labelsLayer: Node | null = null;
    private interactiveLayer: Node | null = null;
    private readonly scaledHits: Array<{ box: UITransform; size: number; limit: number }> = [];
    private zoomBarRoot: Node | null = null;
    private zoomReadoutLabel: Label | null = null;
    private legendRoot: Node | null = null;
    private exitRoot: Node | null = null;
    private popupRoot: Node | null = null;

    private model: ParchmentMapViewModel | null = null;
    private spritesRequested = false;
    private artDirty = false;
    private paintCount = 0;
    private lastMapSeed = -1;
    private lastMapStage = -1;
    private lastCurrentNodeId = '';

    get terraceSize(){
        const m=this.model;
        return m?.zones ? {width:m.designWidth,height:m.designHeight} : undefined;
    }

    get portraitLayout(): PortraitMapLayout | undefined {
        return this.model?.portrait;
    }

    // Linear zoom & pan camera state (local to scrollViewport). Starts at 100% local view focused on player.
    private zoom = DEFAULT_ZOOM;
    private targetZoom = DEFAULT_ZOOM;
    private panX = 0;
    private panY = 0;
    private targetPanX = 0;
    private targetPanY = 0;

    // Drag-to-pan pointer tracking with click suppression threshold.
    private dragPointerId: number | null = null;
    private dragStartLocal = new Vec3();
    private dragStartPanX = 0;
    private dragStartPanY = 0;
    private dragging = false;
    private suppressNextClick = false;

    private readonly sprites: OnionMapSprites = {
        scrollBg: null,
        fogCloud: null,
        fogWisp: null,
        riftCrystal: null,
        moteGlow: null,
        boss: null,
        hero: null,
        gate: null,
        monster: null,
        elite: null,
        chest: null,
        campfire: null,
        unknown: null,
        start: null,
    };

    onEnable(): void {
        this.resetDragState();
    }

    onDisable(): void {
        this.resetDragState();
        this.legendOpen = false;
    }

    onDestroy(): void {
        this.resetDragState();
        this.terraceMist.destroy();
        this.terrainFilter.destroy();
        this.portraitPaper?.destroy();
    }

    private resetDragState(): void {
        this.dragPointerId = null;
        this.dragging = false;
        this.suppressNextClick = false;
    }

    private ensureLayers(): void {
        if (this.stageRoot) return;
        const fillNode = makeNode(this.node, 'OnionOuterFill');
        this.outerFill = fillNode.addComponent(Graphics);

        this.stageRoot = makeNode(this.node, 'OnionStage', 1440, 900);
        const fallback = makeNode(this.stageRoot, 'OnionFallbackScroll');
        this.fallbackScrollGfx = fallback.addComponent(Graphics);
        this.bgSprite = makeSprite(this.stageRoot, 'OnionScrollBg', null, 1440, 900);

        // Terrain, route markings and target nodes share the same camera; controls stay fixed.
        this.scrollViewport = makeNode(this.stageRoot, 'OnionScrollViewport', 976, 756);
        const mask = this.scrollViewport.addComponent(Mask);
        mask.type = Mask.Type.GRAPHICS_RECT;
        // Register both capture (fires before child Buttons) and bubble (fires when target is scrollViewport itself).
        this.scrollViewport.on(Node.EventType.MOUSE_WHEEL, this.onMouseWheelCapture, this, true);
        this.scrollViewport.on(Node.EventType.MOUSE_WHEEL, this.onMouseWheelTarget, this, false);
        this.scrollViewport.on(Node.EventType.TOUCH_START, this.onViewportTouchStartCapture, this, true);
        this.scrollViewport.on(Node.EventType.TOUCH_START, this.onViewportTouchStartTarget, this, false);
        this.scrollViewport.on(Node.EventType.TOUCH_MOVE, this.onViewportTouchMoveCapture, this, true);
        this.scrollViewport.on(Node.EventType.TOUCH_MOVE, this.onViewportTouchMoveTarget, this, false);
        this.scrollViewport.on(Node.EventType.TOUCH_END, this.onViewportTouchEndCapture, this, true);
        this.scrollViewport.on(Node.EventType.TOUCH_END, this.onViewportTouchEndTarget, this, false);
        this.scrollViewport.on(Node.EventType.TOUCH_CANCEL, this.onViewportTouchEndCapture, this, true);
        this.scrollViewport.on(Node.EventType.TOUCH_CANCEL, this.onViewportTouchEndTarget, this, false);

        this.mapCanvas = makeNode(this.scrollViewport, 'OnionMapCanvas', 976, 756);
        const paths = makeNode(this.mapCanvas, 'OnionPathsGfx');
        this.pathsGfx = paths.addComponent(Graphics);
        this.fogSpritesLayer = makeNode(this.mapCanvas, 'OnionFogSprites');
        const underlay = makeNode(this.mapCanvas, 'OnionUnderlayGlowGfx');
        this.underlayGlowGfx = underlay.addComponent(Graphics);
        this.medallionsLayer = makeNode(this.mapCanvas, 'OnionMedallionsLayer');
        this.gatesLayer = makeNode(this.mapCanvas, 'OnionGatesLayer');
        const ov = makeNode(this.mapCanvas, 'OnionOverlayGfx');
        this.overlayGfx = ov.addComponent(Graphics);
        this.labelsLayer = makeNode(this.mapCanvas, 'OnionLabels');
        this.interactiveLayer = makeNode(this.mapCanvas, 'OnionInteractive');

        this.zoomBarRoot = makeNode(this.stageRoot, 'OnionZoomControls');
        this.legendRoot = makeNode(this.stageRoot, 'OnionLegend');
        this.exitRoot = makeNode(this.stageRoot, 'OnionExitBar');
        this.popupRoot = makeNode(this.stageRoot, 'OnionGatePopup');

        this.terrain = makeNode(this.mapCanvas, 'TerraceSurface');
        this.terrain.setSiblingIndex(0);
    }

    private loadSprites(): void {
        if (this.spritesRequested) return;
        this.spritesRequested = true;
        const apply = (key: keyof OnionMapSprites, frame: SpriteFrame) => {
            if (!this.isValid) return;
            this.sprites[key] = frame;
            // Several native asset callbacks can complete in one frame. Rebuild only the art layers once.
            this.artDirty = true;
        };
        for (const [key, basePath] of MAP_ART) {
            resources.load(`${basePath}/spriteFrame`, SpriteFrame, (err, frame) => {
                if (!err && frame) {
                    apply(key, frame);
                    return;
                }
                resources.load(`${basePath}/texture`, Texture2D, (texErr, tex) => {
                    if (texErr || !tex) return;
                    const sf = new SpriteFrame();
                    sf.texture = tex;
                    apply(key, sf);
                });
            });
        }
    }

    private clearChildren(container: Node | null): void {
        if (!container) return;
        for (const child of container.children.slice()) child.destroy();
    }

    private makeActionClickable(
        parent: Node,
        name: string,
        width: number,
        height: number,
        actionId: string
    ): { node: Node; action: ButtonAction } {
        const node = makeNode(parent, name, width, height);
        node.addComponent(Button);
        const action = node.addComponent(ButtonAction);
        action.actionId = actionId;
        action.disabledOpacity = 255;
        action.setEnabled(!!actionId);
        node.on(Button.EventType.CLICK, () => {
            if (this.suppressNextClick) {
                this.suppressNextClick = false;
                return;
            }
            action.activate();
        });
        return { node, action };
    }

    private minZoom(): number {
        return this.model?.overviewZoom ?? FALLBACK_MIN_ZOOM;
    }

    private maxPanBounds(z: number): { maxX: number; maxY: number } {
        if (!this.model) return { maxX: 0, maxY: 0 };
        return {
            maxX: Math.max(0, this.model.worldHalfWidth * z - this.model.scrollWidth * 0.5),
            maxY: Math.max(0, this.model.worldHalfHeight * z - this.model.scrollHeight * 0.5),
        };
    }

    private clampPan(px: number, py: number, z: number): { x: number; y: number } {
        const { maxX, maxY } = this.maxPanBounds(z);
        return {
            x: clamp(px, -maxX, maxX),
            y: clamp(py, -maxY, maxY),
        };
    }

    private focusOnCurrentNode(immediate: boolean, zoomTarget = DEFAULT_ZOOM, pullTowardBoss = motion.camera.bossBias): void {
        if (!this.model) return;
        const z = clamp(Number(zoomTarget.toFixed(4)), this.minZoom(), MAX_ZOOM);
        const curCanvasX = this.toCanvasX(this.model.currentNodeX);
        const curCanvasY = this.toCanvasY(this.model.currentNodeY);
        const focusX = curCanvasX * (1 - pullTowardBoss);
        const focusY = curCanvasY * (1 - pullTowardBoss);
        const m = this.model;
        const clamped = this.clampPan(-focusX * z, -focusY * z, z);
        if (m.portrait) {
            const visible = portraitExits(
                { x: m.currentNodeX, y: m.currentNodeY },
                [...m.nodes.filter(n => n.reachable), ...m.gates.filter(g => g.adjacent)],
                m.portrait, z
            );
            clamped.x = portraitFocus(curCanvasX, visible.map(n => this.toCanvasX(n.x)), m.scrollWidth, m.worldHalfWidth, z);
            clamped.y = portraitFocus(curCanvasY, visible.map(n => this.toCanvasY(n.y)), m.scrollHeight, m.worldHalfHeight, z);
        }
        this.targetZoom = z;
        this.targetPanX = clamped.x;
        this.targetPanY = clamped.y;
        if (immediate) {
            this.zoom = z;
            this.panX = clamped.x;
            this.panY = clamped.y;
            this.applyCanvasTransform();
        }
    }

    private ensureCurrentNodeComfortableInView(): void {
        if (!this.model) return;
        if (this.model.portrait) {
            this.focusOnCurrentNode(false, this.targetZoom);
            return;
        }
        const curCanvasX = this.toCanvasX(this.model.currentNodeX);
        const curCanvasY = this.toCanvasY(this.model.currentNodeY);
        const screenX = this.targetPanX + curCanvasX * this.targetZoom;
        const screenY = this.targetPanY + curCanvasY * this.targetZoom;
        const safeHalfW = this.model.scrollWidth * 0.32;
        const safeHalfH = this.model.scrollHeight * 0.30;
        if (Math.abs(screenX) <= safeHalfW && Math.abs(screenY) <= safeHalfH) return;
        const clamped = this.clampPan(
            -curCanvasX * this.targetZoom * 0.84,
            -curCanvasY * this.targetZoom * 0.84,
            this.targetZoom
        );
        this.targetPanX = clamped.x;
        this.targetPanY = clamped.y;
    }

    private showOverview(immediate = false): void {
        const z = this.minZoom();
        this.targetZoom = z;
        this.targetPanX = 0;
        this.targetPanY = 0;
        if (immediate) {
            this.zoom = z;
            this.panX = 0;
            this.panY = 0;
            this.applyCanvasTransform();
        }
    }

    private applyLinearZoomStep(deltaZoom: number, anchorLocalX = 0, anchorLocalY = 0): void {
        if (!this.model) return;
        const oldTarget = this.targetZoom;
        const nextTarget = clamp(
            Number((oldTarget + deltaZoom).toFixed(4)),
            this.minZoom(),
            MAX_ZOOM
        );
        if (Math.abs(nextTarget - oldTarget) < 1e-4) return;
        const canvasX = (anchorLocalX - this.targetPanX) / oldTarget;
        const canvasY = (anchorLocalY - this.targetPanY) / oldTarget;
        const rawPanX = anchorLocalX - canvasX * nextTarget;
        const rawPanY = anchorLocalY - canvasY * nextTarget;
        const clamped = this.clampPan(rawPanX, rawPanY, nextTarget);
        this.targetZoom = nextTarget;
        this.targetPanX = clamped.x;
        this.targetPanY = clamped.y;
    }

    private applyCanvasTransform(): void {
        if (!this.mapCanvas) return;
        this.mapCanvas.setScale(this.zoom, this.zoom, 1);
        this.mapCanvas.setPosition(this.panX, this.panY, 0);
        if (this.model?.zones) {
            const scale = this.zoom * this.model.fitScale * 2;
            this.terrainFilter.resize(
                this.model.worldHalfWidth * scale * view.getScaleX(),
                this.model.worldHalfHeight * scale * view.getScaleY()
            );
        }
        for (const { box, size, limit } of this.scaledHits) {
            const span = Math.min(limit, Math.max(size, 68 / this.zoom));
            if (box.width !== span) box.setContentSize(span, span);
        }
        if (this.zoomReadoutLabel) {
            this.zoomReadoutLabel.string = `${Math.round(this.zoom * 100)}%`;
        }
        if (this.model?.previewPopup) {
            this.positionGatePopup(this.model);
        }
    }

    update(dt: number): void {
        if (!this.node.activeInHierarchy || !this.mapCanvas) return;
        if (this.artDirty && this.model) this.paintArt(this.model);
        if (this.model?.zones) this.terrainFilter.update(dt);
        const dz = this.targetZoom - this.zoom;
        const dpx = this.targetPanX - this.panX;
        const dpy = this.targetPanY - this.panY;
        if (Math.abs(dz) < 1e-4 && Math.abs(dpx) < 0.05 && Math.abs(dpy) < 0.05) {
            if (this.zoom !== this.targetZoom || this.panX !== this.targetPanX || this.panY !== this.targetPanY) {
                this.zoom = this.targetZoom;
                this.panX = this.targetPanX;
                this.panY = this.targetPanY;
                this.applyCanvasTransform();
            }
            return;
        }
        // Strictly linear camera stepping (constant zoom units/sec, zero exponential easing drift).
        if (Math.abs(dz) >= 1e-4) {
            const maxStep = Math.max(0.001, LINEAR_ZOOM_SPEED * Math.min(dt, 0.05));
            const step = Math.min(Math.abs(dz), maxStep);
            const frac = step / Math.abs(dz);
            this.zoom += Math.sign(dz) * step;
            this.panX += dpx * frac;
            this.panY += dpy * frac;
        } else {
            const panDist = Math.hypot(dpx, dpy);
            const panStep = Math.min(panDist, LINEAR_PAN_SPEED * Math.min(dt, 0.05));
            const frac = panDist > 0 ? panStep / panDist : 1;
            this.panX += dpx * frac;
            this.panY += dpy * frac;
        }
        this.applyCanvasTransform();
    }

    private onMouseWheelCapture(event: EventMouse): void {
        if (event.target !== this.scrollViewport) this.onMouseWheel(event);
    }

    private onMouseWheelTarget(event: EventMouse): void {
        if (event.target === this.scrollViewport) this.onMouseWheel(event);
    }

    private onMouseWheel(event: EventMouse): void {
        if (!this.node.activeInHierarchy || !this.model || !this.scrollViewport) return;
        const scrollY = event.getScrollY();
        if (!scrollY) return;
        const uiLoc = event.getUILocation();
        const transform = this.scrollViewport.getComponent(UITransform);
        if (!transform) return;
        const local = transform.convertToNodeSpaceAR(new Vec3(uiLoc.x, uiLoc.y, 0));
        if (
            Math.abs(local.x) > this.model.scrollWidth * 0.5 ||
            Math.abs(local.y) > this.model.scrollHeight * 0.5
        ) {
            return;
        }
        event.propagationStopped = true;
        const dir = scrollY > 0 ? 1 : -1;
        this.applyLinearZoomStep(dir * LINEAR_WHEEL_STEP, local.x, local.y);
    }

    private viewportLocalFromTouch(event: EventTouch): Vec3 | null {
        const transform = this.scrollViewport?.getComponent(UITransform);
        if (!transform) return null;
        const uiLoc = event.getUILocation();
        return transform.convertToNodeSpaceAR(new Vec3(uiLoc.x, uiLoc.y, 0));
    }

    private onViewportTouchStartCapture(event: EventTouch): void {
        if (event.target !== this.scrollViewport) this.onViewportTouchStart(event);
    }

    private onViewportTouchStartTarget(event: EventTouch): void {
        if (event.target === this.scrollViewport) this.onViewportTouchStart(event);
    }

    private onViewportTouchStart(event: EventTouch): void {
        if (!this.model) {
            this.dragPointerId = null;
            this.dragging = false;
            return;
        }
        const { maxX, maxY } = this.maxPanBounds(this.zoom);
        if (maxX <= 2 && maxY <= 2) {
            this.dragPointerId = null;
            this.dragging = false;
            return;
        }
        const local = this.viewportLocalFromTouch(event);
        if (!local) return;
        this.dragPointerId = event.getID();
        this.dragStartLocal.set(local);
        this.dragStartPanX = this.panX;
        this.dragStartPanY = this.panY;
        this.dragging = false;
        this.suppressNextClick = false;
    }

    private onViewportTouchMoveCapture(event: EventTouch): void {
        if (event.target !== this.scrollViewport) this.onViewportTouchMove(event);
    }

    private onViewportTouchMoveTarget(event: EventTouch): void {
        if (event.target === this.scrollViewport) this.onViewportTouchMove(event);
    }

    private onViewportTouchMove(event: EventTouch): void {
        if (this.dragPointerId === null || event.getID() !== this.dragPointerId) return;
        const local = this.viewportLocalFromTouch(event);
        if (!local) return;
        const dx = local.x - this.dragStartLocal.x;
        const dy = local.y - this.dragStartLocal.y;
        if (!this.dragging && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
            this.dragging = true;
            this.suppressNextClick = true;
        }
        if (this.dragging) {
            const clamped = this.clampPan(
                this.dragStartPanX + dx,
                this.dragStartPanY + dy,
                this.zoom
            );
            this.panX = clamped.x;
            this.panY = clamped.y;
            this.targetPanX = clamped.x;
            this.targetPanY = clamped.y;
            this.applyCanvasTransform();
        }
    }

    private onViewportTouchEndCapture(event: EventTouch): void {
        if (event.target !== this.scrollViewport) this.onViewportTouchEnd(event);
    }

    private onViewportTouchEndTarget(event: EventTouch): void {
        if (event.target === this.scrollViewport) this.onViewportTouchEnd(event);
    }

    private onViewportTouchEnd(event: EventTouch): void {
        if (this.dragPointerId === null || event.getID() !== this.dragPointerId) return;
        const wasDragging = this.dragging;
        this.dragPointerId = null;
        this.dragging = false;
        if (wasDragging) {
            this.suppressNextClick = true;
            this.scheduleOnce(() => {
                this.suppressNextClick = false;
            }, 0);
        }
    }

    /** Direct imperative camera control used by zoom HUD buttons and QA automation. */
    setLinearZoom(nextZoom: number, immediate = false): void {
        const clamped = clamp(Number(nextZoom.toFixed(4)), this.minZoom(), MAX_ZOOM);
        const clampedPan = this.clampPan(this.targetPanX, this.targetPanY, clamped);
        this.targetZoom = clamped;
        this.targetPanX = clampedPan.x;
        this.targetPanY = clampedPan.y;
        if (immediate) {
            this.zoom = clamped;
            this.panX = clampedPan.x;
            this.panY = clampedPan.y;
            this.applyCanvasTransform();
        }
    }

    refresh(game: GameReadModel, readonly = false, selectedGateEdgeId = ''): void {
        this.ensureLayers();

        const rect = view.getViewportRect();
        const design = view.getVisibleSize();
        const width = design.width + (2 * rect.x) / view.getScaleX();
        const height = design.height + (2 * rect.y) / view.getScaleY();
        const vw = width > 0 ? width : 1440;
        const vh = height > 0 ? height : 900;

        const previous = this.model;
        const model = buildParchmentMapView(game, selectedGateEdgeId, vw, vh, readonly);
        this.model = model;
        if (!model) {
            this.node.active = false;
            return;
        }
        this.node.active = true;

        const extSeed = game.extractionMap?.map.seed ?? -1;
        const extStage = game.extractionMap?.stage ?? -1;
        const switched = !!previous?.zones !== !!model.zones;
        const resized = (model.portrait || model.zones) && previous && (previous.scrollWidth !== model.scrollWidth ||
            previous.scrollHeight !== model.scrollHeight);
        if (extSeed !== this.lastMapSeed || extStage !== this.lastMapStage || switched) {
            this.lastMapSeed = extSeed;
            this.lastMapStage = extStage;
            this.lastCurrentNodeId = model.currentNodeId;
            this.legendOpen = false;
            this.resetDragState();
            this.focusOnCurrentNode(true, DEFAULT_ZOOM, motion.camera.bossBias);
        } else if (model.currentNodeId !== this.lastCurrentNodeId || resized) {
            this.lastCurrentNodeId = model.currentNodeId;
            this.legendOpen = false;
            if (resized && this.targetZoom <= previous.overviewZoom + .001) this.showOverview(true);
            else if(resized) this.focusOnCurrentNode(true,this.targetZoom);
            else this.ensureCurrentNodeComfortableInView();
        }
        if (model.previewPopup) this.legendOpen = false;

        const fill = this.outerFill!;
        fill.clear();
        fill.fillColor = hex(pigment.ParchmentOnionMap.refreshFillFillColor);
        fill.rect(-vw / 2, -vh / 2, vw, vh);
        fill.fill();

        this.stageRoot!.setScale(new Vec3(model.fitScale, model.fitScale, 1));
        this.scrollViewport!.setPosition(model.scrollX, model.scrollY, 0);
        this.scrollViewport!
            .getComponent(UITransform)!
            .setContentSize(model.scrollWidth, model.scrollHeight);
        this.mapCanvas!
            .getComponent(UITransform)!
            .setContentSize(model.scrollWidth, model.scrollHeight);

        this.paintArt(model);
        this.buildInteractiveElements(model);
        this.drawZoomControls(model);
        this.drawExitBar(model);
        this.drawGatePopup(model);
        this.applyCanvasTransform();
    }

    private paintArt(model: ParchmentMapViewModel): void {
        this.artDirty = false;
        this.paintCount++;
        this.terrain!.active = !!model.zones;
        this.terrainFilter.forest.detach();
        this.clearChildren(this.terrain!);
        if (model.zones) {
            const backdrop = this.bgSprite!;
            backdrop.node.active = model.overviewZoom * model.worldHalfHeight * 2 < model.scrollHeight - .1;
            if (backdrop.node.active) {
                // Continue the same landscape behind the fitted overview. This
                // layer is dimmed and inert. Only the camera has routes and hits.
                backdrop.spriteFrame = terraceFrame('painting');
                backdrop.color = hex('#162337');
                backdrop.node.setPosition(0, 0);
                const h = model.designHeight + 2;
                backdrop.node.getComponent(UITransform)!.setContentSize(h * 16 / 9, h);
            }
            if(this.portraitPaper)this.portraitPaper.root.active=false;
            this.fallbackScrollGfx!.clear();
            this.pathsGfx!.clear();
            this.underlayGlowGfx!.clear();
            this.overlayGfx!.clear();
            for(const layer of [this.fogSpritesLayer,this.medallionsLayer,this.gatesLayer,this.labelsLayer]) this.clearChildren(layer);
            paintTerrace(this.terrain!,model,this.terraceMist,this.terrainFilter);
        } else {
            this.loadSprites();
            this.drawScrollSurface(model);
            this.drawBoard(model);
        }
        this.drawLegend(model);
    }

    inspect(): object | null {
        if (!this.model) return null;
        return {
            mode: this.model.zones ? 'star-terrace' : 'extraction-tree60-handpainted',
            ...(this.model.zones ? {zones:this.model.zones.map(({id,danger})=>({id,danger})), legendOpen:this.legendOpen} : {}),
            ...(this.model.portrait ? { portrait: this.model.portrait, legendOpen: this.legendOpen } : {}),
            paintCount: this.paintCount,
            loadedArt: this.model.zones ? 3 : MAP_ART.filter(([key]) => !!this.sprites[key]).length,
            bossDegree: this.model.bossDegree,
            battlesCompleted: this.model.battlesCompleted,
            bossDefeated: this.model.bossDefeated,
            zoom: Number(this.zoom.toFixed(3)),
            targetZoom: Number(this.targetZoom.toFixed(3)),
            cameraMoving: this.zoom !== this.targetZoom || this.panX !== this.targetPanX || this.panY !== this.targetPanY,
            overviewZoom: this.model.overviewZoom,
            pan: { x: Number(this.panX.toFixed(1)), y: Number(this.panY.toFixed(1)) },
            nodes: this.model.nodes,
            edges: this.model.edges,
            gates: this.model.gates,
            fogClouds: this.model.fogClouds.map((cloud) => ({
                sectorId: cloud.sectorId,
                danger: cloud.danger,
                moteCount: cloud.motes.length,
                riftCount: cloud.rifts.length,
            })),
            previewPopup: this.model.previewPopup,
            canChallengeBoss: this.model.canChallengeBoss,
            canExtract: this.model.canExtract,
            canDescend: this.model.canDescend,
        };
    }

    private toCanvasX(stageX: number): number {
        return stageX - (this.model?.scrollX ?? 0);
    }

    private toCanvasY(stageY: number): number {
        return stageY - (this.model?.scrollY ?? 0);
    }

    private drawScrollSurface(m: ParchmentMapViewModel): void {
        const bg = this.bgSprite!;
        const fallback = this.fallbackScrollGfx!;
        fallback.clear();
        if (this.portraitPaper) this.portraitPaper.root.active = !!m.portrait;
        if (this.sprites.scrollBg) {
            if (m.portrait) {
                bg.node.active = false;
                this.portraitPaper ??= new PortraitParchment(bg.node, this.sprites.scrollBg);
                this.portraitPaper.fit(m.portrait);
                return;
            }
            bg.node.active = true;
            if (bg.spriteFrame !== this.sprites.scrollBg) bg.spriteFrame = this.sprites.scrollBg;
            return;
        }
        bg.node.active = false;
        fallback.fillColor = hex(pigment.ParchmentOnionMap.drawScrollSurfaceFallbackFillColor);
        fallback.roundRect(
            m.scrollX - m.scrollWidth / 2,
            m.scrollY - m.scrollHeight / 2,
            m.scrollWidth,
            m.scrollHeight,
            8
        );
        fallback.fill();
        if (m.portrait) return;
        fallback.fillColor = hex(pigment.ParchmentOnionMap.drawScrollSurfaceFallbackFillColor2);
        fallback.roundRect(
            m.legendX - m.legendWidth / 2,
            m.legendY - m.legendHeight / 2,
            m.legendWidth,
            m.legendHeight,
            6
        );
        fallback.fill();
    }

    private drawDashedTrail(g: Graphics, edge: ParchmentEdgeView): void {
        const x1 = this.toCanvasX(edge.x1);
        const y1 = this.toCanvasY(edge.y1);
        const x2 = this.toCanvasX(edge.x2);
        const y2 = this.toCanvasY(edge.y2);
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len <= edge.fromMargin + edge.toMargin + 4) return;
        const ux = dx / len;
        const uy = dy / len;
        const startDist = edge.fromMargin;
        const endDist = len - edge.toMargin;

        const isHigh = edge.danger === 'high';
        const isExplored = edge.state === 'explored';
        const dashLen = 8.2;
        const gapLen = 6.4;

        if (isExplored) {
            g.strokeColor = hex(isHigh ? pigment.ParchmentOnionMap.drawDashedTrailGStrokeColor : pigment.ParchmentOnionMap.drawDashedTrailGStrokeColor2, 76);
            g.lineWidth = 6.8;
            g.moveTo(x1 + ux * startDist, y1 + uy * startDist);
            g.lineTo(x1 + ux * endDist, y1 + uy * endDist);
            g.stroke();
        }

        g.strokeColor = hex(
            isHigh ? pigment.ParchmentOnionMap.drawDashedTrailGStrokeColor3 : pigment.ParchmentOnionMap.drawDashedTrailGStrokeColor4,
            isExplored ? 242 : 212
        );
        g.lineWidth = isExplored ? 3.2 : 2.7;
        for (let d = startDist; d < endDist; d += dashLen + gapLen) {
            const d2 = Math.min(endDist, d + dashLen);
            g.moveTo(x1 + ux * d, y1 + uy * d);
            g.lineTo(x1 + ux * d2, y1 + uy * d2);
            g.stroke();
        }
    }

    private drawRadialGlow(
        g: Graphics,
        cx: number,
        cy: number,
        maxRadius: number,
        colorHex: string,
        maxAlpha: number
    ): void {
        const steps = 4;
        for (let i = steps; i >= 1; i--) {
            const t = i / steps;
            const r = maxRadius * t;
            const alpha = Math.round(maxAlpha * (1 - t * 0.65) * 0.52);
            g.fillColor = hex(colorHex, alpha);
            g.circle(cx, cy, r);
            g.fill();
        }
    }

    private drawHandBrushedRing(g: Graphics, cx: number, cy: number, radius: number, seed: string): void {
        const segs = 28;
        const phase = hashUnit(seed) * Math.PI * 2;
        g.strokeColor = hex(pigment.ParchmentOnionMap.drawHandBrushedRingGStrokeColor, 220);
        g.lineWidth = 2.4;
        for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI * 2;
            const wobble = 1 + Math.sin(a * 3 + phase) * 0.032 + Math.cos(a * 5 - phase) * 0.018;
            const px = cx + Math.cos(a) * radius * wobble;
            const py = cy + Math.sin(a) * radius * wobble;
            if (i === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
        }
        g.stroke();
    }

    private drawBoard(m: ParchmentMapViewModel): void {
        const g = this.pathsGfx!;
        const glow = this.underlayGlowGfx!;
        const ov = this.overlayGfx!;
        g.clear();
        glow.clear();
        ov.clear();
        this.clearChildren(this.medallionsLayer);
        this.clearChildren(this.fogSpritesLayer);
        this.clearChildren(this.gatesLayer);
        this.clearChildren(this.labelsLayer);

        // 1. Clean straight linear dashed trails directly on antique parchment (no heavy highway borders).
        for (const edge of m.edges) {
            this.drawDashedTrail(g, edge);
        }

        // 2. Light airy watercolor mist covering unrevealed subregions + soft motes + Rift beacons.
        for (const cloud of m.fogClouds) {
            if (!cloud.isCore) {
                cloud.puffCenters.forEach((puff, idx) => {
                    const frame =
                        puff.variant === 'wisp'
                            ? this.sprites.fogWisp ?? this.sprites.fogCloud
                            : this.sprites.fogCloud ?? this.sprites.fogWisp;
                    if (frame) {
                        const sp = makeSprite(
                            this.fogSpritesLayer!,
                            `fog-${cloud.sectorId}-${idx}`,
                            frame,
                            puff.width,
                            puff.height,
                            hex(pigment.ParchmentOnionMap.drawBoardSp, puff.alpha)
                        );
                        sp.node.setPosition(this.toCanvasX(puff.x), this.toCanvasY(puff.y));
                        sp.node.angle = puff.angle;
                    }
                });
            }

            for (const mote of cloud.motes) {
                if (this.sprites.moteGlow) {
                    const sp = makeSprite(
                        this.fogSpritesLayer!,
                        `mote-${mote.nodeId}`,
                        this.sprites.moteGlow,
                        22,
                        22,
                        hex(pigment.ParchmentOnionMap.drawBoardSp2, 175)
                    );
                    sp.node.setPosition(this.toCanvasX(mote.x), this.toCanvasY(mote.y));
                }
            }

            for (const rift of cloud.rifts) {
                this.placeRiftBeacon(
                    glow,
                    rift.nodeId,
                    this.toCanvasX(rift.x),
                    this.toCanvasY(rift.y),
                    rift.isMainRift ? 78 : 70,
                    rift.isMainRift
                );
            }
        }

        // 3. Frameless hand-painted icons for revealed nodes + always-visible center Boss.
        for (const node of m.nodes) {
            if (!node.revealed && node.role !== 'boss') continue;
            this.placeFramelessNode(glow, ov, node);
        }

        // 4. Bare Stone Gate padlocks + compact coral-red/teal danger pill tags.
        for (const gate of m.gates) {
            const gx = this.toCanvasX(gate.x);
            const gy = this.toCanvasY(gate.y);
            const size = m.portrait ? (gate.adjacent ? 46 : 34) : gate.adjacent ? 38 : 30;
            if (gate.adjacent) {
                this.drawRadialGlow(glow, gx, gy, gate.selected ? 34 : 28, pigment.ParchmentOnionMap.drawBoardColor, gate.selected ? 215 : 165);
                if (gate.selected) {
                    this.drawHandBrushedRing(ov, gx, gy, 24, gate.edgeId);
                }
            }
            if (this.sprites.gate) {
                const sp = makeSprite(
                    this.gatesLayer!,
                    `gate-${gate.edgeId}`,
                    this.sprites.gate,
                    size,
                    size,
                    gate.adjacent ? hex(pigment.ParchmentOnionMap.drawBoardSp, 255) : hex(pigment.ParchmentOnionMap.drawBoardSp3, 235)
                );
                sp.node.setPosition(gx, gy);
            }
            if (gate.targetDanger === 'high' || gate.targetDanger === 'low') {
                this.drawGateDangerPill(
                    ov,
                    gx + gate.badgeDx,
                    gy + gate.badgeDy,
                    gate.targetDanger === 'high',
                    gate.edgeId
                );
            }
        }
    }

    private drawGateDangerPill(
        ov: Graphics,
        x: number,
        y: number,
        isHigh: boolean,
        edgeId: string
    ): void {
        const w = this.portraitLayout ? 48 : 38;
        const h = this.portraitLayout ? 25 : 18;
        ov.fillColor = hex(isHigh ? pigment.ParchmentOnionMap.drawGateDangerPillOvFillColor : pigment.ParchmentOnionMap.drawGateDangerPillOvFillColor2, 240);
        ov.roundRect(x - w / 2, y - h / 2, w, h, 5);
        ov.fill();
        ov.strokeColor = hex(isHigh ? pigment.ParchmentOnionMap.drawGateDangerPillOvStrokeColor : pigment.ParchmentOnionMap.drawGateDangerPillOvStrokeColor2, 210);
        ov.lineWidth = 1.1;
        ov.roundRect(x - w / 2, y - h / 2, w, h, 5);
        ov.stroke();
        const lbl = makeLabel(
            this.labelsLayer!,
            `gate-tag-${edgeId}`,
            isHigh ? say('high') : say('low'),
            this.portraitLayout ? 16 : 11,
            pigment.ParchmentOnionMap.drawGateDangerPillLbl,
            w,
            h,
            Label.HorizontalAlign.CENTER,
            { bold: true }
        );
        lbl.node.setPosition(x, y - 0.5);
    }

    private placeRiftBeacon(
        ov: Graphics,
        nodeId: string,
        x: number,
        y: number,
        size: number,
        isMainRift: boolean
    ): void {
        this.drawRadialGlow(ov, x, y + 4, size * 0.62, pigment.ParchmentOnionMap.placeRiftBeaconColor, 165);
        if (this.sprites.riftCrystal) {
            const sp = makeSprite(
                this.gatesLayer!,
                `rift-crystal-${nodeId}`,
                this.sprites.riftCrystal,
                size,
                size
            );
            sp.node.setPosition(x, y + 4);
        }
        const lbl = makeLabel(
            this.labelsLayer!,
            `rift-label-${nodeId}`,
            isMainRift ? say('mainRift') : say('rift'),
            this.portraitLayout ? 17 : isMainRift ? 14 : 13,
            pigment.ParchmentOnionMap.placeRiftBeaconLbl,
            isMainRift ? 128 : 88,
            24,
            Label.HorizontalAlign.CENTER,
            { outlineColor: pigment.ParchmentOnionMap.placeRiftBeaconOutlineColor, outlineWidth: 3.0, shadow: true, bold: true }
        );
        lbl.node.setPosition(x, y - size * 0.54);
    }

    private spriteForNode(node: ParchmentNodeView): SpriteFrame | null {
        if (node.role === 'boss') return this.sprites.boss;
        if (node.role === 'rift') return this.sprites.riftCrystal;
        switch (node.role) {
            case 'monster':
                return this.sprites.monster;
            case 'elite':
                return this.sprites.elite;
            case 'chest':
                return this.sprites.chest;
            case 'relicChest':
                return terraceFrame(node.cleared ? 'openedChest' : 'relicChest');
            case 'campfire':
                return this.sprites.campfire;
            case 'unknown':
                return this.sprites.unknown;
            case 'start':
                return this.sprites.start ?? this.sprites.unknown;
        }
    }

    private placeFramelessNode(glow: Graphics, ov: Graphics, node: ParchmentNodeView): void {
        const isBoss = node.role === 'boss';
        const isRift = node.role === 'rift';
        const nx = this.toCanvasX(node.x);
        const ny = this.toCanvasY(node.y);

        // Mist-parted warm sunlit glow behind center Boss so it anchors the parchment cleanly.
        if (isBoss) {
            this.drawRadialGlow(glow, nx, ny, 66, pigment.ParchmentOnionMap.placeFramelessNodeColor, node.revealed ? 145 : 210);
        }

        // Only currently reachable next nodes show the soft pale-yellow glow + hand-brushed calligraphic ring.
        if (node.reachable) {
            const glowR = isBoss ? 58 : isRift ? 44 : 34;
            const ringR = isBoss ? 48 : isRift ? 37 : this.portraitLayout ? 30 : 26;
            this.drawRadialGlow(glow, nx, ny, glowR, pigment.ParchmentOnionMap.drawBoardColor, 220);
            this.drawHandBrushedRing(ov, nx, ny, ringR, node.id);
        }

        if (isRift) {
            this.placeRiftBeacon(
                glow,
                node.id,
                nx,
                ny,
                node.isMainRift ? 78 : 70,
                node.isMainRift
            );
        } else {
            const frame = this.spriteForNode(node);
            const size = isBoss
                ? 96
                : node.role === 'elite'
                  ? 52
                  : node.role === 'start'
                    ? 40
                    : 46;
            const dimmedCleared =
                !isBoss && !node.current && node.cleared && node.role !== 'start';
            const tint = isBoss
                ? node.revealed
                    ? hex(pigment.ParchmentOnionMap.drawBoardSp, 255)
                    : hex(pigment.ParchmentOnionMap.placeFramelessNodeTint, 240)
                : dimmedCleared
                  ? hex(pigment.ParchmentOnionMap.placeFramelessNodeTint2, 165)
                  : hex(pigment.ParchmentOnionMap.drawBoardSp, 255);
            const targetLayer = isBoss ? this.gatesLayer! : this.medallionsLayer!;
            if (frame && !(node.current && node.role === 'start')) {
                const sp = makeSprite(targetLayer, `node-${node.id}`, frame, size, size, tint);
                sp.node.setPosition(nx, ny);
            }
        }

        if (node.supplyHint) drawSupplyHint(this.gatesLayer!, nx, ny, node.supplyHint);

        // Hero verdigris mask marks player's exact current location; offset lower-left when standing on Boss.
        if (node.current && this.sprites.hero) {
            const heroSize = isBoss ? 56 : 62;
            const sp = makeSprite(this.gatesLayer!, 'hero-token', this.sprites.hero, heroSize, heroSize);
            if (isBoss) {
                sp.node.setPosition(nx - 36, ny - 24);
            } else {
                sp.node.setPosition(nx, ny);
            }
        }
    }

    private buildInteractiveElements(m: ParchmentMapViewModel): void {
        this.clearChildren(this.interactiveLayer);
        this.scaledHits.length = 0;
        if (m.readonly) return;

        for (const node of m.nodes) {
            if (!node.reachable || !node.actionId) continue;
            const hitSize = node.role === 'boss' ? 92 : m.portrait || m.zones ? 68 : 56;
            const { node: hit } = this.makeActionClickable(
                this.interactiveLayer!,
                `node-hit-${node.id}`,
                hitSize,
                hitSize,
                node.actionId
            );
            hit.setPosition(this.toCanvasX(node.x), this.toCanvasY(node.y));
            if (m.portrait || m.zones) this.scaledHits.push({ box: hit.getComponent(UITransform)!, size: hitSize, limit: Infinity });
        }

        for (const gate of m.gates) {
            if (!gate.adjacent || !gate.actionId) continue;
            const { node: hit } = this.makeActionClickable(
                this.interactiveLayer!,
                `gate-hit-${gate.edgeId}`,
                m.portrait || m.zones ? 68 : 54,
                m.portrait || m.zones ? 68 : 54,
                gate.actionId
            );
            hit.setPosition(this.toCanvasX(gate.x), this.toCanvasY(gate.y));
            if (m.portrait || m.zones) this.scaledHits.push({ box: hit.getComponent(UITransform)!, size: 68, limit: Infinity });
        }
        // Expand hit areas when zooming out without stealing the centre of an adjacent target.
        for (const hit of this.scaledHits) {
            const a = hit.box.node.position;
            for (const other of this.scaledHits) {
                if (other === hit) continue;
                const b = other.box.node.position;
                const distance = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
                hit.limit = Math.min(hit.limit, Math.max(hit.size, distance - 2));
            }
        }
    }

    private drawZoomControls(m: ParchmentMapViewModel): void {
        this.clearChildren(this.zoomBarRoot);
        const root = this.zoomBarRoot!;
        if(m.zones){
            this.zoomReadoutLabel=terraceControls(root,m,this.legendOpen,this.zoom,{
                step:dir=>this.applyLinearZoomStep(dir*LINEAR_BUTTON_STEP),
                overview:()=>this.showOverview(),
                locate:()=>this.focusOnCurrentNode(false,DEFAULT_ZOOM,.16),
                legend:()=>this.toggleLegend(),
            });
            return;
        }
        // Subtle parchment pill at the bottom-left interior of the scroll: - | 100% | + | 全局 | 定位.
        const controls = m.portrait ? PORTRAIT_ZOOM : null;
        const barW = controls?.width ?? 232;
        const barH = controls?.height ?? 32;
        if (m.portrait) root.setPosition(0, m.portrait.zoomY);
        else root.setPosition(
            m.scrollX - m.scrollWidth / 2 + barW / 2 + 14,
            m.scrollY - m.scrollHeight / 2 + barH / 2 + 16
        );

        const bg = makeNode(root, 'ZoomBarBg', barW, barH).addComponent(Graphics);
        bg.fillColor = hex(pigment.ParchmentOnionMap.drawZoomControlsBgFillColor, 238);
        bg.roundRect(-barW / 2, -barH / 2, barW, barH, 6);
        bg.fill();
        bg.strokeColor = hex(pigment.ParchmentOnionMap.drawZoomControlsBgStrokeColor, 210);
        bg.lineWidth = 1.3;
        bg.roundRect(-barW / 2, -barH / 2, barW, barH, 6);
        bg.stroke();

        const makeZoomBtn = (name: string, label: string, x: number, w: number, fontSize: number, onClick: () => void) => {
            const btnNode = makeNode(root, name, w, barH - 6);
            btnNode.setPosition(x, 0);
            btnNode.addComponent(Button);
            const g = btnNode.addComponent(Graphics);
            g.fillColor = hex(pigment.ParchmentOnionMap.drawZoomControlsGFillColor, 225);
            g.roundRect(-w / 2, -(barH - 6) / 2, w, barH - 6, 4);
            g.fill();
            g.strokeColor = hex(pigment.ParchmentOnionMap.drawZoomControlsGStrokeColor, 195);
            g.lineWidth = 1.1;
            g.roundRect(-w / 2, -(barH - 6) / 2, w, barH - 6, 4);
            g.stroke();
            makeLabel(btnNode, `${name}-lbl`, label, fontSize, pigment.ParchmentOnionMap.drawZoomControlsMakeZoomBtn, w - 4, barH - 6, Label.HorizontalAlign.CENTER, {
                bold: true,
            });
            btnNode.on(Button.EventType.CLICK, () => {
                if (this.legendOpen && name !== 'ZoomLegendBtn') this.toggleLegend();
                onClick();
            });
        };

        makeZoomBtn('ZoomOutBtn', '-', controls?.out.x ?? -barW / 2 + 20,
            controls?.out.width ?? 28, controls ? 30 : 17, () =>
            this.applyLinearZoomStep(-LINEAR_BUTTON_STEP, 0, 0)
        );
        this.zoomReadoutLabel = makeLabel(
            root,
            'ZoomReadout',
            `${Math.round(this.zoom * 100)}%`,
            controls ? 19 : 13,
            pigment.ParchmentOnionMap.drawZoomControlsThisZoomReadoutLabel,
            controls?.percent.width ?? 50,
            controls ? 44 : 24,
            Label.HorizontalAlign.CENTER,
            { bold: true }
        );
        this.zoomReadoutLabel.node.setPosition(controls?.percent.x ?? -barW / 2 + 62, 0);
        makeZoomBtn('ZoomInBtn', '+', controls?.in.x ?? -barW / 2 + 104,
            controls?.in.width ?? 28, controls ? 28 : 16, () =>
            this.applyLinearZoomStep(LINEAR_BUTTON_STEP, 0, 0)
        );
        makeZoomBtn('ZoomOverviewBtn', say('overview'), controls?.overview.x ?? -barW / 2 + 147,
            controls?.overview.width ?? 44, controls ? 19 : 13, () =>
            this.showOverview(false)
        );
        makeZoomBtn('ZoomLocateBtn', say('locate'), controls?.locate.x ?? -barW / 2 + 199,
            controls?.locate.width ?? 44, controls ? 19 : 13, () =>
            this.focusOnCurrentNode(false, DEFAULT_ZOOM, 0.16)
        );
        if (controls) makeZoomBtn('ZoomLegendBtn', this.legendOpen ? '收起' : '图例',
            controls.legend.x, controls.legend.width, 19, () => this.toggleLegend());
    }

    get showingLegend(): boolean { return this.legendOpen; }

    panBy(x: number, y: number): void {
        if (this.legendOpen || this.model?.previewPopup) return;
        const pan = this.clampPan(this.targetPanX - x, this.targetPanY - y, this.targetZoom);
        this.targetPanX = pan.x;
        this.targetPanY = pan.y;
    }

    revealDestination(node: Node): boolean {
        if (!this.model || node.parent !== this.interactiveLayer) return false;
        const x = this.targetPanX + node.position.x * this.targetZoom;
        const y = this.targetPanY + node.position.y * this.targetZoom;
        if (Math.abs(x) < this.model.scrollWidth / 2 - 64 && Math.abs(y) < this.model.scrollHeight / 2 - 85) return false;
        const previousX = this.targetPanX, previousY = this.targetPanY;
        this.panBy(x, y);
        if (previousX === this.targetPanX && previousY === this.targetPanY) return false;
        this.setLinearZoom(this.targetZoom, true);
        return true;
    }

    toggleLegend(): void {
        if (!this.model?.portrait && !this.model?.zones) return;
        this.legendOpen = !this.legendOpen;
        this.popupRoot!.active = !this.legendOpen;
        this.drawLegend(this.model);
        this.drawZoomControls(this.model);
    }

    private drawLegend(m: ParchmentMapViewModel): void {
        this.clearChildren(this.legendRoot);
        const root = this.legendRoot!;
        if(m.zones){
            root.active=this.legendOpen;
            root.setPosition(0,0);
            if(root.active)terraceLegend(root,m,()=>this.toggleLegend());
            return;
        }
        root.active = !m.portrait || this.legendOpen;
        if (!root.active) return;
        root.setPosition(m.legendX, m.legendY);
        if (m.portrait) {
            const dismiss = makeNode(root, 'LegendDismiss', m.scrollWidth, m.scrollHeight);
            dismiss.addComponent(Button).transition = Button.Transition.NONE;
            dismiss.on(Button.EventType.CLICK, () => this.toggleLegend());
            const shade = dismiss.addComponent(Graphics);
            shade.fillColor = inkColor(pigment.ParchmentOnionMap.sheetShadow);
            shade.rect(-m.scrollWidth / 2, -m.scrollHeight / 2, m.scrollWidth, m.scrollHeight);
            shade.fill();
            if (this.portraitPaper) {
                const paper = makeSprite(root, 'PortraitLegendPaper', this.portraitPaper.legendFrame, m.legendWidth, m.legendHeight);
                paper.type = Sprite.Type.SLICED;
            } else {
                shade.fillColor = hex(pigment.ParchmentOnionMap.drawScrollSurfaceFallbackFillColor2);
                shade.roundRect(-m.legendWidth / 2, -m.legendHeight / 2, m.legendWidth, m.legendHeight, 8);
                shade.fill();
            }
            const close = makeNode(root, 'LegendClose', 86, 62);
            close.setPosition(m.legendWidth / 2 - 62, m.legendHeight / 2 - 34);
            close.addComponent(Button).transition = Button.Transition.NONE;
            close.on(Button.EventType.CLICK, () => this.toggleLegend());
            makeLabel(close, 'LegendCloseLabel', '收起', 17, pigment.ParchmentOnionMap.drawLegendLbl, 76, 32);
        }

        const gfx = makeNode(root, 'LegendRule', m.legendWidth, m.legendHeight).addComponent(
            Graphics
        );

        const title = makeLabel(
            root,
            'LegendTitle',
            say('legend'),
            22,
            pigment.ParchmentOnionMap.drawLegendTitle,
            m.legendWidth - 28,
            32,
            Label.HorizontalAlign.CENTER,
            { bold: true }
        );
        title.node.setPosition(0, m.legendHeight / 2 - 34);

        gfx.strokeColor = hex(pigment.ParchmentOnionMap.drawLegendGfxStrokeColor, 175);
        gfx.lineWidth = 1.3;
        gfx.moveTo(-m.legendWidth / 2 + 24, m.legendHeight / 2 - 56);
        gfx.lineTo(m.legendWidth / 2 - 24, m.legendHeight / 2 - 56);
        gfx.stroke();

        const entries: ReadonlyArray<{
            key: keyof OnionMapSprites | 'reachable' | 'relicChest';
            text: string;
            size: number;
        }> = [
            { key: 'hero', text: say('position'), size: 32 },
            { key: 'reachable', text: say('reachable'), size: 25 },
            { key: 'riftCrystal', text: say('rift'), size: 32 },
            { key: 'gate', text: say('gate'), size: 28 },
            { key: 'boss', text: say('boss'), size: 34 },
            { key: 'monster', text: say('monster'), size: 28 },
            { key: 'elite', text: say('elite'), size: 30 },
            { key: 'chest', text: say('chest'), size: 28 },
            { key: 'relicChest', text: RELIC_CHEST.title, size: 35 },
            { key: 'campfire', text: say('campfire'), size: 28 },
            { key: 'unknown', text: say('unknown'), size: 26 },
        ];
        const stepY = m.portrait ? (m.legendHeight - 82) / Math.ceil(entries.length / 2) : Math.min(44, (m.legendHeight - 104) / entries.length);
        const startY = m.legendHeight / 2 - (m.portrait ? 58 + stepY / 2 : 84);

        entries.forEach((entry, idx) => {
            const column = (idx % 2 ? 1 : -1) * m.legendWidth / 4;
            const y = startY - (m.portrait ? Math.floor(idx / 2) : idx) * stepY;
            const iconX = m.portrait ? column - 54 : -m.legendWidth / 2 + 40;
            const textX = m.portrait ? column + 29 : 20;
            const frame = entry.key === 'reachable' ? null : entry.key === 'relicChest' ? terraceFrame(entry.key) : this.sprites[entry.key];
            if (entry.key === 'reachable') {
                const ring = makeNode(root, 'LegendRing', 32, 32).addComponent(Graphics);
                ring.node.setPosition(iconX,y);
                this.drawHandBrushedRing(ring,0,0,m.portrait ? 16 : 12,'reachable');
            }
            if (frame) {
                const size = m.portrait ? Math.min(stepY - 2, entry.size * 1.3) : entry.size;
                const sp = makeSprite(root, `LegendIcon-${entry.key}`, frame, size, size);
                sp.node.setPosition(iconX, y);
            }
            const lbl = makeLabel(
                root,
                `LegendItem-${entry.key}`,
                entry.text,
                m.portrait ? 19 : 16,
                pigment.ParchmentOnionMap.drawLegendLbl,
                m.portrait ? m.legendWidth / 2 - 80 : m.legendWidth - 82,
                m.portrait ? 32 : 26,
                Label.HorizontalAlign.LEFT
            );
            lbl.node.setPosition(textX, y);
        });
    }

    private drawExitBar(m: ParchmentMapViewModel): void {
        this.clearChildren(this.exitRoot);
        if (!m.canChallengeBoss && !m.canExtract && !m.canDescend) return;
        const root = this.exitRoot!;
        root.setPosition(m.scrollX, m.portrait?.exitY ?? -m.designHeight / 2 + 44);

        const actions: Array<{ id: string; label: string; fill: string; border: string; text: string }> =
            [];
        if (m.canChallengeBoss) {
            actions.push({
                id: 'map-challenge-boss',
                label: say('challenge'),
                fill: pigment.ParchmentOnionMap.drawExitBarFill,
                border: pigment.ParchmentOnionMap.drawExitBarBorder,
                text: pigment.ParchmentOnionMap.drawExitBarText,
            });
        }
        if (m.canExtract) {
            actions.push({
                id: 'map-extract-camp',
                label: m.canDescend ? say('returnCamp') : say('extract'),
                fill: pigment.ParchmentOnionMap.drawExitBarFill2,
                border: pigment.ParchmentOnionMap.drawExitBarBorder2,
                text: pigment.ParchmentOnionMap.drawExitBarText2,
            });
        }
        if (m.canDescend) {
            actions.push({
                id: 'map-descend',
                label: say('descend'),
                fill: pigment.ParchmentOnionMap.drawExitBarFill3,
                border: pigment.ParchmentOnionMap.drawExitBarBorder3,
                text: pigment.ParchmentOnionMap.drawExitBarText3,
            });
        }
        const btnW = m.portrait ? (actions.length === 1 ? 336 : 216) : 232;
        const btnH = m.portrait ? 68 : 42;
        const gap = 18;
        const totalW = actions.length * btnW + (actions.length - 1) * gap;
        actions.forEach((act, idx) => {
            const x = -totalW / 2 + btnW / 2 + idx * (btnW + gap);
            const { node } = this.makeActionClickable(root, act.id, btnW, btnH, act.id);
            node.setPosition(x, 0);
            const gfx = node.addComponent(Graphics);
            gfx.fillColor = hex(pigment.ParchmentOnionMap.drawExitBarGfxFillColor, 155);
            gfx.roundRect(-btnW / 2 + 2, -btnH / 2 - 2, btnW, btnH, 6);
            gfx.fill();
            gfx.fillColor = hex(act.fill, 246);
            gfx.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 6);
            gfx.fill();
            gfx.strokeColor = hex(act.border, 225);
            gfx.lineWidth = 1.6;
            gfx.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 6);
            gfx.stroke();
            makeLabel(
                node,
                `${act.id}-lbl`,
                act.label,
                m.portrait ? 20 : 16,
                act.text,
                btnW - 14,
                32,
                Label.HorizontalAlign.CENTER,
                { bold: true }
            );
        });
    }

    private positionGatePopup(m: ParchmentMapViewModel): void {
        const pop = m.previewPopup;
        if (!pop || !this.popupRoot) return;
        const scale = m.portrait?.popupScale ?? (m.zones?1.5:1);
        const gap = m.portrait ? 10 : 20;
        const w = 268 * scale;
        const h = 172 * scale;
        const screenGateX = m.scrollX + this.panX + (pop.gateX - m.scrollX) * this.zoom;
        const screenGateY = m.scrollY + this.panY + (pop.gateY - m.scrollY) * this.zoom;
        const preferRight = screenGateX < m.scrollX + 120;
        let px = screenGateX + (preferRight ? 162 : -162)*scale;
        let py = screenGateY + (screenGateY < 0 ? 70 : -70);
        const minX = m.scrollX - m.scrollWidth / 2 + w / 2 + gap;
        const maxX = m.scrollX + m.scrollWidth / 2 - w / 2 - gap;
        const minY = m.scrollY - m.scrollHeight / 2 + h / 2 + gap;
        const maxY = m.scrollY + m.scrollHeight / 2 - h / 2 - gap - (m.zones ? 60 : 0);
        px = clamp(px, minX, maxX);
        py = clamp(py, minY, maxY);
        this.popupRoot.setPosition(px, py);
    }

    private drawGatePopup(m: ParchmentMapViewModel): void {
        this.clearChildren(this.popupRoot);
        this.popupRoot!.active = !this.legendOpen;
        const pop = m.previewPopup;
        if (!pop) return;

        const root = this.popupRoot!;
        const scale = m.portrait?.popupScale ?? (m.zones?1.5:1);
        root.setScale(scale, scale, 1);
        this.positionGatePopup(m);
        const w = 268;
        const h = 172;
        const isHigh = pop.targetDanger === 'high';

        const bg = makeNode(root, 'GatePopupBg', w, h).addComponent(Graphics);
        if(m.zones)bg.node.addComponent(BlockInputEvents);
        bg.fillColor = hex(pigment.ParchmentOnionMap.drawGatePopupBgFillColor, 120);
        bg.roundRect(-w / 2 + 4, -h / 2 - 5, w, h, 7);
        bg.fill();
        bg.fillColor = hex(m.zones ? "#131823" : pigment.ParchmentOnionMap.drawGatePopupBgFillColor2, 252);
        bg.roundRect(-w / 2, -h / 2, w, h, 6);
        bg.fill();
        bg.strokeColor = hex(m.zones ? "#b59665" : pigment.ParchmentOnionMap.drawGatePopupBgStrokeColor, 240);
        bg.lineWidth = 2;
        bg.roundRect(-w / 2, -h / 2, w, h, 6);
        bg.stroke();
        bg.strokeColor = hex(pigment.ParchmentOnionMap.drawGatePopupBgStrokeColor2, 180);
        bg.lineWidth = 1;
        bg.roundRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 4);
        bg.stroke();

        const title = makeLabel(
            root,
            'GateTitle',
            pop.title,
            19,
            m.zones ? "#f6dfae" : pigment.ParchmentOnionMap.drawGatePopupTitle,
            w - 28,
            26,
            Label.HorizontalAlign.CENTER,
            { bold: true }
        );
        title.node.setPosition(0, h / 2 - 24);

        // Danger tier pill inside popup header
        const pillW = 94;
        const pillH = 22;
        const pillY = h / 2 - 52;
        bg.fillColor = hex(isHigh ? pigment.ParchmentOnionMap.drawGateDangerPillOvFillColor : pigment.ParchmentOnionMap.drawGateDangerPillOvFillColor2, 242);
        bg.roundRect(-pillW / 2, pillY - pillH / 2, pillW, pillH, 5);
        bg.fill();
        const badgeLbl = makeLabel(
            root,
            'GateDangerBadge',
            pop.badgeText,
            13,
            pigment.ParchmentOnionMap.drawGateDangerPillLbl,
            pillW - 6,
            pillH,
            Label.HorizontalAlign.CENTER,
            { bold: true }
        );
        badgeLbl.node.setPosition(0, pillY - 0.5);

        const summary = makeLabel(root, 'GateSummary', pop.summary, 13, m.zones ? '#f4ebd9' : pigment.ParchmentOnionMap.drawGatePopupSummary, w - 24, 22);
        summary.node.setPosition(0, 6);

        const warning = makeLabel(
            root,
            'GateWarning',
            pop.warningLine,
            12,
            m.zones?(isHigh?"#ffac91":"#a9dacf"):isHigh ? pigment.ParchmentOnionMap.drawGatePopupWarning : pigment.ParchmentOnionMap.drawGatePopupWarning2,
            w - 22,
            22,
            Label.HorizontalAlign.CENTER,
            { bold: true }
        );
        warning.node.setPosition(0, -16);

        const confirmBtn = this.makeActionClickable(root, 'GateConfirm', 112, m.portrait ? 46 : 34, pop.confirmActionId);
        confirmBtn.node.setPosition(-54, -h / 2 + 28);
        const cg = confirmBtn.node.addComponent(Graphics);
        cg.fillColor = hex(isHigh ? pigment.ParchmentOnionMap.drawGatePopupCgFillColor : pigment.ParchmentOnionMap.drawGatePopupCgFillColor2);
        cg.roundRect(-56, -17, 112, 34, 5);
        cg.fill();
        cg.strokeColor = hex(isHigh ? pigment.ParchmentOnionMap.drawGatePopupCgStrokeColor : pigment.ParchmentOnionMap.drawGatePopupCgStrokeColor2);
        cg.lineWidth = 1.5;
        cg.roundRect(-56, -17, 112, 34, 5);
        cg.stroke();
        makeLabel(
            confirmBtn.node,
            'GateConfirmLbl',
            say('confirm'),
            15,
            pigment.ParchmentOnionMap.drawGatePopupColor,
            104,
            26,
            Label.HorizontalAlign.CENTER,
            { bold: true }
        );

        const cancelBtn = this.makeActionClickable(root, 'GateCancel', 82, m.portrait ? 46 : 34, pop.cancelActionId);
        cancelBtn.node.setPosition(60, -h / 2 + 28);
        const xg = cancelBtn.node.addComponent(Graphics);
        xg.fillColor = hex(m.zones?'#262631':pigment.ParchmentOnionMap.drawGatePopupXgFillColor);
        xg.roundRect(-41, -17, 82, 34, 5);
        xg.fill();
        xg.strokeColor = hex(pigment.ParchmentOnionMap.drawGatePopupXgStrokeColor);
        xg.lineWidth = 1.3;
        xg.roundRect(-41, -17, 82, 34, 5);
        xg.stroke();
        makeLabel(cancelBtn.node, 'GateCancelLbl', say('cancel'), 15, m.zones?'#f4ebd9':pigment.ParchmentOnionMap.drawGatePopupColor2, 74, 26);
    }
}
