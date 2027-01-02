// Inspect the native status strip with isolated saves, including a real all-in loss.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const { snapshotWeb } = require('./web-snapshot.cjs');
const load = require('../load-ts.cjs').createGameLoader();
const root = path.resolve(__dirname, '../..');
const source = name => load(path.join(root, 'assets/game', name + '.ts'));
const { GameSession } = source('application/GameSession');
const { FourSuitSaves } = source('infrastructure/FourSuitSaves');
const { tiles } = source('presentation/ui/MagicianReadoutModel');
const out = path.join(root, 'output/playwright/lost-chip-status');

function starterFixture() {
    const game = new GameSession(17).game;
    assert.ok(game.start().ok);
    assert.ok(game.startPreviewEncounter('s05').ok);
    game.battle.suit.pot = 1;
    assert.ok(game.wager().ok);
    assert.ok(game.resolveCombatChoice('colors:♥').ok);
    game.battle.suit.rng.roll = 1;
    assert.ok(game.endTurn().ok);
    assert.equal(game.battle.suit.pendingLoss, 1);
    return saveRows(game);
}

function fixture(withTicket) {
    const game = new GameSession(17).game;
    assert.ok(game.start().ok);
    const names = ['27_plus', '46', '20', '11', '03', '59', 'b1', 'b2'].map(id => 'suit_' + id);
    names.forEach((kind, i) => game.cards[i].kind = kind);
    assert.ok(game.startPreviewEncounter('s05').ok);
    const b = game.battle;
    const cards = [...b.hand, ...b.draw];
    b.hand = names.map(id => cards.splice(cards.findIndex(c => c.kind === id), 1)[0]);
    b.draw = cards;
    b.suit.pot = 19;
    assert.ok(game.play(b.hand[0].id).ok);
    assert.ok(game.wager().ok);
    assert.ok(game.resolveCombatChoice('colors:♥').ok);
    b.suit.rng.roll = 1;
    assert.ok(game.play(b.hand[0].id).ok);
    assert.equal(b.suit.pendingLoss, 19);
    assert.equal(b.block, 6 + 8);
    assert.deepEqual(b.suit.insuranceProgress, [3]);
    if (withTicket) {
        b.suit.pot = 8;
        assert.ok(game.wager().ok);
        assert.ok(game.resolveCombatChoice('colors:♠♦').ok);
        b.suit.pot = 3;
    }
    return saveRows(game);
}

function saveRows(game) {
    const db = new Map();
    const saves = new FourSuitSaves({ getItem: k => db.get(k) ?? null, setItem: (k, v) => db.set(k, v) });
    saves.save(game.exportState());
    assert.ok(saves.load().state);
    return [...db];
}

async function inspect(browser, origin, phone, starter = false) {
    const name = (starter ? 'starter-' : '') + (phone ? 'touch' : 'desktop');
    const page = await browser.newPage({
        viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(55000);
    const shot = tag => page.screenshot({ path: path.join(out, name + '-' + tag + '.png'), scale: 'css' });
    const idle = () => page.waitForFunction(() => {
        const ui = window.__emberUI?.snapshot();
        return ui?.ready && ui.phase === 'battle' && !ui.busy && !ui.handMotion?.dealing;
    });
    const state = () => page.evaluate(() => JSON.stringify(__survivalGame.exportState()));
    const read = () => page.evaluate(() => {
        const director = cc.director.getScene().getComponentInChildren('GameDirector');
        const meter = director.renderer.combatMeter(-1);
        const hint = director.scene.screens.battle.getChildByName('BattleStatusHint');
        const label = key => hint.getChildByName(key).getComponent('cc.Label').string;
        return {
            hint: hint.activeInHierarchy ? [label('StatusTitle'), label('Explanation')] : null,
            block: director.game.battle.block,
            badges: meter.statuses.tracks.map(({ index, icon }) => {
                const cell = meter.badges[index], p = cell.root.worldPosition;
                return { icon, x: p.x, y: 900 - p.y, amount: Number(cell.amount.string), art: cell.sprite.spriteFrame.name };
            }),
        };
    });
    try {
        const rows = starter ? starterFixture() : fixture(!phone);
        await page.addInitScript(rows => { for (const [k, v] of rows) localStorage.setItem(k, v); }, rows);
        await page.goto(origin + '/?qa=1&save=on');
        await idle();
        await page.waitForTimeout(500);
        const initial = await read();
        if (!starter) assert.equal(initial.block, 14);
        const badge = initial.badges.find(b => b.icon === 'loss');
        assert.equal(badge?.art, 'magician-mark-' + tiles.loss);
        assert.equal(badge.amount, starter ? 1 : 19);
        assert.deepEqual(initial.badges.map(b => b.icon), starter || phone ? ['loss'] : ['chips','stake','loss']);
        await shot('strip');
        const old = await state();
        const box = await page.locator('#GameCanvas').boundingBox();
        const scale = Math.min(box.width / 1440, box.height / 900);
        const x = box.x + box.width / 2 + (badge.x - 720) * scale;
        const y = box.y + box.height / 2 + (badge.y - 450) * scale;
        const touch = phone ? await page.context().newCDPSession(page) : null;
        if (phone) await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        else await page.mouse.move(x, y);
        await page.waitForTimeout(240);
        const details = await read();
        assert.match(details.hint?.[0] ?? '', starter ? /亏损筹码.*1 枚/ : /亏损筹码.*19 枚/);
        if (starter) {
            assert.equal(details.hint[1], '跨回合保留，不能押注。');
        } else {
            assert.match(details.hint[1], /守本.*格挡\+8/);
            assert.match(details.hint[1], /败局反扑.*伤害\+9/);
            assert.match(details.hint[1], /止损保险\+.*3\/4/);
        }
        await shot('details');
        if (phone) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        else {
            await page.mouse.click(x, y);
            await page.mouse.move(8, 8);
        }
        await page.waitForTimeout(230);
        assert.equal((await read()).hint, null);
        assert.equal(await state(), old, 'inspecting loss must not wager or follow a ticket');
        if (starter) {
            assert.deepEqual(errors, []);
            return { name, initial, details };
        }
        await page.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            d.playCard(d.game.battle.hand.find(c => c.kind === 'suit_20').id);
        });
        await idle();
        await page.waitForTimeout(650);
        const after = await read();
        assert.equal(after.block, initial.block + 13);
        assert.deepEqual(JSON.parse(await state()).battle.suit.insuranceProgress, [3]);
        assert.equal(after.badges.find(b => b.icon === 'loss').amount, 3);
        await shot('spent');
        assert.deepEqual(errors, []);
        return { name, initial, details, after };
    } catch (e) {
        await shot('failure').catch(() => {});
        console.error(errors);
        throw e;
    } finally {
        await page.close();
    }
}

async function run() {
    fs.mkdirSync(out, { recursive: true });
    const snapshot = snapshotWeb(path.join(root, 'build/web-desktop'));
    const server = servePreview({ directory: snapshot.directory, port: 0, label: 'Loss status' });
    await once(server, 'listening');
    const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const results = [];
        for (const phone of [false, true]) {
            results.push(await inspect(browser, 'http://127.0.0.1:' + server.address().port, phone));
            results.push(await inspect(browser, 'http://127.0.0.1:' + server.address().port, phone, true));
        }
        fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(results, null, 2));
        console.log('Starter loss badge, mouse, touch, wager isolation and 19→3 spend verified.');
    } finally {
        await browser.close();
        server.close();
        snapshot.dispose();
    }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
