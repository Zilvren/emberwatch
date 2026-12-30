// Explicit offline bake of the approved HUD masters. Never run during game startup or build.
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const spec = require('../assets/config/presentation/battle-hud.json');
const root = path.resolve(__dirname, '..');

async function bake() {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage();
        await page.addScriptTag({ path: path.join(root, 'docs/designs/ui/battle-hud/metal.js') });
        for (const source of ['settings.js', 'paint.js'])
            await page.addScriptTag({ path: path.join(root, 'docs/designs/ui/battle-vitals', source) });
        const turn = fs.readFileSync(path.join(root, 'art-source/ashen-labyrinth/interface/end-turn.png'), 'base64');
        const png = await page.evaluate(async ({ density, frames, turn }) => {
            const kit = makeKit(1);
            const shapes = {
                ...window.vitalsKit.productionFrames(),
                swords: kit.swords(),
                sword: kit.swords(true),
                turn: { w: frames.turn[2], h: frames.turn[3], png: turn },
                intent: kit.intent(), cards: kit.utility('bag'), bag: kit.utility('supply-bag'),
                map: kit.utility('map'), settings: kit.utility('settings'),
            };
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
                image.src = png ? 'data:image/png;base64,' + png :
                    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
                await image.decode();
                ctx.drawImage(image, x, y, w, h);
            }
            return canvas.toDataURL().split(',')[1];
        }, { ...spec, turn });
        const target = path.join(root, 'assets/resources', spec.resource + '.png');
        const baked = Buffer.from(png, 'base64');
        const swordOnly = process.argv.includes('--sword-only');
        if (swordOnly || process.argv.includes('--turn-only') || process.argv.includes('--vitals-only')) {
            // Copy complete cells including their transparent gutters. Other art remains pixel-identical.
            const { PNG } = require('playwright-core/lib/utilsBundle');
            const current = PNG.sync.read(fs.readFileSync(target));
            const fresh = PNG.sync.read(baked);
            const turnOnly = process.argv.includes('--turn-only');
            const keys = swordOnly ? ['sword'] : turnOnly ? ['turn'] : ['swords','sword','turn','intent','cards','bag','map','settings'];
            const [src, dst] = swordOnly || turnOnly ? [fresh, current] : [current, fresh];
            for (const key of keys) {
                const [x, y, w, h] = spec.frames[key].map(value => value * spec.density);
                PNG.bitblt(src, dst, x, y, w, h, x, y);
            }
            fs.writeFileSync(target, PNG.sync.write(dst));
        } else {
            fs.writeFileSync(target, baked);
        }
    } finally {
        await browser.close();
    }
}
bake().catch(error => { console.error(error); process.exitCode = 1; });
