import { makeSprite } from './MapGraphics';
import { Color, director, EffectAsset, Material, Node, resources, Sprite, SpriteFrame, Vec4 } from 'cc';
import layout from '../../core/content/terrace.json';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
import type { ExtractionNodeRole } from '../../core/content/ExtractionMap';

export type Glyph =
    | ExtractionNodeRole
    | 'hero'
    | 'gate'
    | 'hidden'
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
    bind(sprite: Sprite) {
        if (!detail) return;
        if (!this.material) {
            this.material = new Material();
            this.material.initialize({ effectAsset: detail });
            const { width, height } = sprite.spriteFrame!.texture;
            this.tuning.set(1 / width, 1 / height, layout.edgeGain, 0);
            this.material.setProperty('sampling', this.tuning);
        }
        sprite.customMaterial = this.material;
    }
    resize(screenWidth: number, screenHeight: number) {
        if (!this.material) return;
        const ratio = Math.max(screenWidth * this.tuning.x, screenHeight * this.tuning.y);
        if (this.tuning.w === ratio) return;
        this.tuning.w = ratio;
        this.material.setProperty('sampling', this.tuning);
    }
    destroy() {
        this.material?.destroy();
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
            load('art/onion-map/fog-wisp'),
            prepareDetail(),
        ]).then(([painting, sheet, fog, effect]) => {
            if (effect) {
                effect.addRef();
                detail = effect;
            }
            frames.set('painting', painting);
            frames.set('mist', fog);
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
export function terraceFrame(key: Glyph | 'painting' | 'mist'): SpriteFrame {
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
    const sp = makeSprite(parent, name, terraceFrame(key), size, size);
    sp.node.setPosition(x, y);
    if (alpha !== 255) sp.color = new Color(210, 216, 219, alpha);
    return sp.node;
}
