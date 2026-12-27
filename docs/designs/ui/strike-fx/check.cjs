if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium, devices } = require('playwright'),
    assert = require('node:assert/strict'),
    path = require('node:path'),
    fs = require('node:fs');
const serve = require('./serve.cjs'),
    cfg = require('./study.json'),
    release = require('./release.json'),
    report = {};
const dest = (n) => path.join(__dirname, n);
async function watch(browser, origin, phone) {
    const width = phone ? 844 : 1440,
        height = phone ? 390 : 900,
        device = phone ? 'phone' : 'desk';
    const p = await browser.newPage({
        viewport: { width, height },
        isMobile: phone,
        hasTouch: phone,
        deviceScaleFactor: phone ? 2 : 1,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
    });
    const errors = [];
    p.setDefaultTimeout(24000);
    function monitor(page) {
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('response', (r) => {
            if (r.status() >= 400) errors.push(r.url());
        });
    }
    monitor(p);
    const loaded = () =>
        p.waitForFunction(
            () =>
                document.getElementById('wait').hidden &&
                document.querySelector('video').readyState >= 2 &&
                !document.querySelector('video').seeking
        );
    const click = (el) => (phone ? p.locator(el).tap() : p.locator(el).click());
    const shot = (label) =>
        p.screenshot({ path: dest(device + '-' + label + '.png'), scale: 'css', fullPage: true });
    try {
        await p.goto(origin);
        await loaded();
        assert(await p.locator('video').evaluate((v) => v.muted));
        const frames = [];
        for (const scene of Object.keys(cfg.scenes)) {
            await click('nav [data-id="' + scene + '"]');
            await loaded();
            const marks = await p.locator('#beats button').count();
            if (scene === 'series') assert.equal(marks, 6);
            for (let i = 1; i <= marks; i++) {
                await click('#beats button:nth-child(' + i + ')');
                await loaded();
                assert(await p.locator('video').evaluate((v) => v.paused));
                if (scene === 'series')
                    assert.equal(
                        Number(await p.locator('#seek').inputValue()),
                        release.scenes.series.contacts[i - 1].n + 2
                    );
            }
            await click('#beats button:nth-child(2)');
            await loaded();
            const info = await p.evaluate(() => [
                document.documentElement.scrollWidth,
                innerWidth,
                document.querySelector('video').videoWidth,
                document.getElementById('seek').value,
            ]);
            assert(info[0] <= info[1] + 1);
            assert(info[2] > 0);
            frames.push([scene, ...info]);
            await p.waitForTimeout(70);
            await shot(scene);
        }
        await click('nav [data-id="double"]');
        await loaded();
        await click('#beats button:nth-child(2)');
        await loaded();
        const index = Number(await p.locator('#seek').inputValue());
        if (release.hasArchive) {
            for (const k of ['01', '01A', '01B', '01C']) {
                await click('article[data-mode="' + k + '"] button');
                await loaded();
                await p.waitForTimeout(80);
                assert(Math.abs(Number(await p.locator('#seek').inputValue()) - index) <= 1);
                assert.equal(await p.locator('video').evaluate((v) => v.videoWidth), 2160);
            }
            await click('#grid');
            await loaded();
            await click('#live');
            await loaded();
        }
        await click('nav [data-id="series"]');
        await loaded();
        await click('#rates button:last-child');
        await click('#again');
        await p.waitForFunction(
            () =>
                document.querySelector('video').playbackRate === 0.25 &&
                document.querySelector('video').currentTime > 0.05
        );
        await click('#play');
        const [q] = await Promise.all([p.waitForEvent('popup'), click('#launch')]);
        monitor(q);
        await q.waitForFunction(() => window.impactCheck || window.impactError, null, {
            timeout: 63000,
        });
        if (await q.evaluate(() => window.impactError)) throw Error('trial setup failed');
        assert.match(q.url(), /save=off/);
        assert.match(q.url(), /v=live/);
        const nav = await q.locator('nav').boundingBox();
        assert(nav.x >= 0 && nav.x + nav.width <= width + 1);
        await q.screenshot({ path: dest(device + '-trial.png'), scale: 'css' });
        await q.locator('nav button').first().click();
        await q.waitForFunction(
            () =>
                impactCheck.contacts.length >= 6 &&
                !impactCheck.sample().fx &&
                !impactCheck.sample().busy,
            null,
            { timeout: 60000 }
        );
        await q.waitForTimeout(520);
        const trial = await q.evaluate(() => ({
            end: impactCheck.sample(),
            contacts: impactCheck.contacts,
        }));
        assert.deepEqual(trial.end.hp, cfg.scenes.series.end);
        assert.equal(trial.end.fx, 0);
        assert(!trial.end.busy);
        assert.deepEqual(
            trial.contacts.map((c) => c.loss),
            [6, 6, 6, 6, 6, 6]
        );
        assert.deepEqual(errors, []);
        console.log(device, frames.length, trial.end.hp, 'cleared', trial.end.fx);
        await q.close();
        report[device] = { frames, trial, errors };
    } catch (err) {
        await shot('error');
        console.error(errors);
        throw err;
    } finally {
        await p.close();
    }
}
async function reduced(browser, origin) {
    const p = await browser.newPage({
        viewport: { width: 844, height: 390 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
        reducedMotion: 'reduce',
    });
    try {
        await p.goto(origin + 'play.html?scene=strike&v=live&capture=1');
        await p.waitForFunction(() => window.impactCheck || window.impactError, null, {
            timeout: 62000,
        });
        const r = await p.evaluate(() => {
            if (window.impactError) throw Error(impactError);
            const a = window.impactCheck,
                marks = [];
            cc.game.pause();
            try {
                for (let n = 0; n < 70; n++) {
                    a.frame(n);
                    if (n === 6) a.fire();
                    cc.director.tick(1 / 60);
                    marks.push(a.sample());
                }
                return {
                    reduced: marks[0].reduced,
                    disturbed: marks.filter((m) => m.fx > 0).length,
                    point: marks.at(-1).hp,
                };
            } finally {
                cc.game.resume();
            }
        });
        assert.equal(r.reduced, true);
        assert.equal(r.disturbed, 0);
        assert.deepEqual(r.point, [23, 30]);

        report.reduced = r;
        console.log('reduced:', r.disturbed);
    } finally {
        await p.close();
    }
}
(async () => {
    const s = await serve(),
        b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const phone of [false, true]) await watch(b, s.url, phone);
        await reduced(b, s.url);
        fs.writeFileSync(dest('browser.json'), JSON.stringify(report, null, 2));
    } finally {
        await b.close();
        s.server.close();
    }
})().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
