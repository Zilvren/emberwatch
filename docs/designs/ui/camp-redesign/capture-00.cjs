if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
'use strict';
// Capture the current live GateCamp main screen (00 baseline) at desktop 1440x900 and mobile landscape 844x390.
// Run from project root after npm run build:web.
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../../../../tools/serve-preview.cjs');

const outDir = __dirname;
const artDir = path.join(outDir, 'art');
const viewDir = path.join(outDir, 'view');

async function captureViewport(browser, baseUrl, name, width, height, mobile) {
    const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1,
        hasTouch: mobile,
        isMobile: mobile,
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 240));
    });
    try {
        await page.goto(baseUrl + '/?seed=17&save=off');
        await page.waitForFunction(
            () => {
                const s = globalThis.__emberUI?.snapshot();
                return s?.ready && !s.busy;
            },
            null,
            { timeout: 45000 }
        );
        await page.evaluate(
            () =>
                new Promise((resolve) =>
                    requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))
                )
        );
        await page.mouse.move(4, 4);
        await page.waitForTimeout(250);
        const snap = await page.evaluate(() => globalThis.__emberUI?.snapshot());
        const target = path.join(viewDir, name + '.png');
        await page.screenshot({ path: target });
        if (errors.length) {
            console.warn(name, 'console errors:', errors.slice(0, 3));
        }
        console.log('Captured', name, width + 'x' + height, 'phase=' + snap?.phase, '-> ' + target);
    } finally {
        await context.close();
    }
}

async function main() {
    fs.mkdirSync(artDir, { recursive: true });
    fs.mkdirSync(viewDir, { recursive: true });
    const srcClean = path.resolve(outDir, '../../../../assets/ashen-labyrinth/interface/starlit-camp.png');
    fs.copyFileSync(srcClean, path.join(artDir, '00-clean.png'));

    const server = servePreview({ directory: 'build/web-desktop', port: 0, label: 'camp-00' });
    let browser;
    try {
        await once(server, 'listening');
        const baseUrl = 'http://127.0.0.1:' + server.address().port;
        const executablePath =
            process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
            [
                chromium.executablePath(),
                'C:/Program Files/Google/Chrome/Application/chrome.exe',
                'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
            ].find((p) => p && fs.existsSync(p));
        browser = await chromium.launch({ executablePath });
        await captureViewport(browser, baseUrl, '00-desktop', 1440, 900, false);
        await captureViewport(browser, baseUrl, '00-mobile', 844, 390, true);
    } finally {
        if (browser) await browser.close();
        server.close();
    }
}

main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
