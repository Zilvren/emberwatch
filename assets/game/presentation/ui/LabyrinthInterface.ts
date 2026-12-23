import { pigment, inkColor } from '../Palette';
import { fixedLabels } from '../../core/content/GameText';
import { POPUP_KEYS, SCREEN_KEYS } from './ViewBindings';
import { Color, JsonAsset, Label, Node, Sprite, SpriteFrame, UITransform } from 'cc';
import { applySerifFont } from '../cards/CardFaceAssets';
import { SceneAtmosphere } from '../effects/SceneAtmosphere';
import { FieldPanel } from '../primitives/FieldPanel';
import { GraphicShape, ShapeGraphic } from '../primitives/ShapeGraphic';
import { PaperPanel } from '../primitives/PaperPanel';
import { SceneShade } from '../primitives/SceneShade';
import { ButtonPresentation } from './ButtonPresentation';
import { CommonPanel } from './CommonPanel';
import { GameView } from './GameView';
import type { SceneBindings } from './GameView';
import { isCampPage } from './CampViewModel';
import { StatusBar } from './StatusBar';

/** Resolve static text once, before dynamic game values and button captions are rendered. */
export function installScreenText(scene: SceneBindings, defeat: Node): void {
    const bind = (key: string, root: Node) => {
        const captions = fixedLabels(key);
        if (!captions) return;
        const counts = new Map<string, number>();
        const visit = (node: Node, path: string) => {
            const label = node.getComponent(Label);
            if (label) {
                const index = counts.get(path) ?? 0;
                counts.set(path, index + 1);
                const text = captions[path + (index ? '#' + index : '')];
                if (typeof text === 'string') label.string = text;
            }
            for (const child of node.children) visit(child, path ? path + '/' + child.name : child.name);
        };
        // A scene host can own GameView itself. Static paths are relative to the prefab
        // mounted inside it, unlike a single child such as DefeatTransition/Caption.
        const child = root.children.length === 1 ? root.children[0] : undefined;
        const prefab = child && root.name === child.name + 'Host' ? child : root;
        visit(prefab, '');
    };
    bind('hud', scene.hud);
    bind('defeat', defeat);
    for (const key of SCREEN_KEYS) bind(key, scene.screens[key]);
    for (const key of POPUP_KEYS) bind(key, scene.popups[key]);
}

export function installLabyrinthInterface(
    scene: SceneBindings,
    theme: JsonAsset,
    shelter: SpriteFrame | null
): void {
    if (!theme.json) throw new Error('缺少界面主题配置。');
    const nativeTheme = theme.json;
    const palette = nativeTheme.colors;
    const color = (hex: string) => new Color().fromHEX(hex);
    const paint = (root: Node) => {
        for (const label of root.getComponentsInChildren(Label)) {
            applySerifFont(label);
            label.color = color(palette.ink);
            label.outlineColor = inkColor(
                pigment.LabyrinthInterface.installLabyrinthInterfaceLabelOutlineColor
            );
        }
        for (const panel of root.getComponentsInChildren(PaperPanel)) {
            if (!panel.enabled) continue;
            if (panel.artwork) {
                panel.artwork.node.active = false;
                panel.artwork = null;
            }
            const safeBox = panel.node.name === 'SafeBox';
            panel.fill = color(safeBox ? '#28211b' : palette.paper);
            panel.line = color(safeBox ? palette.ochre : palette.line);
            panel.innerLine = color(safeBox ? '#9a7d53' : palette.lineSoft);
            panel.metalTrim = true;
            panel.corner = 7;
            panel.redraw();
        }
        const seal = root.getChildByPath('Panel/SettingsSeal')?.getComponent(Sprite);
        if (seal) seal.color = color(palette.ochre);
        for (const panel of root.getComponentsInChildren(FieldPanel)) {
            panel.fill = color(palette.paper);
            panel.line = color(palette.line);
            panel.accent = color(palette.ochre);
            panel.redraw();
        }
        for (const button of root.getComponentsInChildren(ButtonPresentation)) {
            button.theme = theme;
            button.applyThemeMetrics();
            button.setDarkSurface(true);
        }
        for (const panel of root.getComponentsInChildren(CommonPanel)) {
            panel.theme = theme;
            const style = nativeTheme.panel;
            if (panel.title) panel.title.fontSize = style.titleSize;
            if (panel.subtitle) panel.subtitle.fontSize = style.subtitleSize;
            if (panel.body) {
                panel.body.fontSize = style.bodySize;
                panel.body.lineHeight = style.lineHeight;
            }
            const sheet = panel.sheet?.getComponent(PaperPanel);
            if (sheet) {
                sheet.lineWidth = style.lineWidth;
                sheet.redraw();
            }
        }
        for (const graph of root.getComponentsInChildren(ShapeGraphic)) {
            const name = graph.node.name;
            if (!/shade|backdrop|scrim|^plate$|^panel$|wash|meter|track|gauge/i.test(name)) continue;
            const opacity = graph.fill.a;
            graph.fill = color(/shade|backdrop|scrim|wash/i.test(name) ? pigment.LabyrinthInterface.installLabyrinthInterfaceGraphFill : palette.paper);
            if (name === 'ModalBackdrop') {
                graph.fill = color(nativeTheme.panel.backdrop);
                graph.fill.a = nativeTheme.panel.backdropAlpha;
            } else graph.fill.a = opacity;
            if (graph.shape !== GraphicShape.Tiles) graph.redraw();
        }
    };
    const unwrap = (root: Node) => root.getComponentInChildren(GameView)?.node ?? root;
    const unifyCampBack = (header: Node | null) => {
        const back = header?.getChildByName('camp-back');
        if (!back) return;
        const chalk = back.getChildByName('ChalkFocus');
        if (chalk) chalk.active = false;
        const surface = back.getChildByName('ButtonSurface');
        if (surface) {
            for (const extra of surface.children) {
                if (!/Caption$/i.test(extra.name)) extra.active = false;
            }
        }
        paint(back);
        const btn = back.getComponent(ButtonPresentation);
        if (btn) {
            if (btn.panel) {
                btn.panel.enabled = true;
                btn.panel.fill = color(palette.paper);
                btn.panel.line = color(palette.line);
                btn.panel.innerLine = color(palette.lineSoft);
                btn.panel.metalTrim = true;
                btn.panel.corner = 7;
            }
            btn.transparentSurface = false;
            btn.setVariant('secondary');
            btn.resize(138, 40);
        }
    };
    const paintRestScreen = (restHost: Node) => {
        const rest = unwrap(restHost);
        const controls = rest.getChildByName('RestControls');
        if (!controls) return;
        for (const label of controls.getComponentsInChildren(Label)) {
            applySerifFont(label);
            label.enableOutline = false;
            label.color = color(/Description$/i.test(label.node.name) ? palette.muted : palette.ink);
        }
        const done = controls.getChildByName('rest-done');
        if (done) {
            paint(done);
            const btn = done.getComponent(ButtonPresentation);
            if (btn) {
                btn.transparentSurface = false;
                btn.setVariant('secondary');
            }
        }
        const choices = controls.getChildByName('Choices');
        if (!choices) return;
        for (const choice of choices.children) {
            const btn = choice.getComponent(ButtonPresentation);
            const nameplate = choice.getChildByPath('ButtonSurface/Nameplate');
            if (!btn || !nameplate) continue;
            const oldSprite = nameplate.getComponent(Sprite);
            if (oldSprite) oldSprite.enabled = false;
            btn.paintedSurface = null;
            btn.theme = theme;
            btn.setDarkSurface(true);
            let holder = nameplate.getChildByName('UnifiedPlaque');
            if (!holder) {
                holder = new Node('UnifiedPlaque');
                holder.layer = nameplate.layer;
                const npSize = nameplate.getComponent(UITransform)?.contentSize;
                holder
                    .addComponent(UITransform)
                    .setContentSize(npSize ? npSize.width : 164, npSize ? npSize.height : 44);
                nameplate.addChild(holder);
            }
            const plaque = holder.getComponent(PaperPanel) ?? holder.addComponent(PaperPanel);
            plaque.metalTrim = true;
            plaque.corner = 6;
            plaque.lineWidth = 1.15;
            btn.paintDetail = (state) => {
                const lit = state === 'hover' || state === 'focus';
                const down = state === 'pressed';
                const off = state === 'disabled';
                plaque.fill = color(off ? '#1e1d22' : down ? '#2a2119' : lit ? '#3d3023' : '#211f26');
                plaque.fill.a = off ? 210 : 242;
                plaque.line = color(off ? '#4d4746' : lit ? '#f0d39b' : '#b8996b');
                plaque.innerLine = color(off ? '#383436' : lit ? '#ebd09c' : '#735f47');
                plaque.innerLine.a = off ? 70 : 128;
                plaque.redraw();
                if (btn.caption) {
                    btn.caption.enableOutline = false;
                    btn.caption.color = color(off ? '#9a928a' : lit ? '#fff5e0' : '#f4ebd9');
                }
            };
            btn.refreshInteractable();
        }
    };
    paint(scene.hud);
    for (const key of SCREEN_KEYS) {
        const screen = scene.screens[key];
        if (key === 'rest') {
            paintRestScreen(screen);
            continue;
        }
        if (isCampPage(key)) {
            const content = unwrap(screen).getChildByPath('Room/PageContent');
            const header = content?.getChildByName('Header') ?? null;
            if (header) paint(header);
            unifyCampBack(header);
            if (key === 'camp-skills') {
                const detail = content?.getChildByName('Detail');
                if (detail) {
                    const titleStroke = detail.getChildByName('TitleStroke');
                    if (titleStroke) titleStroke.active = false;
                    paint(detail);
                    const learn = detail.getChildByName('camp-learn')?.getComponent(ButtonPresentation);
                    if (learn) {
                        if (learn.paintedSurface) {
                            learn.paintedSurface.node.active = false;
                            learn.paintedSurface = null;
                        }
                        if (learn.panel) learn.panel.enabled = true;
                        learn.transparentSurface = false;
                        learn.setVariant('primary');
                    }
                }
            } else if (content) {
                paint(content);
                unifyCampBack(header);
            }
            continue;
        }
        if (key !== 'camp') paint(screen);
        for (const shade of screen.getComponentsInChildren(SceneShade)) {
            shade.top = 0;
            shade.redraw();
        }
    }
    for (const key of POPUP_KEYS) {
        if (key !== 'recipes') paint(scene.popups[key]);
        if (key === 'settings') {
            const panel = unwrap(scene.popups[key]).getChildByName('Panel');
            const seal = panel?.getChildByName('SettingsSeal')?.getComponent(Sprite);
            if (seal) seal.color = color(palette.ochre);
            for (const btnName of ['audio', 'help']) {
                panel?.getChildByName(btnName)?.getComponent(ButtonPresentation)?.setVariant('secondary');
            }
        }
    }
    const status = scene.hud.getComponent(StatusBar);
    if (status) status.theme = theme;
    for (const key of SCREEN_KEYS) {
        const screen = scene.screens[key];
        if (screen === scene.screens.battle) continue;
        const atmosphere = screen.getComponentInChildren(SceneAtmosphere);
        if (atmosphere) atmosphere.labyrinthBackdrop = shelter;
    }
}
