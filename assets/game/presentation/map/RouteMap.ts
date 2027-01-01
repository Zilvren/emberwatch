import { pigment, inkColor } from '../Palette';
import {
    _decorator, Color, Component, Graphics, instantiate, Label, Node, Prefab,
    ScrollView, Sprite, tween, Tween, UITransform, Vec2, Vec3, view,
} from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { ButtonAction } from '../ui/ButtonAction';
import { suitMapGuidance, visibleRouteMap, type RouteChoice, type RouteMapModel } from './RouteMapModel';
import { RoutePoint } from './RoutePoint';
import { ParchmentOnionMap } from './ParchmentOnionMap';
import { drawChoiceFocus, drawChoiceImprint, drawChoiceShadow, drawFootsteps } from './TrailEngraving';
import { phrases } from '../InterfaceText';
const say = phrases('RouteMap');
const { ccclass, property } = _decorator;

@ccclass('RouteMap')
export class RouteMap extends Component {
    @property(Prefab) pointPrefab: Prefab | null = null;
    @property(Node) content: Node | null = null;
    @property(Graphics) paths: Graphics | null = null;
    @property(ScrollView) scroll: ScrollView | null = null;
    @property(Label) title: Label | null = null;
    @property(Label) hint: Label | null = null;
    @property(ButtonAction) close: ButtonAction | null = null;
    @property(ButtonAction) enter: ButtonAction | null = null;
    @property(ButtonAction) continueExploration: ButtonAction | null = null;
    @property(Label) exitSummary: Label | null = null;
    @property(Sprite) atlas: Sprite | null = null;
    @property(Label) distance: Label | null = null;
    @property(Node) chooser: Node | null = null;
    @property({ type: [ButtonAction] }) choices: ButtonAction[] = [];
    @property({ type: [Sprite] }) choiceIcons: Sprite[] = [];
    @property({ type: [Graphics] }) imprints: Graphics[] = [];
    private readonly points = new Map<string, RoutePoint>();
    private model: RouteMapModel | null = null;
    private labyrinth = false;
    private reading = false;
    private focusKey = '';
    private offerKey = '';
    private landmark: RoutePoint | null = null;
    private onion: ParchmentOnionMap | null = null;
    private exitGuide: Label | null = null;
    private lastGame: GameReadModel | null = null;
    private lastSelectedGate = '';

    onLoad(): void {
        for (const [i, button] of this.choices.entries()) {
            const shadow = button.node.getChildByPath('ButtonSurface/Seal' + i)?.getComponent(Graphics);
            const focus = button.node.getChildByPath('KeyboardFocus/FocusEtching' + i)?.getComponent(Graphics);
            if (shadow) drawChoiceShadow(shadow);
            if (focus) drawChoiceFocus(focus);
        }
    }
    onEnable(): void {
        this.focusKey = this.offerKey = '';
        view.on('canvas-resize', this.resize, this);
        this.scroll?.node.on(ScrollView.EventType.SCROLLING, this.placeLandmark, this);
    }
    onDisable(): void {
        view.off('canvas-resize', this.resize, this);
        this.scroll?.node.off(ScrollView.EventType.SCROLLING, this.placeLandmark, this);
        if (this.chooser) Tween.stopAllByTarget(this.chooser);
    }
    refresh(game: GameReadModel, readonly = false, selectedGateEdgeId = ''): void {
        this.lastGame = game;
        this.reading = readonly;
        this.lastSelectedGate = selectedGateEdgeId;
        if (game.extractionMap) {
            this.renderExtractionOnion(game, readonly, selectedGateEdgeId);
            return;
        }
        if (this.onion?.portraitLayout) this.close?.node.setScale(1, 1, 1);
        if (this.onion) this.onion.node.active = false;
        if (this.scroll) this.scroll.node.active = true;
        if (!this.content || !this.pointPrefab) return;
        const model = this.model = visibleRouteMap(game);
        this.labyrinth = true;
        this.reading = readonly;
        this.layout();
        const used = new Set(model.points.map(point => point.id));
        for (const [id, point] of this.points) {
            if (used.has(id)) continue;
            point.node.destroy();
            this.points.delete(id);
        }
        for (const data of model.points) {
            let point = this.points.get(data.id);
            if (!point) {
                const node = instantiate(this.pointPrefab);
                node.parent = this.paths?.node ?? this.content;
                point = node.getComponent(RoutePoint)!;
                this.points.set(data.id, point);
            }
            point.node.setPosition(data.x, data.y);
            point.show(data, readonly || (this.labyrinth && !data.resumeRewards), this.labyrinth);
        }
        this.drawPaths(true);
        const next = model.points.find(point => point.state === 'available');
        const chooseExit = !readonly && game.canChooseMapExit;
        const canResume = !!game.expeditionMap?.deferredRewards;
        const canReturn = chooseExit || (canResume && game.currentNode === 'return');
        if (this.title) {
            this.title.node.active = !this.labyrinth;
            this.title.string = game.scenario.title;
        }
        if (this.hint) {
            this.hint.node.active = !this.labyrinth && readonly;
            this.hint.string = say('scroll');
        }
        if (this.close) this.close.node.active = readonly;
        if (this.enter) {
            this.enter.node.active = !readonly && (!this.labyrinth || canReturn);
            this.enter.setVariant(chooseExit ? 'secondary' : 'primary');
            this.enter.setText(
                canReturn ? say('returnCamp') : game.currentNode === 'choice'
                    ? say('choose')
                    : say('travel') + (next?.title ?? say('camp'))
            );
            this.enter.setEnabled(
                canReturn || (!!next && game.currentNode !== 'choice' && game.currentNode !== 'return')
            );
        }
        if (this.continueExploration) this.continueExploration.node.active = chooseExit;
        if (this.exitSummary) {
            this.exitSummary.node.active = chooseExit;
            this.exitSummary.string = canResume
                ? say('pending')
                : say('descend');
        }
        for (const name of ['RoutePaper', 'RouteLegend']) {
            const node = this.node.getChildByName(name);
            if (node) node.active = !this.labyrinth;
        }
        if (this.distance) {
            this.distance.node.active = model.campfireSteps !== undefined;
            if (model.campfireSteps !== undefined) this.distance.string = model.campfireSteps === 0
                ? say('nextRest') : say('distance') + model.campfireSteps + say('steps');
        }
        const options: RouteChoice[] = model.choices ?? model.points.filter(p => p.state === 'available' && p.action)
            .map(p => ({ action: p.action, icon: p.icon, title: p.title, detail: p.decisionHint ?? '' }));
        this.showChoices(this.labyrinth && !readonly && game.phase === 'map' ? options : []);
        const key = [game.expeditionMap?.seed, game.currentNode, game.visited.length, game.route, readonly].join('/');
        if (key !== this.focusKey) {
            this.focus();
            this.focusKey = key;
        }
        this.placeLandmark();
    }
    private renderExtractionOnion(
        game: GameReadModel,
        readonly: boolean,
        selectedGateEdgeId: string
    ): void {
        if (this.scroll) this.scroll.node.active = false;
        if (this.chooser) this.chooser.active = false;
        if (this.title) this.title.node.active = false;
        if (this.hint) this.hint.node.active = false;
        if (this.distance) this.distance.node.active = false;
        if (this.enter) this.enter.node.active = false;
        if (this.continueExploration) this.continueExploration.node.active = false;
        if (this.exitSummary) this.exitSummary.node.active = false;
        for (const name of ['RoutePaper', 'RouteLegend']) {
            const node = this.node.getChildByName(name);
            if (node) node.active = false;
        }
        if (!this.onion) {
            const host = new Node('ParchmentOnionHost');
            host.layer = this.node.layer;
            host.parent = this.node;
            host.addComponent(UITransform);
            this.onion = host.addComponent(ParchmentOnionMap);
        }
        this.onion.refresh(game, readonly, selectedGateEdgeId);
        this.renderExitGuide(selectedGateEdgeId ? '' : suitMapGuidance(game, readonly));
        if (this.close) {
            this.close.node.active = readonly;
            if (readonly) {
                const portrait = this.onion.portraitLayout;
                if (portrait) {
                    const scale = portrait.fitScale * 68 / this.close.node.getComponent(UITransform)!.height;
                    this.close.node.setScale(scale, scale, 1);
                    this.close.node.setPosition(portrait.closeX * portrait.fitScale, portrait.closeY * portrait.fitScale);
                } else {
                    const rect = view.getViewportRect();
                    const design = view.getVisibleSize();
                    const width = design.width + (2 * rect.x) / view.getScaleX();
                    const height = design.height + (2 * rect.y) / view.getScaleY();
                    this.close.node.setScale(1, 1, 1);
                    this.close.node.setPosition(width / 2 - 58, height / 2 - 24);
                }
                this.close.node.setSiblingIndex(this.node.children.length - 1);
            }
        }
    }
    /** The fixed legend margin stays outside the player's draggable, zoomable map. */
    private renderExitGuide(text: string): void {
        if (!this.exitGuide && text) {
            const stage = this.onion!.node.getChildByName('OnionStage')!;
            const guide = new Node('ExitGuide');
            guide.layer = stage.layer;
            guide.parent = stage;
            guide.addComponent(UITransform).setContentSize(232, 92);
            guide.setPosition(551, -319);
            const label = this.exitGuide = guide.addComponent(Label);
            label.fontFamily = 'Microsoft YaHei';
            label.fontSize = 18;
            label.lineHeight = 26;
            label.overflow = Label.Overflow.SHRINK;
            label.enableWrapText = false;
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.color = inkColor(pigment.RouteMap.routeLabel);
            label.enableOutline = true;
            label.outlineWidth = 2;
            label.outlineColor = inkColor(pigment.RouteMap.routeOutline);
        }
        if (this.exitGuide) {
            const portrait = this.onion?.portraitLayout;
            const guide = this.exitGuide.node;
            const terrace=this.onion?.terraceSize;
            if(terrace && !portrait){
                guide.getComponent(UITransform)!.setContentSize(370,98);
                guide.setPosition(0, -terrace.height/2+114);
                this.exitGuide.fontSize=18;
                this.exitGuide.lineHeight=23;
                this.exitGuide.node.active=!!text;
                this.exitGuide.string=text;
                return;
            }
            guide.getComponent(UITransform)!.setContentSize(portrait ? 450 : 232, portrait ? 76 : 92);
            guide.setPosition(portrait ? 0 : 551, portrait?.guideY ?? -319);
            this.exitGuide.fontSize = portrait ? 20 : 18;
            this.exitGuide.lineHeight = portrait ? 24 : 26;
            this.exitGuide.node.active = !!text;
            this.exitGuide.string = text;
        }
    }
    private resize(): void {
        if (this.lastGame?.extractionMap) {
            this.renderExtractionOnion(this.lastGame, this.reading, this.lastSelectedGate);
            return;
        }
        if (!this.model) return;
        this.layout();
        this.focus();
        this.placeLandmark();
    }
    private layout(): void {
        if (!this.model || !this.scroll || !this.content) return;
        const rect = view.getViewportRect(), design = view.getVisibleSize();
        const width = this.labyrinth ? design.width + 2 * rect.x / view.getScaleX() : 1100;
        const height = this.labyrinth ? design.height + 2 * rect.y / view.getScaleY() : 580;
        if (!(width > 0 && height > 0)) return;
        const viewport = this.scroll.node.getComponent(UITransform)!;
        const content = this.content.getComponent(UITransform)!;
        viewport.setContentSize(width, height);
        this.scroll.node.setPosition(0, this.labyrinth ? 0 : -21);
        const levels = this.model.points.map(point => point.y);
        const above = this.labyrinth ? Math.max(0, height / 2 + Math.max(...levels)) : 0;
        const below = this.labyrinth ? Math.max(0, height / 2 - this.model.height - Math.min(...levels)) : 0;
        content.setContentSize(width, Math.max(this.model.height + above + below, height));
        this.paths?.node.getComponent(UITransform)?.setContentSize(width, content.height);
        this.paths?.node.setPosition(0, -above);
        if (this.atlas?.spriteFrame) {
            this.atlas.node.active = this.labyrinth;
            const original = this.atlas.spriteFrame.originalSize;
            const cover = Math.max(width / original.width, content.height / original.height);
            this.atlas.node.getComponent(UITransform)!.setContentSize(original.width * cover, original.height * cover);
            this.atlas.node.setPosition(0, -content.height / 2);
        }
        if (this.distance) this.distance.node.setPosition(width / 2 - 143, height / 2 - 77);
        this.close?.node.setPosition(this.labyrinth ? 55 - width / 2 : 573, this.labyrinth ? height / 2 - 47 : 325);
    }
    private focus(): void {
        if (!this.model || !this.scroll) return;
        const height = this.scroll.node.getComponent(UITransform)!.height;
        const position = this.landmark ? .5 : this.labyrinth && !this.reading ? .78 : .55;
        const y = (this.landmark?.node.position.y ?? this.model.focusY) + (this.paths?.node.position.y ?? 0);
        const max = this.content!.getComponent(UITransform)!.height - height;
        const offset = Math.max(0, Math.min(max, -y - height * position));
        this.scroll.stopAutoScroll();
        this.scroll.scrollToOffset(new Vec2(0, offset), 0);
    }
    private showChoices(options: RouteChoice[]): void {
        if (!this.chooser) return;
        if (this.landmark?.isValid) this.landmark.node.active = true;
        this.landmark = options.length === 1 && options[0].action.startsWith('enter-')
            ? this.points.get(options[0].action.slice(6)) ?? null : null;
        this.chooser.active = options.length > 0;
        const frames = this.points.values().next().value as RoutePoint | undefined;
        for (let i = 0; i < this.choices.length; i++) {
            const button = this.choices[i], option = options[i];
            button.node.active = !!option;
            if (!option) continue;
            button.node.setPosition((i - (options.length - 1) / 2) * 176, 0);
            button.actionId = option.action;
            button.setEnabled(true);
            this.choiceIcons[i].spriteFrame = frames?.frameFor(option.icon) ?? null;
            drawChoiceImprint(this.imprints[i], option);
        }
        const key = options.map(p => p.action).join('/');
        if (key === this.offerKey) return;
        this.offerKey = key;
        Tween.stopAllByTarget(this.chooser);
        this.chooser.setScale(1, 1, 1);
        if (!key || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
        this.chooser.setScale(.78, .78, 1);
        tween(this.chooser).to(.18, { scale: new Vec3(1, 1, 1) }, { easing: 'cubicOut' }).start();
    }
    private placeLandmark(): void {
        if (!this.landmark?.isValid) return;
        const at = this.node.getComponent(UITransform)!.convertToNodeSpaceAR(this.landmark.node.worldPosition);
        this.landmark.node.active = Math.hypot(at.x, at.y) > 90;
    }
    private drawPaths(field: boolean): void {
        const g = this.paths, model = this.model;
        if (!g || !model) return;
        g.clear();
        if (!this.labyrinth && field) this.drawTideLines(g, model.height);
        const points = new Map(model.points.map(point => [point.id, point]));
        for (const edge of model.edges) {
            const a = points.get(edge.from)!, b = points.get(edge.to)!;
            if (this.labyrinth && edge.visited) {
                drawFootsteps(g, a, b);
                continue;
            }
            g.fillColor = new Color().fromHEX(this.labyrinth ?
                edge.available ? pigment.RouteMap.drawPathsGFillColor : edge.excluded ? pigment.RouteMap.drawPathsGFillColor2 : pigment.RouteMap.drawPathsGFillColor3 :
                edge.visited ? pigment.RouteMap.drawPathsGFillColor4 : edge.excluded ? pigment.RouteMap.drawPathsGFillColor5 : field ? pigment.RouteMap.drawPathsGFillColor6 : pigment.RouteMap.drawPathsGFillColor7);
            const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 12);
            for (let i = 1; i < steps; i++) {
                const t = i / steps;
                const x = a.x + (b.x - a.x) * t + Math.sin(Math.PI * t) * Math.sin(a.x * .1) * 7;
                g.circle(x, a.y + (b.y - a.y) * t, edge.visited || edge.available ? 2.1 : 1.5);
                g.fill();
            }
        }
    }
    private drawTideLines(g: Graphics, height: number): void {
        // Former shorelines and gauge ticks stay outside the playable routes.
        for (const side of [-1, 1]) {
            g.strokeColor = inkColor(pigment.RouteMap.drawTideLinesGStrokeColor);
            for (let band = 0; band < 3; band++) {
                g.lineWidth = band ? 1 : 2;
                for (let y = 0; y <= height; y += 32) {
                    const x =
                        side *
                        (408 +
                            28 * band +
                            48 * Math.sin(y / 174 + side) +
                            22 * Math.sin(y / 63 + band / 5));
                    if (y === 0) g.moveTo(x, 0);
                    else g.lineTo(x, -y);
                }
                g.stroke();
            }
            for (let y = 24; y < height; y += 32) {
                g.moveTo(side * 530, -y);
                g.lineTo(side * (y % 128 === 24 ? 512 : 522), -y);
                g.stroke();
            }
        }
    }
    inspect(): object {
        if (this.lastGame?.extractionMap && this.onion) {
            return this.onion.inspect() ?? {};
        }
        return { points: this.model?.points, edges: this.model?.edges, choices: this.model?.choices,
            campfireSteps: this.model?.campfireSteps, scrollOffset: this.scroll?.getScrollOffset(), focus: this.focusKey };
    }
}
