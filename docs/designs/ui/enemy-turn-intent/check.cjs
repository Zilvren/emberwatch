if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const assert = require('node:assert/strict'),
    fs = require('node:fs');
const { chromium, devices } = require('playwright'),
    serve = require('./serve.cjs'),
    { study, file: evidence } = require('./edition.cjs'),
    timing = require(evidence('timing.json'));
const defaultMode = study.defaultMode ?? 'B',
    errors = [],
    report = [];
async function inspect(browser, url, phone) {
    const viewport = phone ? { width: 844, height: 390 } : { width: 1440, height: 900 };
    const name = phone ? 'touch' : 'desktop';
    const page = await browser.newPage({
        viewport,
        hasTouch: phone,
        isMobile: phone,
        deviceScaleFactor: phone ? 2 : 1,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
    });
    const tap = async (s) => (phone ? page.tap(s) : page.click(s));
    const shot = (s) =>
        page.screenshot({ path: evidence(name + '-' + s + '.jpg'), quality: 92, scale: 'css' });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    const expectFrame = (frame) =>
        page.waitForFunction(
            ([i, fps]) => {
                const v = document.querySelector('video');
                return (
                    v.paused &&
                    v.readyState >= 2 &&
                    !v.seeking &&
                    Math.abs(v.currentTime * fps - i) < 0.6
                );
            },
            [frame, study.fps],
            { timeout: 6500 }
        );
    try {
        await page.goto(url);
        await page.waitForFunction(() => document.querySelector('video').currentTime > 0.04);
        const hit = timing.events.find((e) => e.event === 'hit').frame;
        await tap('#moments button:first-child');
        await expectFrame(hit - 4);
        await shot('board');
        const fits = await page.evaluate(() => ({
            width: document.documentElement.scrollWidth,
            height: document.documentElement.scrollHeight,
            stage: document.querySelector('video').getBoundingClientRect().height,
        }));
        console.log(name, fits);
        assert(
            fits.width <= viewport.width + 1 &&
                fits.height <= viewport.height + 1 &&
                fits.stage > 200
        );
        for (const id of [...Object.keys(study.options), 'comparison']) {
            const old = await page.locator('video').getAttribute('src');
            await tap('[data-key="' + id + '"]');
            await page.waitForFunction((old) => document.querySelector('video').src !== old, old);
            await expectFrame(hit - 4);
        }
        await tap('#next');
        await expectFrame(hit - 3);
        await tap('#prev');
        await expectFrame(hit - 4);
        await tap('[data-speed="0.25"]');
        await tap('#toggle');
        await page.waitForFunction(() => {
            const v = document.querySelector('video');
            return !v.paused && v.playbackRate === 0.25;
        });
        await tap('[data-speed="1"]');
        await tap('[data-key="' + defaultMode + '"]');
        await page.waitForFunction(() => {
            const v = document.querySelector('video');
            return !v.paused && v.playbackRate === 1 && v.videoWidth === 1440;
        });
        await tap('#moments button:nth-child(2)');
        await expectFrame(hit);
        await shot('full');
        assert.equal(await page.textContent('#error'), '');
        const route = await page.locator('#trial').getAttribute('href');
        assert(route.endsWith('mode=' + defaultMode));
        await page.goto(new URL(route, url).href);
        await page.waitForFunction(() => window.intentRun || window.intentError, null, {
            timeout: 50000,
        });
        assert(new URL(page.url()).searchParams.get('save') === 'off');
        const ready = () =>
            page.waitForFunction(() => {
                const s = __emberUI.snapshot();
                return s.ready && s.phase === 'battle' && !s.busy && !s.handMotion.dealing;
            });
        await ready();
        await page.waitForTimeout(400);
        const points = [];
        for (let turn = 1; turn <= 2; turn++) {
            const hit = await page.evaluate(() =>
                __emberUI.snapshot().hits.find((h) => h.enabled && h.id === 'end-turn')
            );
            const box = await page.locator('#GameCanvas').boundingBox(),
                k = Math.min(box.width / 1440, box.height / 900);
            const x = box.x + box.width / 2 + (hit.x + hit.width / 2 - 720) * k,
                y = box.y + box.height / 2 + (hit.y + hit.height / 2 - 450) * k;
            if (phone) await page.touchscreen.tap(x, y);
            else await page.mouse.click(x, y);
            await page.waitForFunction((n) => __survivalGame.battle.turn === n + 1, turn, {
                timeout: 12000,
            });
            await ready();
            await page.waitForTimeout(410);
            const result = await page.evaluate(() => window.intentRun.sample());
            if (turn === 1) assert.equal(result.life, timing.last);
            assert(
                result.badges.every(
                    (b) => b.scale === 1 && b.y === 0 && b.shade === 255 && b.alpha === 255
                ),
                JSON.stringify(result)
            );
            points.push(result);
        }
        await shot('next');
        report.push({ name, fits, points });
        console.log(
            name,
            'verified controls, two native turns',
            points.map((x) => x.life)
        );
    } catch (e) {
        await shot('failed');
        throw e;
    } finally {
        await page.close();
    }
}
async function main() {
    const { server, url } = await serve();
    const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const phone of [false, true]) await inspect(browser, url, phone);
        assert.deepEqual(errors, []);
        fs.writeFileSync(evidence('checks.json'), JSON.stringify({ report, errors }, null, 2));
    } finally {
        console.log('errors', errors);
        await browser.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
