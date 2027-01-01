import { EffectAsset, Material, Node, resources, Sprite, SpriteFrame, warn } from 'cc';
import { clipIndex, rewardClips, rewardImages, type ClipId } from '../effects/RewardArt';
import { sliceAtlasFrame } from './CardFaceAssets';
import { part } from './RewardElements';

const directory = 'art/scavenge/';
const images = new Map<string, SpriteFrame>();
let wind: EffectAsset;
let loading: Promise<void> | undefined;

function load(name: string) {
    return new Promise<SpriteFrame>((resolve, reject) =>
        resources.load(directory + name + '/spriteFrame', SpriteFrame, (error, base) => {
            if (error || !base) reject(error ?? new Error(name));
            else {
                base.addRef();
                resolve(base);
            }
        })
    );
}

export function prepareRewardArt() {
    return loading ??= Promise.all([
        ...Object.keys(rewardImages).map(async key => {
            const name = rewardImages[key as keyof typeof rewardImages];
            images.set(name, await load(name));
        }),
        new Promise<void>((resolve, reject) =>
            resources.load(directory + 'meadow-wind', EffectAsset, (error, effect) => {
                if (error || !effect) return reject(error ?? new Error('meadow-wind'));
                effect.addRef();
                wind = effect;
                resolve();
            })
        ),
    ]).then(() => {});
}

export function meadowMaterial() {
    const material = new Material();
    material.initialize({ effectAsset: wind });
    return material;
}

export function rewardFrame(id: keyof typeof rewardImages) {
    return images.get(rewardImages[id])!;
}

export function image(parent: Node, id: keyof typeof rewardImages, w: number, h: number) {
    const sprite = part(parent, id, w, h).addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = rewardFrame(id);
    return sprite.node;
}

// Keep only the sheets in this encounter. Repeated grades share their frame slices.
export class RewardSheets {
    private readonly bases = new Map<ClipId, SpriteFrame | null>();
    private readonly frames = new Map<string, SpriteFrame>();
    private closed = false;

    request(id: ClipId) {
        if (this.bases.has(id)) return;
        this.bases.set(id, null);
        load(rewardClips[id].name).then(base => {
            if (this.closed) base.decRef();
            else this.bases.set(id, base);
        }).catch(error => warn('Reward clip unavailable', id, error));
    }

    frame(id: ClipId, age: number) {
        const sheet = this.bases.get(id);
        if (!sheet) return null;
        const index = clipIndex(id, age);
        const key = id + index;
        const cached = this.frames.get(key);
        if (cached) return cached;
        const { columns, frames } = rewardClips[id];
        const w = sheet.rect.width / columns, h = sheet.rect.height / Math.ceil(frames / columns);
        const frame = sliceAtlasFrame(sheet, (index % columns) * w, Math.floor(index / columns) * h, w, h);
        this.frames.set(key, frame);
        return frame;
    }

    dispose() {
        this.closed = true;
        for (const frame of this.frames.values()) frame.destroy();
        for (const sheet of this.bases.values()) sheet?.decRef();
        this.frames.clear();
        this.bases.clear();
    }
}
