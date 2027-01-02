// Isolated localStorage, actual engine hit areas and full scene reloads.
const { chromium } = require('playwright');
const { launchOptions } = require('../playwright.config.json').browser;
const { servePreview } = require('../serve-preview.cjs');
const { once } = require('node:events');
const { PNG } = require('playwright-core/lib/utilsBundle');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const out = path.resolve(root, 'output/verification/title-screen-20270102');
const { FOUR_SUIT_SAVE_KEY: key } = require('../load-ts.cjs').createGameLoader()(
    path.join(root, 'assets/game/infrastructure/FourSuitSaves.ts')
);
fs.mkdirSync(out, { recursive: true });

async function verifyMotion(page, editor) {
    const samples = require('../../assets/config/catalogs/title-dust.json');
    const read = () =>
        page.evaluate(() => {
            const director = cc.director.getScene().getComponentInChildren('GameDirector');
            const desk = director.title.root.getChildByName('Desk');
            const layer = desk.getChildByName('DeskLight');
            const column = director.title.root.getChildByName('Column');
            const captions = column.getComponentsInChildren(cc.Label)
                .filter(label => label.enabledInHierarchy && label.string);
            const colors = layer.children.slice(0, 2).map((n) => n.getComponent(cc.Sprite).color.a);
            return {
                desk: [desk.position.x, desk.position.y],
                menu: [column.worldPosition.x, column.worldPosition.y],
                lights: colors,
                windowActive: !!desk.getComponent(cc.Sprite).customMaterial,
                menuInk: captions.length > 0 && captions.every(label =>
                    label.customMaterial?.effectAsset === director.interfaceTextEffect),
                dust: layer.children.filter((n) => n.name === 'Dust').length,
                surfaces: layer.children.filter((n) => n.name === 'Surface').length,
                active: layer.active,
                running: !!director.session,
            };
        });
    const capture = async () => PNG.sync.read(await page.screenshot());
    const diff = (a, b, x, y, w, h) => {
        let count = 0;
        for (let row = y; row < y + h; row++)
            for (let col = x; col < x + w; col++) {
                const n = (row * a.width + col) * 4;
                if ([0, 1, 2].some((k) => Math.abs(a.data[n + k] - b.data[n + k]) > 2)) count++;
            }
        return count;
    };
    await page.waitForFunction(
        () =>
            !!cc.director
                .getScene()
                .getComponentInChildren('GameDirector')
                ?.title?.root.getChildByName('Desk')
                ?.getComponent(cc.Sprite).customMaterial
    );
    const start = await read(),
        first = await capture();
    assert.equal(start.running, false);
    assert.ok(start.menuInk, 'Title labels use the game text material before the session starts');
    assert.equal(start.dust, samples.motes.length);
    assert.equal(start.surfaces, start.dust);
    await page.waitForTimeout(1700);
    // Two points on opposite sides of the pulse peak can have identical alpha.
    // Require real motion before checking the pixels as well.
    await page.waitForFunction(firstAlpha => {
        const desk = cc.director.getScene().getComponentInChildren('GameDirector').title.root.getChildByName('Desk');
        const alpha = desk.getChildByPath('DeskLight/Crystal').getComponent(cc.Sprite).color.a;
        return Math.abs(alpha - firstAlpha) >= 5;
    }, start.lights[0], {timeout: 8000});
    const second = await capture();
    const changes = {
        window: diff(first, second, 875, 20, 355, 234),
        crystal: diff(first, second, 1180, 540, 240, 200),
        wall: diff(first, second, 469, 202, 250, 133),
        sill: diff(first, second, 890, 322, 257, 113),
        menu: diff(first, second, 60, 204, 369, 380),
    };
    assert.ok(
        changes.window && changes.crystal && changes.wall && changes.sill,
        JSON.stringify(changes)
    );
    assert.equal(changes.menu, 0);
    // Freeze the camera, two ambient lights and dust, then isolate each shader channel.
    // An ordinary frame difference can also be caused by the existing moonlight.
    await page.evaluate(() => cc.director.pause());
    try {
        const sample = async (values) => {
            await page.evaluate((values) => {
                const desk = cc.director
                    .getScene()
                    .getComponentInChildren('GameDirector')
                    .title.root.getChildByName('Desk');
                desk.getComponent(cc.Sprite).customMaterial.setProperty(
                    'night',
                    new cc.Vec4(...values)
                );
            }, values);
            await page.waitForTimeout(110);
            return capture();
        };
        const reference = await sample([0, 0, 0, 0]);
        const dawn = await sample([0, 1, 0, 1]);
        const fog = await sample([32, 1, 0, 1]);
        const stars = await sample([32, 1, 2.3, 1]);
        changes.centralMist = diff(dawn, fog, 990, 164, 150, 58);
        changes.nearMist = diff(dawn, fog, 1101, 206, 68, 33);
        changes.twinkle = diff(fog, stars, 874, 6, 380, 80);
        assert.ok(
            changes.centralMist > 80 && changes.nearMist > 30 && changes.twinkle > 15,
            JSON.stringify(changes)
        );
        assert.equal(diff(dawn, fog, 850, 0, 455, 122), 0, 'fog must not affect sky or skyline');
        assert.equal(diff(fog, stars, 845, 111, 460, 177), 0, 'twinkling must stay in sky');
        assert.equal(diff(reference, stars, 873, 132, 25, 97), 0, 'left pine');
        assert.equal(diff(reference, stars, 1280, 143, 25, 143), 0, 'right jamb');
        assert.equal(diff(reference, stars, 940, 274, 300, 32), 0, 'window sill');
        let brighter = 0,
            dimmer = 0;
        for (let y = 6; y < 86; y++)
            for (let x = 874; x < 1254; x++) {
                const n = (y * stars.width + x) * 4;
                const delta = stars.data[n] - fog.data[n];
                if (delta > 12) brighter++;
                if (delta < -12) dimmer++;
            }
        assert.ok(brighter && dimmer, 'painted stars must not pulse together');
        console.log('✓ Independent stars and moving fog, fixed ridge, pine and window stone', {
            brighter,
            dimmer,
        });
    } finally {
        await page.evaluate(() => cc.director.resume());
    }
    await page.mouse.move(15, 15);
    await page.waitForTimeout(750);
    const left = await read();
    await page.mouse.move(1425, 795);
    await page.waitForTimeout(750);
    const right = await read();
    assert.ok(left.desk[0] > 0 && right.desk[0] < 0 && left.desk[1] < 0 && right.desk[1] > 0);
    assert.deepEqual(left.menu, right.menu);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(250);
    const reduced = await read();
    assert.equal(reduced.active, false);
    assert.equal(reduced.windowActive, false);
    assert.deepEqual(reduced.desk, [0, 0]);
    const still = await capture();
    await page.mouse.move(720, 405);
    await page.waitForTimeout(450);
    assert.equal(diff(still, await capture(), 0, 0, still.width, still.height), 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForTimeout(250);
    assert.ok((await read()).active);
    assert.ok((await read()).windowActive);
    fs.writeFileSync(
        path.join(out, editor ? 'editor-motion.json' : 'web-motion.json'),
        JSON.stringify({ changes, start, left, right, reduced }, null, 2)
    );
    console.log('✓ Title idle lighting, dust, parallax and live reduced-motion switch', changes);
}

async function run() {
    const editor = process.argv.includes('--editor');
    const server = editor
        ? null
        : servePreview({
              directory: process.env.THE_END_QA_WEB_DIR || path.resolve(root, 'build/web-desktop'),
              port: 0,
              label: 'Title',
          });
    if (server) await once(server, 'listening');
    const url = server
        ? 'http://127.0.0.1:' + server.address().port + '/?qa=1'
        : 'http://localhost:9527/?qa=1&scene=' + require('../../build-config.json').startScene;
    const browser = await chromium.launch({
        ...launchOptions,
        args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    });
    const p = await browser.newPage({ viewport: { width: 1440, height: 810 }, hasTouch: true });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
        if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text().slice(0, 450));
    });
    const stable = async () => p.waitForTimeout(300);
    const shot = async (name) => {
        await stable();
        await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 96 });
    };
    const title = async () => {
        await p.waitForFunction(
            () => {
                const cc = window.cc;
                const d = cc?.director?.getScene()?.getComponentInChildren('GameDirector');
                return !!d?.title && !d.title.leaving;
            },
            null,
            { timeout: 45000 }
        );
        await stable();
    };
    const state = () => p.evaluate(() => __emberUI.snapshot());
    const ready = async () => {
        await p.waitForFunction(
            () => window.__emberUI?.snapshot()?.ready && !__emberUI.snapshot().busy
        );
        await p.waitForTimeout(450);
    };
    const press = async (key) => {
        await p.keyboard.press(key);
        await p.waitForTimeout(160);
    };
    const click = async (id) => {
        const s = await state();
        const item = s.hits.find((h) => h.id === id && h.enabled);
        assert.ok(item, id + ' missing from ' + s.hits.map((h) => h.id).join(','));
        const box = await p.locator('canvas#GameCanvas').boundingBox();
        const k = Math.min(box.width / 1440, box.height / 900);
        await p.mouse.click(
            box.x + box.width / 2 + (item.x + item.width / 2 - 720) * k,
            box.y + box.height / 2 + (item.y + item.height / 2 - 450) * k
        );
        await stable();
    };
    const bytes = () => p.evaluate((key) => localStorage.getItem(key), key);
    const saveTitle = async () => {
        await click('settings');
        assert.equal((await state()).overlay, 'settings');
        await shot('settings');
        await click('save-title');
        await title();
    };
    try {
        await p.goto(url, { waitUntil: 'domcontentloaded' });
        await title();
        await verifyMotion(p, editor);
        assert.equal(await bytes(), null);
        await shot('first');
        await press('ArrowDown');
        await press('Enter');
        await shot('title-settings');
        await press('Enter');
        assert.equal(await p.evaluate(() => localStorage.getItem('the-end.audio.muted')), '1');
        await press('Escape');
        await press('ArrowUp');
        await press('Enter');
        await ready();
        assert.equal(JSON.parse(await bytes()).state.phase, 'shelter');
        await click('camp-gate');
        await click('camp-class-warrior');
        await click('camp-class-confirm');
        await click('entry-confirm');
        await ready();
        assert.equal((await state()).phase, 'map');
        const trip = JSON.parse(await bytes()).state;
        assert.equal(trip.profession, 'warrior');
        await saveTitle();
        assert.ok(await p.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            return d.title.root.getChildByPath('Column/Choice1/Option1').getComponent(cc.Label)
                .customMaterial?.effectAsset === d.interfaceTextEffect;
        }), 'The reloaded title owns a live scene text material');
        assert.equal(
            await p.evaluate(
                () =>
                    cc.director
                        .getScene()
                        .getComponentInChildren('GameDirector')
                        .title.root.getChildByName('Desk')
                        .children.filter((n) => n.name === 'DeskLight').length
            ),
            1
        );
        await p.mouse.move(1, 1);
        await shot('continue');
        await p.mouse.click(160, 365);
        await ready();
        assert.deepEqual(JSON.parse(await bytes()).state, trip);
        assert.equal((await state()).phase, 'map');
        console.log(
            '✓ Empty first launch, keyboard, settings, choose warrior, auto-save, return and continue'
        );
        await p.reload({ waitUntil: 'domcontentloaded' });
        await title();
        await p.mouse.click(160, 425);
        await shot('slots');
        await p.mouse.click(160, 365);
        await shot('replace');
        await press('Escape');
        await press('Enter');
        await ready();
        assert.equal((await state()).phase, 'shelter');
        assert.deepEqual(JSON.parse(await bytes()).state, trip);
        await saveTitle();
        await press('Enter');
        await shot('choose');
        await p.mouse.click(159, 365);
        await ready();
        assert.equal((await state()).phase, 'map');
        assert.equal((await state()).profession, 'warrior');
        console.log(
            '✓ Cancel overwrite, create second slot, reload first slot with correct profession and phase'
        );
        await p.setViewportSize({ width: 844, height: 390 });
        await p.reload({ waitUntil: 'domcontentloaded' });
        await title();
        await shot('compact');
        const box = await p.locator('canvas#GameCanvas').boundingBox();
        await p.touchscreen.tap(box.x + box.width * 0.12, box.y + box.height * 0.44);
        await stable();
        await p.touchscreen.tap(box.x + box.width * 0.12, box.y + box.height * 0.44);
        await ready();
        assert.equal((await state()).phase, 'map');
        console.log('✓ Landscape touch resume');
        assert.deepEqual(errors, []);
    } catch (e) {
        await shot('failure').catch(() => {});
        console.log('Errors', errors.slice(0, 5));
        throw e;
    } finally {
        await browser.close();
        server?.close();
    }
}
run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
