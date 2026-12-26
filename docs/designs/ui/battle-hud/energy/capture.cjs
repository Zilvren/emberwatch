// Run with node docs/designs/ui/battle-hud/energy/capture.cjs from the project root.
if (require.main === module)
    require('../../../../../tools/stage-art-review.cjs').runReview(__filename);
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');
const preview = require('./serve.cjs');
const out = path.join(__dirname, 'selected', 'states');
const readStamina = require('./live.js');
async function shoot(page, tag, name, amount, captures) {
    const data = await page.evaluate(readStamina);
    assert.equal(data.override, false);
    assert.equal(data.amount, amount);
    assert.equal(data.value, String(amount));
    assert.ok(Math.abs(data.level - Math.min(1, amount / Math.max(1, data.capacity))) < 0.0001);
    assert.ok(data.visibleCosts.length > 0 && data.visibleCosts.every((f) => f === data.frame));
    const r = await page.locator('#GameCanvas').boundingBox();
    const scale = Math.min(r.width / 1440, r.height / 900);
    const width = Math.round(130 * scale),
        height = width;
    const x = Math.round(r.x + r.width / 2 + (data.x - 720) * scale - width / 2);
    const y = Math.round(r.y + r.height / 2 + (data.y - 450) * scale - height / 2);
    const file = path.join(out, tag + '-' + name);
    await page.screenshot({ path: file + '.png', scale: 'css' });
    await page.screenshot({ path: file + '-icon.png', clip: { x, y, width, height } });
    captures.push(data);
    console.log(tag, name, data.value, data.level);
}
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function collect(browser, url, phone) {
    const view = phone ? { width: 844, height: 390 } : { width: 1440, height: 900 };
    const tag = phone ? 'landscape' : 'desktop';
    const page = await browser.newPage({
        viewport: view,
        deviceScaleFactor: 2,
        isMobile: phone,
        hasTouch: phone,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
    });
    page.setDefaultTimeout(46000);
    const errors = [],
        captures = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('response', (r) => {
        if (!r.ok() && r.status() >= 400) errors.push(r.url() + ' ' + r.status());
    });
    page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 180));
    });
    const idle = async () => {
        await page.waitForFunction(() => {
            const s = window.__emberUI?.snapshot();
            return s?.ready && s.phase === 'battle' && !s.busy && !s.handMotion?.dealing;
        });
        await delay(290);
    };
    const canvas = () => page.locator('#GameCanvas').boundingBox();
    async function point(x, y) {
        const rect = await canvas();
        const scale = Math.min(rect.width / 1440, rect.height / 900);
        return [
            rect.x + rect.width / 2 + (x - 720) * scale,
            rect.y + rect.height / 2 + (y - 450) * scale,
        ];
    }
    const press = async (xy) => (phone ? page.touchscreen.tap(...xy) : page.mouse.click(...xy));
    async function hit(id) {
        const h = await page.evaluate(
            (id) => __emberUI.snapshot().hits.find((h) => h.id === id && h.enabled),
            id
        );
        assert.ok(h, 'No target ' + id);
        await press(await point(h.x + h.width / 2, h.y + h.height / 2));
    }
    async function spend() {
        const card = async () =>
            page.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                const b = __survivalGame.exportState().battle;
                const item = b.hand.find((c) => c.kind === 'suit_b1');
                const pt = d.hand.getCard(item.id).titleLabel.node.worldPosition;
                return [pt.x, 900 - pt.y - 18];
            });
        if (!phone) {
            await page.mouse.move(...(await point(...(await card()))));
            await delay(430);
        }
        await press(await point(...(await card())));
        await idle();
        if (await page.evaluate(() => !!__emberUI.snapshot().selectedCard))
            await hit('enemy-target');
        else if (phone) {
            await press(await point(...(await card())));
            await idle();
            if (await page.evaluate(() => !!__emberUI.snapshot().selectedCard))
                await hit('enemy-target');
        }
        if (!phone) await page.mouse.move(5, 5);
        await idle();
        await delay(630);
    }
    try {
        await page.goto(url);
        await idle();
        await page.waitForFunction(
            () => !cc.director.getScene().getComponentInChildren('GameDirector').toastRoot?.active
        );
        await delay(480);
        for (let amount = 3; amount >= 0; --amount) {
            if (amount < 3) await spend();
            await shoot(page, tag, String(amount), amount, captures);
        }
        await hit('end-turn');
        await page.waitForFunction(() => __survivalGame.exportState().battle?.turn === 2);
        await idle();
        await shoot(page, tag, 'next', 3, captures);
        assert.deepEqual(errors, []);
        return { view, captures, errors };
    } catch (e) {
        console.error(tag, errors);
        await page.screenshot({ path: path.join(out, tag + '-error.png') });
        throw e;
    } finally {
        await page.close();
    }
}
async function main() {
    fs.mkdirSync(out, { recursive: true });
    const { server, url } = await preview();
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const desktop = await collect(browser, url, false);
        const landscape = await collect(browser, url, true);
        fs.writeFileSync(
            path.join(out, 'checks.json'),
            JSON.stringify({ desktop, landscape }, null, 2)
        );
    } finally {
        await browser.close();
        server.close();
    }
    await require('./board.cjs')();
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
