// Exercise the local gallery and the actual Cocos study. Tests use isolated, no-save pages.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium, devices } = require('playwright'),
    fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const serve = require('./serve.cjs'),
    timing = require('./timing.json'),
    cfg = require('./study.json');
const out = (name) => path.join(__dirname, name),
    report = { gallery: [], motion: [] };
const profile = (phone) => ({
    viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
    isMobile: phone,
    hasTouch: phone,
    deviceScaleFactor: phone ? 2 : 1,
    userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
});
function observe(p, errors) {
    p.setDefaultTimeout(48000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
}
async function gallery(browser, url, phone) {
    const device = phone ? 'phone' : 'desktop',
        errors = [],
        p = await browser.newPage({ ...profile(phone), reducedMotion: 'no-preference' });
    observe(p, errors);
    const ready = () =>
        p.waitForFunction(() => {
            const v = document.querySelector('video');
            return document.getElementById('wait').hidden && v.readyState >= 2 && !v.seeking;
        });
    const click = (sel) => (phone ? p.locator(sel).tap() : p.locator(sel).click());
    const snap = (n) =>
        p.screenshot({ path: out(device + '-' + n + '.png'), scale: 'css', fullPage: true });
    try {
        await p.goto(url);
        await ready();
        const views = [];
        for (const name of ['forge', 'shell']) {
            await click('#targets [data-scene="' + name + '"]');
            await ready();
            const t = timing.scenes[name];
            for (const [i, [label, n]] of t.steps.entries()) {
                await click('#beats button:nth-child(' + (i + 1) + ')');
                await ready();
                const at = await p
                    .locator('video')
                    .evaluate((v) => [v.currentTime, v.paused, v.muted]);
                assert(at[1] && at[2] && Math.abs(at[0] * cfg.fps - n) < 0.2, label);
            }
            await click('#beats button:nth-child(2)');
            await ready();
            await snap(name);
            for (const id of ['A', 'base', 'C', 'B', 'grid']) {
                await click('#views [data-view="' + id + '"]');
                await ready();
                const value = await p.evaluate(() => {
                    const v = document.querySelector('video');
                    return [
                        v.currentTime,
                        v.paused,
                        v.videoWidth,
                        innerWidth,
                        document.documentElement.scrollWidth,
                    ];
                });
                assert(value[1] && Math.abs(value[0] * cfg.fps - t.steps[1][1]) < 0.2);
                assert.equal(value[2], id === 'grid' ? 1284 : cfg.width);
                assert(value[4] <= value[3] + 1, 'overflow');
                views.push([name, id, ...value]);
            }
        }
        await click('#rates button:last-child');
        await click('#again');
        await p.waitForFunction(() => {
            const v = document.querySelector('video');
            return !v.paused && v.playbackRate === 0.25 && v.currentTime > 0.1;
        });
        await click('#play');
        const mode = phone ? 'C' : 'B';
        const [q] = await Promise.all([
            p.waitForEvent('popup'),
            click('article[data-mode="' + mode + '"] a'),
        ]);
        observe(q, errors);
        await q.waitForFunction(() => window.doubleRun || window.doubleError);
        assert.match(q.url(), /save=off/);
        const box = await q.locator('nav').boundingBox();
        assert(box.x >= 0 && box.x + box.width <= profile(phone).viewport.width + 1);
        await q.screenshot({ path: out(device + '-play.png'), scale: 'css' });
        await q.locator('nav button').first().click();
        await q.waitForFunction(
            () =>
                doubleRun.contacts.length === 2 &&
                doubleRun.sample().blades.length === 0 &&
                doubleRun.sample().floats.length === 0
        );
        const result = await q.evaluate(() => ({
            mode: doubleRun.mode,
            scene: doubleRun.scene,
            state: doubleRun.sample(),
            contacts: doubleRun.contacts,
        }));
        assert.equal(result.scene, 'shell');
        assert.equal(result.mode, mode);
        assert.deepEqual(
            result.contacts.map((c) => c.amount),
            [4, 6]
        );
        assert.equal(result.state.hp, 32);
        assert.equal(result.state.weakness, 1);
        assert(!result.state.busy);
        await q.close();
        assert.deepEqual(errors, []);
        console.log(
            device,
            views.length,
            'views, live',
            mode,
            result.contacts.map((c) => c.amount),
            result.state.hp
        );
        report.gallery.push({ device, views, result, errors });
    } catch (e) {
        await snap('error');
        throw e;
    } finally {
        await p.close();
    }
}
async function testPair(browser, url, mode, reduced) {
    const p = await browser.newPage({
            ...profile(true),
            reducedMotion: reduced ? 'reduce' : 'no-preference',
        }),
        errors = [];
    observe(p, errors);
    try {
        await p.goto(url + 'play.html?capture=1&scene=pair&mode=' + mode);
        await p.waitForFunction(() => window.doubleError || window.doubleRun);
        const result = await p.evaluate(({ frames, fps }) => {
            if (window.doubleError) throw Error(doubleError);
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                r = doubleRun;
            const start = r.sample(),
                marks = [];
            let peak = 0;
            cc.game.pause();
            try {
                for (let i = 0; i < 18; i++) cc.director.tick(1 / fps);
                for (let i = 0; i < frames; i++) {
                    r.advance(i);
                    cc.director.tick(1 / fps);
                    const f = r.sample();
                    if (f.partner !== start.partner) throw Error('wrong target');
                    peak = Math.max(peak, f.blades.length);
                    for (const s of f.blades) {
                        const node = d.dragLayer.children.find(
                            (n) =>
                                n.activeInHierarchy &&
                                n.name === 'BreakthroughEdge' &&
                                Math.abs(n.angle - s.angle) < 0.01
                        );
                        if (!node) throw Error('missing live cut');
                        const [x, y] = f.anchor;
                        if (
                            Math.hypot(x - node.worldPosition.x, y - node.worldPosition.y) >
                            s.radius * 1.65 + 4
                        )
                            throw Error('wrong anchor');
                    }
                    if (f.blades.length) marks.push(i);
                }
                const remaining = d.dragLayer.children.filter(
                    (n) => n.name === 'BreakthroughEdge' && n.activeInHierarchy
                ).length;
                return {
                    mode: r.mode,
                    reduced: start.reduced,
                    start,
                    end: r.sample(),
                    contacts: r.contacts,
                    cues: r.cues,
                    marks,
                    peak,
                    remaining,
                };
            } finally {
                cc.game.resume();
            }
        }, cfg);
        assert.equal(result.reduced, reduced);
        assert.equal(result.mode, mode);
        assert.equal(result.peak, reduced ? 0 : mode === 'C' ? 2 : 1);
        assert(!result.end.busy && !result.remaining);
        assert.equal(result.start.hp - result.end.hp, 12);
        assert.equal(result.end.hud, result.end.hp);
        assert.equal(result.end.weakness, 1);
        assert(result.contacts.every((c) => c.slot === 1));
        assert.deepEqual(errors, []);
        report.motion.push({ result, errors });
        console.log(
            mode,
            reduced ? 'reduced' : 'pair',
            'peak blades',
            result.peak,
            'remaining',
            result.remaining
        );
    } finally {
        await p.close();
    }
}
(async () => {
    const s = process.env.CUT_REVIEW_URL ? null : await serve(),
        url = process.env.CUT_REVIEW_URL || s.url;
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    const selected = process.argv[2] || 'all';
    try {
        if (selected !== 'pairs') for (const phone of [false, true]) await gallery(b, url, phone);
        if (selected !== 'gallery')
            for (const k of ['A', 'B', 'C'])
                for (const r of [false, true]) await testPair(b, url, k, r);
        fs.writeFileSync(out(selected + '.json'), JSON.stringify(report, null, 2));
    } finally {
        await b.close();
        s?.server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
