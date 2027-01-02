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
import samples from '../../../config/catalogs/meadow-blooms.json';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
import { WindDetails, type WindSpec } from './WindDetails';
import { bloomRig, BranchWind } from './BranchWind';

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
    private readonly breeze: BranchWind;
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
        this.breeze = new BranchWind(spec);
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
            const meadow = spec.atlas === layout.scavenge.atlas;
            const { cuts, branches } = meadow
                ? bloomRig(samples)
                : { cuts: sheets[spec.atlas], branches: spec.branches };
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
            if (meadow) {
                // Hide only the original, stationary copies of the moving blooms.
                const h = samples.height - samples.top;
                const bed = sliceAtlasFrame(atlas, 0, 0, samples.width, h);
                this.tiles.push(bed);
                const cover = this.paint('FlowerBed', bed, width, h * height / samples.height, this.foliage);
                cover.setPosition(0, -samples.top * height / (2 * samples.height));
            }
            for (const b of branches) {
                const [, , w, h, ox, oy] = cuts[b.tile];
                const span = Math.abs(b.span);
                const node = this.paint(
                    b.label,
                    this.tiles[b.tile],
                    span,
                    meadow ? h * height / samples.height : (h * span) / w,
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
        this.breeze.sample(this.elapsed);
        const { time: t, front, gust } = this.breeze;
        // Fade over the still fallback once, not on redraws or reward handoff.
        this.fadeTime += dt;
        const a = Math.min(1, this.fadeTime / 0.26);
        if (this.opacity.opacity !== 255 || a < 1 || this.source.enabled) {
            this.opacity.opacity = Math.round(255 * a * a * (3 - 2 * a));
            this.source.enabled = a < 1;
        }
        for (const b of this.branches) b.node.angle = this.breeze.angle(b);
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
