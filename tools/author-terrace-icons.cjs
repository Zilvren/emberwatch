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
const { terraceControlCuts } = require('./load-ts.cjs').createGameLoader()(
    path.resolve(__dirname, '../assets/game/presentation/map/TerraceLayout.ts')
);
const rail = require('../assets/config/presentation/battle-hud.json').navigation.stoneRail;
const ink = '#100f1b', gold = '#efd096';
const art = {
    start: `<path d="M9 55h46M14 49V22L32 6l18 16v27M24 49V26l8-7 8 7v23" stroke-width="10" fill="none"/><path d="M9 55h46M14 49V22L32 6l18 16v27M24 49V26l8-7 8 7v23" stroke-width="4" stroke="${gold}" fill="none"/>`,
};
// Pack all materials into the same sprite sheet. No code in the running game reads the master.
const lights = {
    contact: ['rgba(4,12,24,.94)', 'rgba(6,18,25,0)'],
    ember: ['rgba(255,173,51,.57)', 'rgba(246,161,51,0)'],
    ice: ['rgba(96,246,246,.56)', 'rgba(60,218,249,0)'],
    moon: ['rgba(255,226,146,.47)', 'rgba(247,191,97,0)'],
};
async function pack({ sheet, glyphs, columns, tile, coverage, icons, clips, lights, navigation, controls, stone }) {
    const read = async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return image;
    };
    const master = await read(sheet);
    const atlas = document.createElement('canvas');
    atlas.width = tile * columns;
    atlas.height = Math.max(...Object.values(controls).map(([,y,,h])=>y+h)) + 1;
    const paint = terraceCanvases(await read(stone));
    const custom = {hp:'Health', supplies:'Supplies', floor:'Area', hidden:'mistPin', overview:'overview', legend:'legend'};
    const dest = atlas.getContext('2d');
    const frame = document.createElement('canvas');
    const side = tile - 4; // TerraceArt excludes a two-pixel gutter.
    const mid = side / 2;
    for (const [index, name] of glyphs.entries()) {
        const x = (index % columns) * tile,
            y = Math.floor(index / columns) * tile;
        if (custom[name]) {
            dest.drawImage(paint.icon(custom[name]), x+2, y+2, side, side);
            continue;
        }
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
    const plates = {
        cameraPlate: paint.plate('tile',284,59),
        legendPlate: paint.plate('tile',64,59),
        legendSheet: paint.plate('key',544,514),
        plus: paint.icon('plus'),
        minus: paint.icon('minus'),
    };
    for (const [name,box] of Object.entries(controls)) {
        if (box[1] < tile*Math.ceil(glyphs.length/columns)) throw Error('Map controls overlap the grid');
        dest.drawImage(plates[name], ...box);
    }
    return atlas.toDataURL('image/png').split(',')[1];
}
(async () => {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage();
        await page.addScriptTag({path:path.resolve(__dirname,'../art-source/ashen-labyrinth/route-map/terrace-interface.js')});
        const icons = {};
        for (const [key, shape] of Object.entries(art)) {
            icons[key] =
                `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}" viewBox="0 0 64 64" stroke="${ink}" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.6">${shape}</svg>`;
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
            clips: {...clips, locate: clips.hero},
            lights,
            controls: terraceControlCuts,
            stone: 'data:image/png;base64,' + fs.readFileSync(path.resolve(__dirname,'../assets/resources',rail+'.png')).toString('base64'),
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
