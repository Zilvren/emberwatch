'use strict';
// Exercise the exported player with real taps. Only the grade comparison fixture
// replaces a roll, in an isolated page with saves disabled.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const { seed, discovery } = require('./plateau-opening.cjs');
const root = path.resolve(__dirname, '../..');
const out = path.join(root, 'output/playwright/scavenge/player');
fs.mkdirSync(out, { recursive: true });

async function run(browser, origin, mobile) {
    const name = mobile ? 'touch' : 'desktop';
    const page = await browser.newPage({
        viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        hasTouch: mobile,
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => {
        if (m.type() === 'error' || /Reward clip unavailable|Reward background kept sharp/.test(m.text()))
            errors.push(m.text().slice(0, 560));
    });
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    const shot = async key => {
        await page.screenshot({ path: path.join(out, `${name}-${key}.png`) });
        console.log(name, key);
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
        assert.ok(x > 0 && x < box.width && y > 0 && y < box.height, `${id} off-screen ${x},${y}`);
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
        await page.waitForTimeout(1900);
        await shot('field');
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
                return lights.length === 3;
            });
            await page.mouse.move(5, 5);
            await page.waitForTimeout(730);
            const pose = () => page.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                return d.scene.screens.rewards.getComponent('RewardSelection').cardHolders.map(holder => {
                    const pivot = holder.getComponentInChildren('SelectableCard').card.visualRoot.parent;
                    const frame = pivot.getChildByName('QualityLight').getComponent(cc.Sprite).spriteFrame;
                    return [pivot.eulerAngles.y, frame.rect.x, frame.rect.y];
                });
            });
            const before = await pose();
            await shot('rarity');
            await page.waitForTimeout(820);
            const after = await pose();
            for (let i = 0; i < 3; i++) {
                assert.notDeepEqual(before[i].slice(1), after[i].slice(1));
                assert.equal(before[i][0] === after[i][0], i !== 2);
            }
            await shot('rarity-later');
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
