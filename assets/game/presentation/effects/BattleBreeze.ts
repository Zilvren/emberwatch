import { Asset, EffectAsset, resources, Sprite, SpriteFrame, warn } from 'cc';
import layout from '../../../config/presentation/battle-breeze.json';
import { WindScene } from './WindScene';
import type { WindSpec } from './WindDetails';

const scenes: Readonly<Record<string, WindSpec | undefined>> = layout.scenes;

/** Acquire one landscape at a time. A cancelled load may finish after leaving
 * combat, toggling reduced motion or entering a different room. */
class Landscape {
    scene?: WindScene;
    private closed = false;
    private readonly assets: Asset[] = [];

    constructor(readonly spec: WindSpec) {}

    private keep<T extends Asset>(asset: T) {
        asset.addRef();
        if (this.closed) asset.decRef();
        else this.assets.push(asset);
        return asset;
    }

    async load(layer: number, elapsed: number): Promise<void> {
        const spec = this.spec;
        const paths = [...spec.planes, ...spec.still, ...spec.foreground, spec.atlas];
        const effect = new Promise<EffectAsset>((resolve, reject) => {
            resources.load(spec.effect, EffectAsset, (error, asset) => {
                if (error || !asset?.isValid) reject(error ?? new Error(spec.effect));
                else resolve(this.keep(asset));
            });
        });
        const frames = new Map<string, SpriteFrame>();
        const images = paths.map(
            (path) =>
                new Promise<void>((resolve, reject) => {
                    resources.load(path + '/spriteFrame', SpriteFrame, (error, frame) => {
                        if (error || !frame?.isValid || !frame.texture?.isValid) {
                            reject(error ?? new Error(path));
                            return;
                        }
                        frames.set(path, this.keep(frame));
                        resolve();
                    });
                })
        );
        const [shader] = await Promise.all([effect, Promise.all(images)]);
        if (!this.closed) this.scene = new WindScene(spec, shader, frames, layer, elapsed);
    }

    dispose(): void {
        if (this.closed) return;
        this.closed = true;
        this.scene?.dispose();
        this.scene = undefined;
        for (const asset of this.assets) asset.decRef();
        this.assets.length = 0;
    }
}

export class BattleBreeze {
    private backdrop?: Sprite;
    private terrain?: WindSpec;
    private current?: Landscape;
    private elapsed = 0;
    private failed = false;

    bind(painting: string | WindSpec | undefined, backdrop: Sprite | undefined): void {
        const next = typeof painting === 'string' ? scenes[painting] : painting;
        if (!backdrop?.isValid || !next) {
            this.clear();
            return;
        }
        if (this.terrain !== next) this.clear();
        this.backdrop = backdrop;
        this.terrain = next;
        // A screen can change between update and draw. Move the live stack
        // immediately so the static fallback never flashes during handoff.
        const scene = this.current?.scene;
        if (scene) {
            try {
                scene.attach(backdrop);
            } catch (error) {
                this.fallback(error);
            }
        }
    }

    update(dt: number, reduced: boolean): void {
        const target = this.backdrop;
        const spec = this.terrain;
        if (!target || !spec) return;
        if (!target.isValid) {
            this.clear();
            return;
        }
        if (reduced || !target.node.activeInHierarchy) {
            this.release();
            return;
        }
        if (this.failed) return;
        if (!this.current) {
            const request = new Landscape(spec);
            this.current = request;
            request.load(target.node.layer, this.elapsed).catch((error) => {
                if (this.current === request) this.fallback(error);
            });
            return;
        }
        const scene = this.current.scene;
        if (!scene) return;
        try {
            scene.attach(target);
            scene.draw(Math.min(dt, 0.1));
        } catch (error) {
            this.fallback(error);
        }
    }

    clear(): void {
        this.release();
        this.backdrop = undefined;
        this.terrain = undefined;
        this.elapsed = 0;
        this.failed = false;
    }

    private release(): void {
        const old = this.current;
        if (!old) return;
        this.current = undefined;
        if (old.scene) this.elapsed = old.scene.elapsed;
        old.dispose();
    }

    private fallback(error: unknown): void {
        this.failed = true; // Retry on the next visit, never each frame.
        this.release();
        if (this.backdrop?.isValid) this.backdrop.enabled = true;
        warn('[battle] Landscape unavailable', error);
    }
}
