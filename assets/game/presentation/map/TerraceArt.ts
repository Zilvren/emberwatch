import { mapArtPath } from '../IllustrationCatalog';
import { hex, makeSprite } from './MapGraphics';
import {
    director,
    EffectAsset,
    Graphics,
    Material,
    Node,
    resources,
    Sprite,
    SpriteFrame,
    Vec4,
    view,
} from 'cc';
import layout from '../../../config/presentation/terrace.json';
import { TerraceForest } from './TerraceForest';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
import { terraceControlCuts } from './TerraceLayout';
import { forestCuts } from './TerraceCanopy';
import type { ExtractionNodeRole } from '../../core/content/ExtractionMap';

export type Landmark = ExtractionNodeRole | 'hero' | 'gate' | 'hidden';
export type Glyph =
    | Landmark
    | 'openedChest'
    | 'hp'
    | 'supplies'
    | 'deck'
    | 'bag'
    | 'settings'
    | 'floor'
    | 'overview'
    | 'locate'
    | 'legend';
const frames = new Map<string, SpriteFrame>();
let ready: Promise<void> | undefined;
let detail: EffectAsset | undefined;
const forestFrames: SpriteFrame[] = [];
function prepareDetail(): Promise<EffectAsset | null> {
    return new Promise((resolve) =>
        resources.load(layout.detailEffect, EffectAsset, (err, asset) => {
            if (err) console.warn('Terrain detail unavailable', err);
            resolve(err ? null : asset);
        })
    );
}

/** Keep the two independent cameras (exploration and read-only) on separate uniforms. */
export class TerrainFilter {
    private material?: Material;
    private readonly tuning = new Vec4();
    private readonly motionQuery = typeof matchMedia === 'function'
        ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    private readonly clock = new Vec4(0, 1, 0, 0);
    readonly forest = new TerraceForest();
    private elapsed = 0;

    bind(sprite: Sprite, width: number, height: number) {
        this.forest.bind(sprite.node.parent!, width, height, forestFrames);
        if (!detail) return;
        if (!this.material) {
            this.material = new Material();
            this.material.initialize({ effectAsset: detail });
            const { width, height } = sprite.spriteFrame!.texture;
            this.tuning.set(1 / width, 1 / height, layout.edgeGain, 0);
            this.material.setProperty('sampling', this.tuning);
            const { grass, water, haze, motes } = layout.ambience;
            this.material.setProperty('ambience', new Vec4(grass, water, haze, motes));
            this.update(0); // Also write the static sentinel on a reduced-motion first frame.
        }
        sprite.customMaterial = this.material;
    }
    resize(screenWidth: number, screenHeight: number) {
        if (!this.material) return;
        const ratio = Math.max(screenWidth * this.tuning.x, screenHeight * this.tuning.y);
        if (this.tuning.w === ratio) return;
        this.tuning.w = ratio;
        this.material.setProperty('sampling', this.tuning);
        // The high and low resolution paintings share the same map-space distances.
        this.clock.y = 3840 / Math.max(1, screenWidth);
    }

    update(dt: number): void {
        const { speed, trees, grass, water, haze, motes } = layout.ambience;
        if (this.motionQuery?.matches || !speed || !(grass || trees || water || haze || motes)) {
            this.forest.update(this.elapsed, 0);
            if (this.clock.x < 0) return;
            this.clock.x = -1;
        } else {
            // The water and grass repeat in 48 s. The forest keeps its own
            // battle cadence across that boundary, with no phase reset.
            this.elapsed += Math.min(dt, 0.1) * speed;
            const phase = (this.elapsed % 48) * (Math.PI * 2 / 48);
            this.clock.x = phase;
            this.clock.z = Math.sin(phase * 2);
            this.clock.w = Math.cos(phase * 3);
            this.forest.update(this.elapsed, trees);
        }
        this.material?.setProperty('weatherClock', this.clock);
    }
    destroy() {
        this.forest.destroy();
        this.material?.destroy();
        this.material = undefined;
    }
}

function load(path: string): Promise<SpriteFrame> {
    return new Promise((resolve, reject) =>
        resources.load(path + '/spriteFrame', SpriteFrame, (err, frame) => {
            if (err || !frame) reject(err ?? new Error('Missing map art: ' + path));
            else {
                frame.addRef();
                resolve(frame);
            }
        })
    );
}

async function loadTerrain(): Promise<SpriteFrame> {
    const maxSize = director.root?.device.capabilities.maxTextureSize ?? 0;
    if (maxSize < layout.backgroundWidth) return load(layout.fallbackBackground);
    try {
        return await load(layout.background);
    } catch (error) {
        console.warn('Could not load high-resolution terrain, using original M3', error);
        return load(layout.fallbackBackground);
    }
}

export function prepareTerrace(): Promise<void> {
    if (!ready)
        ready = Promise.all([
            loadTerrain(),
            load(layout.atlas),
            load(mapArtPath('fogWisp')),
            prepareDetail(),
            load(layout.relicSheet.resource),
            load(layout.forest.atlas),
        ]).then(([painting, sheet, fog, effect, relics, woodland]) => {
            if (effect) {
                effect.addRef();
                detail = effect;
            }
            for (const [x, y, w, h] of forestCuts)
                forestFrames.push(sliceAtlasFrame(woodland, x, y, w, h));
            frames.set('painting', painting);
            frames.set('mist', fog);
            const cuts = layout.relicSheet.frames;
            for (const key of Object.keys(cuts) as (keyof typeof cuts)[]) {
                const [x, y, width, height] = cuts[key];
                const frame = sliceAtlasFrame(relics, x, y, width, height);
                frame.name = 'relic-' + key;
                frames.set(key, frame);
            }
            for (const name of Object.keys(terraceControlCuts) as (keyof typeof terraceControlCuts)[]) {
                const [x,y,w,h] = terraceControlCuts[name];
                const frame = sliceAtlasFrame(sheet, x, y, w, h);
                frame.name = 'terrace-' + name;
                frames.set(name, frame);
            }
            const { columns, tile } = layout;
            layout.glyphs.forEach((key, i) => {
                const frame = sliceAtlasFrame(
                    sheet,
                    (i % columns) * tile + 2,
                    Math.floor(i / columns) * tile + 2,
                    tile - 4,
                    tile - 4
                );
                frame.name = 'terrace-' + key;
                frames.set(key, frame);
            });
        });
    return ready;
}
export function terraceFrame(
    key: Glyph | keyof typeof terraceControlCuts | 'painting' | 'mist' | 'contact' | 'ember' | 'ice' | 'moon' | keyof typeof layout.relicSheet.frames
): SpriteFrame {
    return frames.get(key)!;
}

export function placeGlyph(
    parent: Node,
    key: Glyph,
    x: number,
    y: number,
    size: number,
    name: string,
    alpha = 255
) {
    // Size describes the visible mark, excluding the painted tile's transparent padding.
    const painted = key in layout.landmarks.size && key !== 'hidden' && key !== 'start' && key !== 'relicChest';
    const side = painted ? size / layout.landmarks.coverage : size;
    const cool = key === 'monster' || key === 'chest' || key === 'unknown';
    const tint = cool ? layout.landmarks.coolTint : '#ffffff';
    const sp = makeSprite(parent, name, terraceFrame(key), side, side, hex(tint, alpha));
    sp.node.setPosition(x, y);
    return sp.node;
}

/** Shared between the map and the legend. */
export function drawReachable(g: Graphics, x: number, y: number, r: number) {
    for (const [width, tint, alpha] of [
        [5.2, '#121621', 229], [3.4, '#b68044', 255], [2.1, '#ffe3a3', 255],
    ] as const) {
        g.lineWidth = width;
        g.strokeColor = hex(tint, alpha);
        g.circle(x,y,r);
        g.stroke();
    }
    for (const [tint, half, height, lift] of [
        ['#201b20', 10, 12, 8], ['#f4bb62', 8, 10, 7], ['#fff0c4', 7, 4.4, 7],
    ] as const) {
        g.fillColor = hex(tint);
        g.moveTo(x - half, y + r + lift);
        g.lineTo(x + half, y + r + lift);
        g.lineTo(x, y + r + lift - height);
        g.close();
        g.fill();
    }
}

export function compactTerrace(): boolean {
    return view.getVisibleSize().height * view.getScaleY() / view.getDevicePixelRatio() < 560;
}
