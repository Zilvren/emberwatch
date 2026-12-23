import { Graphics, Label, Node, SpriteFrame, Texture2D } from 'cc';
import type {
    ParchmentEdgeView as Edge,
    ParchmentMapViewModel as Model,
} from './ExtractionMapViewModel';
import { hex, makeLabel, makeNode, makeSprite } from './MapGraphics';
import { placeGlyph, terraceFrame, type Glyph, type TerrainFilter } from './TerraceArt';
import { mistPixels, type TerraceZone } from './TerraceLayout';

const shade = '#0c1420';
const point = (g: Graphics, x: number, y: number, r: number) => {
    g.circle(x, y, r);
    g.fill();
};

function trail(g: Graphics, e: Edge) {
    const dx = e.x2 - e.x1,
        dy = e.y2 - e.y1,
        length = Math.hypot(dx, dy);
    const hidden = e.state === 'fog',
        walked = e.state === 'explored';
    const span = length - e.fromMargin - e.toMargin;
    if (span < 2) return;
    const step = hidden ? 12 : 10;
    const count = Math.max(1, Math.floor(span / step));
    if (e.next || walked) {
        g.strokeColor = hex(e.next ? '#f1c26a' : '#b6c6ca', e.next ? 112 : 58);
        g.lineWidth = e.next ? 11 : 5;
        g.moveTo(e.x1 + (dx * e.fromMargin) / length, e.y1 + (dy * e.fromMargin) / length);
        g.lineTo(e.x2 - (dx * e.toMargin) / length, e.y2 - (dy * e.toMargin) / length);
        g.stroke();
    }
    const radius = e.next ? 3.5 : hidden ? 2.45 : 2.8;
    const tint = hidden ? '#a3b7cd' : walked ? '#b7d8d8' : e.next ? '#ffda83' : '#f7e9c5';
    for (let i = 0; i < count; i++) {
        const t = (e.fromMargin + ((i + 0.5) * span) / count) / length;
        const x = e.x1 + t * dx,
            y = e.y1 + t * dy;
        g.fillColor = hex(shade, hidden ? 190 : 242);
        point(g, x, y, radius + 1.3);
        g.fillColor = hex(tint, hidden ? 178 : 255);
        point(g, x, y, radius);
    }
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
        makeSprite(parent, 'SectorMist', this.frame!, m.worldHalfWidth * 2, m.worldHalfHeight * 2);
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

function halo(g: Graphics, x: number, y: number, r: number, tint: string) {
    for (let i = 11; i > 0; i--) {
        g.fillColor = hex(tint, 3 + (11 - i) * 2);
        point(g, x, y, (r * i) / 11);
    }
}
function reachable(g: Graphics, x: number, y: number, r: number) {
    halo(g, x, y, r * 1.55, '#fac15a');
    g.lineWidth = 5;
    g.strokeColor = hex('#231c19', 205);
    g.circle(x, y, r);
    g.stroke();
    g.lineWidth = 2.6;
    g.strokeColor = hex('#ffda85');
    g.circle(x, y, r);
    g.stroke();
    g.fillColor = hex('#ffe3a4');
    g.moveTo(x - 6, y + r + 9);
    g.lineTo(x, y + r + 2);
    g.lineTo(x + 6, y + r + 9);
    g.close();
    g.fill();
}

/** All world elements are children of the same camera. Unknown rooms share an anonymous mark. */
export function paintTerrace(parent: Node, m: Model, mask: TerraceMist, filter: TerrainFilter) {
    const w = m.worldHalfWidth * 2,
        h = m.worldHalfHeight * 2;
    const painting = makeSprite(parent, 'StarlitTerrace', terraceFrame('painting'), w + 2, h + 2);
    filter.bind(painting);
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
    const trails = makeNode(parent, 'Routes').addComponent(Graphics);
    const glows = makeNode(parent, 'Light').addComponent(Graphics);
    const sprites = makeNode(parent, 'Landmarks');
    const tags = makeNode(parent, 'ZoneLabels');
    for (const edge of m.edges) {
        if (edge.state === 'gate') {
            // One actual edge with a visible leg and a dimmed extension past the lock.
            const x = (edge.x1 + edge.x2) / 2,
                y = (edge.y1 + edge.y2) / 2;
            trail(trails, { ...edge, x2: x, y2: y });
            trail(trails, {
                ...edge,
                x1: x,
                y1: y,
                fromMargin: 18,
                toMargin: 9,
                state: 'fog',
                next: false,
            });
        } else trail(trails, edge);
    }
    const glyph = (kind: Glyph, x: number, y: number, size: number, name: string, alpha = 255) => {
        glows.fillColor = hex('#020816', 135);
        glows.ellipse(x, y - size * 0.31, size * 0.42, size * 0.15);
        glows.fill();
        placeGlyph(sprites, kind, x, y, size, name, alpha);
    };
    for (const n of m.nodes) {
        const { x, y, role } = n;
        const boss = role === 'boss',
            rift = role === 'rift';
        if (!n.revealed && !boss && !rift) {
            placeGlyph(sprites, 'hidden', x, y, 42, 'fog-' + n.id);
            continue;
        }
        const size = boss ? 69 : rift ? 54 : role === 'elite' ? 47 : 40;
        if (boss) halo(glows, x, y, 62, '#efbe65');
        if (rift) halo(glows, x, y, 44, '#58efe8');
        if (role === 'campfire' && !n.cleared) halo(glows, x, y, 38, '#ff9a43');
        if (n.reachable) reachable(glows, x, y, size * 0.58 + 4);
        if (!n.current || boss || rift) {
            glyph(role, x, y, size, 'node-' + n.id, n.cleared && !boss && !rift ? 157 : 255);
        }
        if (n.current) {
            const offset = boss || rift;
            const px = x - (offset ? size * 0.55 : 0),
                py = y - (offset ? size * 0.35 : 0);
            halo(glows, px, py, 41, '#55cbcb');
            glyph('hero', px, py, offset ? 43 : 57, 'hero-token');
        }
    }
    for (const gate of m.gates) {
        const { x, y } = gate;
        if (gate.adjacent) reachable(glows, x, y, 25);
        glyph('gate', x, y, 37, 'gate-' + gate.edgeId);
        if (gate.targetDanger === 'core') continue;
        const high = gate.targetDanger === 'high';
        const tag = makeNode(tags, 'gate-tag-' + gate.edgeId, 44, 23);
        tag.setPosition(x + gate.badgeDx, y + gate.badgeDy);
        const bg = tag.addComponent(Graphics);
        bg.fillColor = hex(high ? '#922f31' : '#1b6560');
        bg.roundRect(-22, -11, 44, 22, 4);
        bg.fill();
        makeLabel(
            tag,
            'Risk',
            high ? '高危' : '低危',
            15,
            '#fff4e1',
            42,
            22,
            Label.HorizontalAlign.CENTER,
            { bold: true }
        );
    }
}
