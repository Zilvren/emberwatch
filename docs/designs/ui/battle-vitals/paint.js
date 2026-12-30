// Vector masters for the review. Bake once at 4x, then use real SpriteFrames and native labels.
((kit) => {
    const D = 4,
        padding = 4;
    const catalog = {};
    let c;
    const shape = (p) => new Path2D(p);
    function path(p, fill, edge, width = 1) {
        const s = typeof p === 'string' ? shape(p) : p;
        if (fill) {
            c.fillStyle = fill;
            c.fill(s);
        }
        if (edge) {
            c.strokeStyle = edge;
            c.lineWidth = width;
            c.stroke(s);
        }
    }
    const line = (p, t, w = 1) => path(p, null, t, w);
    function oval(x, y, rx, ry, fill, edge, width) {
        const p = new Path2D();
        p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        path(p, fill, edge, width);
    }
    function group(f) {
        c.save();
        f();
        c.restore();
    }
    function gradient(a, b, x, y, colors) {
        const value = c.createLinearGradient(a, b, x, y);
        colors.forEach((v, i) =>
            Array.isArray(v)
                ? value.addColorStop(v[0], v[1])
                : value.addColorStop(i / (colors.length - 1), v)
        );
        return value;
    }
    const v = (a, b, ...colors) => gradient(0, a, 0, b, colors);
    const h = (a, b, ...colors) => gradient(a, 0, b, 0, colors);
    function blurred(p, blur = 4, opacity = 0.74, dy = 2) {
        group(() => {
            c.shadowColor = 'rgba(9,10,18,' + opacity + ')';
            c.shadowBlur = D * blur;
            c.shadowOffsetY = dy * D;
            path(p, '#11111b');
        });
    }
    function both(f) {
        f();
        group(() => {
            c.scale(-1, 1);
            f();
        });
    }
    function stone(p, x, y, w, height, seed) {
        group(() => {
            c.clip(shape(p));
            let current = seed;
            const rand = () =>
                (current = (Math.imul(1664525, current) + 1013904223) >>> 0) / 4294967296;
            for (let i = 0; i < w * height * 0.12; i++) {
                const a = x + rand() * w,
                    b = y + rand() * height,
                    q = 1 + rand() * 6;
                line(
                    'M' + a + ' ' + b + 'l' + q + ' ' + -q * (0.25 + rand()),
                    i % 2 ? '#0507110d' : '#ccb7a20a',
                    0.5 + rand() * 0.65
                );
            }
        });
    }
    function cut(w, y1, y2, t) {
        return (
            'M' +
            (-w + t) +
            ' ' +
            y1 +
            'H' +
            (w - t) +
            'l' +
            t +
            ' ' +
            t +
            'V' +
            (y2 - t) +
            'l' +
            -t +
            ' ' +
            t +
            'H' +
            (-w + t) +
            'l' +
            -t +
            ' ' +
            -t +
            'V' +
            (y1 + t) +
            'Z'
        );
    }
    function jewel(x, y, r, fill, edge, weight = 0.65) {
        path(
            'M' +
                x +
                ' ' +
                (y - r) +
                'l' +
                r +
                ' ' +
                r +
                ' ' +
                -r +
                ' ' +
                r +
                ' ' +
                -r +
                ' ' +
                -r +
                'Z',
            fill,
            edge,
            weight
        );
    }
    const metal = () => v(-17, 17, '#ffedc7', '#b59363', '#94704a', '#755135', '#c09967');
    const silver = () => v(-21, 22, '#f2ebdb', '#a5afc0', '#5e6476', '#343847', '#9299a3');
    const ink = '#110f18';
    const light = '#efd4a4';
    function aura(w, h, alpha) {
        group(() => {
            c.scale(w, h);
            const grd = c.createRadialGradient(0, 0, 0.08, 0, 0, 1);
            grd.addColorStop(0, 'rgba(11,11,22,' + alpha + ')');
            grd.addColorStop(0.55, 'rgba(11,11,22,' + alpha * 0.75 + ')');
            grd.addColorStop(1, 'rgba(11,11,22,0)');
            oval(0, 0, 1, 1, grd);
        });
    }
    // A   Cut corners, chased shoulder caps, warm bevel, a shaded red enamel inlay.
    function classicTrack() {
        aura(107, 24, 0.38);
        const shell = cut(86, -15, 15, 6);
        blurred(shell, 3.6, 0.94);
        path(shell, metal(), ink, 1.8);
        path(
            cut(83.9, -13, 13, 5.1),
            v(-13, 13, '#504645', '#1b1821', '#11121b', '#544034'),
            '#39251e',
            0.85
        );
        path(
            cut(80.7, -11.1, 11.1, 3.3),
            v(-11, 11, '#100e18', '#25202a', '#241d27'),
            '#0e0c15',
            1.25
        );
        line(
            'M-79 -14.1H79',
            h(-79, 79, '#ffde9f20', '#ffe7b9', '#fff3cf', '#efcb89', '#ffde9f20'),
            0.65
        );
        both(() => {
            path(
                'M75 -14.6L81 -14.6L87 -8.8L87 8.6L81 14.6L75 14.6L81.8 7.3V-7.5Z',
                metal(),
                '#23181c',
                0.72
            );
            line('M77 -13.6L83 -7.8V6.9L77.3 13.4', '#f1d6ab', 0.72);
            path(
                'M84.2 -6.9L88.4 0 84.2 6.9 82.1 0Z',
                v(-7, 7, '#ffe5b4', '#c79c60', '#795437'),
                '#34222a',
                0.68
            );
            jewel(84.7, 0, 2.7, '#594535', '#34241c', 0.5);
            jewel(84.7, -0.6, 1.5, '#eaca97');
        });
    }
    function classicBlood() {
        const p = cut(80, -10.5, 10.5, 3.3);
        path(
            p,
            v(
                -10.5,
                10.5,
                '#f49a80',
                [0.081, '#d3584b'],
                [0.29, '#bc3f3d'],
                [0.56, '#a52b35'],
                [0.8, '#8c232d'],
                '#5f202c'
            )
        );
        group(() => {
            c.clip(shape(p));
            path('M-80 -10H80V-4Q42 -7 2 -4T-80 -3Z', '#ffb99814');
            path(p, h(-80, 80, '#34162b2a', '#f6685a00', '#2c081b2b'));
            line('M-80 -8.9H80', '#ffd4b783', 0.65);
            line('M-80 9.7H80', '#ee796c99', 0.8);
        });
    }
    // B   Satin dark mineral with an inset lower gauge and restrained, mitred corner inlays.
    function slateTrack() {
        const p = 'M-84 -18.5H84L92 -10.5V10L84 18H-84L-92 10V-10.5Z';
        aura(109, 30, 0.38);
        blurred(p, 3.6, 0.88, 2);
        path(p, v(-18, 18, '#3c3840', '#25242c', '#191922', '#17161e'), '#110f17', 2.5);
        stone(p, -92, -19, 184, 38, 720);
        line(p, v(-18, 18, '#ebcfa0', '#b29672', '#77634f', '#b5986f'), 1.13);
        line(cut(89, -15.8, 15.8, 6.2), '#e5bf831f', 0.76);
        line('M-77 -17H77', h(-72, 72, '#432e2200', '#fff3da4c', '#f2d59c00'), 0.75);
        both(() => {
            line('M69 -16H78Q87 -16 89 -6V-1', '#c2a47b', 1);
            line('M76 -17.8L90 -5.7M81 -17.8L91 -8.7', '#c9ad85', 0.72);
            line('M82 -14.5L85 -6.4L89 -4.5', '#7c614e', 0.75);
            path('M77 14L86 14L91 9V5Z', '#9d7955', '#b89b72', 0.6);
        });
        path(cut(86, 4.6, 14.5, 2.5), v(4, 14, '#0e0c14', '#362832'), '#0b0d15', 1.3);
        line('M-82 14.7H82', '#c8987759', 0.78);
    }
    function slateBlood() {
        const p = cut(85, -4, 4, 1.75);
        path(p, v(-4, 4, '#ea9483', [0.12, '#ce574f'], [0.56, '#ba3d42'], '#81293c'));
        group(() => {
            c.clip(shape(p));
            path('M-88 2L-59 .5L-53 -3L-20 -1L-5 -2L21 1L47 -1L63 1L88 -3V8H-88Z', '#6611332c');
            path(p, h(-85, 85, '#91273b44', '#e04b4600', '#ffa27122'));
            line('M-85 -3.3H85', '#ffbd9d88', 0.54);
        });
    }
    // C   A pigment stroke, broad through the middle with a broken taper at either end.
    function wispTrack() {
        aura(104, 13, 0.53);
        const p = 'M-95 .4L-87 -3.2L-75 -4.2L56 -4.3L81 -4L94 -.2L83 3.1L66 4.4L-73 4.2L-85 3.4Z';
        blurred(p, 2, 0.9, 1.6);
        path(p, v(-4, 4, '#110d18', '#332332', '#382a35'), '#100f1be6', 1.35);
        both(() => {
            line('M58 5.4L82 4.5L94 .4', '#dbba8795', 0.8);
            path('M88 -2L95 0L88 2L90 0Z', '#f3dba5');
        });
    }
    function wispBlood() {
        const p =
            'M-88 0L-80 -2.7L-64 -3.7L25 -3.25L73 -3.55L88 0L77 2.65L62 3.05L-48 3.75L-78 2.9Z';
        path(p, v(-4, 3.5, '#ffba98', '#ea6559', '#ce3f48', '#a82c40'));
        path('M-78 -2L-53 -3.5L22 -3L55 -3.5L38 -2.4L-52 -1.8Z', '#ffcaa491');
        line('M-59 4.7L-17 4.1M-88 2L-81 3.6', '#d5665ea0', 0.6);
    }
    function edge(key) {
        const half = { A: 10, B: 4, C: 3.7 }[key];
        path('M-6 ' + -half + 'H0V' + half + 'H-6Z', h(-6, 0, '#ffd69900', '#ffca927b'));
        line('M-.75 ' + -half + 'V' + half, '#ffe6bb', 1.35);
        if (key === 'C') jewel(-0.45, 0, 4.3, '#ffdeb4', '#962a35', 0.7);
    }

    // Count is a separate live label. Shield and armor use different crests at the same socket.
    function shield(key, enemy) {
        const classic = key === 'A',
            loose = key === 'C',
            s = loose ? 0.85 : classic ? 1 : 0.92;
        const p = enemy
            ? 'M-18 -12L-11 -18L-4 -15L0 -17L4 -15L11 -18L18 -12L15 7L7 15L0 18L-7 15L-15 7Z'
            : classic
              ? 'M0 -23Q11 -16 20 -16L19 -1Q17 15 0 23Q-17 15 -19 -1L-20 -16Q-11 -16 0 -23Z'
              : 'M0 -21L19 -14L17 3L12 12L0 21L-12 12L-17 3L-19 -14Z';
        c.scale(s, s);
        aura(30, 29, 0.65);
        blurred(p, 2.8, 0.9, 2);
        path(p, enemy ? silver() : metal(), ink, 2.5);
        line(p, enemy ? '#d6d8d9' : '#ddbf91', 0.75);
        group(() => {
            c.scale(0.865, 0.865);
            path(
                p,
                enemy
                    ? v(-20, 19, '#747f8d', '#44465a', '#252a3a', '#101723')
                    : v(-21, 21, '#9dbbd6', '#4a698a', '#2e4566', '#192841', '#0f192c'),
                ink,
                1.65
            );
            group(() => {
                c.clip(shape(p));
                path('M-22 -23L0 -22V22H-22Z', '#b5d9f725');
                path('M-23 -20H23V-10Q-5 -1 -23 -6Z', '#fffce21d');
                path('M-20 0L0 15L20 0V23H-20Z', '#070c1828');
                line('M0 -22V-9M0 9V22', '#e2f7ff4f', 1);
                line('M-16 -12L0 -18L16 -12', '#fff6dec9', 1);
                line('M-13 6L-10 11L0 18L10 11L13 6', '#d1e4e882', 0.8);
            });
        });
        if (enemy) {
            path(
                'M-17 -11L-9 -15L0 -11L9 -15L17 -11L15 -7L8 -11L0 -8L-8 -11L-15 -7Z',
                silver(),
                ink,
                0.7
            );
            line('M-13 6L0 13L13 6', '#d3dfe2a8', 1);
        } else if (classic) {
            path(
                'M-17 -16L-6 -17L0 -24L6 -17L17 -16L6 -14L0 -11L-6 -14Z',
                v(-22, -12, '#f1d39a', '#95704c', '#644931'),
                '#312029',
                0.75
            );
            jewel(0, -17, 3.2, '#2a455c', '#ffe5ac', 0.8);
            both(() => {
                line('M-17 -9L-16 3L-12 9', '#d3dfda', 0.78);
                oval(-17, -12, 1, 1, '#e7d4a6', ink, 0.54);
            });
        } else if (!loose) jewel(0, -16, 2.35, light, '#3c322c', 0.7);
    }
    function chip(key, tone) {
        const [hi, mid, lo] = tone;
        aura(21, 21, 0.6);
        if (key === 'A') {
            oval(0, 0, 14.8, 14.8, v(-15, 15, '#f3dbb4', '#8e7659', '#a8815c'), ink, 1.7);
            oval(0, 0, 12.9, 12.9, v(-13, 13, '#38333a', '#181b28', '#221c27'), '#1c1521', 0.9);
            c.save();
            c.globalAlpha = 0.32;
            oval(0, 0, 12, 12, v(-12, 12, lo, '#121624'), mid, 0.68);
            c.restore();
            line('M-10 -9Q-6 -14 -1 -14', light, 0.85);
        } else if (key === 'B') {
            const tile = cut(14, -14, 14, 4.6);
            path(tile, v(-14, 14, '#49444d', '#232632', '#151924', '#222129'), ink, 2.4);
            line(tile, v(-14, 14, '#d8c3a2', '#706657', '#a98060'), 0.94);
            line('M-13 -7L-8 -12H-4M4 -12H8L13 -7', hi, 0.64);
            path('M-13 3L13 -2V9L9 13H-9L-13 9Z', lo + '24');
        }
    }
    function glyph(key, kind) {
        const tone = kit.tones[kit.effects[kind].tone];
        // Negative states use their own contour at every size, with no coin, disc or tile underneath.
        const debuff = kind === 'weak' || kind === 'vulnerable';
        const floating = debuff || key === 'C';
        if (!floating) chip(key, tone);
        const [hi, mid, lo] = tone;
        const rim = floating ? 2.05 : 1.45,
            outline = '#14111c';
        c.scale(floating ? 1.18 : 0.915, floating ? 1.18 : 0.915);
        const enamel = v(-11, 12, hi, mid, lo);
        const body = (s, f = enamel) => {
            if (floating)
                group(() => {
                    c.shadowColor = '#0a0d18ac';
                    c.shadowBlur = 2.6 * D;
                    c.shadowOffsetY = 1.3 * D;
                    path(s, f, outline, rim);
                });
            else path(s, f, outline, rim);
        };
        switch (kind) {
            case 'weak':
                // A blunt, downward-pointing blade with a broken edge, not a colored dot.
                c.rotate(-0.695);
                c.scale(floating ? 1.04 : 1.08, floating ? 1.06 : 1.05);
                body(
                    'M-2.2 -12H2.2L1.8 -7H6.3L8.2 -8.3V-4.7L4.4 -3.7H-4.4L-8.2 -4.7V-8.3L-6.3 -7H-1.8Z',
                    mid
                );
                body('M-3.8 -4.2H3.8L3.6 .4L-.5 2.9L1 0L-3.8 1.7Z', hi);
                body('M-3.5 3.8L-.7 2.4L-1.8 5.2L3.8 2.5L3.8 7.4L0 12.5L-3.5 7.4Z', mid);
                path('M-3 4.1L-1.4 3.5L-2.5 6.5L.1 5.3L0 11L-3 7.1Z', hi);
                if (key !== 'C') {
                    path('M.3 5.2L2.9 3.7L2.9 7.1L0 10.8Z', key === 'B' ? '#bf8651' : lo);
                    line('M-2.2 -3L-2.2 .1', mid, 1.0);
                    line('M-2.3 5.3L-2.3 7.1L-.5 9.6', hi, 0.94);
                }
                line('M-7 -6L-2 -5.75L0 -5L2 -5.75L7 -6', hi, 1.05);
                jewel(0, -5.7, 2.05, lo, outline, 0.65);
                break;
            case 'vulnerable':
                body('M-10 -7L-1 -11L-3 -4L.5 -3L-4 2L-.5 3L-3 9L-8 4L-10 -1Z');
                body('M2 -11L10 -7L10 -1L8 4L0 11L2.8 2L-.7 1L4 -4L-.2 -5Z');
                if (key !== 'C') {
                    path('M5 -3L8 -4L7 1L5 4L1 8L4 1L1.8 .15Z', lo + '9e');
                    line('M-8 -6L-3 -8.4M3 -8.8L8.6 -6.4', hi, 1.35);
                }
                line('M-8 -5L-7 0L-5 4M4 -8L8 -6L7.6 -3', hi, 1.35);
                break;
            case 'reduction':
                body('M0 -12L4.2 -7L1.6 -7L1.6 -4L-1.6 -4L-1.6 -7L-4.2 -7Z', hi);
                body('M-10 -6.5L0 -.7L10 -6.5L9 -.8L0 5L-9 -.8Z');
                body('M-8.5 2.4L0 7.1L8.5 2.4L7 7.5L0 12L-7 7.5Z', mid);
                line('M-8.8 -5L-.1 0L8.8 -5M-6.9 4.1L0 8L6.9 4.1', hi, 1.1);
                break;
            case 'prevent':
                body('M0 -12Q4 -8 10 -8L9 2Q6 8 0 11Q-6 8 -9 2L-10 -8Q-4 -8 0 -12Z');
                path('M0 -7L2 -1L6 0L2 1L0 6L-2 1L-6 0L-2 -1Z', '#144156');
                break;
            case 'strength':
                body(
                    'M-9 -1V-6L-6 -8L-3 -7L-2 -10L1 -10L3 -8L6 -9L9 -6L10 -1L5 7L5 11L-5 11L-6 6L-10 2Z'
                );
                line('M-6 -2L2 -3L5 0L1 3L-3 2M-3 -7L-2 -4M2 -7L3 -3M6 -7L7 -3', lo, 1.5);
                line('M-5 7L5 6', outline, 1.35);
                break;
            case 'counter':
                body('M-11 -3L-1 -12V-6C10 -6 13 2 5 11Q8 -1 -1 0V6Z');
                line('M-8 -3L-2 -8M0 -4Q7 -4 7 1', hi, 1.12);
                break;
        }
    }
    // Refinements of C. A red extent on a quiet ground. No socket or marker at its ends.
    function quietTrack(key, filled) {
        const t = kit.themes[key],
            x = 88,
            r = t.line / 2;
        const tone =
            key === 'C1'
                ? ['#f87c6e', '#d55051', '#b74044']
                : key === 'C2'
                  ? ['#eb7266', '#db5957', '#cd4a4e']
                  : ['#df625d', '#de625c', '#d45d56'];
        const p =
            key === 'C1'
                ? 'M-88 -1L-83 -3.1L-74 -3.5L-12 -3.3L66 -3.5L83 -3L88 -1L88 1.3L83 3L54 3.45L-28 3.4L-82 3.2L-88 1Z'
                : key === 'C2'
                  ? 'M-88 0Q-88 -2.9 -85 -2.9H85Q88 -2.9 88 0Q88 2.9 85 2.9H-85Q-88 2.9 -88 0Z'
                  : 'M-88 -2.5H88V2.5H-88Z';
        if (filled) {
            path(p, v(-r, r, ...tone));
        } else {
            group(() => {
                c.shadowOffsetY = D * 1.15;
                c.shadowColor = '#060917bf';
                c.shadowBlur = D * 2.1;
                path(p, '#160f1de3');
            });
        }
    }
    // Keep the same shadow and drawing scale for status studies and the C2 atlas.
    function statusBase(p, fill) {
        group(() => {
            c.shadowColor = '#080e1ce0';
            c.shadowBlur = D * 2.05;
            c.shadowOffsetY = D * 1.35;
            path(p, fill);
        });
    }
    kit.statusStudy = (draw) => {
        bake('study', 44, 44, () => draw({ c, path, line, oval, group, v, base: statusBase }));
        return catalog.study.source;
    };
    // Cut-paper silhouette. The only marks are the blade break and the missing plate.
    function quietGlyph(kind, key) {
        const muted = key === 'C3';
        c.lineJoin = 'round';
        const base = statusBase;
        if (kind === 'guard' || kind === 'armor') {
            const armor = kind === 'armor';
            const p = armor
                ? 'M-14.6 -11L-8.8 -15L0 -11.8L8.8 -15L14.6 -11L13 5L6 12L0 15L-6 12L-13 5Z'
                : 'M0 -16Q8 -11 15 -11L13.8 1Q11.6 10 0 16Q-12 10 -14 1L-15 -11Q-7 -11 0 -16Z';
            base(
                p,
                muted
                    ? '#a3c9db'
                    : armor
                      ? v(-15, 15, '#9aafc1', '#5e788c', '#3c5168')
                      : v(-16, 16, '#85b9ce', '#527da1', '#365474')
            );
            group(() => {
                c.clip(shape(p));
                path('M-18 -18H0V17H-18Z', '#d5f6f728');
                path('M-15 -13L0 -18L15 -14L15 -9L0 -12L-15 -8Z', '#ecfbff37');
            });
            return;
        }
        if (kind === 'weak') {
            c.rotate(-0.69);
            const warm = v(-12, 12, '#ffe0a6', '#efb869', '#db9046');
            base(
                'M-1.8 -12.5H1.8V-6.4H7.5L9 -7.5L8.5 -3.6L1 -3.2L-8.7 -3.8L-9 -7.4L-7 -6.4H-1.8Z',
                warm
            );
            base('M-3.8 -4.6H3.8L3.8 -.2L.5 -1.2L-3.8 1.8Z', '#ffe1a3');
            base('M-3.8 4.6L.8 1.5L3.8 2.7L3.8 7.4L0 13L-3.8 7.3Z', warm);
            path('M-3.6 4.7L0 2.3V12.7L-3.6 7.4Z', '#ffe4ac');
            line('M-7.8 -6L-2 -5.8L0 -5.2L2 -5.8L7.8 -6', '#fff3cb', 1);
            return;
        }
        if (kind === 'vulnerable') {
            const warm = v(-12, 11, '#ffbc98', '#f37b6b', '#db5252');
            base(
                'M-10.8 -7L-.8 -11.5L-3.8 -3L-.1 -3.8L-5 2.5L-2.2 2.3L-4 8.7L-8.8 3.7L-10.5 -1Z',
                warm
            );
            base(
                'M2.4 -11.3L10.8 -7L10.5 -.9L8.5 4.1L0 11.8L2.1 .3L-.2 .7L4.1 -6.1L.5 -5.7Z',
                warm
            );
            line('M-9.3 -6.1L-3 -9M3.2 -9.1L9.1 -6.2', '#ffe2ba', 1.15);
            path('M-9 -3.5L-7.3 .8L-4.1 -1.6L-6 -1Z', '#ffcf9eaa');
            return;
        }
        if (kind === 'reduction') {
            base('M-11 -8L0 -2L11 -8L10.4 -2.6L0 3.6L-10.4 -2.6Z', '#acf1de');
            base('M-9 .8L0 6L9 .8L8.4 6L0 11L-8.4 6Z', '#68c8bd');
            return;
        }
        if (kind === 'prevent') {
            base(
                'M0 -12Q5 -8 10 -8L9.5 1Q8 7 0 12Q-9 7 -9.5 1L-10 -8Q-5 -8 0 -12Z',
                v(-12, 12, '#d8fff0', '#86dbcc', '#49a5a2')
            );
            path('M0 -8L1.8 -1.8L7 0L1.8 1.8L0 7L-1.8 1.8L-7 0L-1.8 -1.8Z', '#235462');
        } else if (kind === 'strength') {
            base(
                'M-10 1L-9 -6L-6 -8L-3 -7L-2 -10L1 -10L3 -8L6 -9L9 -6L10 0L5 6L5 10L-5 10L-6 6Z',
                v(-11, 11, '#ffeac0', '#edb66c', '#bc6d3c')
            );
            line(
                'M-6 -2L2 -3L5 0L1 3L-3 2M-3 -7L-2 -4M2 -7L3 -3M6 -7L7 -3M-5 7L5 6',
                '#905431',
                1.5
            );
        } else if (kind === 'counter') {
            base(
                'M-11 -3L-1 -12V-6C10 -6 13 2 5 11Q8 -1 -1 0V6Z',
                v(-11, 11, '#cdffeb', '#8dddce', '#54aeac')
            );
            line('M-8 -3L-2 -8M0 -4Q7 -4 7 1', '#e0fff4', 1.2);
        } else throw new Error('Unknown combat state: ' + kind);
    }

    function bake(name, w, height, draw) {
        const source = document.createElement('canvas');
        source.width = w * D;
        source.height = height * D;
        c = source.getContext('2d');
        c.scale(D, D);
        c.translate(w / 2, height / 2);
        c.lineJoin = 'round';
        c.lineCap = 'round';
        draw();
        catalog[name] = { w, h: height, source };
    }
    function drawVitals(key) {
        for (const part of ['track', 'blood'])
            bake(key + '/' + part, part === 'track' ? 204 : 176, part === 'track' ? 24 : 8, () =>
                quietTrack(key, part === 'blood')
            );
        for (const type of Object.keys(kit.effects))
            bake(key + '/' + type, 44, 44, () => quietGlyph(type, key));
    }
    // Offline atlas authoring and the C2 study share these exact vector masters.
    kit.productionFrames = () => {
        drawVitals('C2');
        bake('haze', 232, 58, () => aura(116, 24, 0.41));
        return {
            meter: catalog['C2/track'],
            blood: catalog['C2/blood'],
            vitalShade: catalog.haze,
            ...Object.fromEntries(Object.keys(kit.effects).map((id) => [id, catalog['C2/' + id]])),
        };
    };
    kit.bake = async () => {
        for (const key of ['A', 'B', 'C']) {
            const classic = key === 'A',
                slate = key === 'B';
            bake(key + '/track', 224, 64, classic ? classicTrack : slate ? slateTrack : wispTrack);
            bake(
                key + '/blood',
                classic ? 160 : slate ? 170 : 176,
                classic ? 21 : 8,
                classic ? classicBlood : slate ? slateBlood : wispBlood
            );
            bake(key + '/edge', 16, 26, () => edge(key));
            for (const type of ['guard', 'armor'])
                bake(key + '/' + type, 62, 64, () => shield(key, type === 'armor'));
            for (const kind of Object.keys(kit.effects))
                if (!['armor', 'guard'].includes(kind))
                    bake(key + '/' + kind, 44, 44, () => glyph(key, kind));
        }
        for (const key of ['C1', 'C2', 'C3']) drawVitals(key);
        bake('haze', 232, 58, () => aura(116, 24, 0.41));
        const paper = document.createElement('canvas');
        const width = 512;
        let x = padding,
            y = padding,
            row = 0;
        for (const tile of Object.values(catalog)) {
            if (x + tile.w + padding > width) {
                y += row + padding * 2;
                row = 0;
                x = padding;
            }
            tile.x = x;
            tile.y = y;
            x += tile.w + padding * 2;
            row = Math.max(row, tile.h);
        }
        paper.width = width * D;
        paper.height = (y + row + padding) * D;
        const ctx = paper.getContext('2d');
        for (const tile of Object.values(catalog)) {
            ctx.drawImage(tile.source, tile.x * D, tile.y * D);
            delete tile.source;
        }
        const tex = new cc.Texture2D();
        if (cc.game.canvas.getContext('webgl2')) tex.setMipFilter(2);
        tex.image = new cc.ImageAsset(paper);
        for (const [name, t] of Object.entries(catalog)) {
            const frame = new cc.SpriteFrame();
            frame.reset({
                texture: tex,
                rect: new cc.Rect(t.x * D, t.y * D, t.w * D, t.h * D),
                originalSize: new cc.Size(t.w * D, t.h * D),
                offset: new cc.Vec2(0, 0),
                isRotate: false,
            });
            frame.name = 'vitals-' + name;
            frame.packable = false;
            t.frame = frame.addRef();
        }
        return catalog;
    };
})(window.vitalsKit);
