import {
    EffectAsset,
    Graphics,
    Material,
    Node,
    Sprite,
    SpriteFrame,
    UIOpacity,
    UITransform,
    Vec4,
} from 'cc';
import layout from '../../../config/presentation/battle-breeze.json';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
import { WindDetails, type WindSpec } from './WindDetails';

const { width, height } = layout;
const sheets: Readonly<Record<string, readonly number[][]>> = layout.sheets;
type Branch = WindSpec['branches'][number] & { node: Node };

function child(parent: Node, name: string, w: number, h: number) {
    const n = new Node(name);
    n.layer = parent.layer;
    n.parent = parent;
    n.addComponent(UITransform).setContentSize(w, h);
    return n;
}

/** One continuous Cocos layer stack for an encounter and its rewards. */
export class WindScene {
    private readonly root = new Node('BattleBreeze');
    private readonly light = new Material();
    private readonly foliage = new Material();
    private readonly air = new Vec4();
    private readonly wind = new Vec4();
    private readonly sprites: { sprite: Sprite; opacity: number }[] = [];
    private readonly branches: Branch[] = [];
    private readonly tiles: SpriteFrame[] = [];
    private readonly details: WindDetails;
    private readonly opacity: UIOpacity;
    private source?: Sprite;
    private size?: UITransform;
    private fadeTime = 0;
    private w = 0;
    private h = 0;

    constructor(
        private readonly spec: WindSpec,
        effect: EffectAsset,
        frames: ReadonlyMap<string, SpriteFrame>,
        layer: number,
        public elapsed = 0
    ) {
        try {
            this.root.layer = layer;
            this.root.addComponent(UITransform).setContentSize(width, height);
            this.opacity = this.root.addComponent(UIOpacity);
            this.light.initialize({ effectAsset: effect });
            this.foliage.initialize({ effectAsset: effect, defines: { SPRIG: true } });
            if (!this.light.passes.length || !this.foliage.passes.length)
                throw new Error('Missing battle material pass: ' + spec.effect);
            if (spec.terrain) this.configureTerrain(spec.terrain);
            const atlas = frames.get(spec.atlas)!;
            const cuts = sheets[spec.atlas];
            for (const [x, y, w, h] of cuts) {
                if (
                    x < 0 ||
                    y < 0 ||
                    w <= 0 ||
                    h <= 0 ||
                    x + w > atlas.originalSize.width ||
                    y + h > atlas.originalSize.height
                )
                    throw new Error('Invalid sprite bounds: ' + spec.atlas);
                this.tiles.push(sliceAtlasFrame(atlas, x, y, w, h));
            }
            for (const key of spec.planes)
                this.paint(key, frames.get(key)!, width, height, this.light);
            for (const key of spec.still) this.paint(key, frames.get(key)!, width, height);
            for (const b of spec.branches) {
                const [, , w, h, ox, oy] = cuts[b.tile];
                const span = Math.abs(b.span);
                const node = this.paint(
                    b.label,
                    this.tiles[b.tile],
                    span,
                    (h * span) / w,
                    this.foliage,
                    'opacity' in b ? b.opacity : 1
                );
                node.getComponent(UITransform)!.setAnchorPoint(ox / w, 1 - oy / h);
                node.setScale(Math.sign(b.span), 1, 1);
                node.setPosition(b.x - width / 2, height / 2 - b.y);
                this.branches.push({ ...b, node });
            }
            for (const key of spec.foreground) this.paint(key, frames.get(key)!, width, height);
            const air = child(this.root, 'GrassAndAir', width, height);
            air.setPosition(-width / 2, height / 2);
            air.setScale(1, -1, 1);
            this.details = new WindDetails(air.addComponent(Graphics), spec);
        } catch (error) {
            // The constructor can fail after creating a subset of the layers.
            this.dispose();
            throw error;
        }
    }

    private configureTerrain(area: NonNullable<WindSpec['terrain']>) {
        const local = 'sky' in area;
        this.light.setProperty(
            'terrain',
            new Vec4(Number(area.shore), area.water, area.clouds, Number(local))
        );
        // Preserve the painted masks on the original cliff and curved lakeshore.
        if (!local) return;
        const set = (name: string, [x, y, w, h]: number[]) =>
            this.light.setProperty(name, new Vec4(x, y, w, h));
        set('skyRegion', area.sky);
        set('mistRegion', area.valley);
        if ('pool' in area) {
            set('waterBounds', area.pool);
            set('reflection', area.sheen);
        }
    }

    private paint(
        name: string,
        frame: SpriteFrame,
        w: number,
        h: number,
        material?: Material,
        opacity = 1
    ): Node {
        const node = child(this.root, name, w, h);
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
        if (material) sprite.customMaterial = material;
        this.sprites.push({ sprite, opacity });
        return node;
    }

    attach(target: Sprite): void {
        if (this.source === target) return;
        if (this.source?.isValid) this.source.enabled = true;
        this.source = target;
        this.size = target.node.getComponent(UITransform)!;
        this.root.parent = target.node;
        for (const { sprite, opacity } of this.sprites) {
            const tint = target.color.clone();
            tint.a = Math.round(tint.a * opacity);
            sprite.color = tint;
        }
        this.w = this.h = 0;
        this.draw(0);
    }

    draw(dt: number): void {
        if (!this.size || !this.source) return;
        if (this.w !== this.size.width || this.h !== this.size.height) {
            this.w = this.size.width;
            this.h = this.size.height;
            this.root.setScale(this.w / width, this.h / height, 1);
        }
        this.elapsed += dt;
        const p = this.spec;
        const t = this.elapsed * p.windSpeed;
        // Fade over the still fallback once, not on redraws or reward handoff.
        this.fadeTime += dt;
        const a = Math.min(1, this.fadeTime / 0.26);
        if (this.opacity.opacity !== 255 || a < 1 || this.source.enabled) {
            this.opacity.opacity = Math.round(255 * a * a * (3 - 2 * a));
            this.source.enabled = a < 1;
        }
        const age = (t + 0.35) % p.gustPeriod,
            front = (age - 1.1) / p.gustTravel;
        const gust = p.gust * Math.sin(Math.min(1, age / p.gustDuration) * Math.PI) ** 2;
        for (const b of this.branches) {
            const u = t - b.x * 0.0011;
            const push = Math.max(0, 1 - Math.abs((b.x + b.span * 0.68) / width - front) * 2.73);
            const drift = Math.sin(u * 1.51 + b.phase) + 0.39 * Math.sin(u * 3.12 + b.phase * 1.27);
            b.node.angle =
                -b.angle +
                (0.74 * drift + 1.15 * push * gust) * p.sway * Math.sign(b.span) * b.response;
        }
        this.light.setProperty('air', this.air.set(t, p.light, p.mist, p.glint));
        this.light.setProperty(
            'wind',
            this.wind.set(this.elapsed * p.mistSpeed, gust, front, p.grass)
        );
        this.details.draw(t, front, gust);
    }

    dispose(): void {
        if (this.source?.isValid) this.source.enabled = true;
        if (this.root.isValid) {
            this.root.removeFromParent();
            this.root.destroy();
        }
        this.light.destroy();
        this.foliage.destroy();
        for (const frame of this.tiles) frame.destroy();
    }
}
