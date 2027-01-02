import { Graphics, Node } from 'cc';
import type {
    ParchmentEdgeView as Edge,
    ParchmentMapViewModel as Model,
} from './ExtractionMapViewModel';
import { hex, makeNode, makeSprite } from './MapGraphics';
import {
    compactTerrace,
    placeGlyph,
    terraceFrame,
    type Landmark,
    type TerrainFilter,
} from './TerraceArt';
import { terraceGap, terraceGlyphSize } from './TerraceLayout';
import theme from '../../../config/presentation/terrace.json';

import { TerraceFeedback } from './TerraceFeedback';
import type { TerraceMist } from './TerraceMist';

const { size, offsetHero, clearedAlpha } = theme.landmarks;

function trail(g: Graphics, e: Edge, compact: boolean, focused = false) {
    const styles = theme.routes;
    const style = e.next ? styles.next : e.state === 'gate' ? styles.revealed : styles[e.state];
    const dx = e.x2 - e.x1,
        dy = e.y2 - e.y1;
    const length = Math.hypot(dx, dy);
    if (!length) return;

    // Leave room for the icon and its cast shadow. On short links give up padding before losing the dash.
    const from = terraceGap(e.fromMargin, e.next);
    const to = terraceGap(e.toMargin, e.next);
    const fit = Math.max(0, Math.min(1, (length - style.dash) / (from + to)));
    const span = length - (from + to) * fit;
    const count = Math.max(1, Math.round((span + style.gap) / (style.dash + style.gap)));
    const dash = (span - (count - 1) * style.gap) / count;

    // Redistribute any remainder evenly. A clipped last segment would look like a dot.
    const stroke = (color: string, alpha: number, width: number) => {
        g.strokeColor = hex(color, alpha);
        g.lineWidth = width;
        for (let i = 0; i < count; i++) {
            const a = (from * fit + i * (dash + style.gap)) / length;
            const b = a + dash / length;
            g.moveTo(e.x1 + a * dx, e.y1 + a * dy);
            g.lineTo(e.x1 + b * dx, e.y1 + b * dy);
        }
        g.stroke();
    };
    const width = style.width * (focused ? 1.36 : 1) * (compact ? 1.5 : 1);
    stroke(styles.shadow, Math.round(style.alpha * 0.68), width + 2 * styles.shadowWidth);
    stroke(focused ? '#fff1bd' : style.tint, style.alpha, width);
}

function groundLight(
    ground: Node,
    kind: 'contact' | 'ice' | 'ember' | 'moon',
    x: number,
    y: number,
    width: number,
    height: number,
    alpha = 255
) {
    const light = makeSprite(
        ground,
        kind,
        terraceFrame(kind),
        width,
        height,
        hex('#ffffff', alpha)
    );
    light.node.setPosition(x, y);
    return light.node;
}

/** All world elements are children of the same camera. Unknown rooms share an anonymous mark. */
export function paintTerrace(parent: Node, m: Model, mask: TerraceMist, filter: TerrainFilter) {
    const compact = m.designWidth < 680 || compactTerrace();
    const w = m.worldHalfWidth * 2,
        h = m.worldHalfHeight * 2;
    const painting = makeSprite(parent, 'StarlitTerrace', terraceFrame('painting'), w + 2, h + 2);
    filter.bind(painting, w + 2, h + 2);
    const mist = makeNode(parent, 'ExplorationFog');
    const reveal = mask.draw(mist, m);
    for (const region of m.fogClouds) {
        for (const p of region.puffCenters) {
            const fog = makeSprite(
                mist,
                'Mist',
                terraceFrame('mist'),
                p.width * 0.78,
                p.height * 0.78,
                hex('#748ea7', 32)
            );
            fog.node.setPosition(p.x, p.y);
            fog.node.angle = p.angle;
        }
    }
    // Only a fitted overview can expose the extra space above/below the art.
    // Fade the two outer edges without darkening the roads or their icons.
    if (m.overviewZoom * h < m.scrollHeight - 0.1) {
        const falloff = makeNode(parent, 'MapEdges').addComponent(Graphics);
        const depth = h * 0.108;
        for (let i = 0; i < 28; i++) {
            const d = (depth * i) / 28;
            falloff.fillColor = hex('#060d18', Math.round(245 * (1 - i / 28) ** 2));
            for (const y of [h / 2 - d - depth / 28, -h / 2 + d])
                falloff.rect(-w / 2 - 1, y, w + 2, depth / 28 + 0.3);
            falloff.fill();
        }
    }
    const feedback = new TerraceFeedback(m, filter);
    const routes = makeNode(parent, 'Routes');
    const trails = routes.addComponent(Graphics);
    trails.lineCap = Graphics.LineCap.BUTT;
    const ground = makeNode(parent, 'Light');
    const sprites = makeNode(parent, 'Landmarks');
    for (const edge of m.edges) {
        const locked = edge.state === 'gate';
        const halfwayX = (edge.x1 + edge.x2) / 2,
            halfwayY = (edge.y1 + edge.y2) / 2;
        const path = locked ? { ...edge, x2: halfwayX, y2: halfwayY, toMargin: 23 } : edge;
        let layer = routes;
        let pen = trails;
        const previous = reveal?.edges.get(edge.id);
        if (reveal && previous && previous.state !== edge.state) {
            const old = makeNode(routes, 'FadingTrail').addComponent(Graphics);
            old.lineCap = Graphics.LineCap.BUTT;
            if (previous.state === 'gate') {
                trail(old, { ...previous, x2: halfwayX, y2: halfwayY, toMargin: 23 }, compact);
                trail(
                    old,
                    {
                        ...previous,
                        x1: halfwayX,
                        y1: halfwayY,
                        fromMargin: 24,
                        state: 'fog',
                        next: false,
                    },
                    compact
                );
            } else trail(old, previous, compact);
            reveal.fade(old.node, halfwayX, halfwayY, true);
            layer = makeNode(routes, 'OpeningTrail');
            reveal.fade(layer, halfwayX, halfwayY);
            if (!edge.next || locked) {
                pen = layer.addComponent(Graphics);
                pen.lineCap = Graphics.LineCap.BUTT;
            }
        }
        if (edge.next) {
            const key = locked ? 'gate-' + edge.id : 'node-' + edge.destination;
            const base = makeNode(layer, 'Path-' + key).addComponent(Graphics);
            const lit = makeNode(layer, 'Focus-' + key).addComponent(Graphics);
            base.lineCap = lit.lineCap = Graphics.LineCap.BUTT;
            trail(base, path, compact);
            trail(lit, path, compact, true);
            feedback.link(key, base.node, lit.node);
        } else trail(pen, path, compact);
        if (locked) {
            trail(
                pen,
                { ...edge, x1: halfwayX, y1: halfwayY, fromMargin: 24, state: 'fog', next: false },
                compact
            );
        }
    }
    const draw = (
        kind: Landmark,
        name: string,
        x: number,
        y: number,
        available: boolean,
        faded = false,
        extent = terraceGlyphSize(kind, available, compact),
        high = false
    ) => {
        const alpha = faded ? clearedAlpha : 255;
        const firstLight = ground.children.length;
        const base = kind === 'chest' || kind === 'relicChest' ? 0.27 : 0.36;
        const shade = groundLight(
            ground,
            'contact',
            x + extent * 0.065,
            y - extent * base,
            extent * 1.35,
            extent * 0.44,
            Math.round(alpha * 0.7)
        );
        let light: Node | undefined;
        if (!faded) {
            if (kind === 'campfire') groundLight(ground, 'ember', x, y - 5, 86, 61);
            if (kind === 'relicChest') groundLight(ground, 'moon', x, y, 80, 60);
            if (kind === 'hero' || kind === 'rift')
                light = groundLight(ground, 'ice', x, y - 3, extent * 1.57, extent * 1.37);
            if (kind === 'boss')
                groundLight(ground, 'moon', x, y - 2, extent * 1.83, extent * 1.46);
        }
        if (available) {
            light = groundLight(
                ground,
                'moon',
                x,
                y - extent * 0.27,
                extent * 2.34,
                extent * 0.96,
                theme.interface.reachLight
            );
            light.name = 'PathLight';
        }
        const opened = faded && kind === 'relicChest';
        const glyph = high ? 'gateHigh' : opened ? 'openedChest' : kind;
        const icon = placeGlyph(
            sprites,
            glyph,
            x,
            y,
            opened ? extent * theme.landmarks.coverage : extent,
            name,
            alpha
        );
        if (reveal?.isNew(name)) {
            if (kind !== 'gate') {
                const dot = placeGlyph(
                    sprites,
                    'hidden',
                    x,
                    y,
                    terraceGlyphSize('hidden', false, compact),
                    'FadingMarker',
                    theme.interface.hiddenAlpha
                );
                reveal.fade(dot, x, y, true);
            }
            reveal.fade(icon, x, y);
            for (let i = firstLight; i < ground.children.length; ++i)
                reveal.fade(ground.children[i], x, y);
        }
        feedback.mark(icon, shade, extent, light);
        return icon;
    };
    for (const n of m.nodes) {
        const { x, y, role } = n;
        const landmark = role === 'boss' || role === 'rift';
        if (!n.revealed && !landmark) {
            placeGlyph(
                sprites,
                'hidden',
                x,
                y,
                terraceGlyphSize('hidden', false, compact),
                'fog-' + n.id,
                theme.interface.hiddenAlpha
            );
            continue;
        }
        if (!n.current || landmark) {
            draw(role, 'node-' + n.id, x, y, !n.current && n.reachable, n.cleared && !landmark);
        }
        if (n.current) {
            const px = x + (landmark ? size[role] * offsetHero.x : 0);
            const py = y + (landmark ? size[role] * offsetHero.y : 0);
            const flag = draw(
                'hero',
                'hero-token',
                px,
                py,
                false,
                false,
                landmark ? offsetHero.size : terraceGlyphSize('hero', false, compact)
            );
            if (n.pendingLoot) {
                const loot = placeGlyph(flag, 'deck', 19, -13, compact ? 39 : 33, 'PendingLoot');
                loot.angle = -9;
            }
        }
    }
    for (const g of m.gates) {
        draw(
            'gate',
            'gate-' + g.edgeId,
            g.x,
            g.y,
            g.adjacent,
            false,
            terraceGlyphSize('gate', g.adjacent, compact),
            g.targetDanger === 'high'
        );
    }
    return feedback;
}
