// Adapt the same offline masters used by the atlas baker to this isolated review.
function terraceSurfaces(cc, stone) {
    const source = terraceCanvases(stone);
    const frames = new WeakMap();
    function sprite(canvas) {
        if (frames.has(canvas)) return frames.get(canvas);
        const tex = new cc.Texture2D();
        tex.image = new cc.ImageAsset(canvas);
        const frame = new cc.SpriteFrame();
        frame.texture = tex;
        frame.packable = false;
        frame.addRef();
        frames.set(canvas, frame);
        return frame;
    }
    return {icon: key => sprite(source.icon(key)), plate: (...args) => sprite(source.plate(...args))};
}
