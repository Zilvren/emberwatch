import { Label, Rect, Size, SpriteAtlas, SpriteFrame, Vec2 } from 'cc';

const CARD_SERIF_FONT = '"Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif';
export const CARD_NUMERAL_FONT =
    '"Arial Rounded MT", "Arial Rounded MT Bold", "Comic Sans MS", sans-serif';

export function applySerifFont(label: Label | null, fontFamily = CARD_SERIF_FONT): void {
    if (!label) return;
    label.useSystemFont = true;
    label.fontFamily = fontFamily;
}

export interface CardAtlasSprites {
    flameActive: SpriteFrame;
    flameBlocked: SpriteFrame;
    weightRing: SpriteFrame;
    titleDivider: SpriteFrame;
    conditionUnmet: SpriteFrame;
    conditionReady: SpriteFrame;
    readyBorderGlow: SpriteFrame;
}

const spriteCache = new WeakMap<object, CardAtlasSprites>();

export function sliceAtlasFrame(
    base: SpriteFrame,
    x: number,
    y: number,
    w: number,
    h: number
): SpriteFrame {
    const sf = new SpriteFrame();
    sf.reset({
        texture: base.texture,
        rect: new Rect(x, y, w, h),
        originalSize: new Size(w, h),
        offset: new Vec2(0, 0),
        isRotate: false,
    });
    sf.packable = false;
    return sf;
}

export function getAtlasSprites(atlas: SpriteAtlas | null): CardAtlasSprites | null {
    const base = atlas?.getSpriteFrame('common');
    if (!base?.texture) return null;
    const cached = spriteCache.get(base.texture);
    if (cached) return cached;

    const sprites: CardAtlasSprites = {
        flameActive: sliceAtlasFrame(base, 1024, 1024, 256, 288),
        flameBlocked: sliceAtlasFrame(base, 1280, 1024, 256, 288),
        weightRing: sliceAtlasFrame(base, 1024, 1312, 256, 256),
        titleDivider: sliceAtlasFrame(base, 1280, 1312, 256, 188),
        conditionUnmet: sliceAtlasFrame(base, 1280, 1504, 64, 64),
        conditionReady: sliceAtlasFrame(base, 1344, 1504, 64, 64),
        readyBorderGlow: (() => {
            const sf = sliceAtlasFrame(base, 1408, 1504, 96, 96);
            sf.insetTop = 32;
            sf.insetBottom = 32;
            sf.insetLeft = 32;
            sf.insetRight = 32;
            return sf;
        })(),
    };
    spriteCache.set(base.texture, sprites);
    return sprites;
}
