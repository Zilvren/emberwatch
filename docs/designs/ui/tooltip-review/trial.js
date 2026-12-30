// Native Cocos review. Change presentation only; original requests, anchors and dwell timer remain live.
(async () => {
    const T = (window.tipReview = { ready: false });
    const source = new URLSearchParams(location.search).get('variant') || 'B';
    const d = await new Promise((resolve) => {
        const check = () => {
            const d = window.cc?.director?.getScene?.()?.getComponentInChildren('GameDirector');
            if (!d?.cardTooltip || !d?.hand?.entries()?.length || d.ui.busy)
                return requestAnimationFrame(check);
            resolve(d);
        };
        check();
    });
    const { Node, Label, Sprite, SpriteFrame, ImageAsset, Texture2D, Vec3, Color, Tween } = cc;
    const { prepareCardTextSampling, setCardTextFont, placeCardText, applySerifFont } =
        await System.import('chunks:///_virtual/CardFaceAssets.js');
    const tip = d.cardTooltip,
        layer = tip.layer,
        box = (n) => n.getComponent('cc.UITransform'),
        UI = box(layer).constructor;
    const oldLayout = tip.layoutBoxes.bind(tip),
        oldPosition = tip.positionLayer.bind(tip);
    const oldReveal = tip.reveal.bind(tip);
    const saved = tip.boxes.map(({ node }) => node),
        grain = d.hand.entries()[0].vellumMap.image.data;
    const sheet = new Node('ReadingPaper');
    sheet.layer = layer.layer;
    sheet.parent = layer;
    sheet.addComponent(UI);
    const labelsRoot = new Node('Entries');
    labelsRoot.layer = layer.layer;
    labelsRoot.parent = layer;
    labelsRoot.addComponent(UI);
    const paper = sheet.addComponent(Sprite);
    paper.sizeMode = Sprite.SizeMode.CUSTOM;
    const fonts = {
        title: '"Noto Serif SC","Source Han Serif SC","STSong","SimSun",serif',
        body: '"Noto Sans SC Medium","Noto Sans SC","Microsoft YaHei","PingFang SC",sans-serif',
    };
    let mode = source,
        width = 0,
        height = 0,
        printed,
        texture,
        asset;
    // Prefer punctuation boundaries at the same number of lines. Keep the original wording.
    function lines(text, w, px) {
        const limit = (w - 2) / px;
        return text
            .split('\n')
            .map((paragraph) => {
                const chars = Array.from(paragraph),
                    size = chars.length;
                if (size === 0) return '';
                const weights = [0];
                for (const c of chars)
                    weights.push(
                        weights.at(-1) +
                            (/^[ -~]$/.test(c)
                                ? /[A-Z]/.test(c)
                                    ? 0.79
                                    : c === ' '
                                      ? 0.32
                                      : 0.61
                                : 1)
                    );
                if (weights[size] <= limit) return paragraph;
                const cost = Array(size + 1).fill(Infinity),
                    end = Array(size);
                cost[size] = 0;
                for (let i = size - 1; i >= 0; i--) {
                    for (let j = i + 1; j <= size; j++) {
                        const width = weights[j] - weights[i];
                        if (width > limit) break;
                        const next = chars[j],
                            last = chars[j - 1];
                        if (
                            next &&
                            (/[，。、：；？！》”」）％%]/.test(next) || /[《“「（]/.test(last))
                        )
                            continue;
                        if (next && /[0-9]/.test(last) && /[0-9.]/.test(next)) continue;
                        const natural = /[。！？；]/.test(last)
                            ? 0
                            : /[，、：]/.test(last)
                              ? 23
                              : 87;
                        const penalty = j === size ? (j - i <= 3 ? 300 : 0) : natural;
                        const score = cost[j] + 500 + Math.pow(limit - width, 2) * 0.62 + penalty;
                        if (score < cost[i]) {
                            cost[i] = score;
                            end[i] = j;
                        }
                    }
                }
                if (!end[0]) return paragraph;
                const result = [];
                for (let i = 0; i < size; i = end[i]) result.push(chars.slice(i, end[i]).join(''));
                return result.join('\n');
            })
            .join('\n');
    }
    const txt = (
        label,
        word,
        font,
        px,
        leading,
        start,
        span,
        tint,
        bold = false,
        right = false
    ) => {
        label.node.active = !!word;
        if (!word) return 0;
        applySerifFont(label, fonts[font]);
        label.isBold = bold;
        label.enableShadow = false;
        label.enableOutline = false;
        label.enableWrapText = true;
        label.overflow = Label.Overflow.RESIZE_HEIGHT;
        label.horizontalAlign = right ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.LEFT;
        label.verticalAlign = Label.VerticalAlign.TOP;
        label.color = new Color().fromHEX(tint);
        setCardTextFont(label, px, leading);
        const ut = box(label.node);
        ut.setAnchorPoint(right ? 1 : 0, 1);
        label.string = lines(word, span, px);
        placeCardText(label, start, 0, span, leading);
        label.updateRenderData(true);
        prepareCardTextSampling(label, false);
        return Math.ceil(ut.height * 0.5);
    };
    const labels = [];
    for (let i = 0; i < tip.boxes.length; i++) {
        const row = {};
        for (const name of ['title', 'body', 'status', 'meta']) {
            const n = new Node(name + '-' + i);
            n.layer = layer.layer;
            n.parent = labelsRoot;
            n.addComponent(UI);
            row[name] = n.addComponent(Label);
        }
        labels.push(row);
    }
    function paint(records) {
        const scale = 2,
            canvas = document.createElement('canvas');
        canvas.width = (width + 20) * scale;
        canvas.height = (height + 20) * scale;
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);
        ctx.translate(10, 8);
        function path(x, y, w, h, r) {
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.lineTo(x + w - r, y);
            ctx.lineTo(x + w, y + r);
            ctx.lineTo(x + w, y + h - r);
            ctx.lineTo(x + w - r, y + h);
            ctx.lineTo(x + r, y + h);
            ctx.lineTo(x, y + h - r);
            ctx.lineTo(x, y + r);
            ctx.closePath();
        }
        const stroke = (x, y, w, h, r, color, line) => {
            path(x, y, w, h, r);
            ctx.lineWidth = line;
            ctx.strokeStyle = color;
            ctx.stroke();
        };
        function line(x0, y0, x1, y1, colors, w = 1) {
            const g = ctx.createLinearGradient(x0, y0, x1, y1);
            colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.strokeStyle = g;
            ctx.lineWidth = w;
            ctx.stroke();
        }
        function plate(y, h) {
            const r = mode === 'A' ? 6 : mode === 'B' ? 8 : 5;
            path(0, y, width, h, r);
            ctx.save();
            ctx.shadowColor = '#030309cc';
            ctx.shadowBlur = 13;
            ctx.shadowOffsetY = 5;
            ctx.fillStyle = '#0b0c13';
            ctx.fill();
            ctx.restore();
            ctx.save();
            ctx.clip();
            ctx.drawImage(grain, 410, 388, 332, 180, 0, y, width, h);
            const g = ctx.createLinearGradient(0, y, 0, y + h);
            g.addColorStop(0, '#38303a44');
            g.addColorStop(1, '#10111b88');
            ctx.fillStyle = g;
            ctx.fillRect(0, y, width, h);
            if (mode === 'C') {
                ctx.fillStyle = '#62534429';
                ctx.fillRect(0, y, 99, h);
                line(99.5, y + 5, 99.5, y + h - 5, ['#b1996611', '#b6926177', '#b1996611']);
            }
            ctx.restore();
            stroke(0.5, y + 0.5, width - 1, h - 1, r, '#0b0b10', 1.25);
            const rim = ctx.createLinearGradient(0, y, width, y + h);
            rim.addColorStop(0, '#be9c6b');
            rim.addColorStop(0.19, '#715d49');
            rim.addColorStop(0.56, '#524437');
            rim.addColorStop(0.81, '#887157');
            rim.addColorStop(1, '#4d4035');
            stroke(1.5, y + 1.5, width - 3, h - 3, r - 0.55, rim, 1);
            if (mode === 'B') {
                line(12, y + 2, width - 12, y + 2, ['#604a3044', '#d6b37cbd', '#80603e66'], 1);
                for (const sx of [1, -1])
                    for (const sy of [1, -1]) {
                        ctx.save();
                        ctx.translate(sx === 1 ? 0 : width, sy === 1 ? y : y + h);
                        ctx.scale(sx, sy);
                        ctx.beginPath();
                        ctx.moveTo(5, 20);
                        ctx.quadraticCurveTo(6, 6, 20, 5);
                        ctx.lineWidth = 0.9;
                        ctx.strokeStyle = '#af88599c';
                        ctx.stroke();
                        ctx.restore();
                    }
            }
        }
        if (mode !== 'A') plate(0, height);
        for (const [i, r] of records.entries()) {
            if (mode === 'A') plate(r.start, r.h);
            if (mode !== 'A' && i > 0) {
                line(16, r.start + 0.5, width - 16, r.start + 0.5, [
                    '#ad956230',
                    '#ac906795',
                    '#ac906730',
                ]);
            }
            if (mode === 'A' && r.afterTitle < width - 38)
                line(r.afterTitle, r.start + 25.5, width - 17, r.start + 25.5, [
                    '#b690586d',
                    '#b6905811',
                ]);
        }
        const old = [printed, texture, asset];
        asset = new ImageAsset(canvas);
        texture = new Texture2D();
        texture.image = asset;
        printed = new SpriteFrame();
        printed.texture = texture;
        printed.packable = false;
        paper.spriteFrame = printed;
        box(sheet).setContentSize(width + 20, height + 20);
        sheet.setPosition(0, -2, 0);
        old.forEach((x) => x?.destroy());
    }
    function layout() {
        const plain = mode === 'O';
        sheet.active = labelsRoot.active = !plain;
        if (plain) return oldLayout();
        for (const node of saved) node.active = false;
        const count = tip.entries.length;
        const rail = mode === 'C',
            split = mode === 'A';
        const margin = rail ? 18 : split ? 17 : 20;
        const gap = split ? 6 : 0;

        width = rail ? 394 : 350;
        let rows;
        const put = (label, y) => {
            if (label.node.active) label.node.setPosition(label.node.position.x, -Math.round(y), 0);
        };
        for (let pass = 0; pass < 5; pass++) {
            rows = [];
            height = 0;
            const bodySize = 17 - Math.max(0, pass - 1),
                lead = bodySize + 8;
            const tw = width - 2 * margin;
            labels.forEach((l, i) => {
                const e = tip.entries[i];
                if (!e) {
                    for (const label of Object.values(l)) label.node.active = false;
                    return;
                }
                const start = height;
                const titleInk = rail ? '#e4c091' : '#efd2a0';
                const noteInk = e.statusTone === 'unmet' ? '#c7bfb1' : '#f4c479';
                const x = rail ? 110 : margin,
                    right = width - margin,
                    span = right - x;
                const head = e.title;
                const status = e.status?.replace(/([一-龥])(\d+)([一-龥])/g, '$1 $2 $3');
                let cursor = start + (split ? 11 : 13);
                const separate = rail && e.kind === 'keyword';
                const reserve = e.meta
                    ? Math.ceil(e.meta.length * 14.3) + 13
                    : status && mode === 'B'
                      ? Math.ceil(status.length * 15.1) + 12
                      : 0;
                const inline =
                    !separate &&
                    reserve > 0 &&
                    tw - reserve >= Math.max(80, head.length * 21) &&
                    (!e.meta || e.meta.length < 16);
                const titleW = separate ? 82 : inline ? tw - reserve : tw;
                const th = txt(
                    l.title,
                    head,
                    'title',
                    separate ? 18 : 20,
                    26,
                    separate ? 10 : margin,
                    titleW,
                    titleInk,
                    true
                );
                if (separate) l.title.horizontalAlign = Label.HorizontalAlign.CENTER;
                const titleY = cursor;
                put(l.title, titleY);
                const mh = txt(
                    l.meta,
                    e.meta,
                    'body',
                    14,
                    21,
                    inline ? right : x,
                    inline ? reserve : x === margin ? tw : span,
                    '#c9bba7',
                    false,
                    inline
                );
                put(l.meta, inline ? cursor + 4 : cursor + th + 1);
                if (!separate) cursor += th + (e.meta && !inline ? mh : 0) + 1;
                const prominent = status && inline && !e.meta;
                const sh = txt(
                    l.status,
                    status,
                    'body',
                    15,
                    22,
                    prominent ? right : x,
                    prominent ? reserve : span,
                    noteInk,
                    false,
                    !!prominent
                );
                put(l.status, prominent ? titleY + 4 : cursor);
                if (sh && !prominent) cursor += sh + 2;
                const bh = txt(l.body, e.body, 'body', bodySize, lead, x, span, '#efe9df');
                put(l.body, cursor);
                cursor += bh;
                if (separate) cursor = Math.max(cursor, titleY + th);
                const h = Math.ceil(cursor - start + (split ? 10 : 13));
                rows.push({
                    start,
                    h,
                    afterTitle: e.meta || prominent ? width : margin + head.length * 21 + 12,
                });
                height = start + h + gap;
            });
            height -= gap;
            if (height <= tip.windowHeight - 106) break;
            width = Math.min(rail ? 456 : 414, width + 42);
        }
        tip.stackHeight = height;
        labelsRoot.setPosition(-width / 2, height / 2);
        paint(rows);
        position();
    }
    function position() {
        if (mode === 'O') return oldPosition();
        if (!tip.anchor?.isValid || !tip.anchor.activeInHierarchy) return tip.hide();
        const a = box(tip.anchor).getBoundingBoxToWorld(),
            rt = box(tip.root),
            point = (x, y) => rt.convertToNodeSpaceAR(new Vec3(x, y, 0));
        const high = point(a.xMax, a.yMax),
            low = point(a.xMin, a.yMin);
        const half = tip.windowWidth / 2,
            h = tip.windowHeight / 2;
        const right = high.x + 16 + width <= half - 14;
        tip.side = right ? 'right' : 'left';
        const left = Math.max(
            -half + 14,
            Math.min(half - 14 - width, right ? high.x + 16 : low.x - 16 - width)
        );
        const top = Math.min(h - 84, Math.max(-h + height + 16, high.y));
        layer.setPosition(Math.round(left) + width / 2, Math.round(top) - height / 2, 0);
    }
    tip.layoutBoxes = layout;
    tip.positionLayer = position;
    tip.reveal = () => {
        oldReveal();
        if (mode !== 'O') {
            Tween.stopAllByTarget(layer);
            layer.setScale(1, 1, 1);
        }
    };
    T.use = (k) => {
        if (!['O', 'A', 'B', 'C'].includes(k)) return;
        mode = k;
        if (layer.active) {
            Tween.stopAllByTarget(layer);
            layer.setScale(1, 1, 1);
            layout();
        }
    };
    T.inspect = () => ({
        mode,
        width,
        height,
        side: tip.side,
        visible: layer.active,
        entry: tip.entries,
        boxes: labels.map((row) =>
            Object.fromEntries(
                Object.entries(row)
                    .filter(([, l]) => l.node.activeInHierarchy)
                    .map(([k, l]) => {
                        const r = box(l.node).getBoundingBoxToWorld();
                        return [
                            k,
                            {
                                x: r.x,
                                y: r.y,
                                w: r.width,
                                h: r.height,
                                font: l.actualFontSize * l.node.worldScale.x,
                                tex: l.ttfSpriteFrame?.texture?.width,
                            },
                        ];
                    })
            )
        ),
    });
    window.addEventListener(
        'keydown',
        (e) => {
            const k = e.key.toUpperCase();
            if ('OABC'.includes(k)) {
                e.preventDefault();
                e.stopImmediatePropagation();
                T.use(k);
            }
        },
        true
    );
    T.d = d;
    T.ready = true;
})().catch((e) => {
    window.tipReview.error = e.stack;
    console.error(e.stack);
});
