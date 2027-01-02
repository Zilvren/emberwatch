import { Node, SpriteFrame, Texture2D, UIOpacity } from 'cc';
import type {
    ParchmentMapViewModel as Model,
    ParchmentGateView as Gate,
} from './ExtractionMapViewModel';
import { hex, makeSprite } from './MapGraphics';
import { terraceFrame } from './TerraceArt';
import { mistFront, mistPixels, type TerraceZone } from './TerraceLayout';
import theme from '../../../config/presentation/terrace.json';

/** Only created for a real gate transition. Reveal nearby symbols first,
 * keeping the old anonymous markers visible until their replacements arrive. */
export class TerraceReveal {
    private readonly fades: { opacity: UIOpacity; delay: number; leaving: boolean }[] = [];
    private readonly fresh = new Set<string>();
    private readonly reach: number;
    readonly edges;

    constructor(
        before: Model,
        after: Model,
        private readonly gate: Gate
    ) {
        const sealed = new Set(before.fogClouds.map((c) => c.sectorId));
        const oldLocks = new Set(before.gates.map((g) => g.edgeId));
        this.edges = new Map(before.edges.map((e) => [e.id, e]));
        let reach = 1;
        for (const n of after.nodes) {
            if (!n.revealed || !sealed.has(n.sectorId) || n.role === 'boss' || n.role === 'rift')
                continue;
            this.fresh.add('node-' + n.id);
            reach = Math.max(reach, Math.hypot(gate.x - n.x, gate.y - n.y));
        }
        for (const g of after.gates)
            if (!oldLocks.has(g.edgeId)) this.fresh.add('gate-' + g.edgeId);
        this.reach = reach;
    }

    isNew(name: string) {
        return this.fresh.has(name);
    }

    fade(node: Node, x: number, y: number, leaving = false) {
        const delay = Math.min(
            0.57,
            (0.48 * Math.hypot(this.gate.x - x, this.gate.y - y)) / this.reach
        );
        const opacity = node.addComponent(UIOpacity);
        opacity.opacity = leaving ? 255 : 0;
        this.fades.push({ opacity, delay, leaving });
    }

    tick(t: number) {
        for (const { opacity, delay, leaving } of this.fades) {
            if (!opacity.isValid) continue;
            const u = Math.max(0, Math.min(1, (t - delay) / 0.37));
            const value = Math.round(255 * u * u * (3 - 2 * u));
            opacity.opacity = leaving ? 255 - value : value;
            if (t === 1 && leaving) opacity.node.destroy();
        }
    }
}

/** One low-resolution coverage texture per camera. An explicit, successful
 * unlock arms a wipe. Loading a save or resizing never replays it. */
export class TerraceMist {
    private zones?: readonly TerraceZone[];
    private key = '';
    private texture?: Texture2D;
    private frame?: SpriteFrame;
    private opening?: { gate: Gate; before: Model };
    private animate?: (t: number) => void;
    private elapsed = 0;

    open(gate: Gate, before: Model) {
        if (theme.interface.revealSeconds > 0) this.opening = { gate, before };
    }

    draw(parent: Node, m: Model): TerraceReveal | undefined {
        const zones = m.zones!;
        const hidden = new Set(m.fogClouds.map((r) => r.sectorId));
        const key = [...hidden].join('/');
        let revealArt: TerraceReveal | undefined;
        const opening = this.opening;
        this.opening = undefined;
        this.finish();
        const reveal =
            opening &&
            !hidden.has(opening.gate.targetSectorId) &&
            opening.before.fogClouds.some((c) => c.sectorId === opening.gate.targetSectorId);
        if (!hidden.size && !reveal) return;
        const { columns, rows } = zones[0];
        if (this.zones !== zones) {
            this.destroy();
            this.zones = zones;
            const texture = (this.texture = new Texture2D());
            texture.reset({ width: columns, height: rows, format: Texture2D.PixelFormat.RGBA8888 });
            this.frame = new SpriteFrame();
            this.frame.texture = texture;
            this.frame.packable = false;
        }
        const w = m.worldHalfWidth * 2,
            h = m.worldHalfHeight * 2;
        const sheet = makeSprite(
            parent,
            'SectorMist',
            this.frame!,
            w,
            h,
            hex('#ffffff', theme.interface.mistAlpha)
        );
        const clouds = (regions: Model['fogClouds'], layer: Node) => {
            for (const region of regions)
                for (const p of region.puffCenters) {
                    const fog = makeSprite(
                        layer,
                        'Mist',
                        terraceFrame('mist'),
                        p.width * 0.78,
                        p.height * 0.78,
                        hex('#748ea7', 32)
                    );
                    fog.node.setPosition(p.x, p.y);
                    fog.node.angle = p.angle;
                }
        };
        if (reveal && opening) {
            const { before, gate } = opening;
            revealArt = new TerraceReveal(before, m, gate);
            const from = mistPixels(zones, new Set(before.fogClouds.map((r) => r.sectorId)));
            const to = mistPixels(zones, hidden);
            const sample = mistFront(
                from,
                to,
                columns,
                (0.5 + gate.x / w) * columns,
                (0.5 - gate.y / h) * rows
            );
            const drift = new Node('OpeningMist');
            drift.layer = parent.layer;
            parent.addChild(drift);
            const fade = drift.addComponent(UIOpacity);
            clouds(
                before.fogClouds.filter((c) => !hidden.has(c.sectorId)),
                drift
            );
            this.elapsed = 0;
            this.animate = (t) => {
                this.texture!.uploadData(sample(t));
                revealArt!.tick(t);
                if (drift.isValid) {
                    fade.opacity = Math.round(255 * (1 - t));
                    if (t === 1) drift.destroy();
                }
                if (t === 1 && !hidden.size && sheet.node.isValid) sheet.node.active = false;
            };
            this.animate(0);
        } else if (this.key !== key) this.texture!.uploadData(mistPixels(zones, hidden));
        this.key = key;
        clouds(m.fogClouds, parent);
        return revealArt;
    }

    update(dt: number, reduced: boolean) {
        if (!this.animate) return;
        this.elapsed += dt;
        const duration = theme.interface.revealSeconds;
        if (reduced || this.elapsed >= duration) this.finish();
        else this.animate(this.elapsed / duration);
    }

    private finish() {
        this.animate?.(1);
        this.animate = undefined;
    }

    destroy() {
        this.opening = undefined;
        this.animate = undefined;
        this.frame?.destroy();
        this.texture?.destroy();
        this.frame = undefined;
        this.texture = undefined;
        this.zones = undefined;
        this.key = '';
    }
}
