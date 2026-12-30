if (require.main === module) require("../../../../../../tools/stage-art-review.cjs").runReview(__filename);
// Optional art authoring job. The profession die uses the same mesh and lighting as the hand divider.
const fs = require('node:fs');
const { chromium } = require('playwright');
const path = require('node:path');
// Keep the old authoring entry point, but never write an independent die over the card source.
const { bakeSharedDie: bakeStartingRelic } = require('../../../../../../tools/author-magician-readout.cjs');
const root = path.resolve(__dirname, '../../../../../..');
const art = require(path.join(root, 'assets/config/presentation/starting-relic-art.json'));

async function bakeArsenalHeart(browser) {
    const source = path.join(root, 'art-source/ashen-labyrinth/interface/百兵之心.png');
    const page = await browser.newPage();
    try {
        const data = await page.evaluate(async bytes => {
            const icon = new Image();
            icon.src = 'data:image/png;base64,' + bytes;
            await icon.decode();
            const tile = document.createElement('canvas');
            tile.width = tile.height = 256;
            const g = tile.getContext('2d');
            g.imageSmoothingQuality = 'high';
            // Center the bronze heart, not the sword tip or the transparent canvas.
            const scale = 256 / 1254;
            g.filter = 'brightness(.93) drop-shadow(0 5px 7px #090708df)';
            g.drawImage(icon, 128 - 612.5 * scale, 128 - 660 * scale, 256, 256);
            return tile.toDataURL().split(',')[1];
        }, fs.readFileSync(source, 'base64'));
        const file = path.join(root, 'assets/resources', art.arsenal_heart.resource + '.png');
        fs.writeFileSync(file, Buffer.from(data, 'base64'));
        console.log(file);
    } finally {
        await page.close();
    }
}

async function main() {
    const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const browser = await chromium.launch(fs.existsSync(chrome) ? { executablePath: chrome, args: ['--enable-unsafe-swiftshader'] } : {});
    try {
        await bakeArsenalHeart(browser);
        if (!process.argv.includes('--warrior')) await bakeStartingRelic(browser);
    } finally {
        await browser.close();
    }
}

module.exports = { bakeStartingRelic, bakeArsenalHeart };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
