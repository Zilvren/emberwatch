// Check both the gallery and the real no-save encounter, including slider changes and fast hands.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium, devices } = require('playwright'),
    fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const serve = require('./serve.cjs'),
    cfg = require('./study.json'),
    timing = require('./timing.json');
const file = (n) => path.join(__dirname, n);
const profile = (phone) => ({
    viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
    hasTouch: phone,
    isMobile: phone,
    deviceScaleFactor: phone ? 2 : 1,
    userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
});
function monitor(p, errors) {
    p.setDefaultTimeout(54000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
}
async function gallery(browser, origin, phone) {
    const device = phone ? 'phone' : 'desktop',
        errors = [],
        p = await browser.newPage({ ...profile(phone), reducedMotion: 'no-preference' });
    monitor(p, errors);
    const ready = () =>
        p.waitForFunction(() => {
            const video = document.querySelector('video');
            return (
                document.getElementById('wait').hidden && video.readyState >= 2 && !video.seeking
            );
        });
    const click = (sel) => (phone ? p.locator(sel).tap() : p.locator(sel).click());
    const save = (n) =>
        p.screenshot({ path: file(device + '-' + n + '.png'), fullPage: true, scale: 'css' });
    try {
        await p.goto(origin);
        await ready();
        await click('#beats button:nth-child(3)');
        await ready();
        await save('gallery');
        const views = [];
        for (const key of Object.keys(timing.recordings)) {
            await click('[data-id="' + key + '"]');
            await ready();
            const n = timing.recordings[key].beats.length;
            assert.equal(await p.locator('#beats button').count(), n);
            await click('#beats button:last-child');
            await ready();
            const info = await p.evaluate(() => {
                const v = document.querySelector('video');
                return {
                    time: v.currentTime,
                    width: v.videoWidth,
                    muted: v.muted,
                    paused: v.paused,
                    overflow: document.documentElement.scrollWidth - innerWidth,
                };
            });
            assert(info.overflow <= 1 && info.muted && info.paused);
            assert.equal(info.width, cfg.width);
            assert(Math.abs(info.time * cfg.fps - timing.recordings[key].beats.at(-1) - 1) < 0.2);
            views.push({ key, ...info });
        }
        await click('[data-id="grid"]');
        await ready();
        await click('[data-rate=".25"]');
        await click('#replay');
        await p.waitForFunction(() => {
            const v = document.querySelector('video');
            return v.playbackRate === 0.25 && !v.paused && v.currentTime > 0.08;
        });
        await click('#play');
        await p.locator('#x').fill('8');
        const [q] = await Promise.all([p.waitForEvent('popup'), click('#trial')]);
        monitor(q, errors);
        await q.waitForFunction(() => window.seriesError || window.seriesRun);
        if (await q.evaluate(() => !!window.seriesError))
            throw Error(await q.evaluate(() => seriesError));
        assert.match(q.url(), /save=off/);
        const nav = await q.locator('nav').boundingBox();
        assert(nav.x >= 0 && nav.x + nav.width <= profile(phone).viewport.width + 1);
        const sample = phone ? 12 : 5;
        await q.locator('input[type=range]').fill(String(sample));
        await q.waitForFunction((n) => seriesRun.details().count === n, sample);
        await q.waitForTimeout(460);
        await q.screenshot({ path: file(device + '-play.png'), scale: 'css' });
        await q.locator('nav button').first().click();
        await q.waitForFunction(
            (n) =>
                seriesRun.contacts.length === n &&
                !seriesRun.sample().live &&
                !seriesRun.sample().waiting &&
                seriesRun.sample().floats.length === 0,
            sample
        );
        const end = await q.evaluate(() => ({
            state: seriesRun.sample(),
            details: seriesRun.details(),
            contacts: seriesRun.contacts,
            blades: seriesRun.blades,
        }));
        assert.equal(end.state.hp[0], 158 - 6 * sample);
        assert.equal(end.details.count, sample);
        assert.equal(end.blades.length, sample);
        assert.deepEqual(errors, []);
        console.log(
            device,
            views.length,
            'clips, slider',
            sample,
            end.blades.map((k) => k.frame).join(','),
            'HP',
            end.state.hp
        );
        await q.close();
        return { device, views, end, errors };
    } catch (e) {
        await save('error');
        throw e;
    } finally {
        await p.close();
    }
}
async function extreme(browser, origin, n, reduced) {
    const errors = [],
        p = await browser.newPage({
            ...profile(true),
            reducedMotion: reduced ? 'reduce' : 'no-preference',
        });
    monitor(p, errors);
    try {
        await p.goto(origin + 'play.html?x=' + n + '&capture=1');
        await p.waitForFunction(() => window.seriesError || window.seriesRun);
        const data = await p.evaluate(({ fps, frames, max }) => {
            if (window.seriesError) throw Error(seriesError);
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            const counts = [],
                r = seriesRun;
            for (let k = 1; k <= max; k++) {
                r.choose(k);
                counts.push(r.details().count);
            }
            r.choose(+new URLSearchParams(location.search).get('x'));
            cc.game.pause();
            let peak = 0,
                blocked = 0;
            try {
                for (let i = 0; i < 16; i++) cc.director.tick(1 / fps);
                for (let i = 0; i < frames; i++) {
                    r.advance(i);
                    cc.director.tick(1 / fps);
                    const m = r.sample();
                    peak = Math.max(peak, m.live);
                    const numbers = d.effectsRoot.children.filter(
                        (c) => c.name === 'FloatingText' && c.activeInHierarchy
                    );
                    for (const s of d.strikeFlash.live)
                        if (
                            numbers.some(
                                (k) =>
                                    s.node.parent !== k.parent ||
                                    s.node.getSiblingIndex() > k.getSiblingIndex()
                            )
                        )
                            blocked++;
                }
                return {
                    details: r.details(),
                    counts,
                    end: r.sample(),
                    cuts: r.blades.length,
                    contacts: r.contacts.length,
                    blocked,
                    peak,
                };
            } finally {
                cc.game.resume();
            }
        }, cfg);
        assert.deepEqual(
            data.counts,
            Array.from({ length: cfg.max }, (_, i) => i + 1)
        );
        assert.equal(data.end.hp[0], 158 - 6 * n);
        assert.equal(data.cuts, reduced ? 0 : n);
        assert.equal(data.contacts, n);
        assert.equal(data.end.live + data.end.waiting, 0);
        assert(!data.end.busy);
        assert(data.peak <= 2 && !data.blocked);
        assert.deepEqual(errors, []);
        console.log(n, 'strokes, reduced', reduced, 'peak', data.peak, 'remaining', data.end.hp);
        return { data, errors };
    } finally {
        await p.close();
    }
}
(async () => {
    const s = process.env.SERIES_REVIEW_URL ? null : await serve(),
        url = s?.url || process.env.SERIES_REVIEW_URL;
    const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    const checks = [];
    try {
        for (const phone of [false, true]) checks.push(await gallery(browser, url, phone));
        for (const [n, reduced] of [
            [cfg.max, false],
            [8, true],
        ])
            checks.push(await extreme(browser, url, n, reduced));
        fs.writeFileSync(file('checks.json'), JSON.stringify(checks, null, 2));
    } finally {
        await browser.close();
        s?.server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
