// Replace only the four artwork frames in the review page. Retain original buttons, state and text.
(async () => {
    const review = (window.iconReview = {});
    const game = await new Promise((resolve) => {
        const find = () => {
            const d = window.cc?.director?.getScene?.()?.getComponentInChildren('GameDirector');
            const hud = d?.node
                .getComponentsInChildren('StatusBar')
                .find((v) => v.battleRail && v.node.activeInHierarchy);
            if (!hud || d.ui.busy || !d.hand?.entries()?.length) return requestAnimationFrame(find);
            resolve({ hud, d });
        };
        find();
    });
    const { hud, d } = game;
    const { frames, density } = window.reviewSpec;
    const { ids, draw, load } = window.topIcons;
    await load(true);
    const { ImageAsset, SpriteFrame, Texture2D } = cc;
    const spriteFor = (canvas) => {
        const texture = new Texture2D();
        texture.image = new ImageAsset(canvas);
        const sprite = new SpriteFrame();
        sprite.texture = texture;
        sprite.packable = false;
        return sprite;
    };
    const controls = [hud.bag, ...hud.utilities].map((node, i) => {
        const button = node.getComponent('ButtonPresentation');
        const icon = button.paintedIcon;
        const original = icon.spriteFrame;
        const key = ids[i];
        if (!original || original.name !== 'battle-' + key)
            throw Error('Expected ' + key + ' in slot ' + i + ', found ' + original?.name);
        const baseline = reviewSpec.style
            ? original
            : spriteFor(draw(key, '0', frames[key][2] * density));
        if (!reviewSpec.style) baseline.name = 'battle-' + key;
        const options = { 0: baseline };
        for (const kind of ['A', 'B', 'C']) {
            const frame = spriteFor(draw(key, kind, frames[key][2] * density));
            frame.name = 'Review-' + kind + '-' + key;
            options[kind] = frame;
        }
        return { node, icon, button, options, key };
    });
    review.inspect = () => {
        const canvas = cc.game.canvas.getBoundingClientRect();
        const w = d.cardTooltip.windowWidth,
            h = d.cardTooltip.windowHeight;
        const center = d.node.worldPosition;
        const bounds = (n) => {
            const box = n.getComponent('cc.UITransform').getBoundingBoxToWorld();
            return {
                x: canvas.left + canvas.width * (0.5 + (box.xMin - center.x) / w),
                y: canvas.top + canvas.height * (0.5 - (box.yMax - center.y) / h),
                w: (box.width * canvas.width) / w,
                h: (box.height * canvas.height) / h,
            };
        };
        return controls.map(({ node, icon, button, key }) => {
            const action = node.getComponent('ButtonAction');
            const count = button.surface?.getChildByName('ControlQuantity');
            const qty = count?.activeInHierarchy ? count.getComponent('cc.Label') : null;
            return {
                key,
                id: action?.actionId,
                frame: icon.spriteFrame?.name,
                shown: icon.enabledInHierarchy,
                box: bounds(icon.node),
                hit: bounds(node),
                count: qty?.string,
                countBounds: qty ? bounds(count) : null,
                hover: button.hovered,
                focus: button.keyboardFocus,
                tint: icon.color.toHEX(),
                tip: d.controls.tip?.active ? d.controls.tipText?.string : null,
            };
        });
    };
    review.set = (value) => {
        const code = value === 'D' ? reviewSpec.mix : value;
        if (!/^[0ABC]$|^[0ABC]{4}$/.test(code)) return;
        review.selected = value;
        controls.forEach(({ icon, options }, i) => {
            icon.spriteFrame = options[code.length === 4 ? code[i] : code];
        });
        document.title = '战斗顶栏 · ' + (value === '0' ? '原版' : value);
    };
    const query = new URLSearchParams(location.search);
    review.set(query.get('icons') || (reviewSpec.style ? 'B' : 'ABBA'));
    function bindSize(review, controls, query) {
        const sizes = [100, 115, 125];
        const standard = controls.map(({ icon }) => icon.node.scale.x);
        const applied = standard.slice();
        const setSize = (value) => {
            if (!sizes.includes(value)) return;
            review.size = value;
            controls.forEach(({ icon }, i) => {
                if (Math.abs(icon.node.scale.x - applied[i]) > 0.001)
                    standard[i] = icon.node.scale.x;
                const scale = (standard[i] * value) / 100;
                icon.node.setScale(scale, scale, 1);
                applied[i] = scale;
            });
        };
        review.setSize = setSize;
        setSize(Number(query.get('size') || 125));
        window.addEventListener('resize', () => setTimeout(() => setSize(review.size), 300));
        window.addEventListener(
            'keydown',
            (e) => {
                if (!['1', '2', '3'].includes(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
                e.stopImmediatePropagation();
                e.preventDefault();
                setSize(sizes[+e.key - 1]);
            },
            true
        );
    }
    if (reviewSpec.style && !reviewSpec.materials) bindSize(review, controls, query);
    if (reviewSpec.bluestone) {
        const { mount } = await import('/rail.js');
        await mount({ review, controls, hud, spriteFor });
    }
    // A small review convenience, available only in this isolated page.
    window.addEventListener(
        'keydown',
        (e) => {
            const key = e.key.toUpperCase();
            if (
                e.ctrlKey ||
                e.altKey ||
                e.metaKey ||
                !['0', 'A', 'B', 'C', ...(reviewSpec.mix ? ['D'] : [])].includes(key)
            )
                return;
            e.stopImmediatePropagation();
            e.preventDefault();
            review.set(key);
        },
        true
    );
    review.ready = true;
})().catch((e) => {
    window.iconReview.error = e.stack;
    console.error(e.stack);
});
