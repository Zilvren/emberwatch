if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
const { chromium, devices } = require('playwright'),
    serve = require('./serve.cjs');
const base = require('./base.json'),
    cfg = require('./study.json'),
    timing = require('./timing.json');
const output = (n) => path.join(__dirname, n);
const profile = (phone) => ({
    viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
    hasTouch: phone,
    isMobile: phone,
    deviceScaleFactor: phone ? 2 : 1,
    userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
});
function watch(page, errors) {
    page.setDefaultTimeout(45000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
}
async function gallery(browser, url, phone) {
    const errors = [],
        p = await browser.newPage({ ...profile(phone), reducedMotion: 'no-preference' });
    const device = phone ? 'phone' : 'desktop';
    watch(p, errors);
    const loaded = () =>
        p.waitForFunction(() => {
            const v = document.querySelector('video');
            return document.getElementById('wait').hidden && v.readyState >= 2 && !v.seeking;
        });
    const click = (sel) => (phone ? p.locator(sel).tap() : p.locator(sel).click());
    const image = (n) =>
        p.screenshot({ path: output(device + '-' + n + '.png'), scale: 'css', fullPage: true });
    try {
        await p.goto(url);
        await loaded();
        const frames = [];
        for (const [i, [label, frame]] of timing.beats.entries()) {
            await click('#beats button:nth-child(' + (i + 1) + ')');
            await loaded();
            const t = await p
                .locator('video')
                .evaluate((v) => ({ muted: v.muted, paused: v.paused, time: v.currentTime }));
            assert(t.paused && t.muted && Math.abs(t.time * cfg.fps - frame) < 0.2);
            frames.push([label, frame]);
        }
        await click('#beats button:first-child');
        await loaded();
        await image('gallery');
        const views = [];
        for (const k of ['A', 'B', 'C', 'base', 'grid']) {
            await click('#views button[data-mode="' + k + '"]');
            await loaded();
            const v = await p.evaluate(() => ({
                width: innerWidth,
                document: document.documentElement.scrollWidth,
                media: document.querySelector('video').videoWidth,
                frame: Number(document.getElementById('scrub').value),
                paused: document.querySelector('video').paused,
            }));
            assert(v.document <= v.width + 1);
            assert(v.paused && v.frame === timing.beats[0][1]);
            assert.equal(v.media, k === 'grid' ? 1380 : cfg.width);
            views.push([k, v]);
            if (k === 'B') await image('full');
        }
        await click('#rates [data-rate=".25"]');
        await click('#replay');
        await p.waitForFunction(() => {
            const v = document.querySelector('video');
            return !v.paused && v.currentTime > 0.08 && v.playbackRate === 0.25;
        });
        await click('#play');
        const which = phone ? 'B' : 'C';
        const [trial] = await Promise.all([
            p.waitForEvent('popup'),
            click('article[data-mode="' + which + '"] a'),
        ]);
        watch(trial, errors);
        await trial.waitForFunction(() => window.guardRun || window.guardError);
        assert.match(trial.url(), /save=off/);
        assert.equal(await trial.evaluate(() => guardRun.mode), which);
        const nav = await trial.locator('nav').boundingBox();
        assert(nav.x >= 0 && nav.width + nav.x <= profile(phone).viewport.width + 1);
        await trial.locator('nav button').first().click();
        await trial.waitForFunction(() => guardRun.hits.length === 3 && !guardRun.sample().busy);
        await trial.waitForTimeout(430);
        const result = await trial.evaluate(() => ({
            hits: guardRun.hits,
            now: guardRun.sample(),
        }));
        assert.equal(result.now.fx, null);
        assert.equal(result.now.hp, 63);
        assert.deepEqual(
            result.hits.map((h) => h.guard),
            [5, 2, 0]
        );
        await trial.close();
        assert.deepEqual(errors, []);
        console.log(
            device,
            frames.length,
            'cues',
            views.length,
            'views',
            which,
            'real-time trial',
            result.now.hp
        );
        return { device, frames, views, which, result, errors };
    } catch (e) {
        await image('error');
        throw e;
    } finally {
        await p.close();
    }
}
async function motion(browser, url, id, reduced) {
    const p = await browser.newPage({
            ...profile(true),
            reducedMotion: reduced ? 'reduce' : 'no-preference',
        }),
        errors = [];
    watch(p, errors);
    try {
        await p.goto(url + 'play.html?capture=1&mode=' + id);
        await p.waitForFunction(() => window.guardRun || window.guardError);
        const result = await p.evaluate(({ frames, fps }) => {
            if (window.guardError) throw Error(guardError);
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            const slot = d.renderer.combatMeter(-1).defense,
                group = slot.root.getChildByName('GuardStudy');
            let count = 0,
                stable = true,
                same = true,
                visible = 0;
            const icon = slot.sprite,
                initial = icon.spriteFrame,
                scale = slot.amount.node.scale.clone();
            cc.game.pause();
            try {
                for (let n = 0; n < 16; n++) cc.director.tick(1 / fps);
                for (let n = 0; n < frames; n++) {
                    guardRun.advance(n);
                    cc.director.tick(1 / fps);
                    const f = guardRun.sample();
                    if (f.fx) count++;
                    if (f.shown) visible++;
                    if (f.shown && f.digit !== String(f.amount)) throw Error('stale number');
                    if (!f.fx)
                        stable =
                            stable &&
                            !group.active &&
                            Math.abs(slot.amount.node.scale.x - scale.x) < 0.001 &&
                            icon.color.a === 255;
                    if (initial !== icon.spriteFrame) same = false;
                }
                return {
                    id: guardRun.mode,
                    counts: count,
                    visible,
                    stable,
                    same,
                    end: guardRun.sample(),
                    events: guardRun.events,
                    hits: guardRun.hits,
                };
            } finally {
                cc.game.resume();
            }
        }, cfg);
        assert(result.visible > 0 && result.stable && result.same);
        assert(reduced ? result.counts === 0 : result.counts > 0);
        assert.equal(result.end.reduced, reduced);
        assert.equal(result.end.fx, null);
        assert.equal(result.end.hp, 63);
        assert.deepEqual(
            result.hits.map((h) => h.guard),
            base.hits.map((h) => h.guard)
        );
        assert.deepEqual(errors, []);
        console.log(
            id,
            reduced ? 'reduced' : 'full',
            'landscape',
            result.counts,
            'fx frames, clean end'
        );
        return result;
    } finally {
        await p.close();
    }
}
(async () => {
    const server = process.env.GUARD_REVIEW_URL ? null : await serve(),
        url = server?.url || process.env.GUARD_REVIEW_URL;
    const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const report = { gallery: [], motion: [] };
        for (const phone of [false, true]) report.gallery.push(await gallery(browser, url, phone));
        for (const id of ['A', 'B', 'C'])
            for (const reduced of [false, true])
                report.motion.push(await motion(browser, url, id, reduced));
        fs.writeFileSync(output('browser.json'), JSON.stringify(report, null, 2));
    } finally {
        await browser.close();
        server?.server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
