if (require.main === module) require('../../../../tools/stage-art-review.cjs').runReview(__filename);
// Run the staged copy after build:web. The same candidate for 守本 stays in all hands.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { capture } = require('../card-pilot/capture.cjs');

const art = path.join(__dirname, 'art');
const versions = process.argv.length > 2 ? process.argv.slice(2) : ['00', 'A', 'B', 'C', 'D'];
function painting(id, version) {
    if (id === '20') return '20-A';
    return id === '19' ? '19-' + version : null;
}

async function boards() {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage({ viewport: { width: 1500, height: 1100 } });
        await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
        async function saveBoard(name) {
            await page.evaluate(async () => {
                await Promise.all(Array.from(document.images, image => image.decode()));
                await document.fonts.ready;
            });
            const rect = await page.locator('.review').boundingBox();
            await page.screenshot({
                path: path.join(__dirname, name + '.png'),
                clip: { x: 0, y: 0, width: 1500, height: Math.ceil(rect.y + rect.height + 24) },
            });
        }
        await saveBoard('compare');
        await page.click('#gray');
        await saveBoard('gray');
        await page.click('#gray');
        await page.click('[data-key="D"]');
        await saveBoard('steel');
    } finally {
        await browser.close();
    }
}

async function run() {
    fs.mkdirSync(art, { recursive: true });
    fs.copyFileSync(path.join(__dirname, '../card-wave3b/art/20-A.png'), path.join(art, '20-A.png'));
    // 00 is the pre-2026-12-26 tower shield. The released sprite now contains option C.
    const original = path.join(art, '19-00.png');
    if (!fs.existsSync(original)) fs.copyFileSync(path.join(__dirname, '../card-wave3a-d/art/19-D.png'), original);
    fs.copyFileSync(path.resolve(__dirname, '../../../../art-source/ashen-labyrinth/suit-paintings/防御.png'),
        path.join(art, 'B2-00.png'));
    const full = ['B1', '03', 'B2', '19', '20', 'B2', '19', '59', 'B3', '56'];
    const repeat = ['B2', '19', 'B2', '19', 'B2', '19'];
    const hand = { full, repeat, focus: full };
    const options = { mipmaps: true, desk: ['trio'], hover: { focus: 3 } };
    await capture(__dirname, versions, painting, {
        ...options, hands: { trio: ['B2', '19', '20'], ...hand },
    });
    await capture(__dirname, versions, painting, {
        ...options, hands: hand, folder: 'landscape', mobile: true, viewport: { width: 844, height: 390 },
    });
    if (process.argv.length === 2) await boards();
}
run().catch(error => { console.error(error); process.exitCode = 1; });
