// Editable artwork for the M3 node and navigation sprite sheet. Explicit authoring only.
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const { navigationArt, replaceCells } = require('./navigation-art.cjs');
const { glyphs, columns, tile, landmarks, relicSheet } = require('../assets/config/presentation/terrace.json');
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
const relicOutput = path.resolve(__dirname,'../assets/resources',relicSheet.resource+'.png');
const locator = path.join(path.dirname(master),'terrace-locator.png');
// Pack all materials into the same sprite sheet. No code in the running game reads the master.
const lights = {
    contact: ['rgba(4,12,24,.94)', 'rgba(6,18,25,0)'],
    ember: ['rgba(255,173,51,.57)', 'rgba(246,161,51,0)'],
    ice: ['rgba(96,246,246,.56)', 'rgba(60,218,249,0)'],
    moon: ['rgba(255,226,146,.47)', 'rgba(247,191,97,0)'],
};
async function pack({ sheet, glyphs, columns, tile, coverage, relicCuts, clips, sources, lights, navigation, controls, stone, paper }) {
    const read = async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return image;
    };
    const master = await read(sheet);
    const paintings = {};
    for (const [name, src] of Object.entries(sources)) paintings[name] = await read(src);
    // Both the map tiles and the two chest states use the same approved
    // transparent source, fill ratio, contact shadow and proportional scale.
    function paintLandmark(ctx,name,x,y,side) {
        const image = paintings[name] || master;
        const [sx,sy,w,h] = clips[name].rect || clips[name];
        if (sx<0 || sy<0 || w<=0 || h<=0 || sx+w>image.width || sy+h>image.height)
            throw Error('Invalid source rect for '+name);
        // Optical width only affects this atlas cell. The source stays intact.
        const logicalWidth = w * (clips[name].widthScale ?? 1);
        const scale = side * coverage / Math.max(logicalWidth,h);
        const width = logicalWidth * scale, height = h * scale;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x,y,side,side);
        ctx.clip();
        ctx.imageSmoothingQuality='high';
        ctx.shadowColor='rgba(5,13,22,.95)';
        ctx.shadowBlur=side*9/384;
        ctx.shadowOffsetY=side*5/384;
        const dx=x+(side-width)/2, dy=y+(side-height)/2;
        if (name === 'monster' && !clips[name].source) {
            ctx.drawImage(paint.fieldSword(image, clips[name]), dx, dy, width, height);
        } else ctx.drawImage(image,sx,sy,w,h,dx,dy,width,height);
        ctx.restore();
    }
    const relics=document.createElement('canvas');
    const regions=Object.values(relicCuts);
    relics.width=Math.max(...regions.map(([x,,w])=>x+w))+2;
    relics.height=Math.max(...regions.map(([,y,,h])=>y+h))+2;
    for(const [name,[x,y,w,h]] of Object.entries(relicCuts)){
        if (w!==h) throw Error('Invalid chest tile '+name);
        paintLandmark(relics.getContext('2d'),name,x,y,w);
    }
    const atlas = document.createElement('canvas');
    atlas.width = tile * columns;
    atlas.height = Math.max(...Object.values(controls).map(([,y,,h])=>y+h)) + 1;
    const paint = terraceCanvases(await read(stone));
    const custom = { hp: 'Health', supplies: 'Supplies', hidden: 'mistPin' };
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
        if (name === 'locate') continue; // Packed losslessly below.
        frame.width = frame.height = side;
        const ctx = frame.getContext('2d');
        if (name === 'gateHigh') {
            paintLandmark(ctx, 'gate', 0, 0, side);
            paint.dangerTie(ctx, side);
        } else if (clips[name]) {
            paintLandmark(ctx,name,0,0,side);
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
        legendSheet: await read(paper),
        plus: paint.icon('plus'),
        minus: paint.icon('minus'),
    };
    for (const [name,box] of Object.entries(controls)) {
        if (box[1] < tile*Math.ceil(glyphs.length/columns)) throw Error('Map controls overlap the grid');
        dest.drawImage(plates[name], ...box);
    }
    const png = canvas => canvas.toDataURL('image/png').split(',')[1];
    return {icons:png(atlas), relics:png(relics)};
}
(async () => {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage();
        await page.addScriptTag({path:path.resolve(__dirname,'../art-source/ashen-labyrinth/route-map/terrace-interface.js')});
        const { cards, bag, map, settings } = navigationArt();
        const navigation = {
            deck: cards,
            bag,
            settings,
            overview: map,
            legend: fs.readFileSync(path.join(path.dirname(master), 'terrace-legend.png'), 'base64'),
        };
        const sources = {};
        for (const [name, clip] of Object.entries(clips)) {
            if (clip.source) sources[name] = 'data:image/png;base64,' +
                fs.readFileSync(path.join(path.dirname(master),clip.source)).toString('base64');
        }
        const packed = await page.evaluate(pack, {
            navigation,
            sources,
            paper: 'data:image/png;base64,' + fs.readFileSync(path.join(path.dirname(master),'terrace-field-guide.png'),'base64'),
            sheet: 'data:image/png;base64,' + fs.readFileSync(master).toString('base64'),
            glyphs,
            columns,
            tile,
            coverage: landmarks.coverage,
            relicCuts: relicSheet.frames,
            clips,
            lights,
            controls: terraceControlCuts,
            stone: 'data:image/png;base64,' + fs.readFileSync(path.resolve(__dirname,'../assets/resources',rail+'.png')).toString('base64'),
        });
        // The camera button is the approved, already-rasterized compass. Avoid
        // a canvas alpha round-trip or tying this control to the new player flag.
        const { PNG } = require('playwright-core/lib/utilsBundle');
        const atlas = PNG.sync.read(Buffer.from(packed.icons, 'base64'));
        const dial = PNG.sync.read(fs.readFileSync(locator));
        const slot = glyphs.indexOf('locate');
        if (slot < 0 || dial.width !== tile-4 || dial.height !== tile-4)
            throw Error('Invalid locator sprite');
        PNG.bitblt(dial,atlas,0,0,dial.width,dial.height,
            (slot%columns)*tile+2,Math.floor(slot/columns)*tile+2);
        const baked = PNG.sync.write(atlas);
        if (process.argv.includes('--navigation-only')) {
            const cells = Object.keys(navigation).map(key => {
                const i = glyphs.indexOf(key);
                if (i < 0) throw Error('Unknown map glyph ' + key);
                return [(i % columns) * tile, Math.floor(i / columns) * tile, tile, tile];
            });
            replaceCells(target, baked, cells);
        } else if (process.argv.includes('--check')) {
            if (!fs.readFileSync(target).equals(baked) ||
                !fs.readFileSync(relicOutput).equals(Buffer.from(packed.relics,'base64')))
                throw Error('Map artwork out of date. Run node tools/author-terrace-icons.cjs');
        } else {
            fs.writeFileSync(target, baked);
            fs.writeFileSync(relicOutput,Buffer.from(packed.relics,'base64'));
        }
    } finally {
        await browser.close();
    }
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
