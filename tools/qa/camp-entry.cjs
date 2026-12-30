// Narrow Web Desktop smoke check. Uses only a fresh, isolated browser context.
const { chromium } = require('playwright');
const { once } = require('node:events');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { servePreview } = require('../serve-preview.cjs');
const output = path.resolve(__dirname, '../../output/verification/camp-entry');
const { departure, tasks, relics } = require('../../assets/config/gameplay/camp.json');
const { relicChest } = require('../../assets/config/gameplay/extraction.json');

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
    assert.ok(!(await snapshot()).hits.some(h => h.enabled && h.id.startsWith('entry-tier-')));
    await click('modal-close');
    assert.equal((await snapshot()).campPage, 'camp-class');
    await click('camp-back');
    assert.deepEqual(await save(), before);
    const ids = before.relicShop.items;
    if (mobile) {
        await page.evaluate(() => { __survivalGame.supplies = 200; });
        await click('camp-keeper');
        await shot('shop');
        await click('camp-lock-shop');
        for (const id of ids) {
            await click('camp-relic-' + id);
            await click('camp-buy-relic');
        }
        await shot('sold');
        assert.deepEqual((await save()).relicShop, {items:ids, sold:ids, locked:true});
        await click('camp-back');
        const stock = Object.fromEntries(Object.keys({...relics, ...relicChest.items}).map(id => [id, 2]));
        await page.evaluate(stock => { __survivalGame.storedRelics = stock; }, stock);
    }
    const initial = await save();
    await enter();
    if (mobile) {
        await click('camp-class-warrior');
        await click('camp-class-relic');
        await shot('warrior');
        await click('camp-class-dismiss');
    }
    await click('camp-class-confirm');
    if (mobile) {
        for (const slot of [2,3]) {
            await click('entry-unlock', String(slot));
            assert.equal((await save()).relicSlots, slot - 1);
            await click('entry-unlock', String(slot));
            assert.equal((await save()).relicSlots, slot);
        }
        for (const id of ids) await click('entry-relic', id);
        await shot('carried');
    }
    await click('entry-confirm');
    const departed = await save();
    assert.equal(departed.phase, 'map');
    assert.equal(departed.entryTier, 'standard');
    assert.equal(
        departed.supplies,
        initial.supplies - (mobile ? departure.secondSlotCost + departure.thirdSlotCost : 0) + tasks['enter-labyrinth'].rewardSupplies
    );
    assert.deepEqual(departed.carriedRelics, mobile ? ids : []);
    await page.reload();
    await ready();
    assert.deepEqual(await save(), departed);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(mobile ? 'touch' : 'mouse', 'camp, folio, cancel, embark, reload OK');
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
