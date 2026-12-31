// Review-only drawings in the same coordinate system and inks as the pile masters.
(() => {
    const ink = '#111522',
        shadow = '#101325',
        steel = 'url(#steel)',
        brass = 'url(#brass)';
    const bone = 'url(#edge)',
        leather = 'url(#leather)';
    const ids = ['cards', 'bag', 'map', 'settings'];
    const path = (d, fill, edge = 'none', width = 2.5, alpha = 1) =>
        '<path fill="' +
        fill +
        '" d="' +
        d +
        '" stroke="' +
        edge +
        '" stroke-width="' +
        width +
        '" opacity="' +
        alpha +
        '"/>';
    const line = (d, color, width = 1.5, alpha = 1) => path(d, 'none', color, width, alpha);
    const group = (pose, content) => '<g transform="' + pose + '">' + content + '</g>';
    const gradient = (name, tones, axis = 'x1="0" y1="0" x2=".2" y2="1"') =>
        '<linearGradient id="' +
        name +
        '" ' +
        axis +
        '>' +
        tones
            .map(
                (color, i) =>
                    '<stop offset="' + i / (tones.length - 1) + '" stop-color="' + color + '"/>'
            )
            .join('') +
        '</linearGradient>';
    const ellipse = (cx, cy, r, fill, stroke = 'none', width = 1.5) =>
        '<circle cx="' +
        cx +
        '" cy="' +
        cy +
        '" r="' +
        r +
        '" fill="' +
        fill +
        '" stroke="' +
        stroke +
        '" stroke-width="' +
        width +
        '"/>';
    const plate = (d, body, rim = ink, w = 2.7) => path(d, body, rim, w);
    const shine = '#fff0d2';
    // No traces of the old block-gold card back. This is the face of a draw-pile card.
    function deck(s, draw) {
        const card = 'M-22 -32H22L25 -29V29L22 32H-22L-25 29V-29Z';
        const layer = (dx, dy, shade) =>
            group(
                'translate(' + dx + ' ' + dy + ')',
                plate(card, shade, ink, 3) + line('M-23 -26V28L-20 30H17', s.under, 2.45)
            );
        return group(
            'translate(53 42) rotate(-14)',
            layer(-11.3, 8.2, '#292937') +
                layer(-5.6, 4.2, '#423a3c') +
                plate(card, brass, ink, 3.3) +
                line('M-24 4V-28L-21 -31H18', shine, 1.85) +
                line('M-21 31H21L24 28V12', '#786054', 1.85) +
                '<clipPath id="cover"><path d="M-20 -28H20L21.5 -26V26L20 28H-20L-21.5 26V-26Z"/></clipPath>' +
                '<g clip-path="url(#cover)">' +
                '<use xlink:href="#slate" transform="translate(-22 -29) scale(.071 .065)"/>' +
                path(card, s.sky, 'none', 1, s.cover) +
                '</g>' +
                line('M-21 8V-26L-19 -28H19L21 -26V26L19 28H-19L-21 26Z', '#141828', 1.75) +
                group(
                    'translate(0 0) rotate(40) scale(.0465) translate(0 266) ' + draw.stretch,
                    draw.parts
                )
        );
    }

    function bag(s) {
        // The shoulder strap sits behind the flap. Broad planes survive the smallest HUD size.
        return (
            plate(
                'M57 27C78 18 94 46 89 65Q87 80 67 78L65 69Q79 70 79 57C76 42 73 37 58 39Z',
                s.saddle
            ) +
            path('M69 28Q83 31 87 46L81 51Q80 38 69 28Z', s.leatherLight) +
            path('M69 69L78 66L85 70L69 76Z', '#413038') +
            plate(
                'M9 38L34 25L67 30L75 39L79 69Q79 76 70 79L50 87L12 81Q6 79 6 74L8 54Z',
                s.saddle,
                ink,
                3
            ) +
            path('M52 41L64 34L71 38L74 54L70 72L53 83L48 83Z', s.dark) +
            path('M9 47L54 47L48 82L11 77Z', s.body) +
            path('M10 64Q21 68 31 68L49 60L46 76L11 74Z', s.under, 'none', 1, 0.21) +
            path('M10 74L19 68L14 75L42 80L46 75L40 82L13 78Z', s.leatherLight, 'none', 1, 0.67) +
            path('M10 49L53 44L50 62L26 73L10 63Z', shadow, 'none', 1, 0.56) +
            line('M11 62L10 74L14 77L41 81', s.leatherLight, 1.8) +
            line('M57 40Q54 52 51 79L46 84L36 83', s.under, 1.9, 0.92) +
            line('M68 36Q74 43 75 51L70 49L66 41', s.leatherLight, 2.15, 0.95) +
            plate('M62 53L74 49L80 55L79 71L61 77Z', s.body, ink, 2.25) +
            path('M61 54L74 50L78 54L63 61Z', s.leatherLight) +
            line('M63 60L78 55', s.dark, 1.8) +
            line('M63 65L63 73L74 70', s.under, 1.65, 0.79) +
            plate('M7 51Q9 32 26 28L65 30Q56 34 55 46L54 53L27 64L6 56Z', s.flap, ink, 2.75) +
            path('M8 51Q12 36 26 34L55 34Q48 37 44 45L18 50Z', s.leatherLight, 'none', 1, 0.51) +
            path('M11 43Q18 36 28 36L56 33L50 37L26 41Z', s.dark, 'none', 1, 0.66) +
            path('M46 46L50 40L48 46L31 53Z', s.stitch, 'none', 1, 0.39) +
            path('M7 52L26 59L54 48L53 53L26 63L7 55Z', s.dark) +
            line('M8 52L26 59L51 49', s.stitch, 1.8) +
            line('M9 46Q12 35 25 32', s.stitch, 2) +
            group(
                'rotate(9 29 60)',
                plate('M21.2 48L29 46L35 48V73L29 78L21 74Z', leather, ink, 2.4) +
                    path('M23 50H25V73H23Z', s.under) +
                    plate('M18 53H38V68H18Z', brass, ink, 2.1) +
                    path('M21.3 56.2H34.4V64.5H21.3Z', '#1b1825') +
                    line('M19 65V54H36', shine, 1.65) +
                    line('M28 54V60.6', '#f6da9e', 2.5)
            ) +
            // One dark roll, two straps, and a single lit curl.
            plate(
                'M24 11.5L64 7.8Q78 7.2 78 21.8Q78 35 65 36.4L22 38Q10 37.6 12 23.3Q13 13 24 11.5Z',
                s.roll,
                ink,
                2.65
            ) +
            path('M13.4 24Q15 13.6 24 13L63.2 9.6L56.7 16L19.2 20Z', s.fold) +
            path('M14 30L55.3 28L67 34.6L22 36.4Q15 35 14 30Z', s.dark, 'none', 1, 0.7) +
            path('M16 27L32 23L38 23L28 26L44 24L54 19L54 23L42 26Z', s.fold, 'none', 1, 0.61) +
            line('M15.5 20Q18 13 26 13L61 9.9', s.light, 1.83) +
            plate('M66 8C82 7 83 37 65 36C48 35 51 11 66 8Z', s.roll, ink, 2.35) +
            path(
                'M59 25Q58 14 68 14Q76 14 75 24Q72 32 65 30L62 25Q64 20 68 21Q69 23 67 25Q72 25 71 21Q70 16 65 18Q60 18 59 25Z',
                s.dark
            ) +
            line('M57 24Q55 14 64 10.9Q71 8.8 74.7 16', s.light, 2) +
            line('M65 29Q70 33 74 26', s.fold, 1.5) +
            [30.6, 50.3]
                .map((x) =>
                    group(
                        'translate(' + x + ' ' + (x > 40 ? -1.6 : 0) + ')',
                        plate('M-2 11H5Q-2 22 3 37L-4 37.4Q-9 23 -2 11Z', s.strap, ink, 2) +
                            line('M1 12Q-4 17 -4.5 25', s.stitch, 1.55) +
                            plate('M-8 28L2.5 27.8L3.5 33.9L-7 34Z', brass, shadow, 1.5) +
                            line('M-7 29L1 28.9', shine, 1.25)
                    )
                )
                .join('')
        );
    }

    function map(s) {
        const roll =
            'M-33 -21Q-36 -33 -25 -35Q-1 -32 23 -35Q34 -36 35 -22L31 -16L28 -17L26 -11L28 -4L25 -2L26 6L29 17L34 24L26 35L-26 36Q-37 32 -30 18L-26 3L-25 -6L-29 -9L-26 -10L-27 -20Z';
        return group(
            'translate(47.8 48) rotate(-16)',
            plate(roll, s.parchment, ink, 3.2) +
                path(
                    'M-26 -15L24 -25L21 -19L23 -6L18 -8L23 -3L22 11L24 18L-22 25L-18 14L-23 14L-20 -2L-23 -7L-19 -11Z',
                    s.paperLight,
                    'none',
                    1,
                    0.59
                ) +
                path('M-28 -18L25 -23L25 -18L-24 -11Z', s.mapShadow, 'none', 1, 0.5) +
                path('M-23 5L-11 -10L-6 -4L-2 -9L7 2L-10 -1Z', s.hill) +
                path('M-22 5L-11 -10L-10 -1L-13 -3Z M-6 -4L-2 -9L1 -2Z', s.hillShade) +
                path('M-21 7L-12 3L-10 3L-14 6Z M-2 -9L2 -5L0 -5Z', s.hill, 'none', 1, 0.56) +
                path('M7 17L15 9L17 12L19 10L24 15Z', s.hill, 'none', 1, 0.6) +
                line(
                    'M-16 16Q-12.1 11.4 -10.3 11.3M-5 10Q.5 9 2 7.5M5.6 3.9L8.3 0.1',
                    s.route,
                    3.25
                ) +
                line('M10 -13.2L18.55 -5.4M18.9 -14.4L10.1 -5.1', s.destination, 3.45) +
                plate(
                    'M-34 -24Q-34 -34 -25 -35Q-2 -32 24 -35Q16 -31 16 -21Q-8 -20 -23 -15Q-35 -13 -34 -24Z',
                    s.paperRoll,
                    ink,
                    2.3
                ) +
                path('M-31 -29Q-25 -34 -19 -33L17 -33L13 -29L-17 -27Z', s.paperEdge) +
                path(
                    'M-34 -24Q-34 -33 -26 -33Q-16 -34 -16 -24Q-17 -17 -23 -15.6Q-31 -15 -31 -22Q-30 -28 -24 -28L-20 -25Q-25 -26 -26 -22Q-26 -19 -23 -20Q-19 -21 -20 -25Q-20 -31 -27 -30Q-32 -29 -34 -24Z',
                    s.mapShadow
                ) +
                line('M-33 -25Q-32 -33 -26 -33.4Q-17 -34 -16.5 -26', s.paperEdge, 1.85) +
                path('M-15 -24Q-1 -25 16 -27L15 -22L-17 -17Z', s.mapShadow, 'none', 1, 0.46) +
                plate(
                    'M-27 35Q-16 33 -18 22Q6 22 25 16Q34 16 35 25Q36 35 26 35Q4 33 -27 35Z',
                    s.paperRoll,
                    ink,
                    2.4
                ) +
                path('M-16 24Q9 23 24 18L19 23L-15 28Z', s.paperEdge) +
                path(
                    'M24.3 34C15.5 32 17.5 18 27 18.4Q34.1 19 33 26Q32.6 32.1 26 30.3Q22 28 26 25.1Q30 23.2 29 27Q33 22 27.1 21.7Q21 22 21.7 28Q22 31 27 34Z',
                    s.mapShadow
                ) +
                line('M-30 25Q-26 11 -26 6', s.paperEdge, 1.55)
        );
    }
    function settings(s) {
        const piece = (x, y) =>
            group(
                'translate(0 ' + y + ')',
                plate('M8 -3.4L85 -3.4L89 0L85 3.4H8L5 0Z', steel, ink, 2.2) +
                    line('M8.5 -2.2H85', s.light, 1.58) +
                    line('M9 2.2H84', '#393954', 1.25) +
                    [8, 88]
                        .map((v, i) =>
                            group(
                                'translate(' + v + ' 0) scale(' + (i ? -1 : 1) + ' 1)',
                                plate('M-3 -4L0 -7L6 -7L3 -3V3L6 7H0L-3 4Z', brass, ink, 1.65) +
                                    line('M-1.7 1V-4L2 -4.6', '#fae2aa', 1.48)
                            )
                        )
                        .join('') +
                    group(
                        'translate(' + x + ' 0)',
                        ellipse(0, 1.5, 15, '#1f2130', shadow, 2.1) +
                            ellipse(0, 0, 14.4, brass, shadow, 1.95) +
                            ellipse(0, 0, 10.8, s.knob, '#372b31', 1.7) +
                            path('M-10 .2Q-8.5 -10.2 1 -10L-2 -1L-8 4Z', shine, 'none', 1, 0.56) +
                            path(
                                'M-7.4 6.8L6.6 -6.7L10 -1Q8 8 -1.6 9.7Z',
                                s.knobShade,
                                'none',
                                1,
                                0.86
                            ) +
                            path('M-5.8 7.75L4.45 -.8L-1.8 9.45Z', '#dcdfdf', 'none', 1, 0.46) +
                            line('M-13.3 2.5A13.25 13.25 0 0 1 5 -12.35', shine, 1.78) +
                            line('M13 -2A13 13 0 0 1 6 11.5', '#805838', 1.15) +
                            line('M-4 9Q3 11 8 4', s.trim, 1.08)
                    )
            );
        return piece(30, 27) + piece(66, 69);
    }

    const functions = { cards: deck, bag, map, settings };
    function kit(mode) {
        const cool = mode === 'B',
            slab = mode === 'C';
        const under = cool ? '#d9bf93' : slab ? '#c8aa82' : '#b59c81';
        const defs =
            gradient(
                'roll',
                cool
                    ? ['#c2cecc', '#778f92', '#2a4a59']
                    : slab
                      ? ['#c5b893', '#8e877b', '#494658']
                      : ['#a8c5bf', '#548185', '#263e4b']
            ) +
            gradient(
                'bag',
                cool
                    ? ['#656777', '#464a5b', '#2d3148']
                    : slab
                      ? ['#8c7966', '#68584e', '#343344']
                      : ['#886758', '#684f46', '#42373a']
            ) +
            gradient(
                'flap',
                cool
                    ? ['#aeb9bf', '#677287', '#343747']
                    : slab
                      ? ['#ecd5a6', '#b69872', '#695243']
                      : ['#c79c76', '#a17758', '#6d4a42']
            ) +
            gradient(
                'paper',
                cool
                    ? ['#cdd6d2', '#8ba2a2', '#4a666f']
                    : slab
                      ? ['#e9d9b5', '#c4b394', '#90826d']
                      : ['#f0e1c6', '#d6bd96', '#a38965']
            ) +
            gradient(
                'rollPaper',
                cool
                    ? ['#808d98', '#e3e1cf', '#8c999b', '#4a5368']
                    : slab
                      ? ['#e6cc99', '#fff0ce', '#c5aa80', '#896d58']
                      : ['#c0a176', '#f2e1c1', '#cdb18b', '#856049']
            ) +
            gradient(
                'pearl',
                cool
                    ? ['#f7e7c2', '#e6ca98', '#986f51']
                    : slab
                      ? ['#fff5d8', '#eddfbf', '#a68d67']
                      : ['#faf2df', '#dedcd4', '#9da0b1']
            );
        return {
            defs,
            under,
            cover: cool ? 0.22 : slab ? 0.35 : 0.06,
            sky: '#122036',
            saddle: 'url(#bag)',
            body: 'url(#bag)',
            flap: 'url(#flap)',
            roller: brass,
            roll: 'url(#roll)',
            strap: slab ? '#5c4541' : '#805c42',
            fold: slab ? '#d7c9ad' : cool ? '#b9c7cb' : '#78a7a0',
            light: slab ? '#fcf0cf' : '#d9e3e4',
            dark: '#202332',
            trim: under,
            stitch: cool ? '#e1cb99' : '#ead0a4',
            leatherLight: cool ? '#9ba4b7' : slab ? '#d7c095' : '#d5a979',
            parchment: 'url(#paper)',
            paperRoll: 'url(#rollPaper)',
            paperLight: cool ? '#afc6c2' : slab ? '#e5d7bb' : '#f5e6c6',
            paperEdge: cool ? '#f8f1db' : '#fef1d3',
            mapShadow: cool ? '#2d414e' : '#6e5241',
            hill: cool ? '#496978' : slab ? '#71685f' : '#446563',
            hillShade: cool ? '#334355' : '#2a414c',
            route: cool ? '#283545' : '#534441',
            destination: cool ? '#6c3c33' : '#814231',
            knob: 'url(#pearl)',
            knobShade: cool ? '#ac8969' : slab ? '#b9a589' : '#a4a7bd',
        };
    }
    let sources;
    const drawings = {};
    async function load() {
        if (sources) return sources;
        sources = (async () => {
            const [arms, slate] = await Promise.all(
                ['pile-swords', 'pile-bluestone'].map(async (name) => {
                    const res = await fetch('/' + name + '.svg');
                    if (!res.ok) throw Error(name);
                    return new DOMParser().parseFromString(await res.text(), 'image/svg+xml');
                })
            );
            const drawRef = arms.getElementById('draw');
            const draw = {
                stretch: drawRef.getAttribute('transform').match(/scale\([^)]+\)/)[0],
                parts: drawRef.innerHTML,
            };
            const defs =
                arms.querySelector('defs').innerHTML +
                '<g id="slate">' +
                slate.documentElement.innerHTML +
                '</g>';
            const images = Object.values(functions);
            await Promise.all(
                ['A', 'B', 'C'].map(async (mode) => {
                    const palette = kit(mode);
                    const row = (drawings[mode] = []);
                    await Promise.all(
                        images.map(async (fn, i) => {
                            const svg =
                                '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="576" height="576" viewBox="0 0 96 96"><defs>' +
                                defs +
                                palette.defs +
                                '</defs><g stroke-linejoin="round" stroke-linecap="round">' +
                                fn(palette, draw) +
                                '</g></svg>';
                            const img = new Image();
                            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
                            await img.decode();
                            row[i] = img;
                        })
                    );
                })
            );
        })();
        return sources;
    }
    function draw(key, mode, pixels) {
        const c = document.createElement('canvas');
        c.width = c.height = pixels;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(drawings[mode][ids.indexOf(key)], 0, 0, pixels, pixels);
        return c;
    }
    window.topIcons = { ids, load, draw };
})();
