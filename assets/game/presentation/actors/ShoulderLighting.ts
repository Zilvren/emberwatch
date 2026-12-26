import { Color, EffectAsset, Graphics, Material, resources, Sprite, UITransform, Vec4 } from 'cc';
import lighting from '../../../config/presentation/shoulder-lighting.json';

const { surface } = lighting;
let effect: EffectAsset | undefined;

export function prepareSurfaceLight(): Promise<void> {
    if (effect) return Promise.resolve();
    return new Promise(resolve => {
        resources.load(surface.effect, EffectAsset, (error, asset) => {
            if (error || !asset) console.warn('[battle] Surface lighting unavailable', error);
            else {
                asset.addRef();
                effect = asset;
            }
            resolve();
        });
    });
}

/** The same tile can appear at several sizes. Keep uniforms local to the sprite. */
export class ShoulderLighting {
    private readonly materials = new Map<Sprite, Material>();
    private readonly soft = new Color(...surface.shadow.penumbra);
    private readonly dark = new Color(...surface.shadow.contact);

    apply(sprite: Sprite, layer: 'room' | 'hero' | 'opponent'): void {
        const frame = sprite.spriteFrame;
        if (!effect || !frame) return;
        let material = this.materials.get(sprite);
        if (!material) {
            material = new Material();
            material.initialize({ effectAsset: effect });
            this.materials.set(sprite, material);
        }
        const { width, height } = sprite.node.getComponent(UITransform)!;
        const [x0, y1, x1, , , y0] = frame.uv;
        const channel = layer === 'room' ? 0 : layer === 'hero' ? 1 : 2;
        material.setProperty('frameRect', new Vec4(x0, y0, x1 - x0, y1 - y0));
        material.setProperty('lighting', new Vec4(surface.strength, channel, 1 / width, 1 / height));
        if (layer === 'room') {
            const { paving, reflection, flame, toneSeparation } = surface.moonlight;
            material.setProperty('moonlight', new Vec4(paving, reflection, flame, toneSeparation));
            material.setProperty('wallDepth', new Vec4(surface.reliefContrast, surface.farHaze, 0, 0));
        }
        sprite.grayscale = false;
        if (sprite.customMaterial !== material) sprite.customMaterial = material;
    }

    groundShadow(shadow: Graphics, width: number): void {
        const { layers } = surface.shadow;
        for (let i = 1; i <= layers; ++i) {
            const r = i / layers;
            shadow.fillColor = this.soft;
            shadow.ellipse(width * .085 * r * surface.strength, 6 - 4*r, width * (.23 + .43*r), 2 + 14*r);
            shadow.fill();
            shadow.fillColor = this.dark;
            shadow.ellipse(0, 7, width * (.20 + .29*r), 1 + 6*r);
            shadow.fill();
        }
    }

    dispose(): void {
        for (const material of this.materials.values()) material.destroy();
        this.materials.clear();
    }
}
