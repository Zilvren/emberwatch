// Read the current artwork source; review mode writes only to output/.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { render, pattern, atlas } = require('../../../../tools/author-card-back.cjs');
const out = path.join(__dirname, 'single');
async function main() {
    fs.mkdirSync(out, { recursive: true });
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage({ viewport: { width: 350, height: 504 } });
        const uri = 'data:image/png;base64,' + fs.readFileSync(atlas, 'base64');
        const data = await page.evaluate(render, { uri, pattern, proof: true });
        fs.writeFileSync(path.join(out, 'keystone.png'), Buffer.from(data, 'base64'));
        await page.screenshot({ path: path.join(out, 'proof.png') });
        await page.setViewportSize({ width: 150, height: 108 });
        await page.evaluate(() => {
            document.body.style.display = 'flex';
            document.body.style.justifyContent = 'space-evenly';
            const sheet = document.querySelector('canvas');
            const small = document.createElement('canvas');
            small.width = 23;
            small.height = 35;
            const pen = small.getContext('2d');
            pen.imageSmoothingQuality = 'high';
            pen.drawImage(sheet, 0, 0, 23, 35);
            sheet.style.width = '54px';
            document.body.append(small);
        });
        await page.screenshot({ path: path.join(out, 'sizes.png') });
    } finally {
        await browser.close();
    }
}
module.exports = { render, pattern, atlas };
if (require.main === module)
    main().catch((e) => {
        console.error(e);
        process.exitCode = 1;
    });
