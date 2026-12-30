if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict'),
    { chromium, devices } = require('playwright');
const serve = require('./serve.cjs'),
    study = require('./study.json'),
    timing = require('./timing.json');
const report = { checks: [], errors: [] },
    file = (k) => path.join(__dirname, k);
async function check(browser, url, phone) {
    const name = phone ? 'phone' : 'desktop';
    const viewport = phone ? { width: 844, height: 390 } : { width: 1440, height: 900 };
    const p = await browser.newPage({
        viewport,
        isMobile: phone,
        hasTouch: phone,
        deviceScaleFactor: phone ? 2 : 1,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
    });
    const tap = (selector) => (phone ? p.tap(selector) : p.click(selector));
    const shot = (s) =>
        p.screenshot({ path: file(name + '-' + s + '.jpg'), quality: 93, scale: 'css' });
    p.on('pageerror', (e) => report.errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) report.errors.push(r.url());
    });
    const expectFrame = (frame) =>
        p.waitForFunction(
            ([n, fps]) => {
                const v = document.querySelector('video');
                return (
                    v.paused &&
                    v.readyState >= 2 &&
                    !v.seeking &&
                    Math.abs(v.currentTime * fps - n) < 0.6
                );
            },
            [frame, study.fps],
            { timeout: 8000 }
        );
    try {
        await p.goto(url);
        await p.waitForFunction(() => document.querySelector('video').currentTime > 0.06);
        const n = timing.moments[2][1];
        await tap('#moments button:nth-child(3)');
        await expectFrame(n);
        await shot('board');
        const bounds = await p.evaluate(() => [
            document.documentElement.scrollWidth,
            document.documentElement.scrollHeight,
        ]);
        console.log(name, bounds);
        assert(bounds[0] <= viewport.width + 1 && bounds[1] <= viewport.height + 1);
        for (const id of ['base', 'A', 'C', 'comparison', 'B']) {
            const old = await p.locator('video').getAttribute('src');
            await tap('[data-key="' + id + '"]');
            await p.waitForFunction((s) => document.querySelector('video').src !== s, old);
            await expectFrame(n);
        }
        await shot('full');
        await tap('#next');
        await expectFrame(n + 1);
        await tap('#prev');
        await expectFrame(n);
        await tap('[data-speed="0.25"]');
        await tap('#toggle');
        await p.waitForFunction(() => {
            const v = document.querySelector('video');
            return !v.paused && v.playbackRate === 0.25;
        });
        await tap('[data-speed="1"]');
        const href = await p.locator('#trial').getAttribute('href');
        assert(href.endsWith('mode=B'));
        await p.goto(new URL(href, url).href);
        await p.waitForFunction(() => window.turnBannerReview || window.intentError, null, {
            timeout: 50000,
        });
        assert.equal(new URL(p.url()).searchParams.get('save'), 'off');
        const ready = () =>
            p.waitForFunction(() => {
                const s = __emberUI.snapshot();
                return s.phase === 'battle' && !s.busy && !s.handMotion.dealing;
            });
        await ready();
        await p.waitForTimeout(320);
        const events = [];
        for (let i = 1; i <= 2; i++) {
            const hit = await p.evaluate(() =>
                __emberUI.snapshot().hits.find((h) => h.enabled && h.id === 'end-turn')
            );
            const box = await p.locator('#GameCanvas').boundingBox(),
                k = Math.min(box.width / 1440, box.height / 900);
            const x = box.x + box.width / 2 + (hit.x + hit.width / 2 - 720) * k,
                y = box.y + box.height / 2 + (hit.y + hit.height / 2 - 450) * k;
            if (phone) await p.touchscreen.tap(x, y);
            else await p.mouse.click(x, y);
            await p.waitForFunction((n) => turnBannerReview.events.length >= 2 * n, i, {
                timeout: 12000,
            });
            await ready();
            await p.waitForTimeout(350);
            const r = await p.evaluate(() => ({
                events: turnBannerReview.events.slice(-2).map((e) => [e.event, e.turn]),
                outcome: turnBannerReview.sample(),
            }));
            assert.deepEqual(r.events, [
                ['enemy', i],
                ['player', i + 1],
            ]);
            assert.equal(r.outcome.banner[1], 0);
            assert.equal(r.outcome.locked, false);
            events.push(r.events);
        }
        console.log(name, 'OK', events);
        report.checks.push({ name, bounds, events });
    } catch (e) {
        await shot('error');
        throw e;
    } finally {
        await p.close();
    }
}
async function main() {
    const { server, url } = await serve(),
        b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const phone of [false, true]) await check(b, url, phone);
        assert.deepEqual(report.errors, []);
    } finally {
        fs.writeFileSync(file('checks.json'), JSON.stringify(report, null, 2));
        await b.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
