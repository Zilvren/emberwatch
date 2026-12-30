if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
const { chromium, devices } = require('playwright'),
    serve = require('./serve.cjs');
const cfg = require('./study.json'),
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
            assert.equal(v.media, k === 'grid' ? 1440 : cfg.width);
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
        await trial.waitForFunction(() => window.healRun || window.healError);
        assert.match(trial.url(), /save=off/);
        assert.equal(await trial.evaluate(() => healRun.id), which);
        const nav = await trial.locator('nav').boundingBox();
        assert(nav.x >= 0 && nav.width + nav.x <= profile(phone).viewport.width + 1);
        await trial.locator('nav button').first().click();
        await trial.waitForFunction(
            () => healRun.commands.length === 2 && !healRun.sample().fx && !healRun.sample().busy
        );
        await trial.waitForTimeout(430);
        const result = await trial.evaluate(() => ({
            commands: healRun.commands,
            now: healRun.sample(),
        }));
        assert.equal(result.now.fx, null);
        assert.equal(result.now.hp, 56);
        assert.deepEqual(
            result.commands.map((h) => h.heal),
            [3, 10]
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

async function edgeCase(browser, url, id, scene, reduced) {
    const p = await browser.newPage({
            ...profile(true),
            reducedMotion: reduced ? 'reduce' : 'no-preference',
        }),
        errors = [];
    watch(p, errors);
    try {
        await p.goto(url + 'play.html?capture=1&mode=' + id + '&scene=' + scene);
        await p.waitForFunction(() => window.healRun || window.healError);
        const result = await p.evaluate(({ frames, fps }) => {
            if (window.healError) throw Error(healError);
            const m = cc.director
                .getScene()
                .getComponentInChildren('GameDirector')
                .renderer.combatMeter(-1);
            const art = m.root.getChildByName('HealStudy' + healRun.id);
            const start = healRun.sample();
            const oldScale = m.current.node.scale.x,
                sy = m.progress.paintedFill.node.scale.y;
            let count = 0,
                peak = 0,
                prev = 0,
                restarts = 0,
                remainder = 0;
            const events = [];
            cc.game.pause();
            try {
                for (let n = 0; n < 16; n++) cc.director.tick(1 / fps);
                for (let i = 0; i < frames; i++) {
                    const last = healRun.sample();
                    healRun.advance(i);
                    cc.director.tick(1 / fps);
                    const s = healRun.sample();
                    if (s.hp !== last.hp) events.push({ frame: i, from: last.hp, to: s.hp });
                    if (s.amount !== String(s.hp) || s.hp !== s.hud)
                        throw Error('life number lag at ' + i);
                    if (s.range > 1 || s.range > s.hp / s.max + 0.001 || s.range < prev - 0.0001)
                        throw Error('fill backtracked at ' + i);
                    if (s.original.length) throw Error('old heal overlay');
                    if (s.fx) {
                        if (!art.activeInHierarchy) throw Error('missing effect node');
                        if (last.fx && s.fx.ms < last.fx.ms) restarts++;
                        if (s.fx.edge > s.fx.to || s.fx.edge < s.fx.from)
                            throw Error('wave crossed cap');
                        count++;
                        peak = Math.max(peak, s.fx.sy);
                    } else if (
                        art.active ||
                        m.current.node.scale.x !== oldScale ||
                        m.progress.paintedFill.node.scale.y !== sy
                    )
                        remainder++;
                    prev = s.range;
                }
                return {
                    id: healRun.id,
                    scene: healRun.scene,
                    count,
                    peak,
                    events,
                    restarts,
                    remainder,
                    start,
                    end: healRun.sample(),
                    commands: healRun.commands,
                };
            } finally {
                cc.game.resume();
            }
        }, cfg);
        assert.equal(result.end.reduced, reduced);
        assert.equal(result.remainder, 0);
        assert.equal(result.end.fx, null);
        assert.equal(result.end.hp, scene === 'limit' ? 64 : 56);
        assert.deepEqual(
            result.commands.map((c) => c.heal),
            [3, scene === 'limit' ? 2 : 10]
        );
        assert.equal(result.restarts, scene === 'rush' ? 1 : 0);
        assert(reduced ? result.count === 0 : result.count > 0);
        assert.deepEqual(errors, []);
        console.log(
            id,
            scene,
            reduced ? 'reduced' : 'motion',
            result.end.hp,
            result.restarts,
            'merged',
            result.remainder,
            'leftovers'
        );
        return result;
    } finally {
        await p.close();
    }
}
(async () => {
    const server = process.env.HEAL_REVIEW_URL ? null : await serve();
    const url = server?.url || process.env.HEAL_REVIEW_URL;
    const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const reports = { gallery: [], scenes: [] };
        if (!process.argv.includes('--scenes'))
            for (const phone of [false, true])
                reports.gallery.push(await gallery(browser, url, phone));
        if (!process.argv.includes('--gallery')) {
            for (const id of ['A', 'B', 'C'])
                for (const [scene, reduced] of [
                    ['limit', false],
                    ['rush', false],
                    ['pair', true],
                ]) {
                    reports.scenes.push(await edgeCase(browser, url, id, scene, reduced));
                }
        }
        const name = process.argv.includes('--gallery')
            ? 'gallery'
            : process.argv.includes('--scenes')
              ? 'scenes'
              : 'browser';
        fs.writeFileSync(output(name + '.json'), JSON.stringify(reports, null, 2));
    } finally {
        await browser.close();
        server?.server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
