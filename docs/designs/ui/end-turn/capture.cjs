if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const preview = require('./preview.cjs');
const native = process.argv.includes('--native');
const hybrid = !native && process.argv.includes('--edge');
const output = native
    ? path.join(__dirname, 'arc')
    : hybrid
      ? path.join(__dirname, 'hybrid')
      : __dirname;
const dir = path.join(output, 'frames');
const keys = native
    ? ['02']
    : hybrid
      ? ['00', '01', '03', 'A', 'B', 'C']
      : ['00', '01', '02', '03'];
const file = (id) => path.join(dir, id + '.png');
async function capture(browser, url, mobile) {
    const tag = mobile ? 'phone' : 'desktop';
    const view = mobile ? { width: 844, height: 390 } : { width: 1440, height: 900 };
    const page = await browser.newPage({
        viewport: view,
        deviceScaleFactor: 2,
        isMobile: mobile,
        hasTouch: mobile,
        userAgent: mobile ? devices['Pixel 5'].userAgent : undefined,
    });
    page.setDefaultTimeout(36000);
    const errors = [],
        shots = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url() + ' ' + r.status());
    });
    page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 160));
    });
    async function ready() {
        await page.waitForFunction((isGame) => {
            const s = window.__emberUI?.snapshot();
            return (
                window.endArtError ||
                ((isGame || window.turnStudy) &&
                    s?.ready &&
                    s.phase === 'battle' &&
                    !s.busy &&
                    !s.handMotion?.dealing &&
                    !cc.director.getScene().getComponentInChildren('GameDirector').toastRoot
                        ?.active)
            );
        }, native);
        assert.equal(await page.evaluate(() => window.endArtError), undefined);
    }
    const read = () =>
        page.evaluate((isGame) => {
            if (!isGame) return window.turnStudy.inspect();
            if (window.turnStudy) throw Error('Native captures cannot use study artwork');
            const ctrl = cc.director
                .getScene()
                .getComponentInChildren('GameDirector')
                .scene.screens.battle.getComponent('BattleControls');
            const t = ctrl.endTurn;
            const h = __emberUI.snapshot().hits.find((x) => x.id === 'end-turn');
            const target = t.node.getComponent('cc.UITransform');
            const f = t.paintedSurface.spriteFrame;
            return {
                key: '02',
                title: t.caption.string,
                ...t.inspect(),
                hit: h ? [h.x, h.y, h.width, h.height] : null,
                anchor: [
                    t.node.worldPosition.x,
                    t.node.worldPosition.y,
                    target.width * t.node.worldScale.x,
                    target.height * t.node.worldScale.y,
                ],
                texture: f.name,
                frame: [f.rect.x, f.rect.y, f.rect.width, f.rect.height],
                gleam: ctrl.endTurnGleam.node.active,
                turn: __survivalGame.exportState().battle.turn,
            };
        }, native);
    try {
        await page.goto(
            native
                ? url + '?seed=17&save=off&preview=encounter&enemy=s04&partner=s05'
                : url + (hybrid ? 'edge.html' : '') + '?capture=1&variant=00'
        );
        await ready();
        await page.waitForTimeout(430);
        const first = await read();
        const [x, y, width, height] = first.hit;
        const rect = await page.locator('#GameCanvas').boundingBox();
        const scale = Math.min(rect.width / 1440, rect.height / 900);
        const pt = [
            rect.x + rect.width / 2 + (x + width / 2 - 720) * scale,
            rect.y + rect.height / 2 + (y + height / 2 - 450) * scale,
        ];
        const clip = {
            x: Math.floor(view.width - (mobile ? 118 : 208)),
            y: Math.round(pt[1] - (mobile ? 31 : 55)),
            width: mobile ? 118 : 208,
            height: mobile ? 62 : 110,
        };
        console.log(tag, 'native', first, 'pt', pt);
        async function shot(key, state, full = false) {
            const info = await read();
            assert.equal(info.key, key);
            assert.equal(info.title, '结束回合');
            assert.equal(info.state, state);
            assert.deepEqual(info.anchor, first.anchor);
            if (native) {
                assert.equal(info.gleam, state === 'hover' || state === 'focus');
                const hud = require('../../../../assets/config/presentation/battle-hud.json');
                assert.deepEqual(
                    info.frame,
                    hud.frames.turn.map((n) => n * hud.density)
                );
            }
            if (state === 'normal') assert.deepEqual(info.hit, first.hit);
            if (full) await page.screenshot({ path: file(tag + '-' + key), scale: 'css' });
            await page.screenshot({ path: file(tag + '-' + key + '-' + state), clip });
            shots.push(info);
        }
        const old = await page.evaluate(() => {
            cc.game.pause();
            return JSON.stringify(__survivalGame.exportState());
        });
        for (const key of keys) {
            await page.evaluate((k) => {
                if (window.turnStudy) turnStudy.select(k);
                cc.director.tick(0);
            }, key);
            await shot(key, 'normal', true);
        }
        await page.evaluate(() => cc.game.resume());
        if (!mobile) {
            await page.mouse.move(2, 2);
            await page.waitForTimeout(100);
            for (const key of keys) {
                if (!native) await page.evaluate((k) => turnStudy.select(k), key);
                await page.mouse.move(...pt);
                await page.waitForTimeout(180);
                await shot(key, 'hover');
                await page.mouse.down();
                await page.waitForTimeout(160);
                await shot(key, 'pressed');
                await page.mouse.move(2, 4, { steps: 3 });
                await page.mouse.up();
                await page.waitForTimeout(190);
                await page.evaluate(() =>
                    cc.director
                        .getScene()
                        .getComponentInChildren('GameDirector')
                        .scene.screens.battle.getComponent('BattleControls')
                        .endTurn.setKeyboardFocus(true)
                );
                await shot(key, 'focus');
                await page.evaluate(() => {
                    const t = cc.director
                        .getScene()
                        .getComponentInChildren('GameDirector')
                        .scene.screens.battle.getComponent('BattleControls').endTurn;
                    t.setKeyboardFocus(false);
                    t.previewState = 'disabled';
                    t.refreshInteractable();
                });
                await shot(key, 'disabled');
                await page.evaluate(() => {
                    const t = cc.director
                        .getScene()
                        .getComponentInChildren('GameDirector')
                        .scene.screens.battle.getComponent('BattleControls').endTurn;
                    t.previewState = '';
                    t.refreshInteractable();
                });
                console.log('checked', key);
            }
        }
        assert.ok(
            await page.evaluate((s) => s === JSON.stringify(__survivalGame.exportState()), old),
            'Review changed the game'
        );
        if (!native) await page.evaluate((key) => turnStudy.select(key), hybrid ? 'B' : '01');
        if (mobile) await page.touchscreen.tap(...pt);
        else await page.mouse.click(...pt);
        await page.waitForFunction(() => __survivalGame.exportState().battle?.turn === 2);
        await ready();
        const next = await read();
        assert.equal(next.turn, 2);
        assert.equal(next.title, first.title);
        assert.deepEqual(errors, []);
        return { tag, view, pt, shots, next, errors };
    } catch (e) {
        console.error(tag, errors.slice(0, 3), await read().catch(() => null));
        await page.screenshot({ path: file(tag + '-error'), scale: 'css' });
        throw e;
    } finally {
        await page.close();
    }
}
async function main() {
    fs.mkdirSync(dir, { recursive: true });
    const { server, url } = await preview(0, native);
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const desktop = await capture(browser, url, false);
        const phone = await capture(browser, url, true);
        fs.writeFileSync(
            path.join(output, 'checks.json'),
            JSON.stringify({ desktop, phone }, null, 2)
        );
    } finally {
        await browser.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
