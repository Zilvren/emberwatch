import { Node, resources, Size, Sprite, SpriteFrame, Texture2D, warn } from 'cc';
import { clipIndex, rewardClips, rewardImages, type ClipId, type LightGrade } from '../effects/RewardArt';
import { RewardGlow } from '../effects/RewardGlow';
import { sliceAtlasFrame } from './CardFaceAssets';
import { part } from './RewardElements';

const directory = 'art/scavenge/';
const images = new Map<string, SpriteFrame>();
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
    return loading ??= Promise.all(Object.keys(rewardImages).map(async key => {
        const name = rewardImages[key as keyof typeof rewardImages];
        images.set(name, await load(name));
    })).then(() => {});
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

class DetailTexture {
    readonly texture = new Texture2D();
    readonly frame = new SpriteFrame();
    readonly bytes: Uint8Array;
    constructor(readonly motion: RewardGlow) {
        const { width, height, pixels } = motion.brush;
        this.bytes = new Uint8Array(pixels.buffer);
        try {
            this.texture.reset({ width, height, format: Texture2D.PixelFormat.RGBA8888 });
            this.frame.texture = this.texture;
            this.frame.packable = false;
        } catch (error) {
            this.dispose();
            throw error;
        }
    }
    dispose() {
        this.frame.destroy();
        this.texture.destroy();
    }
}

// One encounter owns the halo sprites and the shared detail texture for each grade.
export class RewardSheets {
    private readonly bases = new Map<ClipId, SpriteFrame | null>();
    private readonly frames = new Map<string, SpriteFrame>();
    private readonly halos = new Map<LightGrade, SpriteFrame | null>();
    private readonly details = new Map<LightGrade, DetailTexture>();
    private closed = false;

    request(id: ClipId) {
        if (id === 'pack') return this.requestAtlas(id);
        if (this.closed || this.halos.has(id)) return;
        this.halos.set(id, null);
        load(rewardClips[id].halo).then(base => {
            if (this.closed) base.decRef();
            else this.halos.set(id, base);
        }).catch(error => this.fallback(id, error));
    }

    private fallback(id: LightGrade, error: unknown) {
        if (this.closed) return;
        warn('Reward light using atlas', id, error);
        this.requestAtlas(id);
    }

    private requestAtlas(id: ClipId) {
        if (this.closed || this.bases.has(id)) return;
        this.bases.set(id, null);
        load(rewardClips[id].name).then(base => {
            if (this.closed) base.decRef();
            else this.bases.set(id, base);
        }).catch(error => warn('Reward clip unavailable', id, error));
    }

    glow(id: LightGrade, age: number) {
        const halo = this.halos.get(id);
        if (!halo || this.bases.has(id)) return;
        try {
            let detail = this.details.get(id);
            if (!detail) {
                detail = new DetailTexture(new RewardGlow(id));
                this.details.set(id, detail);
            }
            if (detail.motion.sample(age)) detail.texture.uploadData(detail.bytes);
            return detail;
        } catch (error) {
            this.fallback(id, error);
            return;
        }
    }

    halo(id: LightGrade) {
        return this.halos.get(id) ?? null;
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
        if (id === 'pack') {
            const { width, height } = rewardClips.pack.raster;
            frame.originalSize = new Size(width, height);
        }
        this.frames.set(key, frame);
        return frame;
    }

    dispose() {
        this.closed = true;
        for (const detail of this.details.values()) detail.dispose();
        for (const halo of this.halos.values()) halo?.decRef();
        this.details.clear();
        this.halos.clear();
        for (const frame of this.frames.values()) frame.destroy();
        for (const sheet of this.bases.values()) sheet?.decRef();
        this.frames.clear();
        this.bases.clear();
    }
}
