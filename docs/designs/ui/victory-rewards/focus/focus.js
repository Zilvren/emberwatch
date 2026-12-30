// The three cameras see only the moving landscape and two intermediate layers.
// The native hand, reward cards, labels, navigation and modals are drawn by the main camera.
window.createRewardFocus = function (screen, settings, helpers) {
    const { child, bounds, alpha } = helpers;
    const layer = screen.layer,
        stage = helpers.stage ?? screen.getChildByName('ExpeditionView');
    const main = cc.director.getScene().getComponentInChildren('cc.Camera');
    const radius = settings.blur;
    const out = child(screen, 'ReviewFocus', 1, 1);
    out.setSiblingIndex(stage.getSiblingIndex() + 1);
    const previous = new Map(),
        cameras = [],
        targets = [],
        frames = [];
    let width = 0,
        height = 0,
        enabled = false,
        failed = false;
    function redirect(n) {
        if (!previous.has(n)) previous.set(n, n.layer);
        n.layer = 1 << 15;
        for (const sub of n.children) redirect(sub);
    }
    function restore() {
        for (const [node, mask] of previous) if (node.isValid) node.layer = mask;
        previous.clear();
    }
    function pass(index) {
        const n = new cc.Node('ReviewFocusPass' + index);
        n.parent = main.node.parent;
        n.setWorldPosition(main.node.worldPosition);
        const cam = n.addComponent(cc.Camera);
        cam.enabled = false;
        cam.projection = main.projection;
        cam.near = main.near;
        cam.far = main.far;
        cam.orthoHeight = main.orthoHeight;
        cam.priority = main.priority - 10 + index;
        cam.clearFlags = main.clearFlags;
        cam.clearColor = new cc.Color(7, 13, 26, 255);
        cam.visibility = 1 << (15 + index);
        const target = new cc.RenderTexture();
        targets.push(target);
        cameras.push(cam);
        return target;
    }
    const surfaces = [];
    function surface(name, bit, alphaByte) {
        const n = child(out, name, 1, 1);
        n.layer = bit;
        const sprite = n.addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.color = new cc.Color(255, 255, 255, alphaByte);
        surfaces.push(sprite);
        return sprite;
    }
    // Pre-normalize the weights for the UI renderer's source-over blending.
    function filter(index, axis) {
        const taps = [0, -1, 1, -2, 2, -3, 3];
        let sum = 0;
        return taps.map((i) => {
            const distance = i * 0.76,
                weight = Math.exp((-distance * distance) / 2);
            sum += weight;
            const sprite = surface(
                'Focus' + axis + i,
                1 << (16 + index),
                Math.round((weight / sum) * 255)
            );
            const offset = distance * radius;
            sprite.node.setPosition(axis === 'X' ? offset : 0, axis === 'Y' ? offset : 0);
            return sprite;
        });
    }
    const passes = [pass(0), pass(1), pass(2)],
        horizontal = filter(0, 'X'),
        vertical = filter(1, 'Y');
    const blurred = surface('SoftForest', layer, 255),
        sharp = surface('ClearForest', layer, 255);
    function resize(w, h) {
        width = w;
        height = h;
        const step = Math.max(1, radius * 0.37);
        for (let i = 0; i < 3; i++) {
            const divisor = i === 0 ? step : Math.max(1.4, radius * 0.63);
            const target = passes[i],
                cam = cameras[i];
            cam.targetTexture = null;
            target.reset({ width: Math.round(w / divisor), height: Math.round(h / divisor) });
            cam.node.setWorldPosition(main.node.worldPosition);
            cam.orthoHeight = main.orthoHeight;
            cam.targetTexture = target;
            const frame = new cc.SpriteFrame();
            frame.texture = target;
            const nodes = i === 0 ? [...horizontal, sharp] : i === 1 ? vertical : [blurred];
            for (const spr of nodes) {
                spr.spriteFrame = frame;
                bounds(spr.node).setContentSize(w, h);
            }
            frames[i]?.destroy();
            frames[i] = frame;
        }
    }
    function enable(show) {
        if (enabled === show) return;
        if (show) redirect(stage);
        else restore();
        out.active = show;
        for (const cam of cameras) cam.enabled = show;
        enabled = show;
    }
    function tick(time, closed) {
        if (failed) return;
        try {
            if (closed) {
                enable(false);
                return;
            }
            const { width: w, height: h } = bounds(screen);
            if (width !== w || height !== h) resize(w, h);
            enable(true);
            const value = Math.min(1, time / 0.38);
            sharp.node.active = value < 1;
            if (value < 1) alpha(sharp.node, 1 - value * value * (3 - 2 * value));
        } catch (e) {
            failed = true;
            enable(false);
            restore();
            out.active = false;
            console.warn('Focus fallback', e.message);
        }
    }
    function dispose() {
        enable(false);
        restore();
        for (const s of surfaces) s.spriteFrame = null;
        for (const c of cameras) {
            c.targetTexture = null;
            c.node.destroy();
        }
        for (const f of frames) f.destroy();
        for (const t of targets) t.destroy();
        out.destroy();
    }
    return { tick, dispose };
};
