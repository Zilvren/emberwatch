const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const { chromium } = require('playwright');
const local = (f) => path.join(__dirname, f);
const origin = fs.readFileSync(local('origin.txt'), 'utf8').trim();
(async () => {
    const b = await chromium.launch({
        channel: 'chrome',
        args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    });
    const report = { errors: [], opened: [] };
    try {
        const p = await b.newPage({ viewport: { width: 1240, height: 703 } });
        p.on('pageerror', (e) => report.errors.push(e.message));
        const ready = async () => {
            await p.waitForFunction(() => window.boardReady || window.boardError, null, {
                timeout: 10000,
            });
            assert.ok(await p.evaluate(() => window.boardReady));
        };
        await p.goto(origin + '/?export');
        await ready();
        await p.screenshot({ path: local('compare.png'), fullPage: true });
        await p.goto(origin + '/');
        await ready();
        for (const width of [390, 844, 1240, 1440]) {
            await p.setViewportSize({ width, height: 800 });
            assert.ok(
                await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
                'overflow at ' + width
            );
        }
        assert.equal(await p.locator('#active').textContent(), 'ABBA');
        for (const pick of ['B0', 'C2', 'A0', 'B2'])
            await p.locator('[data-pick="' + pick + '"]').click();
        const target = await p.locator('#trial').getAttribute('href');
        assert.ok(target.includes('ABBA'));
        await p.setViewportSize({ width: 1902, height: 1080 });
        await p.locator('#trial').click();
        const overlay = () =>
            p.evaluate(
                () =>
                    cc.director.getScene().getComponentInChildren('GameDirector').ui.overlay ?? null
            );
        for (let i = 0; i < 4; i++) {
            if (i) await p.goto(origin + '/' + target);
            await p.waitForFunction(() => window.iconReview?.ready, null, { timeout: 32000 });
            await p.waitForTimeout(535);
            const buttons = await p.evaluate(() => iconReview.inspect());
            assert.deepEqual(
                buttons.map((x) => x.frame),
                ['Review-A-cards', 'Review-B-bag', 'Review-B-map', 'Review-A-settings']
            );
            if (!i) {
                await p.mouse.move(1544, 37);
                await p.waitForTimeout(130);
                await p.mouse.move(660, 131);
                await p.waitForTimeout(280);
                await p.screenshot({ path: local('live-ABBA.png') });
                await p.screenshot({
                    path: local('strip-ABBA.png'),
                    clip: { x: 1450, y: 0, width: 452, height: 86 },
                });
            }
            const { box, id } = buttons[i],
                old = await overlay();
            await p.mouse.click(box.x + box.w / 2, box.y + box.h / 2);
            await p.waitForTimeout(620);
            const opened = await overlay();
            report.opened.push({ id, old, opened });
            console.log(id, old, '=>', opened);
            assert.notEqual(opened, old);
        }
        assert.deepEqual(report.errors, []);
        report.ok = true;
    } finally {
        fs.writeFileSync(local('interaction.json'), JSON.stringify(report, null, 2));
        await b.close();
    }
})().catch((e) => {
    console.error(e.stack);
    process.exitCode = 1;
});
