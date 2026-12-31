// Drive a real battle in the browser export. Compare the four button transforms and verify hover state.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const engraving = process.argv.includes('--engraving');
const bluestone = process.argv.includes('--bluestone');
const materials = process.argv.includes('--materials');
const style = bluestone || engraving || process.argv.includes('--style');
const local = (file) =>
    path.join(
        __dirname,
        materials ? 'materials' : bluestone ? 'bluestone' : engraving ? 'engraving' : style ? 'style' : '',
        file
    );
const origin = fs.readFileSync(local('origin.txt'), 'utf8').trim();
const desktop = { width: 1902, height: 1080 };
const variants = ['0', 'A', 'B', 'C', ...(engraving ? ['D'] : [])];
const data = { errors: [], desktop: {}, touch: {}, hover: [] };
const url = origin + '/play.html?save=on&icons=0';
const center = ({ x, y, w, h }) => [x + w / 2, y + h / 2];
const geometry = (state) =>
    state.map(({ key, id, box, hit, count, countBounds }) => ({
        key,
        id,
        box,
        hit,
        count,
        countBounds,
    }));
const inspect = (p) => p.evaluate(() => window.iconReview.inspect());
async function open(p) {
    p.on('pageerror', (e) => data.errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) data.errors.push([r.status(), r.url()]);
    });
    await p.goto(url);
    await p.waitForFunction(() => window.iconReview?.ready || window.iconReview?.error, null, {
        timeout: 30000,
    });
    assert.equal(await p.evaluate(() => window.iconReview.error), undefined);
    await p.waitForTimeout(480);
}
async function switchTo(p, v) {
    await p.keyboard.press(v);
    await p.waitForTimeout(140);
    assert.equal(await p.evaluate(() => iconReview.selected), v);
    const state = await inspect(p);
    assert.ok(
        state.every(
            (item, i) =>
                item.shown &&
                item.frame ===
                    (v === '0' ? 'battle-' : 'Review-' + (v === 'D' ? data.mix[i] : v) + '-') +
                        item.key
        )
    );
    assert.equal(state[0].count, '12');
    for (const [i, item] of state.entries()) {
        const { hit, box } = item;
        assert.ok(hit.x <= box.x + 0.01 && hit.x + hit.w >= box.x + box.w - 0.01);
        if (i) assert.ok(state[i - 1].hit.x + state[i - 1].hit.w <= hit.x + 0.01);
    }
    return state;
}
async function run() {
    const b = await chromium.launch({
        channel: 'chrome',
        args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    });
    try {
        const p = await b.newPage({ viewport: desktop, reducedMotion: 'reduce' });
        await open(p);
        if (engraving) data.mix = await p.evaluate(() => reviewSpec.mix);
        if (!style || engraving) data.cells = await p.evaluate(() => topIcons.crops);
        const buttons = await inspect(p);
        // The original printed count adopts the HUD typeface on the first native hover.
        await p.mouse.move(...center(buttons[0].box));
        await p.waitForTimeout(165);
        await p.mouse.move(375, 176);
        await p.waitForTimeout(260);
        if (style) {
            data.sizes = {};
            for (const [i, size] of [100, 115, 125].entries()) {
                await p.keyboard.press(String(i + 1));
                assert.equal(await p.evaluate(() => iconReview.size), size);
                for (const v of variants) {
                    const now = await switchTo(p, v);
                    data.sizes[v + '-' + size] = now;
                    for (const [k, item] of now.entries()) {
                        const before = data.sizes[(bluestone ? v : '0') + '-100'][k];
                        assert.deepEqual(item.hit, before.hit);
                        assert.deepEqual(item.countBounds, before.countBounds);
                        assert.ok(Math.abs(item.box.w / before.box.w - size / 100) < 0.001);
                        assert.ok(item.box.w <= item.hit.w && item.box.h <= item.hit.h);
                    }
                    await p.screenshot({
                        path: local('strip-' + v + '-' + size + '.png'),
                        clip: { x: 1450, y: 0, width: 452, height: bluestone ? 98 : 86 },
                    });
                }
            }
        }
        for (const v of variants) {
            const current = (data.desktop[v] = await switchTo(p, v));
            assert.deepEqual(
                geometry(current),
                geometry(bluestone ? data.sizes[v + '-125'] : data.desktop[0])
            );
            await p.screenshot({ path: local('live-' + v + '.png') });
            if (materials && v === '0') {
                await p.screenshot({ path: local('reference.png'),
                    clip: { x: 30, y: 752, width: 120, height: 312 } });
            }
            if (bluestone)
                await p.screenshot({
                    path: local('region-' + v + '.png'),
                    clip: { x: 1222, y: 0, width: 680, height: 346 },
                });
            await p.screenshot({
                path: local('strip-' + v + '.png'),
                clip: { x: 1450, y: 0, width: 452, height: bluestone ? 98 : 86 },
            });
            console.log('desktop', v, current.map((x) => x.id).join(', '), current[0].count);
        }
        for (const v of variants.slice(1)) {
            const current = await switchTo(p, v);
            for (const [i, item] of current.entries()) {
                await p.mouse.move(...center(item.box), { steps: 5 });
                await p.waitForFunction(
                    (index) => {
                        const state = iconReview.inspect()[index];
                        return state.hover && state.tip;
                    },
                    i,
                    { timeout: 2000 }
                );
                const state = (await inspect(p))[i];
                assert.ok(state.hover && state.tip, JSON.stringify(state));
                assert.equal(state.id, item.id);
                assert.notEqual(state.tint, item.tint);
                data.hover.push({ mode: v, action: state.id, text: state.tip, color: state.tint });
                if (i === 2)
                    await p.screenshot({
                        path: local('hover-' + v + '.png'),
                        clip: { x: 1450, y: 0, width: 452, height: 155 },
                    });
            }
            await p.mouse.move(300, 171);
            await p.waitForTimeout(150);
            assert.ok((await inspect(p)).every((state) => !state.tip && !state.hover));
        }
        await p.setViewportSize({ width: 844, height: 390 });
        await p.waitForTimeout(700);
        for (const v of variants) {
            const current = (data.touch[v] = await switchTo(p, v));
            if (!bluestone) assert.deepEqual(geometry(current), geometry(data.touch[0]));
            for (const s of current) {
                assert.ok(s.box.x >= 0 && s.box.x + s.box.w <= 844 && s.box.y >= 0);
            }
            await p.screenshot({ path: local('touch-' + v + '.png') });
        }
        if (bluestone) {
            await p.setViewportSize(desktop);
            await p.mouse.move(642, 380);
            await p.goto(
                origin +
                    '/play.html?seed=17&save=off&preview=encounter&enemy=s04&partner=s05&icons=0&size=125'
            );
            await p.waitForFunction(
                () => window.iconReview?.ready || window.iconReview?.error,
                null,
                { timeout: 40000 }
            );
            await p.waitForTimeout(640);
            data.enemies = await p.evaluate(
                () =>
                    cc.director.getScene().getComponentInChildren('GameDirector').renderer.opponents
                        .length
            );
            assert.equal(data.enemies, 2);
            for (const v of variants) {
                await p.keyboard.press(v === '0' ? '1' : '3');
                await switchTo(p, v);
                await p.screenshot({ path: local('grass-' + v + '.png') });
                await p.screenshot({
                    path: local('grass-strip-' + v + '.png'),
                    clip: { x: 1450, y: 0, width: 452, height: 98 },
                });
                await p.screenshot({
                    path: local('grass-context-' + v + '.png'),
                    clip: { x: 1222, y: 0, width: 680, height: 346 },
                });
            }
        }
        if (materials) {
            const touch = await b.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
            data.taps = [];
            for (const [index, id] of ['bag', 'supply-bag', 'map', 'settings'].entries()) {
                await touch.goto(origin + '/play.html?save=on&icons=B');
                await touch.waitForFunction(() => window.iconReview?.ready, null, { timeout: 30000 });
                const state = (await inspect(touch))[index];
                assert.equal(state.id, id);
                assert.equal(state.frame, 'Review-B-' + state.key);
                await touch.touchscreen.tap(...center(state.box));
                await touch.waitForFunction((action) =>
                    cc.director.getScene().getComponentInChildren('GameDirector').ui.overlay === action,
                    id, { timeout: 6000 });
                data.taps.push(id);
            }
            await touch.close();
            await p.setViewportSize({ width: 1232, height: 760 });
            await p.goto(origin + '/?export');
            await p.waitForFunction(() => window.boardReady, null, { timeout: 12000 });
            await p.locator('main').screenshot({ path: local('compare.png') });
            await p.goto(origin + '/');
            await p.waitForFunction(() => window.boardReady);
            await p.getByRole('button', { name: 'C 深青' }).click();
            assert.equal(await p.locator('#try').getAttribute('href'), '/play.html?icons=C&save=on');
            await p.getByRole('button', { name: '横屏' }).click();
            assert.equal(await p.locator('#scene').getAttribute('src'), 'touch-C.png');
            for (const width of [390, 844, 1232]) {
                await p.setViewportSize({ width, height: 760 });
                assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            }
        }
        await p.close();
        assert.deepEqual(data.errors, []);
        console.log('verified hover', data.hover.length, 'and landscape');
        data.ok = true;
    } finally {
        fs.writeFileSync(local('checks.json'), JSON.stringify(data, null, 2));
        await b.close();
    }
}
run().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
