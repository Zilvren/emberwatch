// Temporary player, real controls. Compare all four skins without advancing the turn between shots.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path = require('node:path'),
    fs = require('node:fs'),
    assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const serve = require('./serve.cjs');
const target = path.resolve(__dirname, 'frames'),
    keys = ['00', 'A', 'B', 'C', 'C1', 'C2', 'C3'];
const sizes = { desk: [1440, 900], wide: [1920, 1080], phone: [844, 390] };
async function capture(browser, url, device, mode) {
    const [width, height] = sizes[device],
        phone = device === 'phone';
    const p = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: 2,
        isMobile: phone,
        hasTouch: phone,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
    });
    p.setDefaultTimeout(50000);
    const report = { device, mode, frames: [], effects: [], errors: [] };
    const file = (name) => path.join(target, device + '-' + mode + '-' + name + '.png');
    const read = () => p.evaluate(() => window.vitalsStudy.inspect());
    const state = () => p.evaluate(() => JSON.stringify(__survivalGame.exportState()));
    const shot = async (name, clip) =>
        p.screenshot({ path: file(name), scale: clip ? 'device' : 'css', clip });
    p.on('pageerror', (e) => report.errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) report.errors.push(r.status() + ' ' + r.url());
    });
    p.on('console', (m) => {
        if (m.type() === 'error') report.errors.push(m.text().slice(0, 180));
    });
    async function ready() {
        await p.waitForFunction(() => {
            if (window.vitalsFailure) return true;
            const s = window.__emberUI?.snapshot();
            return (
                window.vitalsStudy &&
                s.ready &&
                s.phase === 'battle' &&
                !s.busy &&
                !s.handMotion?.dealing
            );
        });
        assert.equal(await p.evaluate(() => window.vitalsFailure), undefined);
        await p.waitForTimeout(450);
    }
    async function point([x, y]) {
        const rect = await p.locator('#GameCanvas').boundingBox();
        const scale = Math.min(rect.width / 1440, rect.height / 900);
        return [
            rect.x + rect.width / 2 + (x - 720) * scale,
            rect.y + rect.height / 2 + (y - 450) * scale,
        ];
    }
    const touch = phone ? await p.context().newCDPSession(p) : null;
    const click = async (xy) => (phone ? p.touchscreen.tap(...xy) : p.mouse.click(...xy));
    async function compare() {
        const same = await state();
        await p.evaluate(() => cc.game.pause());
        for (const k of [...keys, '00']) {
            const frame = await p.evaluate((key) => {
                vitalsStudy.select(key);
                cc.director.tick(0);
                return vitalsStudy.inspect();
            }, k);
            assert.equal(frame.selection, k);
            assert.equal(frame.hint, null);
            assert.equal(await state(), same);
            const restored = report.frames.length === keys.length;
            for (const [i, m] of frame.meters.entries()) {
                const actual = frame.effects[i];
                assert.equal(m.active, k !== '00');
                if (k === '00') {
                    assert(m.original.every((v) => v === 255));
                    continue;
                }
                assert(m.original.every((v) => v === 0));
                assert(Math.abs(m.range - actual.hp / actual.max) < 0.000001);
                assert.equal(m.count.replace(/\s/g, ''), actual.hp + '/' + actual.max);
                assert.equal(m.guard?.value ?? 0, actual.defense);
                assert.deepEqual(
                    m.effects.map(({ id, value }) => ({ id, value })),
                    actual.effects
                );
                const xy = await point(m.anchor);
                assert(xy[0] > 56 && xy[0] < width - 48 && xy[1] > 18 && xy[1] < height - 38);
            }
            if (restored) break;
            report.frames.push(frame);
            await shot(k);
            if (device === 'desk' && mode === 'wounded') {
                for (const [suffix, x, y, w, h] of [
                    ['player', 13, 115, 256, 118],
                    ['crow', 809, 525, 264, 117],
                    ['lizard', 1123, 465, 264, 117],
                ]) {
                    await shot(k + '-' + suffix, { x, y, width: w, height: h });
                }
            }
        }
        await p.evaluate(() => {
            vitalsStudy.select('C2');
            cc.game.resume();
        });
        await p.waitForTimeout(140);
        assert.equal(await state(), same);
    }
    async function examine() {
        const before = await state();
        for (const [row, index] of [
            [0, 0],
            [1, 0],
            [1, 1],
            [2, 0],
        ]) {
            const effect = (await read()).meters[row].effects[index];
            const [x, y] = await point(effect.point);
            if (phone)
                await touch.send('Input.dispatchTouchEvent', {
                    type: 'touchStart',
                    touchPoints: [{ x, y }],
                });
            else await p.mouse.move(x, y);
            await p.waitForTimeout(180);
            const hint = (await read()).hint;
            assert.ok(hint?.includes(String(effect.value)), effect.id + ' failed to open ' + hint);
            report.effects.push({ id: effect.id, hint });
            if (row === 1 && index === 1) await shot('hint');
            if (phone)
                await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            else await p.mouse.move(3, 4);
            await p.waitForTimeout(100);
            assert.equal((await read()).hint, null);
            assert.equal(before, await state());
        }
    }
    async function spend() {
        const card = () =>
            p.evaluate(() => {
                const c = __survivalGame.battle.hand.find((c) => c.kind === 'suit_b2');
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                const label = d.hand.getCard(c.id).titleLabel.node.worldPosition;
                return [label.x, 900 - label.y - 18];
            });
        const prior = (await read()).effects[0].defense;
        if (!phone) {
            await p.mouse.move(...(await point(await card())));
            await p.waitForTimeout(420);
        }
        await click(await point(await card()));
        if (!phone) await p.mouse.move(3, 4);
        await p.waitForTimeout(460);
        if (phone && (await read()).effects[0].defense === prior)
            await click(await point(await card()));
        await p.waitForFunction((n) => __survivalGame.battle.block > n, prior);
        await ready();
        const start = await read();
        assert.equal(start.meters[0].guard.value, start.effects[0].defense);
        await shot('block');
        const center = await p.evaluate(() => {
            const action = __emberUI.snapshot().hits.find((h) => h.enabled && h.id === 'end-turn');
            return [action.x + action.width / 2, action.y + action.height / 2];
        });
        const turn = await p.evaluate(() => __survivalGame.battle.turn);
        await click(await point(center));
        if (!phone) await p.mouse.move(3, 4);
        await p.waitForFunction((t) => __survivalGame.battle.turn === t + 1, turn);
        await ready();
        const next = await read();
        await shot('next');
        assert.equal(next.meters[0].guard, null);
        assert.equal(next.meters[1].guard, null);
        assert.deepEqual(next.meters[0].effects, []);
        assert.deepEqual(next.meters[2].effects, []);
        assert.deepEqual(
            next.meters[1].effects.map((e) => [e.id, e.value]),
            [['vulnerable', 1]]
        );
        report.played = {
            from: prior,
            afterBlock: start.effects[0].defense,
            following: next.effects,
        };
    }
    try {
        await p.goto(url + '?capture=1&case=' + mode + '&v=00');
        await ready();
        assert.equal(new URL(p.url()).searchParams.get('save'), 'off');
        await compare();
        if (mode === 'wounded' && device !== 'wide') {
            await examine();
            await spend();
        }
        if (mode === 'boss') assert.equal((await read()).meters[0].warning, true);
        assert.deepEqual(report.errors, []);
        console.log(
            device,
            mode,
            report.frames.map((f) => f.selection),
            report.effects.length,
            report.played?.afterBlock
        );
        return report;
    } catch (e) {
        await shot('failure');
        console.error(device, mode, report.errors);
        throw e;
    } finally {
        await p.close();
    }
}
async function main() {
    fs.mkdirSync(target, { recursive: true });
    const { server, url } = await serve(),
        browser = await chromium.launch({ channel: 'chrome' });
    const all = [];
    try {
        const cases = process.argv.slice(2);
        for (const id of cases.length
            ? cases
            : [
                  'desk-wounded',
                  'phone-wounded',
                  'desk-opening',
                  'desk-boss',
                  'wide-wounded',
                  'phone-boss',
              ]) {
            const [device, mode] = id.split('-');
            all.push(await capture(browser, url, device, mode));
            fs.writeFileSync(
                path.resolve(__dirname, cases.length ? 'sample.json' : 'checks.json'),
                JSON.stringify(all, null, 2)
            );
        }
    } finally {
        await browser.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
