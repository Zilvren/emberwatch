// The review and the offline atlas author use the same paper and printed marks.
(() => {
    const paths = {
        '♠': 'M0 -38 C-8 -26 -33 -13 -33 4 C-33 22 -13 27 -4.4 13 Q-5 26 -15 33 Q0 31.4 15 33 Q5 26 4.4 13 C13 27 33 22 33 4 C33 -13 8 -26 0 -38Z',
        '♦': 'M0 -39 Q11 -18 29 0 Q11 18 0 39 Q-11 18 -29 0 Q-11 -18 0 -39Z',
        '♣': 'M-12 -7 C-27 -26 -12 -38 0 -38 C12 -38 27 -26 12 -7 C39 -18 44 16 24 20 Q12 24 4 13 Q5 26 15 33 Q0 31.4 -15 33 Q-5 26 -4 13 Q-12 24 -24 20 C-44 16 -39 -18 -12 -7Z',
        '♥': 'M0 -18 C-11 -44 -45 -31 -32 -3 C-26 9 -10 22 0 36 C10 22 26 9 32 -3 C45 -31 11 -44 0 -18Z',
    };
    const marks = Object.fromEntries(
        Object.entries(paths).map(([s, path]) => [s, new Path2D(path)])
    );
    const sheet = new Map();
    function grad(c, x, y, u, v, tones) {
        const g = c.createLinearGradient(x, y, u, v);
        tones.forEach((color, i) => g.addColorStop(i / (tones.length - 1), color));
        return g;
    }
    function ink(n, key, w, h, paint, scale = 3) {
        let frame = sheet.get(key);
        if (!frame) {
            const canvas = document.createElement('canvas');
            canvas.width = Math.ceil(w * scale);
            canvas.height = Math.ceil(h * scale);
            const c = canvas.getContext('2d');
            c.scale(scale, scale);
            c.translate(w / 2, h / 2);
            paint(c);
            if (!n) return canvas;
            const texture = new cc.Texture2D();
            texture.image = new cc.ImageAsset(canvas);
            frame = new cc.SpriteFrame();
            frame.texture = texture;
            frame.packable = false;
            sheet.set(key, frame);
        }
        const sprite = n.getComponent(cc.Sprite) ?? n.addComponent(cc.Sprite);
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
        n.getComponent('cc.UITransform').setContentSize(w, h);
        return sprite;
    }
    function round(c, w, h, r, y = 0) {
        c.beginPath();
        c.roundRect(-w / 2, y - h / 2, w, h, r);
    }
    function stamp(c, suit, x, y, scale) {
        c.save();
        c.translate(x, y);
        c.scale(scale, scale);
        const red = suit === '♦' || suit === '♥';
        const mark = marks[suit];
        c.fillStyle = grad(
            c,
            -14,
            -29,
            8,
            33,
            red ? ['#bd423b', '#a72b2c', '#741b24'] : ['#293849', '#182330', '#0d141e']
        );
        c.shadowColor = 'rgba(255,255,235,.95)';
        c.shadowOffsetY = 2 * scale;
        c.fill(mark);
        c.shadowColor = 'transparent';
        c.lineWidth = 0.9;
        c.strokeStyle = red ? '#792324' : '#19232f';
        c.stroke(mark);
        c.restore();
    }
    function marksOnPaper(c, suit, w, h) {
        for (let i = 0; i < 2; i++) {
            stamp(c, suit, 18 - w / 2, 21 - h / 2, 0.245);
            c.rotate(Math.PI);
        }
        stamp(c, suit, 0, 1, 1.04);
    }
    function print(suit, { width, height }) {
        return ink(null, 'print' + suit, width, height, c => marksOnPaper(c, suit, width, height));
    }
    function paper(node, suit, state, cfg) {
        const { width: w, height: h } = cfg;
        const hot = state === 'hover',
            chosen = state === 'chosen';
        return ink(node, 'p' + suit + state, w + 50, h + 54, (c) => {
            const edge = grad(
                c,
                -30,
                -91,
                53,
                94,
                chosen
                    ? ['#ffe6a2', '#b07630', '#ffe7a9', '#96652c']
                    : ['#a5947d', '#58412c', '#bda37b', '#4b3528']
            );
            round(c, w + 3, h + 3, 9, 2);
            c.shadowColor = 'rgba(1,4,9,.85)';
            c.shadowBlur = 24;
            c.shadowOffsetY = 19;
            c.fillStyle = '#15151c';
            c.fill();
            c.shadowColor = 'transparent';
            round(c, w + 1, h + 2.5, 8, 1.2);
            c.fillStyle = edge;
            c.fill();
            round(c, w, h, 7.5);
            c.fillStyle = grad(
                c,
                -37,
                -91,
                42,
                93,
                chosen
                    ? ['#fff6d7', '#fff1ce', '#f2d8a5', '#e5bc78']
                    : hot
                      ? ['#fff3d7', '#f5e8cb', '#ead7b7', '#dbbf97']
                      : ['#f5e9ce', '#e8dbbf', '#e4ceac', '#ceb08a']
            );
            c.fill();
            c.save();
            c.clip();
            // A consistent uncoated paper grain across all three poses.
            let seed = 54321;
            const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
            for (let i = 0; i < 20500; i++) {
                c.fillStyle = rand() > 0.51 ? 'rgba(82,47,10,.052)' : 'rgba(255,251,222,.093)';
                c.fillRect(
                    rand() * w - w / 2,
                    rand() * h - h / 2,
                    0.22 + rand() * 0.9,
                    0.2 + rand() * 0.6
                );
            }
            const inner = c.createRadialGradient(-8, -14, 15, 0, 0, 111);
            inner.addColorStop(0, 'rgba(255,251,231,.24)');
            inner.addColorStop(0.68, 'rgba(255,243,210,0)');
            inner.addColorStop(1, 'rgba(117,66,18,.25)');
            c.fillStyle = inner;
            c.fillRect(-w / 2, -h / 2, w, h);
            c.restore();
            round(c, w - 2.6, h - 2.6, 6.5);
            c.lineWidth = 1.2;
            c.strokeStyle = '#fffae0b8';
            c.stroke();
            round(c, w - 12, h - 12, 4);
            c.strokeStyle = chosen ? '#a77330' : '#846347ab';
            c.lineWidth = chosen ? 1.45 : 0.85;
            c.stroke();
            if (suit) marksOnPaper(c, suit, w, h);
            if (chosen || hot) {
                round(c, w + 2, h + 2, 8.4);
                c.strokeStyle = chosen ? '#fee3a7' : '#ffebc8';
                c.lineWidth = chosen ? 2.8 : 1.65;
                c.stroke();
            }
        });
    }
    function shade(n, w, h) {
        const result = ink(
            n,
            'scrim',
            560,
            352,
            (c) => {
                c.fillStyle = '#060d1b91';
                c.fillRect(-280, -176, 560, 352);
                const g = c.createRadialGradient(0, -8, 24, 0, -8, 217);
                g.addColorStop(0, 'rgba(4,9,18,.64)');
                g.addColorStop(0.56, 'rgba(4,9,18,.44)');
                g.addColorStop(1, 'rgba(3,9,17,0)');
                c.fillStyle = g;
                c.fillRect(-280, -176, 560, 352);
            },
            1
        );
        if (!n) return result;
        n.getComponent('cc.UITransform').setContentSize(w + 4, h + 4);
    }
    function action(n, state) {
        const hot = state === 'hover',
            lock = state === 'muted';
        return ink(n, 'button:' + state, 178, 78, (c) => {
            round(c, 148, 44, 20, 2);
            c.shadowColor = '#020409c7';
            c.shadowBlur = 13;
            c.shadowOffsetY = 7;
            c.fillStyle = '#100e11';
            c.fill();
            c.shadowColor = 'transparent';
            c.fillStyle = grad(
                c,
                0,
                -23,
                0,
                24,
                lock
                    ? ['#545157', '#1a191f', '#454149']
                    : ['#fff1cc', '#946f43', '#775132', '#e1b975']
            );
            round(c, 148, 44, 20);
            c.fill();
            round(c, 145, 40.5, 19, -0.5);
            c.fillStyle = grad(
                c,
                -6,
                -20,
                4,
                21,
                hot ? ['#654e34', '#36281e', '#31211a'] : ['#373237', '#241f24', '#19171e']
            );
            c.fill();
            c.strokeStyle = lock ? '#68606a' : '#fbe5b752';
            c.lineWidth = 0.7;
            c.beginPath();
            c.moveTo(-48, -19);
            c.lineTo(48, -19);
            c.stroke();
        });
    }
    function hairline(n) {
        return ink(n, 'rule', 106, 4, (c) => {
            c.fillStyle = grad(c, -53, 0, 53, 0, ['#cfaf7000', '#d5bf8f8f', '#f2ddb4']);
            c.fillRect(-52, -0.6, 104, 1.2);
        });
    }
    const target = window.handStudy ?? window.suitStudy;
    target.art = { paper, print, action, shade, hairline, marks, ink, grad };
})();
