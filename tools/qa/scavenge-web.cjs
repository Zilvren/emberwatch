'use strict';
// Exercise the exported player with real taps. Only the grade comparison fixture
// replaces a roll, in an isolated page with saves disabled.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { PNG } = require('playwright-core/lib/utilsBundle');
const { clusters } = require('../../assets/config/catalogs/meadow-blooms.json');
const { servePreview } = require('../serve-preview.cjs');
const { seed, discovery } = require('./plateau-opening.cjs');
const root = path.resolve(__dirname, '../..');
const out = path.join(root, 'output/playwright/scavenge/player');
fs.mkdirSync(out, { recursive: true });

async function checkMeadow(page, mobile, shot) {
    await page.waitForFunction(() => {
        const screen = cc.director.getScene().getComponentInChildren('GameDirector').scene.screens.rewards;
        const plate = screen.getChildByName('FlowerSlope').getChildByName('meadow');
        return !screen.getChildByName('Location').active && !plate.getComponent(cc.Sprite).enabled;
    });
    const read = () => page.evaluate(() => {
        const world = cc.director.getScene().getComponentInChildren('GameDirector')
            .scene.screens.rewards.getChildByName('FlowerSlope');
        const meadow = world.getChildByName('meadow');
        const wind = meadow.getChildByName('BattleBreeze');
        const branches = wind.children.filter(n => n.name.startsWith('Bloom'));
        const texture = meadow.getComponent(cc.Sprite).spriteFrame.texture;
        const canvas = document.querySelector('#GameCanvas');
        return {
            canvas: [canvas.width, canvas.height],
            texture: [texture.width, texture.height],
            positions: [meadow, world.getChildByName('flowers'), world.getChildByName('RestingPlace'), ...branches]
                .map(n => [n.worldPosition.x, n.worldPosition.y]),
            angles: branches.map(n => n.angle),
        };
    });
    const a = await read();
    assert.equal(a.angles.length, clusters.length);
    assert.deepEqual(a.texture, [2560, 1440]);
    if (!mobile) assert.deepEqual(a.canvas, a.texture);
    const first = await shot('field');
    await page.waitForTimeout(1100);
    const b = await read();
    assert.deepEqual(b.positions, a.positions);
    assert.ok(b.angles.filter((angle, i) => Math.abs(angle - a.angles[i]) > 0.5).length > clusters.length / 2);
    if (mobile) return;

    const before = PNG.sync.read(first), after = PNG.sync.read(await shot('breeze'));
    let changed = 0;
    // Large displacements of the painted flower bed would change most of the lower half.
    const half = before.data.length / 2;
    for (let i = half; i < before.data.length; i += 4)
        if (Math.abs(before.data[i + 1] - after.data[i + 1]) > 8) changed++;
    const fraction = changed / (half / 4);
    const flowers = [[1177, 1320], [706, 855], [1049, 1127]].map(([cx, cy]) => {
        let pixels = 0;
        for (let y = cy - 20; y < cy + 20; ++y)
            for (let x = cx - 20; x < cx + 20; ++x) {
                const k = (y * before.width + x) * 4;
                if (Math.abs(before.data[k] - after.data[k]) > 8) pixels++;
            }
        return pixels;
    });
    console.log('Meadow', a.texture, 'canvas', a.canvas, 'changed foreground fraction', fraction, 'flowers', flowers);
    assert.ok(flowers.filter(count => count > 50).length >= 2);
    assert.ok(fraction > 0.025 && fraction < 0.3);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => {
        const meadow = cc.director.getScene().getComponentInChildren('GameDirector')
            .scene.screens.rewards.getChildByName('FlowerSlope').getChildByName('meadow');
        return meadow.getComponent(cc.Sprite).enabled && !meadow.getChildByName('BattleBreeze');
    });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
}

async function run(browser, origin, mobile) {
    const name = mobile ? 'touch' : 'desktop';
    const page = await browser.newPage({
        viewport: mobile ? { width: 390, height: 844 } : { width: 2560, height: 1440 },
        hasTouch: mobile,
    });
    if (!mobile) await page.addInitScript(() => localStorage.setItem('the-end.display.resolution', '2560x1440'));
    const errors = [];
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => {
        if (m.type() === 'error' || /Reward clip unavailable|Reward light using atlas|Reward background kept sharp/.test(m.text()))
            errors.push(m.text().slice(0, 560));
    });
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    const shot = async key => {
        const frame = await page.screenshot({ path: path.join(out, `${name}-${key}.png`) });
        console.log(name, key);
        return frame;
    };
    const state = () => page.evaluate(() => __survivalGame.exportState());
    const wait = id => page.waitForFunction(id => {
        const ui = globalThis.__emberUI?.snapshot();
        return ui?.ready && !ui.busy && ui.hits.some(h => h.enabled && h.id === id);
    }, id, { timeout: 45000 });
    const click = async (id, repeat = false) => {
        await wait(id);
        const h = await page.evaluate(id => __emberUI.snapshot().hits.find(h => h.enabled && h.id === id), id);
        const box = await page.locator('#GameCanvas').boundingBox();
        const k = Math.min(box.width / 1440, box.height / 900);
        const x = box.x + box.width / 2 + (h.x + h.width / 2 - 720) * k;
        const y = box.y + box.height / 2 + (h.y + h.height / 2 - 450) * k;
        assert.ok(x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height, `${id} off-screen ${x},${y}`);
        if (mobile) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y, { clickCount: repeat ? 2 : 1 });
    };
    try {
        await page.goto(`${origin}/?preview=map&seed=${seed}&save=off`);
        await wait('enter-' + discovery);
        await page.waitForTimeout(850);
        const start = await state();
        await click('enter-' + discovery);
        await wait('victory-pack');
        const found = await state();
        assert.equal(found.supplies, start.supplies);
        assert.equal(found.rewards.cards.length, 3);
        assert.equal(found.rewards.nextCards, undefined);
        await page.waitForTimeout(1350);
        await shot('arrival');
        await checkMeadow(page, mobile, shot);
        await click('victory-pack');
        await page.waitForTimeout(450);
        await shot('opening');
        await wait('victory-supply');
        await page.waitForFunction(() => !cc.director.getScene().getComponentInChildren('GameDirector').ui.rewardOpening);
        await shot('board');
        await click('victory-supply', !mobile);
        await wait('reward-select-0');
        await page.waitForTimeout(550);
        assert.deepEqual((await state()).rewards, { ...found.rewards, packOpened: true });
        await shot('roll');
        await click('rewards-done');
        await wait('victory-supply');
        assert.deepEqual((await state()).rewards, { ...found.rewards, packOpened: true });
        assert.equal((await state()).cards.length, start.cards.length);
        if (!mobile) {
            await page.evaluate(() => {
                const g = __survivalGame;
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                d.renderer.releaseRewards();
                g.rewards.cards = ['rare', 'scarce', 'red'].map(grade =>
                    g.content.supplyPool.find(id => g.content.cards[id].rarity === grade));
                g.rewards.supplyFoils = [false, false, true];
                d.refresh();
            });
        }
        await click('victory-supply');
        await wait('reward-select-2');
        if (!mobile) {
            await page.waitForFunction(() => {
                const screen = cc.director.getScene().getComponentInChildren('GameDirector').scene.screens.rewards;
                const lights = screen.getComponentsInChildren(cc.Sprite)
                    .filter(s => s.node.name === 'QualityLight' && s.node.activeInHierarchy && s.spriteFrame);
                return lights.length === 3 && screen.getComponentsInChildren(cc.Sprite)
                    .filter(s => s.node.name === 'QualityDetail' && s.node.activeInHierarchy && s.spriteFrame).length === 3;
            });
            await page.mouse.move(5, 5);
            await page.waitForTimeout(730);
            const pose = () => page.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                const { sheets, slots } = d.renderer.rewards.victory;
                return slots.map(({ light }) => {
                    const frame = light.detail.spriteFrame;
                    const { index } = sheets.details.get(light.grade).motion;
                    return { index, angle: light.pivot.eulerAngles.y, size: [frame.texture.width, frame.texture.height],
                        mirrored: light.reflection.spriteFrame === frame, atlas: sheets.bases.has(light.grade) };
                });
            });
            const before = await pose();
            assert.deepEqual(before.map(p => p.size), [[288,404], [816,912], [816,912]]);
            assert.deepEqual(before.map(p => p.mirrored), [true,false,false]);
            assert.ok(before.every(p => !p.atlas));
            await shot('rarity');
            await page.waitForTimeout(820);
            const after = await pose();
            for (let i = 0; i < 3; i++) {
                assert.notEqual(before[i].index, after[i].index);
                assert.equal(before[i].angle === after[i].angle, i !== 2);
            }
            await shot('rarity-later');
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await page.waitForFunction(() => __emberUI.snapshot().reducedMotion);
            await page.waitForTimeout(220);
            assert.ok((await pose()).every(p => p.index === 0 && p.angle === 0));
            await page.emulateMedia({ reducedMotion: 'no-preference' });
            await page.waitForFunction(() => !__emberUI.snapshot().reducedMotion);
            const sharing = await page.evaluate(() => {
                const g = __survivalGame, d = cc.director.getScene().getComponentInChildren('GameDirector');
                const { cards, supplyFoils } = g.rewards;
                const white = g.content.supplyPool.find(id => (g.content.cards[id].rarity ?? 'common') === 'common');
                g.rewards.cards = [cards[1], cards[1], white];
                g.rewards.supplyFoils = [false, false, false];
                d.refresh();
                const [a, b, c] = d.renderer.rewards.victory.slots.map(slot => slot.light);
                const result = [!!a.detail.spriteFrame && a.detail.spriteFrame === b.detail.spriteFrame,
                    !c.layers.active && !c.detail.spriteFrame && !c.light.spriteFrame];
                g.rewards.cards = cards;
                g.rewards.supplyFoils = supplyFoils;
                d.refresh();
                return result;
            });
            assert.deepEqual(sharing, [true, true]);
            await click('supply-bag');
            await click('modal-close');
            await wait('reward-select-2');
        }
        const offer = await state();
        await page.waitForTimeout(360);
        await click('reward-select-2');
        await wait('victory-continue');
        const empty = await state();
        assert.equal(empty.phase, 'rewards');
        assert.equal(empty.cards.length, start.cards.length + 1);
        assert.equal(empty.cards.at(-1).kind, offer.rewards.cards[2]);
        assert.equal(!!empty.cards.at(-1).foil, !!offer.rewards.supplyFoils?.[2]);
        assert.deepEqual(empty.rewards.cards, []);
        assert.equal(await page.evaluate(() => cc.director.getScene().getComponentInChildren('GameDirector')
            .scene.screens.rewards.getComponentsInChildren(cc.Sprite)
            .filter(s => s.node.name === 'QualityDetail' && s.spriteFrame).length), 0);
        await shot('claimed');
        await click('victory-continue');
        await page.waitForFunction(() => __survivalGame.phase === 'map');
        assert.equal((await state()).supplies, start.supplies);
        assert.deepEqual(errors, []);
    } catch (e) {
        console.error(errors.slice(0, 4), await page.evaluate(() => globalThis.__emberUI?.snapshot().hits
            .filter(h => h.enabled).map(h => h.id)));
        await shot('failure');
        throw e;
    } finally {
        await page.close();
    }
}

async function main() {
    const server = servePreview({ directory: path.join(root, 'build/web-desktop'), port: 0, label: 'Scavenge' });
    await once(server, 'listening');
    let browser;
    try {
        browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--mute-audio'] });
        for (const mobile of [false, true]) await run(browser, 'http://127.0.0.1:' + server.address().port, mobile);
    } finally {
        await browser?.close();
        server.close();
    }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
