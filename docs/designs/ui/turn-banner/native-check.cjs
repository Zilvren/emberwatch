if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium, devices } = require('playwright'),
    assert = require('node:assert/strict'),
    { once } = require('node:events'),
    path = require('node:path'),
    fs = require('node:fs');
const { servePreview } = require('../../../../tools/serve-preview.cjs'),
    { dragHandCard } = require('../../../../tools/qa/hand-gesture.cjs');
const { FourSuitSaves } = require('../../../../tools/load-ts.cjs').createGameLoader()(
    path.resolve('assets/game/infrastructure/FourSuitSaves.ts')
);
const report = { checks: [], errors: [] },
    file = (name) => path.join(__dirname, 'live', name);
async function check(browser, origin, phone) {
    const page = await browser.newPage({
        viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        isMobile: phone,
        hasTouch: phone,
        deviceScaleFactor: phone ? 2 : 1,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
    });
    const touch = phone ? await page.context().newCDPSession(page) : null;
    const label = phone ? 'touch' : 'mouse';
    page.on('pageerror', (e) => report.errors.push(e.message));
    const ready = async () => {
        await page.waitForFunction(
            () => {
                const s = window.__emberUI?.snapshot();
                return s?.ready && s.phase === 'battle' && !s.busy && !s.handMotion.dealing;
            },
            null,
            { timeout: 35000 }
        );
        await page.waitForTimeout(320);
    };
    const snap = () => page.evaluate(() => __survivalGame.exportState());
    const inspect = () =>
        page.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                ui = d.turnBanner;
            return {
                active: ui.active,
                shown: ui.root.activeInHierarchy,
                side: ui.side,
                caption: ui.number.string,
                locked: d.hand.locked,
            };
        });
    async function observe() {
        await page.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            const sequence = (window.observedPhases = []);
            let old = null;
            cc.director.on(cc.Director.EVENT_AFTER_UPDATE, () => {
                const cue = d.turnBanner;
                if (cue.side !== old) {
                    if (cue.side) sequence.push([cue.side, __survivalGame.battle.turn, d.ui.busy]);
                    old = cue.side;
                }
            });
        });
    }
    async function endTurn() {
        const pt = await page.evaluate(() =>
            __emberUI.snapshot().hits.find((h) => h.enabled && h.id === 'end-turn')
        );
        const rect = await page.locator('#GameCanvas').boundingBox(),
            k = Math.min(rect.width / 1440, rect.height / 900);
        const x = rect.x + rect.width / 2 + (pt.x + pt.width / 2 - 720) * k,
            y = rect.y + rect.height / 2 + (pt.y + pt.height / 2 - 450) * k;
        const turn = (await snap()).battle.turn;
        if (phone) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await page.waitForFunction((n) => __survivalGame.battle?.turn === n + 1, turn, {
            timeout: 10000,
        });
        await ready();
        const info = await inspect();
        assert(!info.shown && !info.active && !info.locked);
    }
    try {
        const pathToPair = origin + '/?seed=17&save=off&preview=encounter&enemy=s04&partner=s05';
        await page.goto(pathToPair);
        await ready();
        assert(!(await inspect()).active);
        await observe();
        await endTurn();
        const next = await snap();
        assert.equal(next.health, 59);
        await endTurn();
        const phases = await page.evaluate(() => observedPhases);
        assert.deepEqual(phases, [
            ['enemy', 1, true],
            ['player', 2, false],
            ['enemy', 2, true],
            ['player', 3, false],
        ]);
        report.checks.push({ label, phases });
        if (phone) return;
        const values = new Map(),
            store = new FourSuitSaves({
                getItem: (key) => values.get(key) ?? null,
                setItem: (key, v) => values.set(key, v),
            });
        store.save(next);
        await page.evaluate(
            ([key, value]) => localStorage.setItem(key, value),
            [store.key, values.get(store.key)]
        );
        await page.goto(origin + '/?seed=17&save=on');
        await ready();
        const restored = await snap();
        assert.deepEqual(restored.battle, next.battle);
        const state = await inspect();
        assert(!state.active && !state.shown && state.caption !== '第 2 回合');
        report.checks.push({ restored: restored.battle.turn, duplicate: state.active });
        await page.goto(pathToPair);
        await ready();
        for (let i = 0; i < 2; i++) {
            const pos = await page.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                const c = d.hand.entries().find((c) => c.kind === 'suit_b2');
                return c.node.worldPosition.x;
            });
            const stamina = (await snap()).battle.stamina;
            await dragHandCard(page, touch, [pos, 800], [pos, 680]);
            await page.waitForFunction(
                (prev) => __survivalGame.battle.stamina === prev - 1,
                stamina,
                { timeout: 6000 }
            );
            await page.mouse.move(8, 85);
            await ready();
            assert(!(await inspect()).active);
        }
        report.checks.push({ consecutiveCards: 2, block: (await snap()).battle.block });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.waitForFunction(() => __emberUI.snapshot().reducedMotion);
        await observe();
        await endTurn();
        assert.deepEqual(await page.evaluate(() => observedPhases), []);
        report.checks.push({ reducedMotion: 'no banners', turn: (await snap()).battle.turn });
    } catch (e) {
        await page.screenshot({ path: file('failure-' + label + '.jpg') });
        throw e;
    } finally {
        await page.close();
    }
}
async function main() {
    fs.mkdirSync(file(''), { recursive: true });
    const { snapshotWeb } = require('../../../../tools/qa/web-snapshot.cjs');
    const snapshot = snapshotWeb(path.resolve('build/web-desktop'));
    const srv = servePreview({
        port: 0,
        directory: snapshot.directory,
        label: '正式版交接',
    });
    await once(srv, 'listening');
    const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const phone of [true, false])
            await check(browser, 'http://127.0.0.1:' + srv.address().port, phone);
        assert.deepEqual(report.errors, []);
    } finally {
        await browser.close();
        srv.close();
        snapshot.dispose();
        fs.writeFileSync(file('native-checks.json'), JSON.stringify(report, null, 2));
        console.log(JSON.stringify(report));
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
