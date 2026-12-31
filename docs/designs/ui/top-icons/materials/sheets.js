(() => {
    const ids = ['cards', 'bag', 'map', 'settings'];
    const variants = {
        A: ['#a8bac3', '#576d7d', '#2c3e50', '#172837'],
        B: ['#a0bfbd', '#457480', '#204958', '#132b39'],
        C: ['#91c4bc', '#337885', '#14505d', '#102d38'],
    };
    const ink = '#151c27';
    const gold = '#d0b38b';
    const path = (d, fill, stroke = 'none', width = 1) =>
        `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
    const line = (d, stroke, width) => path(d, 'none', stroke, width);
    const group = (pose, content) => `<g transform="${pose}">${content}</g>`;
    const circle = (x, y, radius, fill, stroke = 'none', width = 1) =>
        `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;

    function deck(tint, sword) {
        const shape = 'M-20 -33H20Q26 -33 26 -27V27Q26 33 20 33H-20Q-26 33 -26 27V-27Q-26 -33 -20 -33Z';
        const layer = (x, y, face) => group(`translate(${x} ${y})`,
            path(shape, face, ink, 2.3) + line('M-24 -12V26Q-24 31 -19 31H9', '#8d786a', 1.3));
        return group('translate(53 45) rotate(-9)',
            layer(-10, 6, '#252b35') + layer(-5, 3, '#3d383b') +
            path(shape, 'url(#brass)', ink, 2.7) +
            '<clipPath id="face"><rect x="-22.5" y="-30" width="45" height="60" rx="3.7"/></clipPath>' +
            '<g clip-path="url(#face)">' +
            '<use xlink:href="#slate" transform="translate(-22 -30) scale(.072 .067)"/>' +
            `<path d="M-22 -30H22V30H-22Z" fill="${tint[2]}" opacity=".28"/></g>` +
            line('M-24 0V-25Q-24 -31 -18 -31H15', 'url(#rim)', 1.65) +
            group(`translate(.3 0) rotate(46) scale(.047) translate(0 261) ${sword.stretch}`,
                sword.parts));
    }

    function bag([light, , shade, deep]) {
        return path('M62 33C83 26 93 42 90 62Q87 74 73 77L70 71Q83 66 82 54Q81 41 65 42Z', '#393d46', ink, 2.6) +
            path('M17 37Q22 30 38 30L61 30Q74 31 77 45L81 64Q85 82 65 84Q45 89 26 85Q11 83 12 69L13 49Q13 41 17 37Z', 'url(#cloth)', ink, 2.8) +
            path('M59 46Q74 39 77 48L80 68Q82 81 65 83Q53 85 44 85Q64 79 64 69Z', 'url(#bagShadow)') +
            path('M15 42Q18 30 40 30H59Q70 32 72 42L69 52Q67 57 60 58Q44 61 31 59Q17 57 13 51Z', 'url(#flap)', ink, 2.35) +
            line('M16 45Q18 34 42 34', 'url(#rim)', 2.25) +
            path('M37 51Q37 48 41 48H49Q52 48 52 52V66Q52 70 48 71H42Q37 70 37 66Z', '#413c40', ink, 1.7) +
            '<rect x="36.3" y="55" width="16.4" height="11.5" rx="3.3" fill="url(#brass)"/>' +
            '<rect x="40.2" y="58" width="8.6" height="5.1" rx="1.65" fill="#363735"/>' +
            path('M25 16Q45 12 66 11Q77 11 79 24Q80 36 69 38L26 40Q14 40 13 29Q12 20 25 16Z', 'url(#roll)', ink, 2.55) +
            line('M16 25Q19 18 41 16', light, 2.6) +
            path('M66 12C81 10 83 37 69 38C57 39 53 14 66 12Z', 'url(#glass)', deep, 2.2) +
            line('M60 26Q58 18 65 15Q72 12 75 20', 'url(#rim)', 2.5) +
            line('M72 29C75 25 72 20 68 21Q64 23 67 27', shade, 2.6) +
            path('M36 15Q39 14 43 14Q37 24 41 39L33 40Q30 29 36 15Z', '#62564f') +
            line('M36 17Q33 24 34 31', '#b19d85', 1.75);
    }

    function map([light, middle, , deep]) {
        return group('translate(48 48) rotate(-14)',
            path('M-34 -22Q-35 -33 -23 -33H24Q35 -33 35 -23Q35 -17 26 -15Q21 -1 25 15Q35 16 35 25Q35 34 24 34H-25Q-34 34 -31 24Q-24 3 -27 -14Q-34 -15 -34 -22Z', 'url(#paper)', ink, 2.9) +
            path('M-25 -14Q-2 -22 24 -18Q21 -4 25 14Q4 15 -23 24Q-19 4 -25 -14Z', 'url(#chart)') +
            path('M-21 8Q-14 1 -8 -2Q-5 -3 -3 0Q0 -2 3 -7Q6 -10 9 -6L15 1Q6 -1 1 4Q-6 8 -21 8Z', light) +
            `<path d="M-15 16C-7 10 4 14 9 7Q13 2 15 -7" fill="none" stroke="${deep}" stroke-width="2.55" stroke-dasharray="3.2 4.4"/>` +
            circle(16, -8.5, 3.55, middle, deep, 1.15) +
            path('M-33 -23Q-33 -32 -23 -32H24Q17 -30 17 -23Q17 -19 21 -18L-22 -15Q-33 -14 -33 -23Z', 'url(#paper)', '#51463f', 2) +
            line('M-29 -26Q-27 -30 -21 -30H10', '#ebe1c8', 2.05) +
            line('M-31 -23C-30 -29 -20 -30 -19 -23Q-18 -17 -24 -17Q-28 -17 -28 -21', '#7b6c5e', 2.25) +
            path('M-27 33Q-18 31 -21 24Q0 20 23 16Q34 15 34 25Q34 34 25 33Z', 'url(#paper)', '#51463f', 2.1) +
            line('M-17 25Q3 22 22 18', '#e7ddc5', 2.05) +
            line('M26 32C18 30 20 21 27 21Q33 21 31 27Q30 30 26 28', '#7b6c5e', 2.25));
    }

    function settings([light, middle, , deep]) {
        const rail = (y, x) => group(`translate(0 ${y})`,
            '<rect x="7" y="-4.7" width="82" height="9.4" rx="4.7" fill="url(#steel)" stroke="#18212c" stroke-width="2.1"/>' +
            line('M11 -2.4H84.5', 'url(#rim)', 1.85) +
            group(`translate(${x} 0)`,
                circle(0, 1.4, 15.8, '#483c3d', ink, 2.3) +
                circle(0, 0, 15.2, 'url(#brass)') +
                circle(0, -1.3, 12.8, 'url(#glass)', deep, 1.15) +
                line('M-11 -2.1Q-9.4 -10.1 -.7 -12', light, 2.4) +
                line('M-9.8 4.3Q-5.6 11.2 3.7 9.4', middle, 2.15) +
                line('M-8.4 11.9Q-.5 16 7.2 12.3', gold, 1.35)));
        return rail(30.5, 32) + rail(64.5, 66);
    }

    const gradient = (name, colors, shape = 'x2=".35" y2="1"') =>
        `<linearGradient id="${name}" ${shape}>${colors.map((color, i) =>
            `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`).join('')}</linearGradient>`;
    const drawings = {};
    let ready;
    function load() {
        return ready ??= (async () => {
            const [arms, slate] = await Promise.all(['pile-swords', 'pile-bluestone'].map(async (file) => {
                const response = await fetch(`/${file}.svg`);
                if (!response.ok) throw Error(`Missing ${file}.svg`);
                return new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
            }));
            const draw = arms.getElementById('draw');
            const sword = {
                stretch: draw.getAttribute('transform').match(/scale\([^)]+\)/)[0],
                parts: draw.innerHTML,
            };
            const shared = arms.querySelector('defs').innerHTML +
                `<g id="slate">${slate.documentElement.innerHTML}</g>` +
                gradient('brass', ['#ead3a8', '#ac8a6a', '#655149']) +
                gradient('paper', ['#d8ceb4', '#afa58e', '#6d6a64', '#9e9581']) +
                gradient('steel', ['#9daab4', '#657184', '#353e4e'], 'x2="0" y2="1"') +
                gradient('rim', ['#e0c8a7', '#ab947c', '#78868d']) +
                gradient('chart', ['#d9d4c0', '#c7c4ac', '#a3a08a']);
            await Promise.all(Object.entries(variants).map(async ([mode, tones]) => {
                const defs = shared + gradient('cloth', tones.slice(1)) +
                    gradient('flap', [tones[0], tones[1], tones[2]]) +
                    gradient('roll', [tones[0], tones[1], tones[3]]) +
                    gradient('bagShadow', [tones[2], tones[3]]) +
                    gradient('glass', [tones[1], tones[3], tones[2]], 'x1=".15" x2=".63" y2="1"');
                const row = [deck(tones, sword), bag(tones), map(tones), settings(tones)];
                drawings[mode] = await Promise.all(row.map(async (art) => {
                    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="576" height="576" viewBox="0 0 96 96"><defs>${defs}</defs><g stroke-linejoin="round" stroke-linecap="round">${art}</g></svg>`;
                    const image = new Image();
                    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
                    await image.decode();
                    return image;
                }));
            }));
        })();
    }
    function drawIcon(key, mode, pixels) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = pixels;
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(drawings[mode][ids.indexOf(key)], 0, 0, pixels, pixels);
        return canvas;
    }
    window.topIcons = { ids, load, draw: drawIcon };
})();
