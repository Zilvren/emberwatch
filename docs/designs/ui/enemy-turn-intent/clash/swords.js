// Two independent rigid blades, sourced from the exact 04A paths used for the atlas.
window.prepareClash = async function prepareClash(cfg, plan) {
    const original = makeKit(1).swords();
    const xml = new DOMParser().parseFromString(original.source, 'image/svg+xml');
    const pair = xml.documentElement.lastElementChild;
    if (
        pair.childElementCount !== 2 ||
        !pair.firstElementChild.getAttribute('transform')?.startsWith('rotate(')
    )
        throw Error('Unexpected 04A blade master');
    // Take one complete vector sword before rasterization. Keep the surrounding scale and gradients.
    pair.lastElementChild.remove();
    pair.firstElementChild.removeAttribute('transform');
    const image = new Image();
    image.src =
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(new XMLSerializer().serializeToString(xml));
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = original.w * 2;
    canvas.height = original.h * 2;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const texture = new cc.Texture2D();
    texture.image = new cc.ImageAsset(canvas);
    const frame = new cc.SpriteFrame();
    frame.texture = texture;
    const limit = (t) => Math.max(0, Math.min(1, t));
    const smooth = (t) => limit(t) ** 2 * (3 - 2 * limit(t));
    const rad = Math.PI / 180;
    function child(parent, name) {
        const node = new cc.Node(name);
        node.layer = parent.layer;
        parent.addChild(node);
        node.addComponent('cc.UITransform').setContentSize(original.w, original.h);
        return node;
    }
    function glint(g, age, y) {
        g.clear();
        if (age === null || age > plan.exit) return;
        const fade = 1 - limit(age / plan.exit),
            point = 1 - limit(age / 0.089);
        const burst = (alpha, r, w, x, z, angle) => {
            if (alpha <= 0 || w <= 0) return;
            const u = Math.cos(angle * rad),
                v = Math.sin(angle * rad);
            g.fillColor = new cc.Color(255, 243, 204, Math.round(255 * alpha));
            g.moveTo(x - u * r, z - v * r);
            g.lineTo(x + v * w, z - u * w);
            g.lineTo(x + u * r, z + v * r);
            g.lineTo(x - v * w, z + u * w);
            g.close();
            g.fill();
        };
        const k = plan.flash * point;
        burst(point, k, 2.1 * point, 0, y, 22);
        burst(point, k * 0.83, 1.65 * point, 0, y, 112);
        for (const [i, a] of plan.sparks.entries()) {
            const dist = 6 + (13 + (i % 3) * 3) * (1 - fade ** 2);
            burst(
                fade,
                fade * (3 + (i % 3)),
                1.24 * fade,
                dist * Math.cos(a * rad),
                y + dist * Math.sin(a * rad),
                a
            );
        }
    }
    return function rig(glyph) {
        const originalSprite = glyph.getComponent(cc.Sprite);
        const root = child(glyph, 'ReviewBladePair');
        root.setScale(
            glyph.getComponent('cc.UITransform').width / original.w,
            glyph.getComponent('cc.UITransform').height / original.h,
            1
        );
        root.active = false;
        const blades = [1, -1].map((side) => {
            const blade = child(root, side === 1 ? 'RightHilt' : 'LeftHilt');
            const sprite = blade.addComponent(cc.Sprite);
            sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
            sprite.spriteFrame = frame;
            blade.getComponent('cc.UITransform').setContentSize(original.w, original.h);
            return blade;
        });
        const flash = child(root, 'SteelContact').addComponent('cc.Graphics');
        let sample = null;
        function reset() {
            if (!root.active) return;
            root.active = false;
            originalSprite.enabled = true;
            sample = null;
        }
        function move(elapsed, sinceHit) {
            if (!glyph.active || sinceHit >= plan.exit) return reset();
            originalSprite.enabled = false;
            root.active = true;
            const ready = smooth(elapsed / cfg.opening);
            // During approach the tips still clear each other. Only the real contact callback closes the X.
            const approach = (12 - plan.openAngle) / (plan.impact - plan.openAngle);
            const strike =
                sinceHit === null ? approach * limit((elapsed - cfg.opening) / cfg.swing) ** 2 : 1;
            const release = sinceHit === null ? 0 : limit((sinceHit - cfg.bind) / cfg.rebound);
            const bounce = Math.sin(release * Math.PI) * (1 - 0.25 * release);
            const pull = ready * (1 - strike),
                rest = 1 - ready;
            const angle =
                43 * rest +
                plan.openAngle * pull +
                plan.impact * strike -
                plan.kick * bounce -
                (plan.impact - 43) * smooth(release);
            const grip = 14;
            const span = grip * Math.sin(43 * rad) * (1 - pull) + plan.reach * pull + bounce * 1.5;
            const height =
                -grip * Math.cos(43 * rad) + plan.lift * pull - 1.35 * strike + bounce * 1.2;
            const x = span - grip * Math.sin(angle * rad),
                y = height + grip * Math.cos(angle * rad);
            for (const [i, blade] of blades.entries()) {
                const side = i === 0 ? 1 : -1;
                blade.angle = side * angle;
                blade.setPosition(side * x, y, 0);
            }
            // The flash is pinned to the intersection of the two blade axes.
            const contact = sinceHit !== null ? height + span / Math.tan(angle * rad) : 0;
            glint(flash, sinceHit, contact);
            sample = [
                ...blades.map((b) => Math.round(b.angle * 100) / 100),
                Math.round(span * 100) / 100,
                sinceHit === 0,
            ];
        }
        return { move, reset, sample: () => sample };
    };
};
