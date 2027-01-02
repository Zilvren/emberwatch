'use strict';
// Run against a built Web Desktop game with a fresh, isolated browser profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const root = path.resolve(__dirname, '../..');
const { RESOLUTION_ROWS, RESOLUTION_KEY } = require('../load-ts.cjs').createLoader()(
    path.join(root, 'assets/game/presentation/platform/DisplayResolution.ts')
);
const out = path.resolve(root, process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright', 'resolution-settings');
assert.ok(out.startsWith(path.join(root, 'output/playwright') + path.sep));
const report = { checks: [], errors: [] };
fs.mkdirSync(out, { recursive: true });

async function verify(page, url, highDensity = false) {
    page.on('pageerror', e => report.errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
    const ready = async () => {
        if (await page.evaluate(() => !window.__emberUI)) {
            await page.waitForFunction(() => window.__emberUI ||
                window.cc?.director?.getScene()?.getComponentInChildren('GameDirector')?.title,
                null, { timeout: 45000 });
            if (!await page.evaluate(() => !!window.__emberUI)) await page.keyboard.press('Enter');
        }
        await page.waitForFunction(() => {
            const s = globalThis.__emberUI?.snapshot();
            return s?.ready && !s.busy && !s.handMotion?.dealing &&
                !cc.director.getScene().getComponentInChildren('GameDirector').title;
        }, null, { timeout: 45000 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    };
    const ui = () => page.evaluate(() => __emberUI.snapshot());
    const state = () => page.evaluate(() => __survivalGame.exportState());
    const shot = async name => {
        await page.mouse.move(2, 2);
        await page.waitForTimeout(150);
        await page.screenshot({ path: path.join(out, name + '.png') });
    };
    const click = async (id, payload) => {
        const hit = (await ui()).hits.find(h => h.enabled && h.id === id && (!payload || h.payload === payload));
        assert.ok(hit, 'Missing button ' + id + ' ' + (payload || ''));
        const frame = await page.locator('#GameCanvas').boundingBox();
        const k = Math.min(frame.width / 1440, frame.height / 900);
        const x = frame.x + frame.width / 2 + (hit.x + hit.width / 2 - 720) * k;
        const y = frame.y + frame.height / 2 + (hit.y + hit.height / 2 - 450) * k;
        assert.ok(x > frame.x && x < frame.x + frame.width && y > frame.y && y < frame.y + frame.height);
        await page.mouse.click(x, y);
        await ready();
    };
    const check = async id => {
        const result = await page.evaluate(key => {
            const canvas = cc.game.canvas, rect = canvas.getBoundingClientRect();
            const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
            const render = cc.director.root.mainWindow;
            const picker = cc.director.getScene().getComponentInChildren('ResolutionPicker');
            const game = cc.director.getScene().getComponentInChildren('GameDirector');
            const title = picker.node.getChildByName('Title').getComponent(cc.Label);
            const footerGaps = ['audio', 'help', 'restart'].map(id => {
                const item = picker.node.getChildByName(id);
                const box = name => item.getChildByName(name).getComponent('cc.UITransform').getBoundingBoxToWorld();
                return box('ButtonSurface').yMin - box('Legend').yMax;
            });
            const choices = picker.node.getComponentsInChildren('ButtonAction').filter(b => b.actionId === 'resolution');
            const selected = choices.filter(b => b.node.getChildByPath('ButtonSurface/Selected').active);
            return {
                choices: choices.map(b => b.payload),
                textWidth: title.ttfSpriteFrame.texture.width,
                textMaterial: title.customMaterial?.effectAsset === game.interfaceTextEffect,
                phase: __emberUI.snapshot().phase, overlay: __emberUI.snapshot().overlay,
                window: [innerWidth, innerHeight], dpr: cc.screen.devicePixelRatio,
                screen: { width: cc.screen.windowSize.width, height: cc.screen.windowSize.height },
                maxTextureSize: cc.director.root.device.capabilities.maxTextureSize,
                display: [rect.x, rect.y, rect.width, rect.height],
                drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight], footerGaps,
                pixels: [canvas.width, canvas.height], render: [render.width, render.height],
                status: picker.current.string, selection: selected.map(b => b.payload), saved: localStorage.getItem(key),
            };
        }, RESOLUTION_KEY);
        report.checks.push(result);
        const [w, h] = result.window, [x, y, cw, ch] = result.display;
        // Check the actual GPU output against the requested pixels independently
        // of the runtime sizing helper, including on high-density displays.
        const pixels = id.split('x').map(Number);
        assert.deepEqual(result.choices, RESOLUTION_ROWS.flat());
        assert.ok(Math.max(...pixels) <= result.maxTextureSize, 'QA device cannot render this preset');
        assert.equal(result.overlay, 'settings');
        assert.ok(result.textMaterial, 'Settings title uses interface sampling after resizing');
        assert.ok(result.textWidth > 0 && result.textWidth <= 2048);
        assert.deepEqual(result.selection, [id]);
        assert.deepEqual(result.pixels, pixels);
        assert.deepEqual(result.render, pixels);
        assert.deepEqual(result.drawingBuffer, pixels);
        assert.ok(result.footerGaps.every(value => value > 0), 'Footer text overlaps an icon');
        assert.ok(result.status.includes(pixels.join(' × ')), result.status);
        assert.ok(Math.abs(2 * x + cw - w) < 1 && Math.abs(2 * y + ch - h) < 1 && x >= -0.1 && y >= -0.1);
        assert.ok(Math.abs(cw / ch - pixels[0] / pixels[1]) < 0.003);
        return result;
    };
    await page.goto(url + '/?qa=1');
    await ready();
    const camp = await state();
    await click('settings');
    await check('1920x1080');
    if (highDensity) {
        await click('resolution', '1280x800');
        await check('1280x800');
        await click('modal-close');
        await click('camp-gate');
        await click('camp-class-confirm');
        await click('entry-confirm');
        assert.equal((await ui()).phase, 'map');
        const map = await state();
        await click('settings');
        await check('1280x800');
        await click('resolution', '1920x1080');
        await check('1920x1080');
        await page.setViewportSize({ width: 1150, height: 688 });
        await ready();
        await check('1920x1080');
        await shot('map-hidpi');
        await click('resolution', '1280x800');
        await check('1280x800');
        await click('modal-close');
        assert.deepEqual(await state(), map);
        return;
    }
    await shot('default');
    const audio = async () => (await ui()).hits.find(h => h.id === 'audio').caption;
    const original = await audio();
    await click('audio');
    assert.notEqual(await audio(), original);
    await click('audio');
    assert.equal(await audio(), original);
    await page.setViewportSize({ width: 1024, height: 768 });
    await ready();
    await check('1920x1080');
    for (const id of RESOLUTION_ROWS.flat()) {
        await click('resolution', id);
        assert.equal((await check(id)).saved, id);
        if (id === '1920x1080') await shot('small-1080p');
    }
    await page.setViewportSize({ width: 1473, height: 832 });
    await ready();
    await check('2560x1600');
    await click('resolution', '1920x1080');
    await click('help');
    assert.equal((await ui()).overlay, 'help');
    await page.keyboard.press('Escape');
    await ready();
    await check('1920x1080');
    await click('restart');
    assert.equal((await ui()).overlay, 'restart');
    await click('modal-cancel');
    await check('1920x1080');
    await click('modal-close');
    assert.equal((await ui()).overlay, null);
    assert.deepEqual(await state(), camp);
    await page.reload();
    await ready();
    await click('settings');
    await check('1920x1080');
    await shot('restored');
    await page.goto(url + '/?seed=17&save=off&preview=encounter&enemy=s04&partner=s05');
    await ready();
    assert.equal((await ui()).phase, 'battle');
    const battle = await state();
    await click('settings');
    await check('1920x1080');
    await click('resolution', '1440x900');
    await check('1440x900');
    await shot('battle');
    await click('resolution', '1680x1050');
    assert.equal((await check('1680x1050')).saved, '1680x1050');
    await page.keyboard.press('Escape');
    await ready();
    assert.equal((await ui()).overlay, null);
    assert.deepEqual(await state(), battle);
    await page.goto(url + '/?qa=1');
    await ready();
    await click('settings');
    await check('1680x1050');
    for (const legacy of ['auto', 'invalid']) {
        await page.evaluate(([key, value]) => localStorage.setItem(key, value), [RESOLUTION_KEY, legacy]);
        await page.reload();
        await ready();
        await click('settings');
        assert.equal((await check('1920x1080')).saved, '1920x1080');
    }
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await ready();
    await check('1280x720');
    await page.setViewportSize({ width: 390, height: 844 });
    await ready();
    await check('1280x720');
    await shot('portrait');
    await click('resolution', '1600x900');
    await check('1600x900');
    await click('resolution', '1920x1080');
    await check('1920x1080');
    assert.deepEqual(report.errors, []);
}

async function main() {
    const server = servePreview({
        directory: process.env.THE_END_QA_WEB_DIR ?? path.join(root, 'build/web-desktop'),
        port: 0, label: 'Resolution QA',
    });
    await once(server, 'listening');
    let browser, page;
    try {
        const executablePath = [process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, chromium.executablePath(),
            require('../playwright.config.json').browser.launchOptions.executablePath,
            'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && fs.existsSync(p));
        browser = await chromium.launch({ headless: true, executablePath, args: ['--enable-unsafe-swiftshader'] });
        page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        const url = 'http://127.0.0.1:' + server.address().port;
        await verify(page, url);
        await page.close();
        page = await browser.newPage({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2 });
        await verify(page, url, true);
        assert.deepEqual(report.errors, []);
        console.log('Passed', report.checks.length, 'resolution checks');
    } catch (error) {
        report.errors.push(String(error));
        if (page) await page.screenshot({ path: path.join(out, 'failed.png') });
        console.error(report.checks.at(-1), report.errors);
        throw error;
    } finally {
        fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
        await browser?.close();
        server.close();
    }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
