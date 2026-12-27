// Native actions only. A branch of the same state supplies the prediction, no player save.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const preview = require('./serve.cjs');
const out = path.join(__dirname, 'frames');
async function observe(browser, base, mode, phone) {
    const device = phone ? 'phone' : 'desktop';
    const p = await browser.newPage({
        viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        deviceScaleFactor: 2,
        isMobile: phone,
        hasTouch: phone,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
    });
    p.setDefaultTimeout(42000);
    const errors = [],
        records = [];
    const file = (label) => path.join(out, device + '-' + mode + '-' + label + '.png');
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 200));
    });
    async function ready() {
        await p.waitForFunction(() => {
            const s = window.__emberUI?.snapshot();
            return (
                window.__survivalGame?.battle &&
                s?.ready &&
                s.phase === 'battle' &&
                !s.busy &&
                !s.handMotion?.dealing &&
                !cc.director.getScene().getComponentInChildren('GameDirector').toastRoot?.active
            );
        });

        await p.waitForTimeout(460);
    }
    async function point([x, y]) {
        const r = await p.locator('#GameCanvas').boundingBox();
        const s = Math.min(r.width / 1440, r.height / 900);
        return [r.x + r.width / 2 + (x - 720) * s, r.y + r.height / 2 + (y - 450) * s];
    }
    const tap = async (xy) => (phone ? p.touchscreen.tap(...xy) : p.mouse.click(...xy));
    const info = () => p.evaluate(() => reviewProjection(__survivalGame));
    const end = async () => {
        const before = await info();
        const dest = await p.evaluate(() => {
            const h = __emberUI.snapshot().hits.find((h) => h.id === 'end-turn' && h.enabled);
            return [h.x + h.width / 2, h.y + h.height / 2];
        });
        await tap(await point(dest));
        if (!phone) await p.mouse.move(5, 5);
        await p.waitForFunction((t) => __survivalGame.battle?.turn === t + 1, before.turn);
        await ready();
        const actual = await p.evaluate(() => __survivalGame.health);
        assert.equal(actual, before.after);
        records.push({ turn: before.turn, block: before.block, expectedHP: before.after, actual });
    };
    async function defend() {
        const card = () =>
            p.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                const c = __survivalGame.battle.hand.find((c) => c.kind === 'suit_b2');
                const label = d.hand.getCard(c.id).titleLabel.node.worldPosition;
                return [label.x, 900 - label.y - 18];
            });
        const before = await p.evaluate(() => __survivalGame.battle.hand.length);
        if (!phone) {
            await p.mouse.move(...(await point(await card())));
            await p.waitForTimeout(420);
        }
        await tap(await point(await card()));
        if (!phone) await p.mouse.move(5, 5);
        await p.waitForTimeout(520);
        if (phone && (await p.evaluate((n) => __survivalGame.battle.hand.length === n, before)))
            await tap(await point(await card()));
        await p.waitForFunction((n) => __survivalGame.battle.hand.length < n, before);
        await ready();
        await p.waitForTimeout(240);
    }
    const touch = phone && (await p.context().newCDPSession(p));
    const inspect = () =>
        p.evaluate(() => {
            const screen = cc.director.getScene().getComponentInChildren('GameDirector').scene
                .screens.battle;
            return screen
                .getComponentsInChildren('EnemyIntent')
                .filter((i) => i.node.activeInHierarchy)
                .map((i) => {
                    const target = screen.getChildByName(
                        i.node.name === 'EnemyIntent' ? 'enemy-target' : 'enemy-target-1'
                    );
                    const pos = (node) => [node.worldPosition.x, 900 - node.worldPosition.y];
                    const tip = i.hint;
                    const { x, y, width, height } = tip
                        .getComponent('cc.UITransform')
                        .getBoundingBoxToWorld();
                    const read = (name) =>
                        tip.getChildByName(name)?.getComponent('cc.Label').string;
                    return {
                        badge: i.amount.getComponent('cc.Label').string,
                        badgePoint: pos(i.node),
                        targetPoint: pos(target),
                        visible: tip.activeInHierarchy,
                        title: read('AttackTitle'),
                        action: read('AttackDescription'),
                        outcome: read('AttackOutcome'),
                        ability: read('AbilityName'),
                        status: read('AbilityStatus'),
                        description: i.description.getComponent('cc.Label').string,
                        bounds: [x, 900 - y - height, width, height],
                    };
                });
        });
    async function show(xy) {
        const [x, y] = await point(xy);
        if (phone)
            await touch.send('Input.dispatchTouchEvent', {
                type: 'touchStart',
                touchPoints: [{ x, y }],
            });
        else await p.mouse.move(x, y);
        await p.waitForTimeout(190);
    }
    async function hide() {
        if (phone)
            await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        else await p.mouse.move(4, 4);
        await p.waitForTimeout(170);
        assert(
            (await inspect()).every((i) => !i.visible),
            'hint remained open'
        );
    }
    const snapshot = () => p.evaluate(() => JSON.stringify(__survivalGame.exportState()));
    const shot = async (name) => p.screenshot({ path: file(name), scale: 'css' });
    async function group(phase) {
        const prior = await snapshot(),
            model = await info();
        const idle = await inspect();
        assert(
            idle.every((i) => !i.visible),
            'unexpected passive tooltip'
        );
        assert.equal(idle.length, mode === 'pair' ? 2 : 1);
        await shot(phase + '-idle');
        for (const [slot, actor] of idle.entries()) {
            const attack = model.enemies[slot];
            const expected =
                attack.hits.length === 1 && attack.hits[0].count > 1
                    ? [attack.hits[0].damage, attack.hits[0].count].join('×')
                    : String(attack.total);
            assert.equal(actor.badge, expected);
            if (mode === 'pair') assert.match(actor.title, slot === 0 ? /偷灰鸦/ : /埋砂蜥/);
            if (attack.hpLoss < attack.total) {
                assert.ok(
                    attack.hpLoss
                        ? actor.outcome.includes(String(attack.hpLoss))
                        : actor.outcome.includes('不扣血')
                );
            }
            assert.ok(actor.ability && actor.action && actor.description);
            assert.doesNotMatch(actor.action + actor.badge, /\d\s*[＋+]\s*\d/);
            if (mode === 'scout') {
                assert.equal(actor.ability, '试胆');
                assert.equal(actor.status, phase === 'open' ? '将触发' : '已阻止');
                assert.equal(actor.badge, phase === 'open' ? '4' : '3');
            }
            if (mode === 'repeat') assert.equal(actor.badge, '3×2');
            for (const location of ['badgePoint', 'targetPoint']) {
                await show(actor[location]);
                const shown = await inspect();
                assert.deepEqual(
                    shown.map((i) => i.visible),
                    idle.map((_, i) => i === slot),
                    device + ' ' + mode + ' ' + phase + ' ' + location
                );
                if (location === 'targetPoint') {
                    const suffix = phase + '-inspect' + (slot ? '-' + slot : '');
                    await shot(suffix);
                    const [x, y, w, h] = shown[slot].bounds;
                    const start = await point([x, y]),
                        finish = await point([x + w, y + h]);
                    const viewport = p.viewportSize();
                    assert(
                        start[0] >= 0 &&
                            start[1] >= 0 &&
                            finish[0] <= viewport.width &&
                            finish[1] <= viewport.height
                    );
                    if (!phone) {
                        await p.screenshot({
                            path: file(suffix + '-panel'),
                            clip: {
                                x: Math.round(start[0]),
                                y: Math.round(start[1]),
                                width: Math.round(finish[0] - start[0]),
                                height: Math.round(finish[1] - start[1]),
                            },
                        });
                    }
                }
                await hide();
                assert.equal(await snapshot(), prior, 'inspecting must not change the run');
            }
        }
        records.push({ phase, model, actors: idle });
        console.log(
            device,
            mode,
            phase,
            idle.map((i) => [i.badge, i.ability, i.status]),
            model.loss
        );
    }
    try {
        await p.goto(base + '?capture=1&case=' + mode);
        await p.addScriptTag({ path: path.join(__dirname, 'reading.js') });
        await ready();
        if (mode === 'repeat') await end();
        await group('open');
        await defend();
        await group('guard');
        await end();
        assert.deepEqual(errors, []);
        return { device, mode, records, errors };
    } catch (e) {
        console.error(mode, device, errors, await info().catch(() => null));
        await p.screenshot({ path: file('error'), scale: 'css' });
        throw e;
    } finally {
        await p.close();
    }
}
async function main() {
    fs.mkdirSync(out, { recursive: true });
    const { server, url } = await preview();
    const b = await chromium.launch({ channel: 'chrome' });
    const results = [];
    try {
        for (const phone of [false, true]) {
            for (const mode of ['scout', 'repeat', 'pair', 'boss']) {
                results.push(await observe(b, url, mode, phone));
                fs.writeFileSync(
                    path.join(__dirname, 'checks.json'),
                    JSON.stringify(results, null, 2)
                );
            }
        }
    } finally {
        await b.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
