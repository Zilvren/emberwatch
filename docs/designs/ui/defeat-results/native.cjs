if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium, devices } = require('playwright'),
    fs = require('node:fs'),
    assert = require('node:assert/strict');
const serve = require('./serve.cjs');
const report = [];
async function inspect(browser, url, code) {
    const touch = code.endsWith('-touch'),
        mode = code.replace('-touch', '');
    const p = await browser.newPage({
        viewport: touch ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        hasTouch: touch,
        isMobile: touch,
        deviceScaleFactor: touch ? 2 : 1,
        userAgent: touch ? devices['Pixel 5'].userAgent : undefined,
        reducedMotion: mode === 'single' ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => {
        if (!errors.length) console.error(e.stack);
        errors.push(e.message);
    });
    const shot = (id) =>
        p.screenshot({
            path: __dirname + '/native/' + code + '-' + id + '.jpg',
            quality: 96,
            scale: 'css',
        });
    const ui = () => p.evaluate(() => __emberUI.snapshot());
    const state = () => p.evaluate(() => __survivalGame.exportState());
    const point = async (id) => {
        const hit = (await ui()).hits.find((x) => x.id === id && x.enabled);
        if (!hit) throw Error('missing ' + id + ' ' + (await ui()).hits.map((h) => h.id));
        const rect = await p.locator('#GameCanvas').boundingBox(),
            s = Math.min(rect.width / 1440, rect.height / 900);
        return [
            rect.x + rect.width / 2 + s * (hit.x + hit.width / 2 - 720),
            rect.y + rect.height / 2 + s * (hit.y + hit.height / 2 - 450),
        ];
    };
    const click = async (id) => {
        const [x, y] = await point(id);
        if (touch) await p.touchscreen.tap(x, y);
        else {
            await p.mouse.click(x, y);
            await p.mouse.move(16, 11);
        }
        await p.waitForTimeout(330);
    };
    const scroll = async () =>
        p.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                scroll = d.defeatTransition
                    .getChildByPath('DefeatResult/Detail/CardScroll')
                    .getComponent('cc.ScrollView');
            return {
                y: scroll.getScrollOffset().y,
                max: scroll.getMaxScrollOffset().y,
                count: scroll.content.children.filter((c) => c.active).length,
            };
        });
    try {
        await p.goto(url + 'play.html?mode=B&' + mode + '=1');
        await p.waitForFunction(
            () => window.intentError || window.defeatRun?.sample().landing?.visible,
            null,
            { timeout: 40000 }
        );
        assert.equal(await p.evaluate(() => window.intentError ?? ''), '');
        await p.waitForTimeout(860);
        const start = await state();
        assert.equal(start.phase, 'failure');
        const r = start.defeatLoot;
        assert.equal(
            r.lost.length,
            mode === 'full' ? 30 : mode === 'empty' ? 0 : mode === 'small' ? 2 : 9
        );
        assert.equal(
            r.kept.length,
            mode === 'full'
                ? 10
                : mode === 'single' || mode === 'empty'
                  ? 0
                  : mode === 'small'
                    ? 1
                    : 4
        );
        await shot('piles');
        const checks = [];
        for (const zone of ['lost', 'kept']) {
            if (!r[zone].length) {
                assert(!(await ui()).hits.some((x) => x.id === 'defeat-' + zone));
                continue;
            }
            await click('defeat-' + zone);
            await p.waitForTimeout(500);
            await shot(zone);
            let first = await scroll();
            assert.equal(first.count, r[zone].length);
            if (mode === 'full' && zone === 'lost') {
                if (!touch) {
                    await p.mouse.move(750, 520);
                    for (let n = 0; n < 6; n++) {
                        await p.mouse.wheel(0, 600);
                        await p.waitForTimeout(90);
                    }
                } else {
                    const c = await p.context().newCDPSession(p);
                    for (let j = 0; j < 4; j++) {
                        const drag = (type, y) =>
                            c.send('Input.dispatchTouchEvent', {
                                type,
                                touchPoints: y ? [{ x: 426, y }] : [],
                            });
                        await drag('touchStart', 320);
                        for (let y = 300; y >= 80; y -= 22) {
                            await drag('touchMove', y);
                            await p.waitForTimeout(24);
                        }
                        await drag('touchEnd');
                        await p.waitForTimeout(300);
                    }
                }
                await p.waitForTimeout(720);
                const moved = await scroll();
                console.log(code, first, moved);
                assert(moved.y > first.y + 100);
                await shot('bottom');
                const last = r[zone].length - 1;
                await click('defeat-inspect-' + last);
                await shot('large');
                assert((await ui()).hits.some((x) => x.id === 'defeat-back'));
                assert(!(await ui()).hits.some((x) => x.id === 'defeat-inspect-1'));
                await click('defeat-back');
                const resumed = await scroll();
                assert(Math.abs(resumed.y - moved.y) < 2);
                await click('defeat-inspect-' + last);
                await click('defeat-back');
                assert(Math.abs((await scroll()).y - moved.y) < 2);
                checks.push(moved);
            }
            await click('defeat-back');
            assert((await ui()).hits.some((x) => x.id === 'defeat-camp' && x.enabled));
        }
        assert.deepEqual(await state(), start);
        if (code === 'full') {
            const path = require('node:path'),
                load = require('../../../../tools/load-ts.cjs').createGameLoader();
            const { FourSuitSaves } = load(
                path.resolve(__dirname, '../../../../assets/game/infrastructure/FourSuitSaves.ts')
            );
            const data = new Map(),
                save = new FourSuitSaves({
                    getItem: (k) => data.get(k) ?? null,
                    setItem: (k, v) => data.set(k, v),
                });
            save.save(start);
            assert.equal(save.warning, '');
            // Uses a fresh temporary browser profile with an isolated loopback origin.
            await p.evaluate(
                (entries) => {
                    for (const [k, v] of entries) localStorage.setItem(k, v);
                },
                [...data]
            );
            await p.goto(url + 'native-game.html?save=on&qa=1');
            await p.waitForFunction(
                () =>
                    window.__emberUI?.snapshot()?.phase === 'failure' && !__emberUI.snapshot().busy,
                null,
                { timeout: 25000 }
            );
            assert.deepEqual((await state()).defeatLoot, r);
            await p.waitForTimeout(440);
            await shot('restored');
            await click('defeat-lost');
            assert.equal((await scroll()).count, 30);
            await click('defeat-back');
        }
        await click('defeat-camp');
        await p.waitForFunction(
            () => __emberUI.snapshot().phase === 'shelter' && !__emberUI.snapshot().busy,
            null,
            { timeout: 8000 }
        );
        const end = await state();
        assert.equal(end.defeatLoot, undefined);
        assert.equal(end.day, start.day);
        assert.deepEqual(end.storedSupplies, start.storedSupplies);
        assert.deepEqual(errors, []);
        report.push({ code, kept: r.kept.length, lost: r.lost.length, checks, phase: end.phase });
        console.log(code, 'OK');
    } catch (e) {
        console.log(await p.evaluate(() => window.intentError || window.defeatRun?.sample()));
        await shot('error');
        throw e;
    } finally {
        await p.close();
    }
}
(async () => {
    fs.mkdirSync(__dirname + '/native', { recursive: true });
    const { server, url } = await serve(),
        b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const code of process.argv.length > 2
            ? process.argv.slice(2)
            : ['full', 'small', 'full-touch', 'single', 'empty'])
            await inspect(b, url, code);
    } finally {
        fs.writeFileSync(__dirname + '/native/checks.json', JSON.stringify(report, null, 2));
        await b.close();
        server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
