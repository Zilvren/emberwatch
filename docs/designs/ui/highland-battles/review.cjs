// Run after tools/qa/highland-battles.cjs and the silent six-scene edit.
require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const dir = path.resolve(__dirname, '../../../playwright/highland');
const file = (name) => path.join(dir, name);

async function check(page, mode) {
    await page.locator('#' + mode).click();
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    const controls = await page.addStyleTag({
        content: 'header nav,#note{display:none} footer{justify-content:flex-end}',
    });
    await page.screenshot({ path: file('overview-' + mode + '.jpg'), quality: 96, fullPage: true });
    await controls.evaluate((s) => s.remove());
    const count = mode === 'combat' ? 7 : 6;
    for (let i = 0; i < count; i++) {
        const button = i === 6 ? page.locator('#reel') : page.locator('button.tile').nth(i);
        await button.click();
        await page.locator('dialog').waitFor();
        if (mode === 'combat') {
            await page.waitForFunction(() => document.querySelector('video')?.currentTime > 0.09);
            const data = await page
                .locator('video')
                .evaluate((v) => [v.videoWidth, v.videoHeight, v.duration]);
            assert.deepEqual(data, [1440, 900, i === 6 ? 36 : 12]);
        } else await page.locator('dialog img').evaluate((image) => image.decode());
        await page.locator('#close').click();
    }
}
(async () => {
    const browser = await chromium.launch({ channel: 'chrome' });
    const errors = [];
    try {
        const page = await browser.newPage({ viewport: { width: 1680, height: 770 } });
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('requestfailed', (r) => {
            if (!r.url().endsWith('.mp4')) errors.push(r.url());
        });
        await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
        for (const mode of ['combat', 'phone', 'rewards']) await check(page, mode);
        await page.setViewportSize({ width: 390, height: 844 });
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.deepEqual(errors, []);
        const report = {
            project: 'The end',
            date: '2026-12-26',
            stage: 1,
            seed: 2,
            environment:
                'Pink/Cocos Web Desktop · Chrome · isolated saves, actual inputs, fixed step videos',
            encounters: ['field', 'pass', 'north', 'beach', 'steps', 'summit'].map((id) => {
                const read = (s) => JSON.parse(fs.readFileSync(file(id + s + '.json'), 'utf8'));
                return { desktop: read(''), phone: read('-phone'), animation: read('-movie') };
            }),
            errors,
        };
        fs.writeFileSync(file('verification.json'), JSON.stringify(report, null, 2));
        console.log('Six videos, reel, 12 stills and narrow layout passed');
    } finally {
        await browser.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
