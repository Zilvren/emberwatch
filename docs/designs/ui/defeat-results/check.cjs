if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium, devices } = require('playwright'),
    serve = require('./serve.cjs'),
    fs = require('node:fs'),
    assert = require('node:assert/strict');
const results = [];
async function check(browser, url, mode) {
    const touch = mode.endsWith('t'),
        empty = mode.endsWith('0'),
        id = mode[0];
    const page = await browser.newPage({
        viewport: touch ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        hasTouch: touch,
        isMobile: touch,
        deviceScaleFactor: touch ? 2 : 1,
        userAgent: touch ? devices['Pixel 5'].userAgent : undefined,
        reducedMotion: empty ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = (name) =>
        page.screenshot({
            path: __dirname + '/' + mode + '-' + name + '.jpg',
            quality: 96,
            scale: 'css',
        });
    async function point(name, hover = false) {
        const h = await page.evaluate((name) => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            const control =
                d.defeatTransition.getChildByPath('DefeatResult/Summary/defeat-camp') ??
                d.defeatTransition.getChildByPath('DefeatReview/Results/' + name);
            return d.bounds(control);
        }, name);
        const c = await page.locator('#GameCanvas').boundingBox(),
            scale = Math.min(c.width / 1440, c.height / 900);
        const x = c.x + c.width / 2 + (h.x + h.width / 2 - 720) * scale,
            y = c.y + c.height / 2 + (h.y + h.height / 2 - 450) * scale;
        if (hover) await page.mouse.move(x, y);
        else if (touch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await page.waitForTimeout(255);
    }
    try {
        await page.goto(url + 'play.html?mode=' + id + (empty ? '&empty=1' : ''));
        await page.waitForFunction(
            () => window.intentError || window.defeatRun?.sample().landing?.visible,
            null,
            { timeout: 40000 }
        );
        assert.equal(await page.evaluate(() => window.intentError ?? ''), '');
        await page.waitForTimeout(760);
        const before = await page.evaluate(() => defeatRun.sample());
        assert.equal(before.phase, 'failure');
        assert.equal(before.health, 0);
        assert.equal(before.stored?.sealed_battery ?? 0, empty ? 0 : 1);
        assert.equal(before.bag.length, empty ? 0 : 2);
        assert.equal(before.safe.length, empty ? 0 : 1);
        assert.equal(before.busy, id !== 'B');
        await shot('ready');
        if (id === 'A' && !empty) {
            await point('Report/Group0', !touch);
            const detail = await page.evaluate(
                () =>
                    cc.director
                        .getScene()
                        .getComponentInChildren('GameDirector')
                        .defeatTransition.getChildByPath('DefeatReview/Results/Report/Contents')
                        .getComponent('cc.Label').string
            );
            assert.equal(detail, '封装电池');
            await shot('detail');
        }
        if (!touch) {
            await point('BackToCamp', true);
            assert.equal(await page.evaluate(() => defeatRun.sample().landing.hot), true);
        }
        await point('BackToCamp');
        await page.waitForFunction(
            () => {
                const m = window.defeatRun?.sample();
                return m.phase === 'shelter' && !m.active && !m.busy;
            },
            null,
            { timeout: 6500 }
        );
        const after = await page.evaluate(() => defeatRun.sample());
        assert.equal(after.day, before.day);
        assert.deepEqual(after.stored, before.stored);
        assert.equal(after.screen, 'GateCampScreen');
        assert.deepEqual(errors, []);
        assert.equal(
            await page.evaluate(
                () =>
                    cc.director
                        .getScene()
                        .getComponentsInChildren('cc.Camera')
                        .filter((c) => c.node.name.startsWith('ReviewFocusPass')).length
            ),
            0
        );
        results.push({ mode, before, after });
        console.log(mode, 'OK');
    } catch (e) {
        console.log(
            mode,
            errors.slice(0, 2),
            await page.evaluate(() => window.defeatRun?.sample())
        );
        await shot('error');
        throw e;
    } finally {
        await page.close();
    }
}
(async () => {
    const { server, url } = await serve(),
        b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const mode of process.argv.length > 2
            ? process.argv.slice(2)
            : ['A', 'B', 'C', 'At', 'Bt', 'Ct', 'B0'])
            await check(b, url, mode);
    } finally {
        fs.writeFileSync(__dirname + '/checks.json', JSON.stringify(results, null, 2));
        await b.close();
        server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
