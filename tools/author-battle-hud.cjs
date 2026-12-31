// Explicit offline bake of the approved HUD masters. Never run during game startup or build.
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { navigationArt, replaceCells } = require('./navigation-art.cjs');
const spec = require('../assets/config/presentation/battle-hud.json');
const root = path.resolve(__dirname, '..');
const { intentPose } = require('./load-ts.cjs').createLoader()(
    'assets/game/presentation/effects/IntentMotion.ts'
);
const { intent } = require('../assets/config/presentation/motion.json');
const swordKeys = ['swords', 'sword'];

// The idle pair must match the first frame of the actual D1 animation.
// Compare decoded pixels, so changing the PNG compression does not trip this check.
function checkSwords(target, baked) {
    const { PNG } = require('playwright-core/lib/utilsBundle');
    const current = PNG.sync.read(fs.readFileSync(target));
    const expected = PNG.sync.read(baked);
    const stale = swordKeys.filter((key) => {
        const [x, y, w, h] = spec.frames[key].map((n) => n * spec.density);
        const pixels = (sheet) => {
            const tile = new PNG({ width: w, height: h });
            PNG.bitblt(sheet, tile, x, y, w, h, 0, 0);
            return tile.data;
        };
        return !pixels(current).equals(pixels(expected));
    });
    if (stale.length)
        throw Error(
            'Outdated intent art: ' +
                stale.join(', ') +
                '. Run node tools/author-battle-hud.cjs --sword-only'
        );
    console.log('Static and animated intent swords match pile-swords.svg');
}

async function bake() {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage();
        await page.addScriptTag({ path: path.join(root, 'docs/designs/ui/battle-hud/metal.js') });
        for (const source of ['settings.js', 'paint.js'])
            await page.addScriptTag({
                path: path.join(root, 'docs/designs/ui/battle-vitals', source),
            });
        const turn = fs.readFileSync(
            path.join(root, 'art-source/ashen-labyrinth/interface/end-turn.png'),
            'base64'
        );
        const master = fs.readFileSync(
            path.join(root, 'art-source/ashen-labyrinth/interface/pile-swords.svg'),
            'utf8'
        );
        const restAngle = intentPose(0, null, intent).angle;
        const navigation = navigationArt();
        const { png, vitalKeys } = await page.evaluate(
            async ({ density, frames, turn, navigation, master, restAngle }) => {
                const kit = makeKit(1);
                const vitals = window.vitalsKit.productionFrames();
                const documentSvg = new DOMParser().parseFromString(master, 'image/svg+xml');
                const draw = documentSvg.getElementById('draw');
                const defs = documentSvg.querySelector('defs');
                const scale = draw?.getAttribute('transform')?.match(/scale\([^)]+\)/)?.[0];
                if (!defs || !scale || !draw.querySelector('use'))
                    throw Error('Missing draw sword in pile-swords.svg');
                // Preserve the approved blade thickness and align the pommel with the existing grip pivot.
                const blade = (angle) =>
                    `<g transform="rotate(${angle}) scale(.041) translate(0 266) ${scale}">${draw.innerHTML}</g>`;
                function swords(key, angles) {
                    const [, , w, h] = frames[key];
                    const source = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
                    width="${w * density * 2}" height="${h * density * 2}" viewBox="-27 -27 54 54">
                    <defs>${defs.innerHTML}</defs>${angles.map(blade).join('')}</svg>`;
                    return { w, h, source };
                }
                const shapes = {
                    ...vitals,
                    swords: swords('swords', [-restAngle, restAngle]),
                    sword: swords('sword', [0]),
                    turn: { w: frames.turn[2], h: frames.turn[3], png: turn },
                    intent: kit.intent(),
                };
                for (const [id, png] of Object.entries(navigation)) {
                    const [, , w, h] = frames[id];
                    shapes[id] = { w, h, png };
                }
                const canvas = document.createElement('canvas');
                canvas.width = 512 * density;
                canvas.height = 256 * density;
                const ctx = canvas.getContext('2d');
                ctx.scale(density, density);
                ctx.imageSmoothingQuality = 'high';
                for (const [key, { w, h, source, png }] of Object.entries(shapes)) {
                    const [x, y, width, height] = frames[key];
                    if (w !== width || h !== height) throw Error('Unexpected size for ' + key);
                    if (source instanceof HTMLCanvasElement) {
                        ctx.drawImage(source, x, y, w, h);
                        continue;
                    }
                    const image = new Image();
                    image.src = png
                        ? 'data:image/png;base64,' + png
                        : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
                    await image.decode();
                    ctx.drawImage(image, x, y, w, h);
                }
                return { png: canvas.toDataURL().split(',')[1], vitalKeys: Object.keys(vitals) };
            },
            { ...spec, turn, navigation, master, restAngle }
        );
        const target = path.join(root, 'assets/resources', spec.resource + '.png');
        const baked = Buffer.from(png, 'base64');
        if (process.argv.includes('--check-swords')) return checkSwords(target, baked);
        const selections = {
            '--sword-only': swordKeys,
            '--turn-only': ['turn'],
            '--vitals-only': vitalKeys,
            '--navigation-only': Object.keys(navigation),
        };
        const selection = Object.keys(selections).find((flag) => process.argv.includes(flag));
        if (!selection) fs.writeFileSync(target, baked);
        else
            replaceCells(
                target,
                baked,
                selections[selection].map((key) =>
                    spec.frames[key].map((value) => value * spec.density)
                )
            );
    } finally {
        await browser.close();
    }
}
bake().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
