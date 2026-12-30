if (require.main === module) require("../../../../../../tools/stage-art-review.cjs").runReview(__filename);
// Optional art authoring job. The profession die uses the same mesh and lighting as the hand divider.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../../../../..');
const art = require(path.join(root, 'assets/config/presentation/starting-relic-art.json'));
const manifest = art.four_suit_die;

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

async function bakeStartingRelic(browser) {
    const page = await browser.newPage();
    try {
        for (const name of ['../../../hand-suit/suit-divider.js', 'mesh.js', 'studio.js']) {
            await page.addScriptTag({ path: path.resolve(__dirname, name) });
        }
        const data = await page.evaluate(({ faces, columns, tileSize, inset }) => {
            const model = document.createElement('canvas');
            model.width = model.height = 640;
            const studio = BronzeStudio.create(model);
            const sheet = document.createElement('canvas');
            sheet.width = columns * tileSize;
            sheet.height = Math.ceil(faces.length / columns) * tileSize;
            const ctx = sheet.getContext('2d');
            ctx.imageSmoothingQuality = 'high';
            const size = tileSize - inset * 2;
            const pose = BronzeStudio.poses[BronzeStudio.defaultPose];
            faces.forEach((face, i) => {
                studio.draw(2, face, pose, false, 1);
                ctx.drawImage(model, i % columns * tileSize + inset, Math.floor(i / columns) * tileSize + inset, size, size);
            });
            return sheet.toDataURL('image/png').split(',')[1];
        }, manifest);
        const file = path.join(root, 'assets/resources', manifest.resource + '.png');
        fs.writeFileSync(file, Buffer.from(data, 'base64'));
        console.log(file);
    } finally {
        await page.close();
    }
}

async function main() {
    const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const browser = await chromium.launch(fs.existsSync(chrome) ? { executablePath: chrome } : {});
    try {
        await bakeArsenalHeart(browser);
        if (!process.argv.includes('--warrior')) await bakeStartingRelic(browser);
    } finally {
        await browser.close();
    }
}

module.exports = { bakeStartingRelic, bakeArsenalHeart };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
