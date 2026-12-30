// Preview-only Cocos nodes. Keep the bound label and the whole hint target in place.
// All measurements refer to the game's 44 x 44 guard frame, y up.
window.guardArt = function guardArt(slot, id, cfg) {
    if (id === 'base') return null;
    const { Node, Mask, Color } = cc;
    const Sprite = slot.sprite.constructor;
    const shield = slot.root,
        icon = slot.sprite,
        number = slot.amount.node,
        art = icon.node;
    const p = cfg.modes[id],
        common = cfg.shared;
    const scale = art.scale.clone(),
        label = number.scale.clone(),
        color = icon.color.clone();
    const children = [];
    const sat = (x) => Math.max(0, Math.min(1, x)),
        lerp = (a, b, t) => a + (b - a) * t;
    function smooth(v) {
        const a = sat(v);
        return a * a * (3 - 2 * a);
    }
    const powOut = (x) => 1 - (1 - sat(x)) ** 3;
    const peak = (x, max, life) =>
        x < max ? smooth(x / max) : 1 - smooth((x - max) / (life - max));
    function part(parent, name, size = 44) {
        const n = new Node(name);
        n.layer = parent.layer;
        n.addComponent('cc.UITransform').setContentSize(size, size);
        parent.addChild(n);
        return n;
    }
    const assembly = part(shield, 'GuardStudy', 96);
    assembly.setSiblingIndex(art.getSiblingIndex() + 1);
    const swatches = new Map();
    function ink(hex, a = 1) {
        if (!swatches.has(hex)) swatches.set(hex, new Color().fromHEX(hex));
        const c = swatches.get(hex);
        c.a = Math.round(255 * sat(a));
        return c;
    }
    function poly(g, pts, hex, a = 1) {
        if (pts.length < 3 || a < 0.003) return;
        g.fillColor = ink(hex, a);
        g.moveTo(...pts[0]);
        for (let i = 1; i < pts.length; i++) g.lineTo(...pts[i]);
        g.close();
        g.fill();
    }
    const left = [
        [0, 16],
        [-4.8, 13.5],
        [-10.1, 11.6],
        [-15, 11],
        [-14.3, 1],
        [-13.4, -3.2],
        [-11.2, -7],
        [-7.1, -11.3],
        [0, -16],
    ];
    const right = left.map(([x, y]) => [-x, y]);
    const face = left.concat(right.slice(1, -1).reverse());
    const crest = [
        [0, 16],
        [-4.8, 13.5],
        [-10.1, 11.6],
        [-15, 11],
        [-14.8, 8.4],
        [-6, 10.1],
        [0, 12],
        [6, 10.1],
        [14.8, 8.4],
        [15, 11],
        [10.1, 11.6],
        [4.8, 13.5],
    ];
    const fold = [
        [0, 15.5],
        [-0.65, 10],
        [0, -15.8],
        [0.65, 10],
    ];
    // Three stencils partition copies of the exact SpriteFrame. The center number stays on top.
    function plate(name, shape, move, spin, delay, seam) {
        const n = part(assembly, name, 52),
            m = n.addComponent(Mask);
        m.type = Mask.Type.GRAPHICS_STENCIL;
        const path = m.graphics ?? m.subComp;
        path.clear();
        poly(path, shape, '#ffffff');
        const sprite = part(n, 'GuardFace').addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = icon.spriteFrame;
        const lip = part(n, 'Lip').addComponent('cc.Graphics');
        children.push({ n, move, spin, delay, seam, lip });
    }
    if (id === 'B') {
        plate(
            'Left',
            [
                [0, 24],
                [-24, 24],
                [-24, -8],
                [-14, -2],
                [0, -8],
            ],
            [-1, 0.53],
            8,
            0,
            [
                [-14, -1.8],
                [0, -8],
                [-0.9, -6.6],
                [-12.6, -1.6],
            ]
        );
        plate(
            'Right',
            [
                [0, 24],
                [24, 24],
                [24, -8],
                [14, -2],
                [0, -8],
            ],
            [1, 0.53],
            -8,
            0.04,
            [
                [0, -8],
                [14, -1.8],
                [12.6, -1.6],
                [0.9, -6.6],
            ]
        );
        plate(
            'Keel',
            [
                [-24, -8],
                [-14, -2],
                [0, -8],
                [14, -2],
                [24, -8],
                [24, -24],
                [-24, -24],
            ],
            [0, -1.05],
            0,
            0.14,
            [
                [-14, -2],
                [0, -8],
                [14, -2],
                [12.4, -3.6],
                [0, -9.3],
                [-12.4, -3.6],
            ]
        );
    }
    const brush = part(assembly, 'Light', 100).addComponent('cc.Graphics');
    const { silver, ivory, light, cool } = common;
    function diamond(x, y, u, v, half, w, hex, a) {
        poly(
            brush,
            [
                [x - u * half, y - v * half],
                [x - v * w, y + u * w],
                [x + u * half, y + v * half],
                [x + v * w, y - u * w],
            ],
            hex,
            a
        );
    }
    function flick(x, y, w, a) {
        if (a <= 0) return;
        diamond(x, y, 1, 0, w * 1.15, 1.7, cool, a * 0.2);
        diamond(x, y, 1, 0, w, 0.78, ivory, a);
        diamond(x, y, 0, 1, w * 0.58, 0.6, light, a);
    }
    function rim(a) {
        poly(brush, crest, silver, a * 0.85);
        poly(
            brush,
            [
                [0, 16],
                [-5, 13.3],
                [-14.8, 11],
                [-10, 10.8],
                [-5, 12],
                [0, 14.6],
                [6, 11.8],
                [14.7, 11],
                [8, 12.3],
            ],
            light,
            a
        );
    }
    function body(x, y = x) {
        art.setScale(scale.x * x, scale.y * y, 1);
        assembly.setScale(x, y, 1);
    }
    function tint(a) {
        const c = color.clone();
        c.a = Math.round(color.a * sat(a));
        icon.color = c;
    }
    function digit(f) {
        const k = 1 + f * (slot.amount.string.length > 1 ? 0.06 : 0.115);
        number.setScale(label.x * k, label.y * k, 1);
    }
    // Converging strokes touch the bevel instead of crossing the live number.
    const rays = [
        [-0.77, 0.64, -11, 10, 0],
        [0.82, 0.57, 11, 10, 0.07],
        [-0.91, -0.415, -11, -6, 0.14],
        [-0.08, -0.997, -1, -14, 0.04],
    ];
    function gather(t, stack) {
        const time = p.arrival * (stack ? 0.85 : 1),
            z = t / time,
            lightUp = peak(t, time, p.duration * 0.89);
        const ratio = stack ? 0.68 : 1;
        const k =
            1 -
            (stack ? 0 : 0.19) * (1 - powOut(z)) +
            0.09 * peak(t, time + 0.015, p.duration - 0.038) * ratio;
        body(k);
        tint(stack ? 1 : 0.58 + 0.42 * powOut(z));
        for (const [u, v, x, y, lag] of rays) {
            const h = sat((z - lag) / (1 - lag)),
                q = 1 - smooth(h);
            const len = ratio * (p.reach - Math.hypot(x, y));
            const near = q * len * 0.69,
                far = (1 - h ** 2.55) * len;
            const opacity = smooth(h / 0.27) * (1 - smooth((h - 0.82) / 0.18));
            if (opacity > 0) {
                const center = (near + far) / 2,
                    w = (far - near) / 2;
                const dx = x + u * center,
                    dy = y + v * center;
                diamond(dx, dy, u, v, w * 1.24, 3.1, cool, opacity * 0.22);
                diamond(dx, dy, u, v, w * 1.08, 1.72, ivory, opacity * 0.77);
                diamond(dx, dy, u, v, w, 0.96, light, opacity);
            }
            const catchLight = peak(z - 0.77, 0.23, 0.83);
            if (catchLight > 0) diamond(x, y, u, v, 1 + 4.5 * catchLight, 1.14, light, catchLight);
        }
        poly(brush, face, silver, lightUp * 0.21);
        rim(lightUp);
        flick(0, 15.6, 8 * lightUp, lightUp);
    }
    function forge(t, stack) {
        const time = p.arrival * (stack ? 0.84 : 1),
            z = t / time,
            lock = peak(z - 0.76, 0.28, 1.27);
        const settle = peak(z - 0.86, 0.25, 1.08);
        body(1 + 0.043 * settle, 1 - 0.058 * settle + 0.039 * peak(z - 1.08, 0.42, 1.12));
        const together = z >= 1 || stack;
        tint(together ? 1 : 0);
        // An existing shield never comes apart on a gain. Seat two flanges against its sides.
        if (stack && z < 1.2) {
            const slide = (1 - smooth(z)) * p.clasp;
            const a = peak(z, 0.58, 1.2);
            for (const dir of [-1, 1]) {
                const move = (points) => points.map(([x, y]) => [(x + slide) * dir, y]);
                poly(
                    brush,
                    move([
                        [11, 11.5],
                        [15, 11],
                        [14, -2],
                        [11, -7.4],
                        [12, -1],
                    ]),
                    cool,
                    0.88 * a
                );
                poly(
                    brush,
                    move([
                        [14.2, 11],
                        [15.6, 11.3],
                        [14.1, -2.7],
                        [11.2, -7.4],
                        [13.1, -1],
                    ]),
                    light,
                    a
                );
                poly(
                    brush,
                    move([
                        [8.4, 12.1],
                        [15, 11.3],
                        [14.8, 9],
                        [11, 9.6],
                    ]),
                    silver,
                    0.81 * a
                );
            }
        }
        for (const c of children) {
            c.n.active = !together;
            if (together) continue;
            const progress = sat((z - c.delay) / (1 - c.delay));
            const rem = 1 - progress ** 1.45,
                offset = rem;
            c.n.setPosition(c.move[0] * p.reach * offset, c.move[1] * p.reach * offset, 0);
            c.n.angle = c.spin * offset;
            c.lip.clear();
            poly(c.lip, c.seam, progress > 0.72 ? ivory : silver, 0.8);
        }
        if (lock > 0) {
            poly(brush, face, silver, 0.19 * lock);
            poly(brush, fold, light, 0.95 * lock);
            poly(
                brush,
                [
                    [-13.1, -2.3],
                    [0, -7.8],
                    [13.1, -2.3],
                    [11.4, -4.3],
                    [0, -9.3],
                    [-11.4, -4.3],
                ],
                ivory,
                0.91 * lock
            );
            rim(0.69 * lock);
            flick(-12.4, -2.5, 7 * lock, lock);
            flick(12.4, -2.5, 7 * lock, lock);
        }
    }
    // Clip a diagonal reflection to the original facets, rather than drawing over the label.
    function side(points, limit, sign) {
        const result = [];
        const distance = ([x, y]) => sign * (0.66 * x + 0.75 * y - limit);
        for (let i = 0; i < points.length; i++) {
            const a = points[i],
                b = points[(i + 1) % points.length],
                p = distance(a),
                q = distance(b);
            if (p >= 0) result.push(a);
            if (p < 0 !== q < 0) {
                const k = p / (p - q);
                result.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k)]);
            }
        }
        return result;
    }
    function shine(t, stack) {
        const z = sat(t / (p.duration * (stack ? 0.83 : 1))),
            f = z * 0.55 + smooth(z) * 0.45,
            at = lerp(-p.reach, p.reach, f);
        const band = (shape, start, end, hex, a) =>
            poly(brush, side(side(shape, at + start, 1), at + end, -1), hex, a);
        band(face, -9, 6, silver, 0.13);
        band(face, -7.7, 3.7, silver, 0.13);
        band(left, -4.5, 1.8, light, 0.29);
        band(right, -4.5, 1.8, silver, 0.41);
        band(face, 0.25, 1.69, light, 0.89);
        band(face, -5.99, -5.3, ivory, 0.48);
        band(crest, -3.1, 4.1, light, 0.9);
        const edge = peak(z - 0.57, 0.17, 0.42);
        flick(9, 12, 9 * edge, edge);
    }
    let active = null;
    function clear() {
        if (!active) return;
        active = null;
        brush.clear();
        assembly.active = false;
        body(1);
        tint(1);
        digit(0);
        for (const c of children) c.n.active = false;
    }
    function draw() {
        const { kind, t } = active;
        brush.clear();
        if (kind === 'absorb') {
            const z = t / common.press;
            if (z >= 1) return clear();
            const push = peak(z, 0.23, 0.81),
                bounce = peak(z - 0.35, 0.31, 0.63);
            body(1 - 0.084 * push + 0.034 * bounce, 1 - 0.16 * push + 0.052 * bounce);
            digit(-0.58 * push);
            poly(brush, face, silver, 0.28 * push);
            rim(push);
            return;
        }
        if (t >= p.duration) return clear();
        const stack = kind === 'stack';
        if (id === 'A') gather(t, stack);
        if (id === 'B') forge(t, stack);
        if (id === 'C') shine(t, stack);
        const at = p.arrival * (stack ? 0.84 : 1);
        digit(peak(t - at * 0.54, at * 0.46, common.number));
    }
    assembly.active = false;
    return {
        start(kind) {
            clear();
            assembly.active = true;
            active = { kind, t: 0 };
            draw();
        },
        tick(dt) {
            if (active) {
                active.t += dt;
                draw();
            }
        },
        clear,
        state() {
            return active ? [active.kind, Math.round(active.t * 1000)] : null;
        },
    };
};
