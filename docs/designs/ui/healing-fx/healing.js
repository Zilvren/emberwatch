// Mounted inside the real C2 meter, beneath its labels. The displayed amount is always authoritative.
window.createHealStudy = function createHealStudy(meter, id, settings) {
    const fill = meter.progress.paintedFill,
        bar = fill.node,
        amount = meter.current.node;
    const width = bar.getComponent('cc.UITransform').width,
        half = width / 2;
    const labelEdge = amount.getComponent('cc.UITransform').width / 2;
    const normalScale = amount.scale.clone();
    const resting = bar.scale.clone();
    const node = new cc.Node('HealStudy' + id);
    node.layer = bar.layer;
    node.addComponent('cc.UITransform').setContentSize(width, 110);
    meter.root.addChild(node);
    node.setSiblingIndex(bar.getSiblingIndex() + 1);
    node.setPosition(bar.position);
    const g = node.addComponent('cc.Graphics');
    const limit = (t) => Math.min(1, Math.max(0, t)),
        mix = (a, b, t) => a + (b - a) * t;
    const smooth = (t) => {
        const x = limit(t);
        return x * x * (3 - 2 * x);
    };
    const ramp = (t, a, b) => smooth((t - a) / (b - a));
    const bell = (t, begin, top, end) => (t < top ? ramp(t, begin, top) : 1 - ramp(t, top, end));
    const palette = new Map();
    function shade(tone, alpha) {
        if (!palette.has(tone)) palette.set(tone, new cc.Color().fromHEX(tone));
        const color = palette.get(tone);
        color.a = Math.round(limit(alpha) * 255);
        g.fillColor = color;
    }
    function poly(points, tone, a) {
        if (a < 0.004 || points.length < 3) return;
        shade(tone, a);
        g.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
        g.close();
        g.fill();
    }
    function rect(x, y, w, h, tone, a) {
        if (w < 0.03 || h < 0.02 || a < 0.004) return;
        shade(tone, a);
        g.rect(x, y, w, h);
        g.fill();
    }
    function light(x, y, w, h, tone, a) {
        if (w < 0.02 || h < 0.02) return;
        poly(
            [
                [x - w, y],
                [x - 0.19 * w, y + 0.2 * h],
                [x, y + h],
                [x + 0.19 * w, y + 0.2 * h],
                [x + w, y],
                [x + 0.19 * w, y - 0.2 * h],
                [x, y - h],
                [x - 0.19 * w, y - 0.2 * h],
            ],
            tone,
            a
        );
    }
    function ellipse(x, y, w, h, tone, a) {
        if (a < 0.005 || w < 0.04 || h < 0.04) return;
        shade(tone, a);
        g.ellipse(x, y, w, h);
        g.fill();
    }
    const p = settings;
    let state = null;
    function number(f, dy) {
        const a = state.label;
        // Keep the right-aligned numerator clear of the divider when the label grows.
        amount.setPosition(a.x + labelEdge * (1 - f), a.y + dy, 0);
        amount.setScale(normalScale.x * f, normalScale.y * f, normalScale.z);
    }
    function setEdge(x) {
        const { start, end } = state;
        state.edge = Math.max(start, Math.min(x, end));
        fill.fillRange = limit((state.edge + half) / width);
    }
    function clear() {
        if (!state) return;
        g.clear();
        node.active = false;
        bar.setScale(resting);
        if (meter.state) {
            const { hp, max } = meter.state;
            fill.fillRange = limit(hp / max);
            // Avoid moving a freshly re-laid-out label if the displayed number changed again.
            if (hp === state.hp && max === state.max) number(1, 0);
            else amount.setScale(normalScale);
        }
        state = null;
    }
    function returnFlow(t) {
        const { start, end } = state;
        const h = ramp(t, 0, p.arrival),
            x = mix(start, end, h);
        setEdge(x);
        const k = bell(t, 0, 0.088, p.life),
            rim = bell(t, 0.008, 0.134, 0.436);
        const length = x - start;
        // The coral layer is limited to the gained interval. Narrow forward bevel, warmer at its foot.
        rect(start, -2.75, length, 5.5, p.coral, k);
        rect(start, -1.72, length, 3.44, '#ff9578', k * 0.45);
        rect(start, 1.11, length, 1.39, '#ffceb1', k * 0.9);
        rect(start, -2.7, length, 0.92, '#dd4d51', k * 0.94);
        const lip = Math.min(length, 1.65);
        if (lip > 0.03) {
            for (let i = 0; i < 5; i++) {
                const q = (i + 1) / 5,
                    w = Math.min(length, 2 + 6 * q);
                rect(x - w, -2.44, w, 4.88, p.light, (1 - q * 0.72) * 0.24 * rim);
            }
            rect(x - lip, -2.97, lip, 5.94, p.light, rim);
            const catchlight = bell(t, 0.09, p.arrival, 0.377);
            poly(
                [
                    [x - lip - 0.3, 0],
                    [x - lip * 0.46, 3 + 3 * catchlight],
                    [x, 0],
                    [x - lip * 0.46, -3 - 3 * catchlight],
                ],
                p.light,
                rim
            );
        }
        const pop = bell(t, 0.012, 0.139, p.life * 0.78);
        number(1 + pop * p.pop, pop * 0.94);
    }
    // Paths end inside the new interval. Each stroke has a tapered tail and a small warm tip.
    const filaments = [
        { from: -24, lift: 32, bend: 7, delay: 0, at: 0.24 },
        { from: 27, lift: 26, bend: -6, delay: 0.056, at: 0.81 },
        { from: 2, lift: 43, bend: -3, delay: 0.104, at: 0.54 },
    ];
    function motePath(row, x, s) {
        const k = limit(s),
            side = Math.sin(k * Math.PI);
        return [
            x + row.from * (1 - smooth(k)) + row.bend * side * (1 - k),
            -2.6 - row.lift * (1 - k ** 1.45),
        ];
    }
    function thread(row, x, t) {
        const u = (t - row.delay) / (p.arrival - 0.084 + row.delay * 0.21);
        if (u <= 0 || u >= 1.46) return;
        const k = bell(u, 0, 0.56, 1.29);
        const tail = Math.max(0, u - 0.49),
            head = Math.min(1, u);
        if (tail < head) {
            const a = [],
                b = [];
            for (let i = 0; i <= 10; i++) {
                const f = i / 10,
                    r = mix(tail, head, f);
                const [px, py] = motePath(row, x, r),
                    [nx, ny] = motePath(row, x, r + 0.007);
                const mag = Math.max(0.001, Math.hypot(nx - px, ny - py));
                const w = Math.sin(f * Math.PI * 0.69) * 0.78;
                a.push([px + ((ny - py) * w) / mag, py - ((nx - px) * w) / mag]);
                b.push([px - ((ny - py) * w) / mag, py + ((nx - px) * w) / mag]);
            }
            poly(a.concat(b.reverse()), p.warm, k * 0.89);
        }
        const [cx, cy] = motePath(row, x, head);
        for (let j = 8; j > 0; j--)
            ellipse(cx, cy, j * 0.74, j * 0.99, p.warm, k * 0.048 * (1 - j / 9));
        light(cx, cy, 2.45 * k, 3.6 * k, p.light, 0.96 * k);
        ellipse(cx, cy, 1.28, 1.55, p.light, k);
        const land = bell(u, 0.89, 1.055, 1.46);
        if (land > 0) light(x, -1.4, 6.8 * land, 3.1 * land, p.light, land * 0.92);
    }
    function warmth(t) {
        const { start, end } = state;
        const f = ramp(t, 0.079, p.arrival + 0.035),
            x = mix(start, end, f);
        setEdge(x);
        const hot = bell(t, 0.16, 0.348, p.life);
        const glow = Math.max(0, x - start);
        for (let j = 1; j <= 9; j++)
            ellipse(
                start + glow * 0.5,
                -0.2,
                glow / 2 + j * 0.94,
                j * 0.9,
                p.warm,
                hot * 0.049 * (1 - j / 10)
            );
        rect(start, -2.58, glow, 5.16, p.warm, hot * 0.85);
        rect(start, 0.97, glow, 1.26, p.light, hot * 0.72);
        for (const row of filaments) thread(row, mix(start, end, row.at), t);
    }
    function pulse(t) {
        const { start, end } = state;
        const push = bell(t, 0, 0.134, 0.31),
            settle = bell(t, 0.23, 0.33, 0.476);
        const f = ramp(t, 0.024, p.arrival),
            x = mix(start, end, f);
        setEdge(x);
        const amp = 1 + 0.57 * push - 0.092 * settle;
        bar.setScale(resting.x, resting.y * amp, 1);
        const excite = bell(t, 0.006, 0.11, p.life);
        // Shape a single, smooth travelling crest. Its leading edge cannot cross the real HP value.
        if (excite <= 0) return;
        const u = Math.max(-half + 1, x - 39);
        const top = [],
            tail = [],
            rim = [],
            core = [],
            bottom = [],
            glow = [],
            low = [];
        rect(
            -half + 1.7,
            -2.33 * amp,
            Math.max(0, x + half - 2),
            4.66 * amp,
            p.pulse,
            excite * 0.34
        );
        // Continuous front with a long, soft wake and a shorter, brighter core.
        const wave = (z) => z * Math.exp(1 - z);
        for (let i = 0; i <= 56; i++) {
            const at = mix(u, x, i / 56),
                dist = x - at;
            const outer = wave(dist / 5.3);
            const crest = 2.72 * amp + 3.25 * push * outer;
            const hot = wave(dist / 4.7) ** 1.8 * (1.38 + 2.15 * push) * excite;
            top.push([at, crest]);
            tail.push([at, -crest * 0.96]);
            rim.push([at, crest - outer * 1.5 * push - 0.38]);
            core.push([at, hot]);
            bottom.push([at, -hot]);
            const haze = wave(dist / 5.9) * (2 + 3.34 * push);
            glow.push([at, haze]);
            low.push([at, -haze]);
        }
        poly(top.concat(tail.reverse()), p.pulse, 0.9 * excite);
        poly(top.concat(rim.reverse()), '#ffb699', 0.9 * excite);
        poly(glow.concat(low.reverse()), '#ffd0ab', 0.49 * excite);
        poly(core.concat(bottom.reverse()), p.light, excite);
    }
    function render() {
        if (!state) return;
        g.clear();
        if (state.age >= p.life) {
            clear();
            return;
        }
        if (id === 'A') returnFlow(state.age);
        if (id === 'B') warmth(state.age);
        if (id === 'C') pulse(state.age);
    }
    node.active = false;
    return {
        begin(before, hp, max) {
            const end = (width * hp) / max - half,
                start = state?.edge ?? (width * before) / max - half;
            if (state) clear();
            if (end <= start) return;
            state = { hp, max, start, end, edge: start, age: 0, label: amount.position.clone() };
            node.active = true;
            render();
        },
        tick(dt) {
            if (!state) return;
            state.age += dt;
            render();
        },
        clear,
        render,
        sample() {
            return state
                ? {
                      ms: Math.round(state.age * 1000),
                      from: +state.start.toFixed(4),
                      to: +state.end.toFixed(4),
                      edge: +state.edge.toFixed(4),
                      sy: +bar.scale.y.toFixed(4),
                  }
                : null;
        },
    };
};
