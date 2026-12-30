if (require.main === module) require("../../../../../../tools/stage-art-review.cjs").runReview(__filename);
// Optional art authoring job. The profession die uses the same mesh and lighting as the hand divider.
const fs = require('node:fs');
const { chromium } = require('playwright');
// Keep the old authoring entry point, but never write an independent die over the card source.
const { bakeSharedDie: bakeStartingRelic } = require('../../../../../../tools/author-magician-readout.cjs');

async function main() {
    const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const browser = await chromium.launch(fs.existsSync(chrome) ? { executablePath: chrome, args: ['--enable-unsafe-swiftshader'] } : {});
    try {
        await bakeStartingRelic(browser);
    } finally {
        await browser.close();
    }
}

module.exports = { bakeStartingRelic };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
