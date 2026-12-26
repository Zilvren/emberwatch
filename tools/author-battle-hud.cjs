// Explicit offline bake of the approved 04A SVG masters. Never run during game startup or build.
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
        const png = await page.evaluate(async ({ density, frames }) => {
            const kit = makeKit(1);
            const shapes = {
                meter: kit.meter(0), blood: kit.meter(1, true), guard: kit.guard(),
                swords: kit.swords(), turn: kit.button(), energy: kit.energy(0, 0),
                intent: kit.intent(), cards: kit.utility('bag'), bag: kit.utility('supply-bag'),
                map: kit.utility('map'), settings: kit.utility('settings'),
            };
            const canvas = document.createElement('canvas');
            canvas.width = 512 * density;
            canvas.height = 256 * density;
            const ctx = canvas.getContext('2d');
            ctx.scale(density, density);
            ctx.imageSmoothingQuality = 'high';
            for (const [key, { w, h, source }] of Object.entries(shapes)) {
                const [x, y, width, height] = frames[key];
                if (w !== width || h !== height) throw Error('Unexpected size for ' + key);
                const image = new Image();
                image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
                await image.decode();
                ctx.drawImage(image, x, y, w, h);
            }
            return canvas.toDataURL().split(',')[1];
        }, spec);
        fs.writeFileSync(path.join(root, 'assets/resources', spec.resource + '.png'), Buffer.from(png, 'base64'));
    } finally {
        await browser.close();
    }
}
bake().catch(error => { console.error(error); process.exitCode = 1; });
