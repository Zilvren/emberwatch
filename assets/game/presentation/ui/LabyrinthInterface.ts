import { pigment, inkColor } from '../Palette';
import { fixedLabels } from '../../core/content/GameText';
import { POPUP_KEYS, SCREEN_KEYS } from './ViewBindings';
import { Color, JsonAsset, Label, Node, SpriteFrame } from 'cc';
import { SceneAtmosphere } from '../effects/SceneAtmosphere';
import { FieldPanel } from '../primitives/FieldPanel';
import { GraphicShape, ShapeGraphic } from '../primitives/ShapeGraphic';
import { PaperPanel } from '../primitives/PaperPanel';
import { SceneShade } from '../primitives/SceneShade';
import { ButtonPresentation } from './ButtonPresentation';
import { CommonPanel } from './CommonPanel';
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
            label.color = color(palette.ink);
            label.outlineColor = inkColor(pigment.LabyrinthInterface.installLabyrinthInterfaceLabelOutlineColor);
        }
        for (const panel of root.getComponentsInChildren(PaperPanel)) {
            if (!panel.enabled) continue;
            panel.fill = color(palette.paper);
            panel.line = color(palette.line);
            panel.innerLine = color(palette.lineSoft);
            panel.metalTrim = true;
            panel.corner = 8;
            panel.redraw();
        }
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
    paint(scene.hud);
    for (const key of SCREEN_KEYS) {
        const screen = scene.screens[key];
        if (key === 'rest') continue;
        if (key !== 'camp' && !isCampPage(key)) paint(screen);
        if (isCampPage(key)) continue;
        for (const shade of screen.getComponentsInChildren(SceneShade)) {
            shade.top = 0;
            shade.redraw();
        }
    }
    for (const key of POPUP_KEYS) {
        if (key !== 'camp-station' && key !== 'recipes' && key !== 'supply-bag') paint(scene.popups[key]);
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
