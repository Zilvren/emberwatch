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
} from 'cc';
import layout from '../../../config/presentation/terrace.json';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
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
            load(mapArtPath('fogWisp')),
            prepareDetail(),
            load(layout.relicSheet.resource),
        ]).then(([painting, sheet, fog, effect, relics]) => {
            if (effect) {
                effect.addRef();
                detail = effect;
            }
            frames.set('painting', painting);
            frames.set('mist', fog);
            const cuts = layout.relicSheet.frames;
            for (const key of Object.keys(cuts) as (keyof typeof cuts)[]) {
                const [x, y, width, height] = cuts[key];
                const frame = sliceAtlasFrame(relics, x, y, width, height);
                frame.name = 'relic-' + key;
                frames.set(key, frame);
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
    key: Glyph | 'painting' | 'mist' | 'contact' | 'ember' | 'ice' | 'moon' | keyof typeof layout.relicSheet.frames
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
    g.lineWidth = 4.5;
    g.strokeColor = hex('#17212b', 212);
    g.circle(x, y, r);
    g.stroke();
    g.lineWidth = 2.3;
    g.strokeColor = hex('#ffe1a0');
    g.circle(x, y, r);
    g.stroke();
    g.fillColor = hex('#ffe4ab');
    g.moveTo(x - 6, y + r + 7);
    g.lineTo(x, y + r - 2);
    g.lineTo(x + 6, y + r + 7);
    g.close();
    g.fill();
    g.moveTo(x - 3, y - r);
    g.lineTo(x, y - r + 3);
    g.lineTo(x + 3, y - r);
    g.lineTo(x, y - r - 3);
    g.close();
    g.fill();
}
