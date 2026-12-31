// Review-only glyph studies. Shape, colour, and scale remain independent of the game tables.
(() => {
    const ids = ['cards', 'bag', 'map', 'settings'];
    const { colors, frames, density } = window.reviewSpec;
    const original = new Image();
    const outline = '#0b111e',
        night = '#152132',
        ivory = colors.ivory,
        brass = colors.brass;
    const path = (d) => (typeof d === 'string' ? new Path2D(d) : d);
    function paintKit(g, mode) {
        const line = mode === 'C',
            color = mode === 'A';
        g.lineCap = 'round';
        g.lineJoin = 'round';
        const shape = (d, fill, stroke, size = 2.2) => {
            const p = path(d);
            if (fill) {
                g.fillStyle = fill;
                g.fill(p);
            }
            if (stroke) {
                g.lineWidth = size;
                g.strokeStyle = stroke;
                g.stroke(p);
            }
        };
        const mark = (d, pigment, width) => shape(d, null, pigment, width);
        const panel = (d, fill, lineWidth = 2.65) => {
            if (line) {
                mark(d, outline, lineWidth + 2.8);
                shape(d, night, ivory, lineWidth);
            } else shape(d, fill, outline, 2.04);
        };
        const grad = (x, y, X, Y, ...tints) => {
            const f = g.createLinearGradient(x, y, X, Y);
            tints.forEach((c, i) => f.addColorStop(i / (tints.length - 1), c));
            return f;
        };
        return { g, shape, mark, panel, grad, line, color };
    }
    function box(x, y, w, h, r) {
        const p = new Path2D();
        p.roundRect(x, y, w, h, r);
        return p;
    }
    function disc(x, y, r) {
        const p = new Path2D();
        p.arc(x, y, r, 0, 2 * Math.PI);
        return p;
    }
    function cards({ g, shape, mark, panel, grad, line, color }) {
        g.save();
        g.translate(34.4, 27.9);
        g.rotate(-0.269);
        const leaf = box(-16.8, -21.5, 33.6, 43, 2.3);
        for (const [i, x, y] of [
            [0, -9.9, 6.35],
            [1, -4.95, 3.17],
        ]) {
            g.save();
            g.translate(x, y);
            panel(leaf, i ? (color ? '#cfb88e' : '#d5c2a4') : color ? '#a08971' : '#9a9488', 2.25);
            if (!line) mark('M-15 5V18.8Q-15 20 -13.2 20H-7', i === 1 ? '#e9d7ae' : '#aea192', 1.5);
            g.restore();
        }
        const ground = color
            ? grad(-15, -20, 10, 22, '#486568', '#233b47', '#141f31')
            : grad(-8, -16, 9, 17, '#fcf2d8', '#e6d5b4', '#c4ae8c');
        panel(leaf, line ? night : color ? brass : ivory, 2.7);
        if (!line) {
            shape(box(-14.2, -18.7, 28.4, 37.4, 1.2), ground);
            mark('M-15.4 1V-18.6Q-15.4 -20.2 -13.5 -20.2H9', ivory, 1.5);
            mark('M-9 20H14.4Q15.3 20 15.3 18.8V5.6', color ? '#9d7756' : '#af967b', 1.33);
            if (color) {
                shape('M-14 -18H10L-14 1Z', '#bce1d61c');
                shape('M-6 18L14 1V18Z', '#10182569');
            }
        }
        g.rotate(0.64);
        const edge = 'M0 -20L4 -12.8L3.1 6.6H-3.1L-4 -12.8Z';
        if (line) {
            shape(edge, ivory);
            mark('M-7.4 6L-4.6 7.3H4.6L7.4 6M0 7V16', brass, 3.05);
            shape(disc(0, 16.2, 2.6), brass);
        } else if (!color) {
            shape(edge, night);
            shape('M0 -19L3.9 -12.7L3 5.6L0 5.6Z', '#635f58');
            shape('M-1.95 5H1.95V16.5H-1.95Z', night);
            shape('M-8.4 4L-2 5.4H2L8.4 4L7 8.1L1.6 9L-1.6 9L-7 8.1Z', night);
            shape(disc(0, 16.25, 2.85), night);
        } else {
            shape('M-2 6H2V16H-2Z', brass, outline, 1.6);
            shape(edge, ivory, outline, 1.25);
            shape('M0 -19L3.4 -12.3L2.52 5.8L0 5.2Z', '#9cabb8');
            mark('M0 -13V4', '#faf2dc', 0.95);
            shape(
                'M-8.9 4L-6.1 4.2L-3.5 5.55H3.5L6.1 4.2L8.9 4L7 8L1.9 8.8L0 10.2L-1.9 8.8L-7 8Z',
                '#d8aa69',
                outline,
                1.18
            );
            mark('M-6.8 5.6L-4.9 6.6H4.1', '#fff0cd', 1.13);
            shape(disc(0, 16.45, 2.75), brass, outline, 0.8);
        }
        g.restore();
    }

    function bag({ g, shape, mark, panel, grad, line, color }) {
        const strap = 'M45.6 19C56 18 58.8 28.5 58.8 41.5Q58.2 52 47 48L43 42';
        mark(strap, outline, line ? 6.1 : 8.2);
        mark(strap, line ? brass : color ? '#826451' : '#b19a79', line ? 2.9 : 4.5);
        const body =
            'M11 20L42.8 17.5L48.2 24.9Q51 29 51 35.4L52 46.5Q51.8 50.1 48 52.3L39 56Q36 57 32 56.2L10.1 52Q6.7 51.4 6.9 47.6L8.35 26Z';
        const face = color ? grad(20, 22, 15, 54, '#6a493c', '#785842', '#3c3031') : '#5a5050';
        panel(body, face, 2.8);
        if (!line) {
            shape(
                'M41 23Q49 26 49.6 36L50.5 47Q50 50 44 52.1L37.5 54.5L39 34Z',
                color ? '#35292c' : '#383540'
            );
            mark('M39.8 29L37.5 51.8L34.6 54.3', color ? '#ac845d' : brass, 1.84);
            shape('M9.9 38L35.3 40.7L34.8 51.9L10 47.9Z', color ? '#8b6145' : '#a89479');
            mark('M11.2 47L33.7 50.8', color ? '#b18b62' : '#dbc39b', 1.68);
            shape('M43 39L49 36L49.9 45.5L42.5 49Z', color ? '#775342' : '#857864');
        } else mark('M40.4 31.8L38.1 54.1', brass, 2.35);
        const flap =
            'M8.6 21L37.5 21.4L43.85 20.3Q39.7 23.3 38.8 30.8L37.8 33.4L21 39.6L6.15 31.7L7 25.4Z';
        panel(
            flap,
            color
                ? grad(11, 20, 26, 38, '#d3a772', '#a47650', '#775139')
                : grad(15, 23, 24, 41, ivory, '#cdb892'),
            2.62
        );
        if (!line) {
            shape('M7.8 30.6L21 35.7L36.7 31.4L36.5 33.3L21 38.5Z', color ? '#885e46' : '#b59974');
            mark('M8.6 26.2L8.1 30L18.1 35.3', color ? '#f0ca8b' : '#fff2cd', 1.7);
            shape('M18.95 34.2L25.4 34.9L24.5 46.8L20.8 49.1L18.1 46.3Z', '#382d2d', outline, 1.3);
        }
        g.save();
        g.translate(21.65, 38.2);
        g.rotate(0.14);
        mark(box(-5, -4.6, 10, 9.2, 1.8), outline, line ? 3.1 : 4.0);
        shape(box(-5, -4.6, 10, 9.2, 1.8), night, line ? brass : color ? '#ebc179' : ivory, 2.75);
        if (!line) mark('M0 -4.1V-1.15', brass, 1.86);
        g.restore();

        const blanket =
            'M14.7 7.5Q6.8 7.2 6.5 15.3Q6.2 23.5 13.4 24.3L43.4 25.2Q52.5 25.1 52.6 15Q52.8 5.6 44.6 5.85Z';
        panel(
            blanket,
            color
                ? grad(20, 6, 20, 25, '#93ada1', '#486c6b', '#243c46')
                : grad(15, 6, 18, 25, '#dad7c8', '#ababa4', '#706967'),
            2.8
        );
        if (!line) {
            mark('M8.9 13.2Q10.4 9.1 15 9.1L41.5 7.65', color ? '#b6cfc0' : '#fff6db', 1.97);
            shape(
                'M8.9 18.1L42 18.9L43.4 23.8L13.95 22.98Q10.5 22.75 8.9 18.1Z',
                color ? '#223842' : '#716962'
            );
        }
        const rolled = 'M45.5 24.8C35.9 24 36.95 6.2 45.1 6.1';
        mark(rolled, line ? ivory : outline, line ? 2.38 : 2.02);
        mark(
            'M45.3 18.4C42.6 16.5 44.5 11 47.05 12.8Q49.9 15.6 46.8 20.1',
            line ? brass : color ? '#23313a' : '#494344',
            2.12
        );
        for (const x of [16.5, 32.2]) {
            g.save();
            g.translate(x, 0);
            const belt = 'M1.6 7.7Q-3.6 15.5 -.7 23.4';
            if (!line) mark(belt, outline, 6.2);
            mark(belt, line ? brass : color ? '#936a45' : brass, line ? 2.5 : 3.6);
            if (!line) mark('M.4 9.2L-1.6 14.4', color ? '#d0ab79' : '#fff1c7', 1.72);
            g.restore();
        }
    }

    function map({ g, shape, mark, panel, grad, line, color }) {
        g.save();
        g.translate(32, 32);
        g.rotate(-0.238);
        const sheet =
            'M-16 -24H20C24 -24 26 -18 24.5 -12.2L21.8 -10C22.7 -5.4 18.7 -2.4 18.7 3L21.85 15L17.8 23.75L-18.85 23.9Q-25.8 23.4 -22.8 12Q-18 1.5 -22.4 -11.6L-23 -15Q-24.4 -23.5 -16 -24Z';
        panel(
            sheet,
            color
                ? grad(-16, -24, 18, 21, '#ecdbb2', '#ccad78', '#9e835c')
                : grad(-12, -22, 12, 22, ivory, '#cdbb9b'),
            2.62
        );
        if (!line) {
            shape('M-21.4 -9.9L17 -10.8L14 -6.2L-15.4 -4.8L-19 -2Z', '#614b3940');
            shape(
                'M-20.6 18.6L-17.6 -4L-6.5 -9.5L16.7 -8.6L17.8 .6L14.8 12.4L-6.8 14.2Z',
                color ? '#e6cea0' : '#eee3c9'
            );
            shape(
                'M-16 3L-8.9 -5.1L-5.2 -.4L-2.6 -2.6L1.6 3.2L-8.7 1.1Z',
                color ? '#557468' : '#8e8170'
            );
            shape('M-15 2.4L-9 -5.1L-9 .4Z', color ? '#2e4847' : '#655f59');
            if (color) shape('M6.8 11.9L12.4 5.3L16.2 11.5Z', '#74856c');
        }
        const trail = line ? ivory : color ? '#4d3a33' : '#56483c';
        mark('M-13 11.2 Q-5.2 12.65 -3.5 8.2M1.1 4.9 Q5.7 3.3 7 .75', trail, 3);
        const cross = line ? brass : color ? '#994838' : '#654238';
        mark('M7 -7.7L14.1 -.85M14.1 -7.7L7 -.85', cross, 3.1);
        const roll =
            'M-23 -14.35Q-25.8 -23.6 -16 -24H19C11.5 -24 13.4 -14 12.2 -12.95L-15.9 -11.8Q-20 -11.1 -18.9 -16Q-18 -19.8 -14.6 -18.7';
        const bottom =
            'M-18.85 23.9Q-12.8 24.2 -12.9 15.3L-12.7 14.3L16.4 13.5Q23.7 11.6 24.3 18.3Q24.7 25.1 18.1 24.05Z';
        if (line) {
            mark(
                'M18.8 -23Q11.9 -22 12 -13L-16.6 -12Q-20.1 -11 -19 -16Q-18.5 -20 -14.4 -18.3',
                brass,
                2.4
            );
        } else {
            shape(roll, grad(-1, -23, -1, -11, '#fff0c8', '#dcc296', '#b09674'), outline, 1.7);
            mark('M-15.1 -22.1H10.3', ivory, 1.4);
            shape('M13.2 -13Q14.7 -22.2 18.8 -22.6Q24.8 -22 23.3 -14.7Z', '#877158');
        }
        panel(
            bottom,
            color ? grad(-1, 14, 1, 23.8, '#fff0c4', '#c9aa7a', '#ac875c') : '#b7a17f',
            2.25
        );
        if (line) mark('M-21.2 23.2Q-18.2 24.6 -15 22.9', ivory, 2.45);
        mark('M19.8 23C14.9 22.5 14.3 17.2 19.9 17.6', line ? brass : '#544339', 2.05);
        if (!line) mark('M-10.1 16L13.8 15.2', ivory, 1.5);
        g.restore();
    }
    function settings({ g, shape, mark, panel, grad, line, color }) {
        for (const [x, y] of [
            [22.1, 18.4],
            [41.9, 45.6],
        ]) {
            g.save();
            g.translate(0, y);
            if (line) {
                mark('M6.2 0H57.8', outline, 6.4);
                mark('M5.6 0H58.4', ivory, 3.35);
                for (const n of [5.6, 58.4]) mark('M' + n + ' -2.25v4.5', brass, 3.2);
            } else {
                const rod = box(4.3, -3.25, 55.4, 6.5, 2.9);
                shape(rod, color ? '#99724b' : '#a18e70', outline, 2);
                mark('M7.3 -1.5H56.2', color ? '#f6d399' : ivory, 1.7);
                for (const n of [6.5, 57.5]) shape(box(n - 1.75, -3.65, 3.5, 7.3, 1.3), brass);
            }
            if (line) shape(disc(x, 0, 10.55), night, ivory, 2.7);
            else panel(disc(x, 0, 10.55), grad(x - 3, -8, x + 4, 8, ivory, '#d3c2a0', '#87745a'));
            if (line) shape(disc(x, 0, 3.35), brass);
            else {
                shape(disc(x, 0, 7.55), color ? '#6c5945' : '#87745a');
                shape(
                    disc(x, -0.5, 6.8),
                    grad(x - 4, -5, x + 5, 5, '#fff6da', '#f1e5cb', '#b1b0ab')
                );
                shape('M' + (x - 6.2) + ' .1q.3 -6 7.2 -6.5L' + (x - 2) + ' 0Z', '#fff6df');
            }
            g.restore();
        }
    }
    const glyphs = { cards, bag, map, settings };
    function draw(key, mode, side) {
        const large = document.createElement('canvas');
        large.width = large.height = mode === '0' ? side : Math.max(384, side * 2);
        const g = large.getContext('2d');
        if (mode === '0') {
            g.drawImage(original, ...frames[key].map((n) => n * density), 0, 0, side, side);
            return large;
        }
        const unit = large.width / 64;
        g.scale(unit, unit);
        glyphs[key](paintKit(g, mode));
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = side;
        const out = canvas.getContext('2d');
        out.imageSmoothingEnabled = true;
        out.imageSmoothingQuality = 'high';
        out.drawImage(large, 0, 0, side, side);
        return canvas;
    }
    async function load() {
        original.src = '/hud.png';
        await original.decode();
    }
    window.topIcons = { ids, draw, load };
})();
