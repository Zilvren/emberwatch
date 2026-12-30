// Run after staging with VICTORY_REVIEW=claim. Use real input and the unmodified reward commands.
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict'),
    fs = require('node:fs');
const serve = require('../serve.cjs');
const report = [];
const output = process.argv.length > 2 ? __dirname + '/live' : __dirname;
fs.mkdirSync(output, { recursive: true });
async function inspect(browser, url, code) {
    const touch = code.endsWith('t'),
        mode = touch ? code.slice(0, -1) : code;
    const p = await browser.newPage({
        viewport: touch ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        hasTouch: touch,
        isMobile: touch,
        deviceScaleFactor: touch ? 2 : 1,
        userAgent: touch ? devices['Pixel 5'].userAgent : undefined,
    });
    const shot = (name) =>
        p.screenshot({
            path: output + '/' + code + '-' + name + '.jpg',
            quality: 96,
            scale: 'css',
        });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const inspect = () =>
        p.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                g = d.game,
                s = d.scene.screens.rewards;
            return {
                ...window.claimRun.sample(),
                deck: g.usableCards.length,
                bag: g.supplySlots.base.filter(Boolean).length,
                supplies: g.supplies,
                closed: d.ui.rewardCollapsed,
                overlay: d.ui.overlay,
                filter: d.ui.bagFilter,
                focus: s.getChildByName('RewardFocus')?.activeInHierarchy ?? false,
                old: [
                    'RewardCapacity',
                    'RewardHeading',
                    'RewardSelectionHint',
                    'claim-supplies',
                ].filter((n) => s.getChildByName(n).activeInHierarchy),
                offers: __emberUI
                    .snapshot()
                    .hits.filter(
                        (h) => h.enabled && ['victory-battle', 'victory-supply'].includes(h.id)
                    )
                    .map((h) => h.id)
                    .sort(),
            };
        });
    async function check(expect) {
        const actual = await inspect();
        for (const key in expect)
            assert.deepEqual(
                actual[key],
                expect[key],
                code + ' ' + key + ' ' + JSON.stringify(actual)
            );
        return actual;
    }
    async function click(id, hover = false) {
        const hit = await p.evaluate((id) => {
            const hits = __emberUI.snapshot().hits.filter((h) => h.enabled);
            return hits.find((h) => h.id === id) ?? hits.map((h) => h.id);
        }, id);
        if (Array.isArray(hit)) throw new Error('Missing ' + id + ' ' + hit.join(','));
        const rect = await p.locator('#GameCanvas').boundingBox(),
            scale = Math.min(rect.width / 1440, rect.height / 900);
        const x = rect.x + rect.width / 2 + (hit.x + hit.width / 2 - 720) * scale,
            y = rect.y + rect.height / 2 + (hit.y + hit.height / 2 - 450) * scale;
        if (hover) await p.mouse.move(x, y);
        else if (touch) await p.touchscreen.tap(x, y);
        else {
            await p.mouse.click(x, y);
            await p.mouse.move(18, 70);
        }
        await p.waitForTimeout(350);
    }
    try {
        await p.goto(url + 'play.html?mode=' + mode);
        await p.waitForFunction(
            () => window.intentError || window.claimRun?.sample().first >= 0,
            null,
            { timeout: 45000 }
        );
        assert.equal(await p.evaluate(() => window.intentError ?? ''), '');
        await p.waitForTimeout(760);
        const offers = ['victory-battle', 'victory-supply'];
        const initial = await check({
            picker: false,
            phase: 'rewards',
            old: [],
            offers,
            focus: true,
        });
        await shot('initial');
        if (mode === 'A') {
            const listState = () =>
                p.evaluate(() => {
                    const d = cc.director.getScene().getComponentInChildren('GameDirector');
                    const { list, combat, supply } = d.renderer.rewards.victory.controls;
                    return {
                        rules: list.children.filter(
                            (n) => n.name === 'Separator' && n.activeInHierarchy
                        ).length,
                        centres: [combat.node.position.y, supply.node.position.y],
                        scale: combat.node.scale.x,
                        icon: combat.node.getChildByName('Glyph').scale.x,
                        arrow: combat.node.getChildByName('Arrow').position.x,
                    };
                });
            const idle = await listState();
            assert.equal(idle.rules, 1);
            assert.equal(idle.centres[0], -idle.centres[1]);
            assert.ok(idle.centres[0] > 0);
            if (!touch) {
                await click('victory-battle', true);
                const hover = await listState();
                assert.equal(hover.scale, idle.scale);
                assert.ok(hover.icon > idle.icon && hover.arrow > idle.arrow);
                await check({ picker: false, offers, selection: -1 });
                await shot('list-hover');
                await p.mouse.move(12, 52);
                await p.waitForTimeout(460);
                const away = await listState();
                assert.ok(Math.abs(away.icon - idle.icon) < 0.002);
            }
        }
        async function leaveAndReopen(action, pending) {
            const before = await p.evaluate(() => __survivalGame.exportState());
            await click(action);
            await p.waitForFunction(
                () =>
                    __emberUI.snapshot().phase === 'map' &&
                    !__emberUI.snapshot().routeMap?.cameraMoving,
                null,
                { timeout: 4500 }
            );
            await check({ overlay: null, phase: 'map', focus: false });
            const saved = await p.evaluate(() => __survivalGame.exportState());
            assert.deepEqual(saved.extractionMap.deferredRewards, before.rewards);
            assert.deepEqual(saved.cards, before.cards);
            assert.equal(saved.supplies, before.supplies);
            await shot('map-' + pending.length);
            await click('enter-' + saved.extractionMap.currentNodeId);
            await p.waitForTimeout(650);
            await check({ phase: 'rewards', picker: false, offers: pending });
            const after = await p.evaluate(() => __survivalGame.exportState());
            assert.deepEqual(after.rewards, before.rewards);
            assert.equal(
                after.extractionMap.battlesCompleted,
                saved.extractionMap.battlesCompleted
            );
            assert.deepEqual(after.cards, before.cards);
            await shot('resume-' + pending.length);
        }
        if (mode === 'A' || mode === 'base') {
            await leaveAndReopen('victory-continue', offers);
            if (mode === 'base') {
                await click('victory-continue');
                await check({ phase: 'map', deck: initial.deck, bag: initial.bag, focus: false });
            }
        }
        if (mode !== 'base') {
            const supplyFirst = mode === 'B' || (touch && mode === 'A');
            const [first, second] = supplyFirst ? [...offers].reverse() : offers;
            await click(first);
            await p.waitForTimeout(600);
            await check({ picker: true, selection: -1, offers: [] });
            await click('reward-select-0');
            await check({ selection: 0 });
            if (!touch) {
                await p.keyboard.press('Escape');
                await p.waitForTimeout(250);
            } else await click('victory-back');
            await check({ picker: false, offers });
            await click(first);
            await p.waitForTimeout(550);
            await check({ picker: true, selection: 0 });
            await click('victory-hide');
            await check({ closed: true, focus: false });
            await click('bag');
            await check({ overlay: 'bag', filter: 'all' });
            await click('modal-close');
            await check({ overlay: null, closed: true });
            await click('victory-resume');
            await check({ focus: true, selection: 0, closed: false });
            await click('supply-bag');
            await check({ overlay: 'supply-bag' });
            await click('modal-close');
            await check({ overlay: null, selection: 0 });
            if (!supplyFirst && !touch) {
                await click('reward-select-1', true);
                await shot('hover');
                await check({ selection: 0 });
                await click('reward-select-1');
            }
            await click('discover-confirm');
            await p.waitForTimeout(300);
            const next = await check({
                picker: false,
                offers: [second],
                deck: initial.deck + Number(!supplyFirst),
                bag: initial.bag + Number(supplyFirst),
                supplies: initial.supplies,
            });
            await shot('remaining');
            if (mode === 'A')
                assert.equal(
                    await p.evaluate(() => {
                        const d = cc.director.getScene().getComponentInChildren('GameDirector');
                        const { combat, supply } = d.renderer.rewards.victory.controls;
                        return (combat.node.active ? combat : supply).node.position.y;
                    }),
                    0
                );
            await click(second);
            await p.waitForTimeout(440);
            if (mode === 'A') {
                await leaveAndReopen('rewards-done', [second]);
                await click(second);
                await p.waitForTimeout(490);
            }
            await check({ picker: true, selection: -1 });
            await click('reward-select-0');
            await click('discover-confirm');
            await p.waitForTimeout(420);
            const end = await check({
                phase: 'map',
                focus: false,
                deck: initial.deck + 1,
                bag: initial.bag + 1,
                supplies: initial.supplies,
            });
            report.push({ code, first, initial, next, end });
        } else report.push({ code, initial, end: await inspect() });
        assert.deepEqual(errors, []);
        console.log(code, 'OK');
    } catch (e) {
        await shot('error');
        console.error(code, errors, await inspect().catch(() => null));
        throw e;
    } finally {
        await p.close();
    }
}
(async () => {
    const { server, url } = await serve(),
        browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const code of process.argv.length > 2
            ? process.argv.slice(2)
            : ['A', 'B', 'C', 'At', 'Bt', 'Ct', 'base'])
            await inspect(browser, url, code);
    } finally {
        fs.writeFileSync(output + '/checks.json', JSON.stringify(report, null, 2));
        await browser.close();
        server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
