// Artwork for the independent Cocos preview. Coordinates are relative to the centre of each piece.
window.victoryInk = function (face) {
    const gold = '#e9c788',
        pale = '#faeed6',
        soft = '#d1c8b6',
        cold = '#b0cbd9',
        shade = '#080e1a';
    function wash(c, x, y, r, inside, outside = 'rgba(0,0,0,0)') {
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, inside);
        g.addColorStop(1, outside);
        return g;
    }
    function grad(c, x, y, x2, y2, stops) {
        const g = c.createLinearGradient(x, y, x2, y2);
        stops.forEach(([t, col]) => g.addColorStop(t, col));
        return g;
    }
    function path(c, d, fill, stroke, width = 1) {
        const p = new Path2D(d);
        if (fill) {
            c.fillStyle = fill;
            c.fill(p);
        }
        if (stroke) {
            c.lineWidth = width;
            c.strokeStyle = stroke;
            c.stroke(p);
        }
    }
    function diamond(c, x, y, r, tone = gold) {
        path(c, `M${x - r} ${y}l${r} ${-r} ${r} ${r} ${-r} ${r}Z`, tone);
    }
    function star(c, x, y, r, tone = gold) {
        c.save();
        c.translate(x, y);
        c.scale(r, r);
        path(c, 'M0 -1 Q.07 -.12 .74 0 Q.09 .08 0 1 Q-.08 .1 -.74 0 Q-.1 -.08 0 -1', tone);
        c.restore();
    }
    function mirror(c, fn) {
        for (const dir of [1, -1]) {
            c.save();
            c.scale(dir, 1);
            fn();
            c.restore();
        }
    }
    function text(c, msg, x, y, size, ink = pale, space = 0, bold = true, max = 1e4) {
        c.save();
        c.fillStyle = ink;
        c.font = (bold ? 'bold ' : '') + size + 'px ' + face;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.shadowBlur = size > 26 ? 11 : 5;
        c.shadowColor = '#020811';
        c.shadowOffsetY = 3;
        const list = Array.from(msg),
            w = c.measureText(msg).width + (list.length - 1) * space;
        c.translate(x, y);
        c.scale(Math.min(1, max / Math.max(1, w)), 1);
        if (!space) c.fillText(msg, 0, 0.03 * size);
        else {
            let a = -w / 2;
            for (const letter of list) {
                const q = c.measureText(letter).width;
                c.fillText(letter, a + q / 2, 0.03 * size);
                a += q + space;
            }
        }
        c.restore();
    }
    function fillet(c, len, col = gold) {
        path(
            c,
            `M12 0 L19 -1.2 ${len} 0 20 1.1Z`,
            grad(c, 10, 0, len, 0, [
                [0, col],
                [0.24, '#fff0c7'],
                [1, '#cda66520'],
            ])
        );
        path(c, `M17 3L31 2.4 ${len * 0.7} 3 31 3.4Z`, '#c9a469b5');
    }
    function laurels(c) {
        const g = grad(c, -12, 0, 112, -35, [
            [0, '#866036'],
            [0.42, '#eac180'],
            [0.66, '#ffebba'],
            [1, '#d8aa61'],
        ]);
        c.shadowColor = '#101423';
        c.shadowBlur = 5;
        path(c, 'M0 3 Q69 8 104 -58 Q71 11 0 5Z', g);
        for (let i = 0; i < 9; i++) {
            let u = 0.09 + i * 0.101,
                x = 138 * u - 34 * u * u,
                y = 4 + 6 * u - 67 * u * u;
            c.save();
            c.translate(x, y);
            c.rotate(Math.atan2(6 - 134 * u, 138 - 68 * u));
            c.scale(1 - i * 0.026, 1 - i * 0.035);
            path(c, 'M0 0 Q5 -15 22 -18 Q14 -3 0 0', g);
            path(c, 'M0 1 Q11 3 25 11 Q9 15 0 1', g);
            path(c, 'M0 0 L18 -15 9 -6Z M0 1 L19 10 9 6Z', '#6a4821b8');
            c.restore();
        }
        path(c, 'M96 -46 Q99 -67 117 -78 Q112 -56 96 -46Z', g);
    }
    function bag(c, x, y, s, ink) {
        c.save();
        c.translate(x, y);
        c.scale(s, s);
        c.lineJoin = 'round';
        c.lineCap = 'round';
        path(
            c,
            'M-8 -13 L-4 -6 Q-15 2 -12 10 Q-11 14 0 14 Q11 14 12 10 Q15 2 4 -6 L8 -13 L3 -11 L0 -14 L-3 -11Z M-6 -5 L6 -5 M4 -5 Q14 -4 13 1',
            '#1019259e',
            ink,
            1.9
        );
        diamond(c, 0, 5, 4, ink);
        c.restore();
    }
    function icon(c, kind, x, y, ink) {
        c.save();
        c.translate(x, y);
        c.lineJoin = 'round';
        c.lineCap = 'round';
        if (kind === 'stock') {
            path(
                c,
                'M-13 -6 Q-13 -11 -8 -11 H8 Q13 -11 13 -6 V9 Q13 11 11 11 H-11 Q-13 11 -13 9Z M-13 0 H13 M-8 -10 V10 M8 -10 V10',
                '#141c27',
                ink,
                1.8
            );
            path(c, 'M-2 -2H2V4H-2Z', ink);
        } else if (kind === 'cards') {
            path(c, 'M-8 8 L-13 -7 -2 -12 L1 -8 M-4 10 L-4 -9 H9 V10Z', '#101824', ink, 1.7);
            diamond(c, 2.5, 0.5, 3, ink);
        } else if (kind === 'skip') {
            path(c, 'M-10 -6L-4 0 -10 6 M-3 -6L3 0 -3 6 M4 -6L10 0 4 6', null, ink, 1.5);
        } else bag(c, 0, 0, 0.85, ink);
        c.restore();
    }
    function lettering(c, k, textValue, colour = pale) {
        text(c, textValue, 0, 0, k === 'C' ? 44 : 50, colour, k === 'C' ? 6 : 11);
    }
    function crest(c) {
        // A single stylised obelisk in a crescent of engraved contours.
        c.save();
        c.fillStyle = wash(c, 0, 5, 90, '#efbb622d');
        c.fillRect(-110, -86, 220, 180);
        for (const r of [49, 55]) {
            c.beginPath();
            c.arc(0, 3, r, -Math.PI * 0.39, Math.PI * 1.39);
            c.lineWidth = r === 55 ? 0.8 : 1.2;
            c.strokeStyle = r === 55 ? '#b9915a70' : '#e7c388b7';
            c.stroke();
        }
        mirror(c, () => {
            for (let i = 0; i < 6; i++) {
                const a = -0.76 + i * 0.25;
                c.beginPath();
                c.moveTo(59 * Math.cos(a), 59 * Math.sin(a) + 3);
                c.lineTo((i % 2 ? 64 : 61) * Math.cos(a), (i % 2 ? 64 : 61) * Math.sin(a) + 3);
                c.lineWidth = 1.3;
                c.strokeStyle = '#c3a471';
                c.stroke();
            }
            path(
                c,
                'M16 33L26 26 35 28 51 19 61 21 80 12 101 18 132 13 M20 39L50 30 85 28 121 24',
                null,
                '#c0a57999',
                1.05
            );
            diamond(c, 59, 3, 3.1);
            star(c, 31, -33, 5.4);
        });
        path(c, 'M0 -39L10 -27 14 25 17 28H-17L-14 25 -10 -27Z', '#162639', gold, 1.7);
        path(c, 'M0 -39L-10 -27 0 -24 10 -27Z', '#ebce90');
        path(c, 'M0 -23L10 -26 14 25 0 25Z', '#9d795855');
        path(c, 'M-17 32H17M-21 36H21 M0 18V-3L-6 -10M0 -3L6 -10', null, gold, 1.9);
        c.shadowBlur = 15;
        c.shadowColor = '#f5c46b';
        star(c, 0, -56, 14, '#fff2ba');
        star(c, 0, 17, 4);
        c.restore();
    }
    function title(c, k) {
        if (k === 'C') {
            crest(c);
            return;
        }
        if (k === 'A') {
            mirror(c, () => {
                c.translate(204, 0);
                fillet(c, 152);
            });
        } else {
            c.save();
            c.translate(0, -12);
            mirror(c, () => {
                c.translate(124, 23);
                laurels(c);
            });
            c.restore();
            star(c, 0, -55, 12, '#ffe6ac');
            mirror(c, () => {
                star(c, 24, -48, 4);
                diamond(c, 44, -51, 1.6);
            });
        }
        lettering(c, k, k === 'A' ? '选择一张卡牌' : '战斗胜利', k === 'B' ? '#ffe6ac' : pale);
    }
    function veil(c, w, h, k) {
        c.fillStyle = grad(c, 0, -h / 2, 0, h / 2, [
            [0, '#040b17ad'],
            [0.25, '#0713214a'],
            [0.6, '#09122025'],
            [0.8, '#0a142188'],
            [1, '#060c18ec'],
        ]);
        c.fillRect(-w / 2, -h / 2, w, h);
        if (k === 'C') {
            c.fillStyle = grad(c, -w / 2, 0, w / 2, 0, [
                [0, '#050d1afb'],
                [0.225, '#091325f2'],
                [0.289, '#0b1726eb'],
                [0.37, '#08142388'],
                [0.75, '#0914210d'],
                [1, '#08132257'],
            ]);
            c.fillRect(-w / 2, -h / 2, w, h);
        }
    }
    function marker(c, mode) {
        if (mode === 'A') {
            const line = grad(c, -84, 0, 84, 0, [
                [0, '#e9c78800'],
                [0.5, '#ffe2a2'],
                [1, '#e9c78800'],
            ]);
            path(c, 'M-84 0 L0 -1.2 84 0 0 1.2Z', line);
            return;
        }
        c.save();
        c.fillStyle = wash(c, 0, 0, 43, '#ffd37b66');
        c.fillRect(-45, -24, 90, 48);
        c.restore();
        mirror(c, () => {
            c.translate(15, 0);
            fillet(c, 95);
        });
        star(c, 0, 0, 12, '#fff1c6');
    }
    function action(c, w, h, name, kind, state) {
        const hot =
                state === 'hover' ||
                state === 'pressed' ||
                state === 'focus' ||
                state === 'focused',
            locked = state === 'disabled';
        const ink = locked
            ? '#b2aa99'
            : hot
              ? '#fff4cf'
              : kind === 'primary'
                ? '#ffedca'
                : kind === 'skip'
                  ? '#d0d2d6'
                  : '#ebdabc';
        if (kind === 'primary') {
            const a = w / 2 - 3,
                b = h / 2 - 3;
            const frame = (inset) => {
                const x = a - inset,
                    y = b - inset,
                    m = 11 - inset * 0.3;
                return `M${-x + m} ${-y} H${x - m} L${x} ${-y + m} V${y - m} L${x - m} ${y} H${-x + m} L${-x} ${y - m}V${-y + m}Z`;
            };
            const edge = grad(c, -a, 0, a, 0, [
                [0, '#977250'],
                [0.5, '#ffdf9f'],
                [1, '#977250'],
            ]);
            path(
                c,
                frame(0),
                grad(c, 0, -b, 0, b, [
                    [0, locked ? '#18202b' : hot ? '#85613a' : '#594127'],
                    [1, locked ? '#101722' : '#221c1a'],
                ]),
                locked ? '#786953' : edge,
                1.6
            );
            path(c, frame(4), null, locked ? '#574f44' : '#bb996096', 0.8);
            text(c, name, 0, -1, 22, ink, 1, true, w - 65);
        } else {
            const size = kind === 'skip' ? 20 : 21;
            const start = -Math.min((name.length * size + 36) / 2, w / 2 - 7);
            icon(c, kind, start + 11, 0, hot ? '#ffefc5' : kind === 'skip' ? '#afb5bf' : gold);
            text(c, name, 16, -1, size, ink, 1, false, w - 44);
            if (hot) path(c, `M${start} 19H${-start}`, null, '#d7b780aa', 1);
        }
    }
    return {
        text,
        path,
        wash,
        grad,
        diamond,
        fillet,
        star,
        bag,
        icon,
        lettering,
        title,
        veil,
        marker,
        action,
        gold,
        pale,
        soft,
        cold,
    };
};
