// Editable artwork for the M3 node and navigation sprite sheet. Explicit authoring only.
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const { navigationArt, replaceCells } = require('./navigation-art.cjs');
const { glyphs, columns, tile, landmarks } = require('../assets/config/presentation/terrace.json');
const clips = require('../art-source/ashen-labyrinth/route-map/terrace-landmarks.json');
const master = path.resolve(
    __dirname,
    '../art-source/ashen-labyrinth/route-map/terrace-landmarks.png'
);
const target = path.resolve(__dirname, '../assets/resources/art/onion-map/terrace-icons.png');
const ink = '#100f1b',
    gold = '#efd096',
    pale = '#fff0ce';
const defs = `<defs>
<linearGradient id="brass" x2=".22" y2="1"><stop stop-color="#fff0be"/><stop offset=".48" stop-color="#dbac67"/><stop offset="1" stop-color="#9d6a40"/></linearGradient>
<linearGradient id="red" x2=".2" y2="1"><stop stop-color="#ffb482"/><stop offset=".45" stop-color="#e26152"/><stop offset="1" stop-color="#8c3140"/></linearGradient>
</defs>`;
const art = {
    start: `<path d="M9 55h46M14 49V22L32 6l18 16v27M24 49V26l8-7 8 7v23" stroke-width="10" fill="none"/><path d="M9 55h46M14 49V22L32 6l18 16v27M24 49V26l8-7 8 7v23" stroke-width="4" stroke="${gold}" fill="none"/>`,
    hidden: `<circle r="11" cx="32" cy="32" fill="#1d293c"/><circle r="9" cx="32" cy="32" stroke="#adbccd" stroke-width="2.6" fill="none"/><circle r="3" cx="32" cy="32" fill="#bacede" stroke="none"/>`,
    hp: '<path fill="url(#red)" d="M32 57 9 34C-5 14 17-2 32 17 49-2 69 15 55 34Z"/><path d="M13 24q0-9 10-8" stroke="#ffd9be" fill="none"/>',
    supplies:
        '<path fill="url(#brass)" d="M7 18 32 6l25 12v29L32 59 7 47Z"/><path d="M8 18l24 12 24-12M32 30v28M20 12l24 12v12" fill="none"/>',
    overview: `<path d="M9 24V9h15m16 0h15v15m0 16v15H40m-16 0H9V40" stroke="${pale}" stroke-width="5" fill="none"/><path d="m32 18 12 14-12 14-12-14Z" fill="${gold}" stroke="none"/>`,
    locate: `<g stroke="${pale}" stroke-width="4" fill="none"><circle cx="32" cy="32" r="19"/><path d="M32 5v14m0 26v14M5 32h14m26 0h14"/></g><circle cx="32" cy="32" r="6" fill="${gold}" stroke="none"/>`,
    legend: `<g stroke="${pale}" stroke-width="4" fill="none"><path d="M5 9q15-1 27 6 10-7 27-6v41q-15-2-27 5-13-7-27-5Zm27 6v40M13 22l11 2m-11 8 11 2m18-11 9-2m-9 12 9-2"/></g>`,
    floor: '<path d="M5 43l27 14 27-14M5 32l27 14 27-14" fill="none" stroke="#e9c78b" stroke-width="5"/><path d="M4 21 32 7l28 14-28 14Z" fill="url(#brass)"/>',
};
// Pack all materials into the same sprite sheet. No code in the running game reads the master.
const lights = {
    contact: ['rgba(4,12,24,.94)', 'rgba(6,18,25,0)'],
    ember: ['rgba(255,173,51,.57)', 'rgba(246,161,51,0)'],
    ice: ['rgba(96,246,246,.56)', 'rgba(60,218,249,0)'],
    moon: ['rgba(255,226,146,.47)', 'rgba(247,191,97,0)'],
};
async function pack({ sheet, glyphs, columns, tile, coverage, icons, clips, lights, navigation }) {
    const read = async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return image;
    };
    const master = await read(sheet);
    const atlas = document.createElement('canvas');
    atlas.width = tile * columns;
    atlas.height = tile * Math.ceil(glyphs.length / columns);
    const dest = atlas.getContext('2d');
    const frame = document.createElement('canvas');
    const side = tile - 4; // TerraceArt excludes a two-pixel gutter.
    const mid = side / 2;
    for (const [index, name] of glyphs.entries()) {
        const x = (index % columns) * tile,
            y = Math.floor(index / columns) * tile;
        if (navigation[name]) {
            const image = await read('data:image/png;base64,' + navigation[name]);
            dest.save();
            dest.imageSmoothingQuality = 'high';
            dest.drawImage(image, x + 2, y + 2, side, side);
            dest.restore();
            continue;
        }
        if (icons[name]) {
            const svg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(icons[name]);
            dest.drawImage(await read(svg), x, y, tile, tile);
            continue;
        }
        frame.width = frame.height = side;
        const ctx = frame.getContext('2d');
        if (clips[name]) {
            const [sx, sy, w, h] = clips[name];
            if (
                sx < 0 ||
                sy < 0 ||
                w <= 0 ||
                h <= 0 ||
                sx + w > master.width ||
                sy + h > master.height
            )
                throw Error('Invalid region for ' + name);
            const scale = (side * coverage) / Math.max(w, h);
            ctx.imageSmoothingQuality = 'high';
            ctx.shadowColor = '#071121';
            ctx.shadowBlur = ctx.shadowOffsetY = side / 48;
            ctx.drawImage(
                master,
                sx,
                sy,
                w,
                h,
                mid - (w * scale) / 2,
                mid - (h * scale) / 2,
                w * scale,
                h * scale
            );
        } else if (lights[name]) {
            const fill = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
            fill.addColorStop(0, lights[name][0]);
            fill.addColorStop(1, lights[name][1]);
            ctx.fillStyle = fill;
            ctx.fillRect(0, 0, side, side);
        } else throw Error('Missing icon ' + name);
        dest.drawImage(frame, x + 2, y + 2);
    }
    return atlas.toDataURL('image/png').split(',')[1];
}
(async () => {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage();
        const icons = {};
        for (const [key, shape] of Object.entries(art)) {
            icons[key] =
                `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}" viewBox="0 0 64 64" stroke="${ink}" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.6">${defs}${shape}</svg>`;
        }
        const { cards, bag, settings } = navigationArt();
        const navigation = { deck: cards, bag, settings };
        const packed = await page.evaluate(pack, {
            navigation,
            sheet: 'data:image/png;base64,' + fs.readFileSync(master).toString('base64'),
            glyphs,
            columns,
            tile,
            coverage: landmarks.coverage,
            icons,
            clips,
            lights,
        });
        const baked = Buffer.from(packed, 'base64');
        if (process.argv.includes('--navigation-only')) {
            const cells = Object.keys(navigation).map(key => {
                const i = glyphs.indexOf(key);
                if (i < 0) throw Error('Unknown map glyph ' + key);
                return [(i % columns) * tile, Math.floor(i / columns) * tile, tile, tile];
            });
            replaceCells(target, baked, cells);
        } else fs.writeFileSync(target, baked);
    } finally {
        await browser.close();
    }
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
