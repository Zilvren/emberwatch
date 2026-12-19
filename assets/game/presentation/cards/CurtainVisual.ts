import { EffectAsset, Material, Rect, Size, SpriteFrame, Texture2D, Vec2 } from 'cc';

const frames = new WeakMap<Texture2D, Map<string, SpriteFrame>>();
const materials = new WeakMap<EffectAsset, Map<number, Material>>();

/** The padded atlas tile has no trim or rotation, so cloth and shadow share an origin. */
export function curtainSprite(texture: Texture2D, rect: readonly [number, number, number, number]): SpriteFrame {
    let cache = frames.get(texture);
    if (!cache) {
        cache = new Map();
        frames.set(texture, cache);
    }
    const key = rect.join(',');
    const existing = cache.get(key);
    if (existing) return existing;
    const [x, y, width, height] = rect;
    const frame = new SpriteFrame();
    frame.reset({
        texture,
        rect: new Rect(x, y, width, height),
        originalSize: new Size(width, height),
        offset: new Vec2(0, 0),
        isRotate: false,
    });
    frame.packable = false;
    cache.set(key, frame);
    return frame;
}

/** A handful of shared materials keeps per-type brightness from allocating per card. */
export function curtainMaterial(effect: EffectAsset, brightness: number): Material {
    let cache = materials.get(effect);
    if (!cache) {
        cache = new Map();
        materials.set(effect, cache);
    }
    const existing = cache.get(brightness);
    if (existing) return existing;
    const material = new Material();
    material.initialize({ effectAsset: effect });
    material.setProperty('brightness', brightness);
    cache.set(brightness, material);
    return material;
}
