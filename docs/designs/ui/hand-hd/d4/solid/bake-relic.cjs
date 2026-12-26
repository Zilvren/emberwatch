if (require.main === module) require("../../../../../../tools/stage-art-review.cjs").runReview(__filename);
// Optional art authoring job. The profession die uses the same mesh and lighting as the hand divider.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../../../../..');
const art = require(path.join(root, 'assets/config/presentation/starting-relic-art.json'));
const manifest = art.four_suit_die;

// Reuse the engraved silhouette. A narrow inner bevel catches the light
// from above left while the face of the stamp stays black.
function renderResultSheet({ four_suit_die: die, four_suit_die_result: spec }) {
    const { columns, tileSize, inset, bevel } = spec;
    const sheet = document.createElement('canvas');
    sheet.width = tileSize * columns;
    sheet.height = tileSize * Math.ceil(die.faces.length / columns);
    const ctx = sheet.getContext('2d');
    const scale = (tileSize - inset * 2) / 1.04;
    die.faces.forEach((face, i) => {
        const distance = D4Mesh.contour(face);
        const img = ctx.createImageData(tileSize, tileSize);
        for (let v = inset; v < tileSize - inset; v++) {
            for (let u = inset; u < tileSize - inset; u++) {
                const x = (u + .5 - tileSize / 2) / scale;
                const y = (tileSize / 2 - v - .5) / scale - .054;
                const d = distance(x, y, true);
                if (d * scale > .5) continue;
                const index = (v * tileSize + u) * 4;
                img.data[index + 3] = 255 * Math.min(1, .5 - d * scale);
                if (!bevel || d < -bevel) continue;
                const slope = (distance(x - .004, y + .007, true) - d) / .008;
                const glint = Math.sin(Math.PI * Math.max(0, -d / bevel)) ** .5;
                const light = glint * (32 + 166 * Math.max(0, slope));
                img.data.fill(light, index, index + 3);
            }
        }
        ctx.putImageData(img, i % columns * tileSize, Math.floor(i / columns) * tileSize);
    });
    return sheet.toDataURL('image/png').split(',')[1];
}

async function bakeStartingRelic(browser) {
    const page = await browser.newPage();
    try {
        for (const name of ['../../../hand-suit/suit-divider.js', 'mesh.js', 'studio.js', 'relic-roll.js']) {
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
        const roll = await page.evaluate(({ four_suit_die, four_suit_die_roll }) =>
            renderRollSheet(four_suit_die.faces, four_suit_die_roll).toDataURL('image/png').split(',')[1], art);
        const result = await page.evaluate(renderResultSheet, art);
        for (const [sheet, image] of [[manifest, data], [art.four_suit_die_roll, roll], [art.four_suit_die_result, result]]) {
            const file = path.join(root, 'assets/resources', sheet.resource + '.png');
            fs.writeFileSync(file, Buffer.from(image, 'base64'));
            console.log(file);
        }
    } finally {
        await page.close();
    }
}

async function main() {
    const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const browser = await chromium.launch(fs.existsSync(chrome) ? { executablePath: chrome } : {});
    try {
        await bakeStartingRelic(browser);
    } finally {
        await browser.close();
    }
}

module.exports = { bakeStartingRelic };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
