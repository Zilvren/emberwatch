// Narrow Web Desktop smoke check. Uses only a fresh, isolated browser context.
const { chromium } = require('playwright');
const { once } = require('node:events');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { servePreview } = require('../serve-preview.cjs');
const output = path.resolve(__dirname, '../../output/verification/camp-entry');
const { entryTiers, tasks } = require('../../assets/game/core/content/camp.json');

async function verify(browser, url, mobile) {
    const page = await browser.newPage({
        viewport: mobile ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        hasTouch: mobile,
        isMobile: mobile,
        reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
    });
    const snapshot = () => page.evaluate(() => __emberUI.snapshot());
    const save = () => page.evaluate(() => __survivalGame.exportState());
    const ready = async () => {
        await page.waitForFunction(
            () => {
                const s = window.__emberUI?.snapshot();
                return s?.ready && !s.busy;
            },
            null,
            { timeout: 18000 }
        );
        await page.waitForTimeout(190);
    };
    const shot = async (name) => {
        await page.mouse.move(2, 2);
        await page.waitForTimeout(150);
        await page.screenshot({
            path: path.join(output, (mobile ? 'phone-' : 'desk-') + name + '.jpg'),
            quality: 96,
        });
    };
    const click = async (id, payload) => {
        const hit = (await snapshot()).hits.find(
            (t) => t.id === id && t.enabled && (payload === undefined || t.payload === payload)
        );
        assert.ok(hit, id + ' missing');
        const box = await page.locator('#GameCanvas').boundingBox();
        const k = Math.min(box.width / 1440, box.height / 900);
        const x = box.x + box.width / 2 + (hit.x + hit.width / 2 - 720) * k;
        const y = box.y + box.height / 2 + (hit.y + hit.height / 2 - 450) * k;
        if (mobile) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await ready();
    };
    const enter = async () => {
        await click('camp-gate');
        assert.equal((await snapshot()).campPage, 'camp-class');
        assert.equal((await snapshot()).overlay, null);
    };
    await page.goto(url + '/?seed=17&save=on' + (mobile ? '&campLight=night' : ''));
    await ready();
    const before = await save();
    await shot('camp');
    for (const id of ['camp-skills', 'camp-warehouse', 'camp-journal', 'camp-keeper']) {
        await click(id);
        assert.equal((await snapshot()).campPage, id);
        await click('camp-back');
    }
    await click('settings');
    await click('modal-close');
    await enter();
    await shot('class');
    await click('camp-class-relic');
    await click('camp-class-dismiss');
    await click('camp-class-confirm');
    assert.equal((await snapshot()).overlay, 'entry');
    await shot('entry');
    await click('entry-tier-low');
    await click('modal-close');
    assert.equal((await snapshot()).campPage, 'camp-class');
    await click('camp-back');
    assert.deepEqual(await save(), before);
    if (mobile) {
        await click('camp-keeper');
        await click('camp-buy-relic');
        await click('camp-back');
    }
    const initial = await save();
    await enter();
    await click('camp-class-confirm');
    const tier = mobile ? 'low' : 'standard';
    await click('entry-tier-' + tier);
    if (mobile) {
        await click('entry-relic', 'survey_map');
        await shot('carried');
    }
    await click('entry-confirm');
    const departed = await save();
    assert.equal(departed.phase, 'map');
    assert.equal(departed.entryTier, tier);
    assert.equal(
        departed.supplies,
        initial.supplies - entryTiers[tier].cost + tasks['enter-labyrinth'].rewardSupplies
    );
    if (mobile) assert.equal(departed.carriedRelic, 'survey_map');
    await page.reload();
    await ready();
    assert.deepEqual(await save(), departed);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(mobile ? 'touch' : 'mouse', tier, 'camp, folio, cancel, embark, reload OK');
}

(async () => {
    fs.mkdirSync(output, { recursive: true });
    const browser = await chromium.launch({ channel: 'chrome' });
    const server = servePreview({
        directory: path.resolve(__dirname, '../../build/web-desktop'),
        port: 0,
        label: 'Camp QA',
    });
    try {
        await once(server, 'listening');
        const url = 'http://127.0.0.1:' + server.address().port;
        for (const mobile of [false, true]) await verify(browser, url, mobile);
    } finally {
        await browser.close();
        server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
