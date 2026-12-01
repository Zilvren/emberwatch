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

export function installLabyrinthInterface(
    scene: SceneBindings,
    theme: JsonAsset,
    shelter: SpriteFrame | null
): void {
    const palette = theme.json.colors;
    const color = (hex: string) => new Color().fromHEX(hex);
    const paint = (root: Node) => {
        for (const label of root.getComponentsInChildren(Label)) {
            label.color = color(palette.ink);
            label.outlineColor = new Color(27, 20, 31, 225);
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
            button.setDarkSurface(true);
        }
        for (const panel of root.getComponentsInChildren(CommonPanel)) {
            panel.theme = theme;
            if (panel.title) panel.title.fontSize = 27;
        }
        for (const graph of root.getComponentsInChildren(ShapeGraphic)) {
            const name = graph.node.name;
            if (!/shade|backdrop|scrim|^plate$|^panel$|wash|meter|track|gauge/i.test(name)) continue;
            const opacity = graph.fill.a;
            graph.fill = color(/shade|backdrop|scrim|wash/i.test(name) ? '#1b1622' : palette.paper);
            graph.fill.a = opacity;
            if (graph.shape !== GraphicShape.Tiles) graph.redraw();
        }
    };
    paint(scene.hud);
    for (const key of Object.keys(scene.screens)) {
        const screen = scene.screens[key];
        if (key === 'rest') continue;
        if (key !== 'camp' && !isCampPage(key)) paint(screen);
        if (isCampPage(key)) continue;
        for (const shade of screen.getComponentsInChildren(SceneShade)) {
            shade.top = 0;
            shade.redraw();
        }
    }
    for (const key of Object.keys(scene.popups)) {
        if (key !== 'camp-station' && key !== 'recipes' && key !== 'supply-bag') paint(scene.popups[key]);
    }
    const status = scene.hud.getComponent(StatusBar);
    if (status) status.theme = theme;
    for (const key of Object.keys(scene.screens)) {
        const screen = scene.screens[key];
        if (screen === scene.screens.battle) continue;
        const atmosphere = screen.getComponentInChildren(SceneAtmosphere);
        if (atmosphere) atmosphere.labyrinthBackdrop = shelter;
    }
}
