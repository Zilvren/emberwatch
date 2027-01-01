import { Graphics, Label, Node, SpriteFrame, Texture2D } from 'cc';
import type {
    ParchmentEdgeView as Edge,
    ParchmentMapViewModel as Model,
} from './ExtractionMapViewModel';
import { hex, makeLabel, makeNode, makeSprite } from './MapGraphics';
import {
    drawReachable,
    compactTerrace,
    placeGlyph,
    terraceFrame,
    type Landmark,
    type TerrainFilter,
} from './TerraceArt';
import { mistPixels, terraceGap, terraceGlyphSize, type TerraceZone } from './TerraceLayout';
import theme from '../../../config/presentation/terrace.json';

const { size, radius, offsetHero, risk, clearedAlpha } = theme.landmarks;

export function drawSupplyHint(parent: Node, x: number, y: number, range: string) {
    const tag = makeNode(parent, 'SurveySupplies', 58, 22);
    tag.setPosition(x, y - 34);
    const bg = tag.addComponent(Graphics);
    bg.fillColor = hex(risk.background, 222);
    bg.roundRect(-29, -11, 58, 22, 5);
    bg.fill();
    const label = makeLabel(tag, 'Range', '+' + range, 60, '#FFE2A2', 222, 82);
    label.node.setScale(0.25, 0.25, 1);
}

function trail(g: Graphics, e: Edge, compact: boolean) {
    const styles = theme.routes;
    const style = e.next ? styles.next : e.state === 'gate' ? styles.revealed : styles[e.state];
    const dx = e.x2 - e.x1,
        dy = e.y2 - e.y1;
    const length = Math.hypot(dx, dy);
    if (!length) return;

    // Leave room for the action ring. On short links give up padding before losing the dash.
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
    const width = style.width * (compact ? 1.5 : 1);
    stroke(styles.shadow, Math.round(style.alpha * .68), width + 2 * styles.shadowWidth);
    stroke(style.tint, style.alpha, width);
}

// One reusable mask per map view, independent of the terrain texture and icon atlas.
export class TerraceMist {
    private zones?: readonly TerraceZone[];
    private hiddenKey = '';
    private texture?: Texture2D;
    private frame?: SpriteFrame;

    draw(parent: Node, m: Model) {
        const zones = m.zones!;
        const hidden = new Set(m.fogClouds.map((region) => region.sectorId));
        if (!zones.some((zone) => hidden.has(zone.id))) return;
        const key = m.fogClouds.map((region) => region.sectorId).join('/');
        if (this.zones !== zones) {
            this.destroy();
            this.zones = zones;
            const { columns, rows } = zones[0];
            const texture = (this.texture = new Texture2D());
            texture.reset({ width: columns, height: rows, format: Texture2D.PixelFormat.RGBA8888 });
            const frame = (this.frame = new SpriteFrame());
            frame.texture = texture;
            frame.packable = false;
        }
        if (this.hiddenKey !== key) {
            this.texture!.uploadData(mistPixels(zones, hidden));
            this.hiddenKey = key;
        }
        makeSprite(parent, 'SectorMist', this.frame!, m.worldHalfWidth * 2, m.worldHalfHeight * 2, hex('#ffffff', theme.interface.mistAlpha));
    }
    destroy() {
        this.frame?.destroy();
        this.texture?.destroy();
        this.frame = undefined;
        this.texture = undefined;
        this.zones = undefined;
        this.hiddenKey = '';
    }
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
}

/** All world elements are children of the same camera. Unknown rooms share an anonymous mark. */
export function paintTerrace(parent: Node, m: Model, mask: TerraceMist, filter: TerrainFilter) {
    const compact = m.designWidth < 680 || compactTerrace();
    const w = m.worldHalfWidth * 2,
        h = m.worldHalfHeight * 2;
    const painting = makeSprite(parent, 'StarlitTerrace', terraceFrame('painting'), w + 2, h + 2);
    filter.bind(painting, w + 2, h + 2);
    const mist = makeNode(parent, 'ExplorationFog');
    mask.draw(mist, m);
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
    if (m.overviewZoom * h < m.scrollHeight - .1) {
        const falloff = makeNode(parent, 'MapEdges').addComponent(Graphics);
        const depth = h * .108;
        for (let i = 0; i < 28; i++) {
            const d = depth * i / 28;
            falloff.fillColor = hex('#060d18', Math.round(245 * (1 - i/28) ** 2));
            for (const y of [h/2 - d - depth/28, -h/2 + d])
                falloff.rect(-w/2 - 1, y, w + 2, depth/28 + .3);
            falloff.fill();
        }
    }
    const trails = makeNode(parent, 'Routes').addComponent(Graphics);
    trails.lineCap = Graphics.LineCap.BUTT;
    const ground = makeNode(parent, 'Light');
    const sprites = makeNode(parent, 'Landmarks');
    const focus = makeNode(parent, 'Available').addComponent(Graphics);
    const tags = makeNode(parent, 'ZoneLabels');
    for (const edge of m.edges) {
        if (edge.state === 'gate') {
            // One actual edge with a visible leg and a dimmed extension past the lock.
            const x = (edge.x1 + edge.x2) / 2,
                y = (edge.y1 + edge.y2) / 2;
            trail(trails, { ...edge, x2: x, y2: y, toMargin: 23 }, compact);
            trail(trails, {
                ...edge,
                x1: x,
                y1: y,
                fromMargin: 24,
                state: 'fog',
                next: false,
            }, compact);
        } else trail(trails, edge, compact);
    }
    const draw = (
        kind: Landmark,
        name: string,
        x: number,
        y: number,
        available: boolean,
        faded = false,
        extent = terraceGlyphSize(kind, available, compact)
    ) => {
        const alpha = faded ? clearedAlpha : 255;
        const base = kind === 'chest' || kind === 'relicChest' ? 0.27 : 0.36;
        groundLight(
            ground,
            'contact',
            x + extent * 0.065,
            y - extent * base,
            extent * 1.35,
            extent * 0.44,
            Math.round(alpha * 0.7)
        );
        if (!faded) {
            if (kind === 'campfire') groundLight(ground, 'ember', x, y - 5, 86, 61);
            if (kind === 'relicChest') groundLight(ground, 'moon', x, y, 80, 60);
            if (kind === 'hero' || kind === 'rift')
                groundLight(ground, 'ice', x, y - 3, extent * 1.57, extent * 1.37);
            if (kind === 'boss' || available)
                groundLight(ground, 'moon', x, y - 2, extent * 1.83, extent * 1.46);
        }
        if (available) {
            const r =
                kind === 'elite' || kind === 'gate' || kind === 'boss' || kind === 'rift'
                    ? radius[kind]
                    : radius.normal;
            drawReachable(focus, x, y, r + (compact ? 3 : 0));
        }
        placeGlyph(sprites, faded && kind === 'relicChest' ? 'openedChest' : kind, x, y, extent, name, alpha);
    };
    for (const n of m.nodes) {
        const { x, y, role } = n;
        const landmark = role === 'boss' || role === 'rift';
        if (!n.revealed && !landmark) {
            placeGlyph(sprites, 'hidden', x, y, terraceGlyphSize('hidden', false, compact),
                'fog-' + n.id, theme.interface.hiddenAlpha);
            continue;
        }
        if (!n.current || landmark) {
            draw(role, 'node-' + n.id, x, y, n.reachable, n.cleared && !landmark);
        }
        if (n.supplyHint) drawSupplyHint(tags, x, y, n.supplyHint);
        if (n.current) {
            // Keep the destination visible when standing at the boss or a rift.
            const px = x + (landmark ? size[role] * offsetHero.x : 0);
            const py = y + (landmark ? size[role] * offsetHero.y : 0);
            draw(
                'hero',
                'hero-token',
                px,
                py,
                false,
                false,
                landmark ? offsetHero.size : terraceGlyphSize('hero', false, compact)
            );
        }
    }
    for (const gate of m.gates) {
        const { x, y } = gate;
        draw('gate', 'gate-' + gate.edgeId, x, y, gate.adjacent);
        if (gate.targetDanger === 'core') continue;
        const high = gate.targetDanger === 'high';
        const tag = makeNode(tags, 'gate-tag-' + gate.edgeId, 46, 23);
        tag.setPosition(x + gate.badgeDx, y + gate.badgeDy);
        const bg = tag.addComponent(Graphics);
        bg.fillColor = hex(risk.background, 196);
        bg.roundRect(-21, -11, 42, 22, 5);
        bg.fill();
        // Rasterize above display size so labels stay crisp at maximum zoom.
        const label = makeLabel(
            tag,
            'Risk',
            high ? '高危' : '低危',
            64,
            high ? risk.high : risk.low,
            176,
            92,
            Label.HorizontalAlign.CENTER,
            { bold: true }
        );
        label.node.setScale(0.25, 0.25, 1);
    }
}
