import { director, gfx, Label, Rect, Size, SpriteAtlas, SpriteFrame, Texture2D, UITransform, Vec2 } from 'cc';

const CARD_SERIF_FONT = '"Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif';
export const CARD_NUMERAL_FONT =
    '"Arial Rounded MT", "Arial Rounded MT Bold", "Comic Sans MS", sans-serif';

/** Render each front-face label at twice its layout resolution. The card can
 * then rotate and scale the existing text texture throughout its animation. */
export const CARD_FACE_TEXT_DENSITY = 2;

/** Use the same ink for a subpixel reinforcement of the thin reading text.
 * Mipmaps then keep the coverage of the glyphs stable as the hand rotates. */
export function prepareCardTextSampling(label: Label | null, reinforce = false): boolean {
    if (!label || !label.enabledInHierarchy || !label.string) return true;
    if (reinforce) {
        label.outlineColor = label.color;
        label.outlineWidth = CARD_FACE_TEXT_DENSITY * 0.25;
        label.enableOutline = true;
    }
    const device = director.root?.device;
    // WebGL 1 cannot generate mipmaps for the non-power-of-two label canvases.
    if (!device || device.gfxAPI === gfx.API.WEBGL || label.cacheMode !== Label.CacheMode.NONE) return true;
    const texture = label.ttfSpriteFrame?.texture;
    if (!(texture instanceof Texture2D)) return false;
    if (texture.getSamplerInfo().mipFilter !== gfx.Filter.LINEAR) {
        texture.setMipFilter(Texture2D.Filter.LINEAR);
        // Cocos recreates and uploads this label's texture with mipmaps.
        // Later text changes retain the sampler. Pose changes never repaint it.
        label.updateRenderData(true);
    }
    return true;
}

export function setCardTextFont(label: Label, size: number, lineHeight: number): void {
    label.fontSize = size * CARD_FACE_TEXT_DENSITY;
    label.lineHeight = lineHeight * CARD_FACE_TEXT_DENSITY;
}

/** Width, height and position are in the original card's design units. */
export function placeCardText(label: Label, x: number, y: number, width: number, height: number): void {
    const node = label.node;
    const scale = 1 / CARD_FACE_TEXT_DENSITY;
    node.setPosition(x, y, 0);
    if (node.scale.x !== scale || node.scale.y !== scale) node.setScale(scale, scale, 1);
    node.getComponent(UITransform)?.setContentSize(
        width * CARD_FACE_TEXT_DENSITY,
        height * CARD_FACE_TEXT_DENSITY
    );
}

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
