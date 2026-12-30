// Presentation only. No altered reward outcomes, storage, music or actor animations.
window.defeatResults = (d, game, cfg, mode, loot, onReturn) => {
    const book = cfg.labels,
        ink = cfg.palette,
        opt = cfg.options[mode],
        side = mode === 'C',
        cards = mode === 'B';
    const curtain = d.defeatTransition,
        battle = d.scene.screens.battle,
        stage = d.renderer.shoulder.stage,
        room = d.renderer.shoulder.backdrop.node;
    const face = '"Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif';
    const box = (n) => n.getComponent('cc.UITransform');
    const clamp = (x) => Math.min(1, Math.max(0, x)),
        smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
        ease = (x) => 1 - (1 - clamp(x)) ** 3;
    const color = (hex, a = 1) => {
        const c = new cc.Color().fromHEX(hex);
        c.a = Math.round(clamp(a) * 255);
        return c;
    };
    function node(parent, name, w = 1, h = 1, x = 0, y = 0) {
        const n = new cc.Node(name);
        n.layer = parent.layer;
        n.parent = parent;
        n.addComponent('cc.UITransform').setContentSize(w, h);
        n.setPosition(x, y);
        return n;
    }
    function alpha(n, f) {
        const op = n.getComponent('cc.UIOpacity') ?? n.addComponent('cc.UIOpacity'),
            v = Math.round(255 * clamp(f));
        if (op.opacity !== v) op.opacity = v;
    }
    function label(parent, name, str, size, paint, x, y, w, align = 'CENTER') {
        const n = node(parent, name, w, size * 1.7, x, y),
            l = n.addComponent('cc.Label');
        l.useSystemFont = true;
        l.fontFamily = face;
        l.isBold = true;
        l.fontSize = size;
        l.lineHeight = Math.ceil(size * 1.3);
        l.overflow = cc.Label.Overflow.SHRINK;
        l.horizontalAlign = cc.Label.HorizontalAlign[align];
        l.verticalAlign = cc.Label.VerticalAlign.CENTER;
        l.enableWrapText = false;
        l.color = color(paint);
        l.string = str;
        box(n).setContentSize(w, size * 1.7);
        l.updateRenderData(true);
        return l;
    }
    function rect(c, x, y, w, h, col, opacity) {
        c.fillColor = color(col, opacity);
        c.rect(x, y, w, h);
        c.fill();
    }
    function rule(parent, x, y, w, tone, level = 1, taper = 0) {
        const n = node(parent, 'Rule', w, 4, x, y),
            c = n.addComponent('cc.Graphics');
        const step = w / 56;
        for (let i = 0; i < 56; i++) {
            const f = (i + 0.5) / 56,
                fall = taper === 0 ? Math.sin(f * Math.PI) : taper === 1 ? 1 - f : f;
            const h = taper === 0 ? 1 : 0.6 + 1.2 * fall;
            rect(c, -w / 2 + i * step, -h / 2, step + 0.1, h, tone, level * fall ** 0.75);
        }
        return n;
    }
    function path(c, pairs) {
        c.moveTo(...pairs[0]);
        for (const p of pairs.slice(1)) c.lineTo(...p);
        c.stroke();
    }
    // The two outcomes have distinct silhouettes even without the warmer/cooler inks.
    function emblem(parent, keep, x, y) {
        const n = node(parent, keep ? 'Strongbox' : 'TornPack', 36, 36, x, y),
            c = n.addComponent('cc.Graphics');
        c.strokeColor = color(keep ? ink.saved : ink.lost);
        c.lineWidth = 1.8;
        if (keep) {
            path(c, [
                [-14, 3],
                [-14, 7],
                [-10, 11],
                [10, 11],
                [14, 7],
                [14, -9],
                [12, -11],
                [-12, -11],
                [-14, -9],
                [-14, 3],
                [-3, 3],
            ]);
            path(c, [
                [3, 3],
                [14, 3],
            ]);
            path(c, [
                [-9, 10],
                [-9, 3],
            ]);
            path(c, [
                [9, 10],
                [9, 3],
            ]);
            path(c, [
                [-3, 5],
                [3, 5],
                [3, -1],
                [0, -4],
                [-3, -1],
                [-3, 5],
            ]);
        } else {
            path(c, [
                [-6, 8],
                [-9, 14],
                [-2, 12],
                [2, 14],
                [9, 13],
                [6, 8],
                [-6, 8],
            ]);
            path(c, [
                [-5, 6],
                [-10, 2],
                [-14, -5],
                [-13, -10],
                [-8, -13],
                [-5, -13],
            ]);
            path(c, [
                [5, 6],
                [11, 1],
                [14, -6],
                [12, -11],
                [8, -13],
                [1, -13],
            ]);
            path(c, [
                [1, 4],
                [-2, -3],
                [3, -2],
                [-2, -10],
            ]);
        }
        return n;
    }
    function title(parent, x, y, size) {
        const n = node(parent, 'DefeatHeading', 530, 80, x, y),
            pitch = size * 1.23;
        const chars = [...book.title],
            half = ((chars.length - 1) * pitch) / 2;
        chars.forEach((ch, i) =>
            label(n, 'Letter', ch, size, ink.title, i * pitch - half, 0, size * 1.5)
        );
        if (side) rule(n, half + size / 2 + 107, 0, 162, ink.line, 0.85, 1);
        else
            for (const dir of [-1, 1])
                rule(n, dir * (half + size / 2 + 84), 0, 116, ink.line, 0.94, dir);
        return n;
    }
    function names(items) {
        const counts = new Map();
        for (const it of items) counts.set(it.name, (counts.get(it.name) || 0) + 1);
        return (
            [...counts].map(([key, n]) => key + (n > 1 ? ' ×' + n : '')).join('　·　') || book.none
        );
    }
    const art = node(curtain, 'DefeatReview'),
        wash = node(art, 'Evening', 1, 1),
        shade = wash.addComponent('cc.Graphics');
    const main = node(art, 'Results', 1000, 800);
    const focus = opt.blur
        ? window.createRewardFocus(stage, opt, { child: node, bounds: box, alpha, stage: room })
        : null;
    const fading = [
        ...battle.children.filter((n) => n.active && !['World', 'SceneEdgeShade'].includes(n.name)),
        d.node.getChildByName('HUD'),
        ...stage.children.filter(
            (n) =>
                n.active &&
                (n === d.renderer.shoulder.hero.node ||
                    (!side && d.renderer.opponents.some((actor) => actor?.node === n)))
        ),
    ]
        .filter(Boolean)
        .map((n) => ({ n, old: n.getComponent('cc.UIOpacity')?.opacity ?? 255 }));
    curtain.getComponent('cc.BlockInputEvents') ?? curtain.addComponent('cc.BlockInputEvents');
    const dims = { w: 0, h: 0 };
    function fit() {
        const { width: w, height: h } = box(curtain);
        if (dims.w === w && dims.h === h) return;
        dims.w = w;
        dims.h = h;
        const scale = Math.min(w / 1280, h / 820, 1.08);
        main.setScale(scale, scale, 1);
        main.setPosition(side ? -w * 0.263 : 0, 0);
        shade.clear();
        rect(shade, -w / 2, -h / 2, w, h, ink.shadow, opt.shade);
        if (side) {
            for (let i = 0; i < 160; i++) {
                const t = (i + 0.5) / 160,
                    a = 0.92 * (1 - smooth((t - 0.12) / 0.52));
                rect(shade, -w / 2 + (w * i) / 160, -h / 2, w / 160 + 0.1, h, ink.shadow, a);
            }
        }
        const depth = h * 0.36;
        for (const dir of [-1, 1])
            for (let i = 0; i < 40; i++)
                rect(
                    shade,
                    -w / 2,
                    dir * (h / 2 - (depth * (i + 0.5)) / 40) - depth / 80,
                    w,
                    depth / 40 + 0.1,
                    ink.shadow,
                    (dir < 0 ? 0.58 : 0.38) * (1 - i / 40) ** 2
                );
    }
    const pieces = [];
    function reveal(n, delay, duration, x = 0, y = -10) {
        const { x: x0, y: y0 } = n.position;
        pieces.push((t) => {
            const v = (t - delay) / duration;
            n.setPosition(x0 + x * (1 - ease(v)), y0 + y * (1 - ease(v)));
            alpha(n, smooth(v));
        });
    }
    const heading = title(
        main,
        side ? -106 : 0,
        cards ? 248 : side ? 191 : 138,
        cards ? 46 : side ? 48 : 44
    );
    reveal(heading, 0.13, opt.enter, side ? -27 : 0, side ? 0 : 15);
    const groups = [loot.safe, loot.bag];
    const headings = [book.kept, book.lost];
    const countStr = (items) => items.length + ' ' + book.unit;
    function summary(parent, i, x, y, width) {
        const kept = i === 0,
            items = groups[i],
            n = node(parent, 'Group' + i, width, 60, x, y);
        emblem(n, kept, -width / 2 + 19, 0);
        label(n, 'Name', headings[i], 22, ink.ivory, -width / 2 + 126, 0, 142, 'LEFT');
        label(
            n,
            'Count',
            countStr(items),
            22,
            kept ? ink.saved : ink.lost,
            width / 2 - 49,
            0,
            92,
            'RIGHT'
        );
        return n;
    }
    if (!side && !cards) {
        const stack = node(main, 'Report', 462, 155, 0, 4);
        for (const y of [72, 0, -72])
            reveal(rule(stack, 0, y, 460, ink.line, y === 0 ? 0.35 : 0.68), 0.28, 0.4, 0, 0);
        let note = label(stack, 'Contents', '', 18, ink.paper, 0, -106, 560),
            pin = -1;
        const show = (i) => {
            note.string = i === -1 ? '' : names(groups[i]);
        };
        for (let i = 0; i < 2; i++) {
            const row = summary(stack, i, 0, 36 - i * 72, 362);
            reveal(row, 0.35 + i * opt.rows, 0.34, 0, 11);
            row.on('mouse-enter', () => show(i));
            row.on('mouse-leave', () => show(pin));
            row.on('touch-end', () => {
                pin = pin === i ? -1 : i;
                show(pin);
            });
        }
    } else if (side) {
        for (let i = 0; i < 2; i++) {
            const group = node(main, 'Inventory' + i, 405, 120, 0, 76 - 135 * i);
            summary(group, i, 0, 0, 400);
            rule(group, 0, -29, 406, ink.line, 0.48, 1);
            label(group, 'Items', names(groups[i]), 19, ink.paper, 0, -59, 394, 'LEFT');
            reveal(group, 0.34 + opt.rows * i, 0.41, -28, 0);
        }
    } else {
        const source = d.scene.screens.rewards.getComponent('RewardSelection').cardHolders[0];
        const split = groups.every((a) => a.length > 0);
        if (split) {
            const line = rule(main, 0, -3, 360, ink.line, 0.56);
            line.angle = 90;
            reveal(line, 0.26, 0.48, 0, 0);
        }
        if (!loot.safe.length && !loot.bag.length)
            reveal(label(main, 'Empty', book.absent, 24, ink.paper, 0, 18, 500).node, 0.3, 0.3);
        groups.forEach((items, i) => {
            if (!items.length) return;
            const x = split ? (i ? 231 : -231) : 0;
            const row = summary(main, i, x, 141, 270);
            reveal(row, 0.33 + i * opt.rows, 0.32, 0, 8);
            const shown = items.slice(0, 4),
                k = shown.length;
            const step = Math.min(173, 240 / Math.max(1, k - 1));
            shown.forEach((item, j) => {
                const n = cc.instantiate(source);
                n.parent = main;
                n.active = true;
                const view = n.getComponentInChildren('SelectableCard');
                view.show(item.kind, game, 'review-only', false, '', false, '', false, item.weight);
                view.hoverTooltipEnabled = false;
                view.enabled = false;
                for (const c of n.getComponentsInChildren('cc.Button')) c.enabled = false;
                for (const c of n.getComponentsInChildren('ButtonAction')) c.enabled = false;
                const angle = (j - (k - 1) / 2) * (i ? 5 : 1.6),
                    cx = x + step * (j - (k - 1) / 2);
                const delay = 0.44 + i * 0.1 + j * 0.09;
                pieces.push((t) => {
                    const p = ease((t - delay) / 0.48),
                        loss = i ? smooth((t - delay - 0.42) / 0.45) : 0;
                    const s = 0.54 * (0.91 + 0.09 * p);
                    n.setScale(s, s, 1);
                    n.setPosition(cx + (1 - p) * (i ? -40 : 40), -25 + (1 - p) * 38 - 17 * loss);
                    n.angle = -angle * p + (1 - p) * (i ? 6 : -6);
                    alpha(n, smooth((t - delay) / 0.29) * (1 - loss * 0.4));
                });
            });
        });
    }
    let age = 0,
        exit = -1,
        hot = false,
        press = false,
        amount = 0,
        done = false,
        changed = false;
    const back = node(
        main,
        'BackToCamp',
        182,
        62,
        side ? -124 : 0,
        cards ? -253 : side ? -228 : -162
    );
    const txt = label(back, 'ReturnCaption', book.back, 20, ink.saved, side ? -12 : 0, 0, 146);
    const arrow = node(back, 'Pointer', 18, 18, 74, 0),
        strokes = arrow.addComponent('cc.Graphics');
    strokes.lineWidth = 1.6;
    strokes.strokeColor = color(ink.saved);
    path(strokes, [
        [-4, 6],
        [2, 0],
        [-4, -6],
    ]);
    const mark = rule(back, side ? -6 : 2, -21, 146, ink.line, 0.96);
    const ready = cards ? 1.16 : 0.75;
    reveal(back, ready, 0.28, 0, -9);
    function hover(on) {
        hot = on;
        txt.color = color(on ? ink.ivory : ink.saved);
    }
    function leave() {
        if (exit < 0 && age >= ready && !done) exit = 0;
    }
    back.on('mouse-enter', () => hover(true));
    back.on('mouse-leave', () => hover(false));
    back.on('touch-start', () => {
        press = true;
        hover(true);
    });
    back.on('touch-cancel', () => {
        press = false;
        hover(false);
    });
    back.on('touch-end', () => {
        press = false;
        hover(false);
        leave();
    });
    const key = (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            leave();
        }
    };
    window.addEventListener('keydown', key, true);
    function update(dt) {
        if (done) return;
        fit();
        age = d.ui.reduced ? 8 : age + dt;
        if (!changed) {
            const a = smooth(age / opt.enter);
            alpha(wash, a);
            focus?.tick(age, false);
            for (const item of fading) alpha(item.n, (item.old / 255) * (1 - smooth(age / 0.32)));
            for (const fn of pieces) fn(age);
            amount += (Number(hot) - amount) * (d.ui.reduced ? 1 : 1 - Math.exp(-dt * 24));
            txt.node.setPosition(side ? -12 : 0, press ? -2 : 0);
            arrow.setPosition((side ? 59 : 72) + 5 * amount, press ? -2 : 0);
            alpha(mark, amount * 0.7);
        }
        if (exit < 0) return;
        exit += dt;
        const cut = d.ui.reduced ? 0.01 : 0.3;
        if (!changed && exit >= cut) {
            changed = true;
            focus?.dispose();
            for (const item of fading) if (item.n.isValid) alpha(item.n, item.old / 255);
            art.active = false;
            art.destroy();
            window.removeEventListener('keydown', key, true);
            const result = d.session.execute({ type: 'retry' });
            if (!result.ok) throw Error(result.message);
            d.refresh();
            onReturn();
        }
        if (changed) {
            const f = d.ui.reduced ? 1 : smooth((exit - cut) / 0.43);
            d.drawDefeatCurtain(255 * (1 - f));
            if (f >= 1) {
                done = true;
                curtain.active = false;
                d.ui.busy = false;
                d.refresh();
            }
        } else {
            const f = smooth(exit / cut);
            alpha(art, 1 - f);
            d.drawDefeatCurtain(255 * f);
        }
    }
    update(0);
    return {
        update,
        leave,
        hover,
        get landing() {
            if (changed || done) return null;
            return { x: back.worldPosition.x, y: back.worldPosition.y, visible: age >= ready, hot };
        },
    };
};
