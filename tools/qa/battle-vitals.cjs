// Exercise the exported game, with no trial HUD, no design selector, and no active player save.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium, devices } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const { dragHandCard } = require('./hand-gesture.cjs');
const root = path.resolve(__dirname, '../..');
const out = path.join(root, 'output/playwright/battle-vitals');
const setup = path.join(root, 'docs/designs/ui/battle-vitals/settings.js');
const hud = require('../../assets/config/presentation/battle-hud.json');
const words = require('../../assets/config/text/texts.json').groups.BattleVitals;
const report = [];

async function check(browser, origin, phone) {
    const device = phone ? 'phone' : 'desk';
    const p = await browser.newPage({
        viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        deviceScaleFactor: 2,
        isMobile: phone,
        hasTouch: phone,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
    });
    const touch = phone ? await p.context().newCDPSession(p) : null;
    const errors = [],
        log = { device, checks: [], errors };
    p.setDefaultTimeout(52000);
    p.on('pageerror', (err) => errors.push(err.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    p.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text().slice(0, 200));
    });
    const shot = (tag) =>
        p.screenshot({ path: path.join(out, device + '-' + tag + '.png'), scale: 'css' });
    async function ready() {
        await p.waitForFunction(() => {
            const s = window.__emberUI?.snapshot();
            return (
                s?.ready && s.phase === 'battle' && !s.busy && !s.handMotion?.dealing && !s.overlay
            );
        });
        await p.waitForTimeout(320);
    }
    const state = () => p.evaluate(() => JSON.stringify(__survivalGame.exportState()));
    async function read() {
        return p.evaluate(() => {
            const screen = cc.director.getScene().getComponentInChildren('GameDirector').scene
                .screens.battle;
            const pos = (node) => [node.worldPosition.x, 900 - node.worldPosition.y];
            const groups = ['PlayerVitals', 'EnemyVitals', 'EnemyVitals-1']
                .map((n) => screen.getChildByName(n))
                .filter((n) => n?.activeInHierarchy);
            const label = (n) => n.getComponent('cc.Label').string;
            const frame = (n) => n.getComponent('cc.Sprite').spriteFrame.name;
            const hint = screen.getChildByName('BattleStatusHint');
            return {
                phase: __survivalGame.phase,
                turn: __survivalGame.battle.turn,
                study: !!window.vitalsStudy || !!document.querySelector('#vitals-study'),
                hint: hint.activeInHierarchy ? label(hint.getChildByName('StatusTitle')) : null,
                rows: groups.map((row, i) => {
                    const find = (id) => row.getChildByName(id);
                    const shield = find('ArmorShield');
                    const bar = find('BattleArt-blood');
                    const active = row.children.filter(
                        (n) => n.activeInHierarchy && n.name.startsWith('EffectSlot')
                    );
                    return {
                        actor: i ? label(find('banner-text1')) : 'player',
                        hp: Number(label(find(i ? 'battle-text5' : 'battle-text3'))),
                        max: Number(label(find('MaximumHP')).replace(/[\/\s]/g, '')),
                        scale: row.worldScale.x,
                        width: bar.getComponent('cc.UITransform').width,
                        ratio: bar.getComponent('cc.Sprite').fillRange,
                        left:
                            bar.worldPosition.x -
                            (bar.getComponent('cc.UITransform').width * bar.worldScale.x) / 2,
                        guard: shield.activeInHierarchy
                            ? Number(
                                  label(shield.getChildByName(i ? 'ArmorValue' : 'battle-text4'))
                              )
                            : 0,
                        guardPoint: pos(shield),
                        warn: !!find('CriticalWarning')?.activeInHierarchy,
                        badges: active.map((n) => ({
                            kind: frame(n.getChildByName('Insignia')).replace('battle-', ''),
                            count: Number(label(n.getChildByName('Stacks'))),
                            at: pos(n),
                        })),
                    };
                }),
            };
        });
    }
    async function verify(label) {
        const ui = await read();
        assert(!ui.study);
        assert.equal(ui.hint, null);
        const actual = await p.evaluate(() => {
            const g = __survivalGame,
                b = g.battle;
            return [
                [g.health, g.maxHealth, b.block],
                ...[b, ...(b.companions ?? [])]
                    .filter((e) => e.hp)
                    .map((e) => [e.hp, e.maxHp, e.armor || 0]),
            ];
        });
        assert.deepEqual(
            ui.rows.map((r) => [r.hp, r.max, r.guard]),
            actual
        );
        for (const row of ui.rows) {
            assert.equal(row.width, hud.vitals.barWidth);
            assert(Math.abs(row.ratio - row.hp / row.max) < 0.000001);
            if (row.guard)
                assert(row.guardPoint[0] + 15 * row.scale < row.left, 'shield covers line');
        }
        log.checks.push({ label, ...ui });
        await shot(label);
        return ui;
    }
    const point = async (xy) => {
        const box = await p.locator('#GameCanvas').boundingBox(),
            k = Math.min(box.width / 1440, box.height / 900);
        return [
            box.x + box.width / 2 + (xy[0] - 720) * k,
            box.y + box.height / 2 + (xy[1] - 450) * k,
        ];
    };
    async function inspect(where, id) {
        const old = await state(),
            [x, y] = await point(where);
        if (phone)
            await touch.send('Input.dispatchTouchEvent', {
                type: 'touchStart',
                touchPoints: [{ x, y }],
            });
        else await p.mouse.move(x, y);
        await p.waitForTimeout(140);
        assert((await read()).hint?.startsWith(words[id]), device + ' did not open ' + id);
        if (id === 'vulnerable') await shot('tooltip');
        if (phone)
            await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        else await p.mouse.move(2, 4);
        await p.waitForTimeout(100);
        assert.equal((await read()).hint, null);
        assert.equal(await state(), old);
    }
    const tap = async (xy) => (phone ? p.touchscreen.tap(...xy) : p.mouse.click(...xy));
    async function begin(mode) {
        const query = mode === 'boss' ? 'enemy=b07' : 'enemy=s04&partner=s05';
        await p.goto(origin + '/?seed=17&save=off&preview=encounter&' + query);
        await ready();
        if (mode === 'wounded') {
            const init = await verify('opening');
            assert(init.rows.every((r) => r.hp === r.max && !r.guard && !r.badges.length));
        }
        // Only the fixture is reused. No JS that draws a comparison meter is loaded.
        await p.addScriptTag({ path: setup });
        await p.evaluate((key) => {
            vitalsKit.prepare(__survivalGame, key);
            // Set up the two HUD cases explicitly. Enemy action patterns no longer guarantee
            // remaining armor or critical player health after the fixture's sample turns.
            if (key === 'wounded') __survivalGame.battle.armor = 2;
            if (key === 'boss') __survivalGame.health = 2;
            delete window.vitalsKit;
            cc.director.getScene().getComponentInChildren('GameDirector').refresh(true);
        }, mode);
        await ready();
        return verify(mode);
    }

    try {
        const first = await begin('wounded');
        assert.deepEqual(
            first.rows.map((row) => row.badges.map((b) => [b.kind, b.count])),
            [
                [['reduction', 2]],
                [
                    ['weak', 1],
                    ['vulnerable', 2],
                ],
                [['weak', 1]],
            ]
        );
        assert.equal(first.rows[0].guard, 4);
        assert.equal(first.rows[1].guard, 2);
        for (const [i, row] of first.rows.entries()) {
            if (row.guard) await inspect(row.guardPoint, i ? 'armor' : 'guard');
            for (const status of row.badges) await inspect(status.at, status.kind);
        }
        const card = () =>
            p.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                const c = __survivalGame.battle.hand.find((h) => h.kind === 'suit_b2');
                const pos = d.hand.getCard(c.id).titleLabel.node.worldPosition;
                return [pos.x, 900 - pos.y - 18];
            });
        if (!phone) {
            await p.mouse.move(...(await point(await card())));
            await p.waitForTimeout(440);
        }
        await tap(await point(await card()));
        await ready();
        assert.equal((await read()).rows[0].guard, 4, 'tapping a free card must not play it');
        const start = await point(await card());
        await dragHandCard(p, touch, start, [start[0], p.viewportSize().height / 2]);
        if (!phone) await p.mouse.move(2, 4);
        await p.waitForFunction(() => __survivalGame.battle.block > 4);
        await ready();
        const defended = await verify('block');
        assert.equal(defended.rows[0].guard, 9);
        const turnButton = await p.evaluate(() => {
            const h = __emberUI.snapshot().hits.find((h) => h.enabled && h.id === 'end-turn');
            return [h.x + h.width / 2, h.y + h.height / 2];
        });
        await tap(await point(turnButton));
        if (!phone) await p.mouse.move(2, 4);
        await p.waitForFunction((t) => __survivalGame.battle?.turn === t + 1, first.turn);
        await ready();
        const last = await verify('next');
        assert.deepEqual(
            last.rows.map((r) => r.guard),
            [0, 0, 0]
        );
        assert.deepEqual(
            last.rows.map((r) => r.badges.map((b) => [b.kind, b.count])),
            [[], [['vulnerable', 1]], []]
        );
        const low = await begin('boss');
        assert.equal(low.rows[0].hp, 2);
        assert(low.rows[0].warn);
        assert.deepEqual(errors, []);
        report.push(log);
        console.log(
            device,
            'native vitals OK',
            log.checks.map((c) => [c.label, c.rows[0].hp, c.rows[0].guard])
        );
    } catch (e) {
        await shot('error');
        console.error(device, errors);
        throw e;
    } finally {
        await p.close();
    }
}
async function main() {
    fs.mkdirSync(out, { recursive: true });
    const server = servePreview({
        directory: path.join(root, 'build/web-desktop'),
        port: 0,
        label: 'C2 正式战斗核对',
    });
    await once(server, 'listening');
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        for (const phone of [false, true])
            await check(browser, 'http://127.0.0.1:' + server.address().port, phone);
        fs.writeFileSync(path.join(out, 'native.json'), JSON.stringify(report, null, 2));
    } finally {
        await browser.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
