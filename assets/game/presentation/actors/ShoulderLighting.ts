import { Color, EffectAsset, Graphics, Material, resources, Sprite, UITransform, Vec4 } from 'cc';
import lighting from '../../../config/presentation/shoulder-lighting.json';

const { surface, magician } = lighting;
const portraits: Readonly<Record<string, typeof magician.scenes.surface>> = magician.scenes;
let effect: EffectAsset | undefined;
let portraitEffect: EffectAsset | undefined;

function loadEffect(path: string): Promise<EffectAsset | undefined> {
    return new Promise(resolve => {
        resources.load(path, EffectAsset, (error, asset) => {
            if (error || !asset) {
                console.warn('[battle] Lighting unavailable', path, error);
                resolve(undefined);
                return;
            }
            asset.addRef();
            resolve(asset);
        });
    });
}

export async function prepareSurfaceLight(): Promise<void> {
    [effect, portraitEffect] = await Promise.all([
        effect ?? loadEffect(surface.effect),
        portraitEffect ?? loadEffect(magician.effect),
    ]);
}

/** The same tile can appear at several sizes. Keep uniforms local to the sprite. */
export class ShoulderLighting {
    private readonly materials = new Map<Sprite, Material>();
    private portraitMaterial?: Material;
    private readonly soft = new Color(...surface.shadow.penumbra);
    private readonly dark = new Color(...surface.shadow.contact);

    /** One painted hero per stage. A zero-strength preset keeps the original cel. */
    applyPortrait(sprite: Sprite, room?: string): void {
        const frame = sprite.spriteFrame;
        const scene = room && portraits[room];
        sprite.grayscale = false;
        if (!portraitEffect || !frame || frame.rotated || !scene ||
            !(scene.openSky[0] || scene.openSky[1] || scene.reflected[3] ||
              scene.keyLight[3] || scene.edgeLight[3])) {
            sprite.customMaterial = null;
            return;
        }
        if (!this.portraitMaterial) {
            this.portraitMaterial = new Material();
            this.portraitMaterial.initialize({ effectAsset: portraitEffect });
        }
        const material = this.portraitMaterial;
        const { rect, texture, offset, originalSize: size } = frame;
        // Sample the current frame, but anchor the light to the untrimmed drawing.
        material.setProperty('frameRect', new Vec4(
            rect.x / texture.width, rect.y / texture.height,
            rect.width / texture.width, rect.height / texture.height
        ));
        material.setProperty('cutRect', new Vec4(
            ((size.width - rect.width) / 2 + offset.x) / size.width,
            ((size.height - rect.height) / 2 - offset.y) / size.height,
            rect.width / size.width, rect.height / size.height
        ));
        for (const name of ['openSky', 'reflected', 'keyLight', 'edgeLight'] as const) {
            material.setProperty(name, new Vec4(...scene[name]));
        }
        if (sprite.customMaterial !== material) sprite.customMaterial = material;
    }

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
        this.portraitMaterial?.destroy();
        this.portraitMaterial = undefined;
        for (const material of this.materials.values()) material.destroy();
        this.materials.clear();
    }
}
