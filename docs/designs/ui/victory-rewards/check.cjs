if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    assert = require('node:assert/strict'),
    { chromium, devices } = require('playwright');
const serve = require('./serve.cjs'),
    { file, study } = require('./edition.cjs');
const report = { checks: [], errors: [] };
async function inspect(b, url, id, phone) {
    const k = id + (phone ? '-touch' : '-mouse');
    const p = await b.newPage({
        viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        deviceScaleFactor: phone ? 2 : 1,
        isMobile: phone,
        hasTouch: phone,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
    });
    const errors = [];
    p.on('pageerror', (e) => {
        if (errors.length < 2) console.error(e.message);
        errors.push(e.message);
    });
    const shot = (n) =>
        p.screenshot({ path: file(k + '-' + n + '.jpg'), quality: 94, scale: 'css' });
    async function click(name, hoverOnly = false) {
        const xy = await p.evaluate((name) => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                screen = d.scene.screens.rewards;
            const hit = __emberUI.snapshot().hits.find((x) => x.id === name && x.enabled);
            if (hit) return [hit.x + hit.width / 2, hit.y + hit.height / 2];
            const n = screen.getChildByName('VictoryNavigation').getChildByName(name);
            if (!n?.activeInHierarchy)
                throw Error(
                    'Unavailable ' +
                        name +
                        ' ' +
                        d.ui.overlay +
                        ' ' +
                        __emberUI
                            .snapshot()
                            .hits.filter((x) => x.enabled)
                            .map((x) => x.id)
                            .join(',')
                );
            return [n.worldPosition.x, 900 - n.worldPosition.y];
        }, name);
        const rect = await p.locator('#GameCanvas').boundingBox(),
            scale = Math.min(rect.width / 1440, rect.height / 900);
        const x = rect.x + rect.width / 2 + (xy[0] - 720) * scale,
            y = rect.y + rect.height / 2 + (xy[1] - 450) * scale;
        if (hoverOnly) await p.mouse.move(x, y);
        else if (phone) await p.touchscreen.tap(x, y);
        else {
            await p.mouse.click(x, y);
            await p.mouse.move(20, 75);
        }
        await p.waitForTimeout(320);
    }
    const checkFocus = async (expected) => {
        if (!study.focus) return;
        expected = expected && !!study.options[id].blur;
        const layers = await p.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            const scene = d.scene.screens.rewards;
            const output = scene.getChildByName('ReviewFocus');
            const visible = output?.activeInHierarchy ?? false;
            const cameras = cc.director
                .getScene()
                .getComponentsInChildren('cc.Camera')
                .filter((c) => c.node.name.startsWith('ReviewFocusPass') && c.enabled).length;
            const wind = d.renderer.breeze.current?.scene;
            const world = wind ? wind.root.layer === scene.layer : null;
            const separate = ['RewardHeading', 'RewardCandidate1Host', 'VictoryNavigation'].every(
                (name) => {
                    const n = scene.getChildByName(name);
                    return !n || n.layer === scene.layer;
                }
            );
            return { visible, cameras, world, separate };
        });
        assert(layers.separate);
        assert.equal(layers.visible, expected);
        assert.equal(layers.cameras, expected ? 3 : 0);
        if (layers.world !== null) assert.equal(layers.world, !expected);
    };
    const status = () =>
        p.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                g = __survivalGame,
                s = d.scene.screens.rewards;
            return {
                phase: g.phase,
                overlay: d.ui.overlay,
                selection: d.ui.rewardSelection,
                deck: g.usableCards.length,
                bag: g.supplySlots.base.filter(Boolean).length,
                reward: g.rewards?.cards,
                closed:
                    s.getChildByName('VictoryReturn')?.active ??
                    s.getChildByName('VictoryNavigation')?.getChildByName('VictoryReturn')?.active,
                old: [
                    'RewardCapacity',
                    'RewardHeading',
                    'RewardSelectionHint',
                    'claim-supplies',
                ].filter((n) => s.getChildByName(n).activeInHierarchy),
                filter: d.ui.bagFilter,
            };
        });
    const check = async (field, value) => {
        const state = await status();
        assert.deepEqual(state[field], value, k + ' ' + field + ' ' + JSON.stringify(state));
        return state;
    };
    try {
        await p.goto(url + 'play.html?mode=' + id);
        await p.waitForFunction(
            () => window.intentError || window.victoryStudyRun?.sample().first >= 0,
            null,
            { timeout: 40000 }
        );
        await p.waitForTimeout(1420);
        const initial = await check('old', []);
        await checkFocus(true);
        if (id === 'A' || study.focus) {
            assert(
                await p.evaluate(() => {
                    const reward = cc.director.getScene().getComponentInChildren('GameDirector')
                        .scene.screens.rewards;
                    return (
                        !reward.getChildByName('VictoryDust') &&
                        !reward.getChildByName('Aftermath').getChildByName('Count') &&
                        reward.getChildByName('Aftermath').activeInHierarchy
                    );
                })
            );
        }
        assert.equal(initial.reward.length, 3);
        await shot('offer');
        if (study.hover && !phone) {
            const sample = () => p.evaluate(() => window.victoryStudyRun.sample());
            const idle = await sample();
            for (const slot of [0, 1, 2]) {
                await click('reward-select-' + slot, true);
                const hovering = await sample();
                assert.equal(hovering.selection, -1);
                assert.equal(hovering.cards, idle.cards);
                hovering.poses.forEach(([scale, y, a], index) => {
                    if (slot === index) {
                        assert(Math.abs(scale / idle.poses[index][0] - study.hover.zoom) < 0.015);
                        assert(Math.abs(y - idle.poses[index][1] - study.hover.rise) < 2);
                        assert.equal(a, 255);
                    } else assert(Math.abs(a - study.hover.others * 255) < 6);
                });
                if (slot === 1) await shot('hover');
            }
            await p.mouse.move(35, 80);
            await p.waitForTimeout(380);
            const away = await sample();
            assert(
                away.poses.every(
                    ([scale, , a], i) => Math.abs(scale - idle.poses[i][0]) < 0.005 && a >= 253
                )
            );
            assert.equal(away.selection, -1);
        }
        await click('reward-select-1');
        await check('selection', 1);
        if (study.hover && !phone) {
            await click('reward-select-0', true);
            await check('selection', 1);
            await p.mouse.move(35, 80);
        }
        await click('VictoryHide');
        await check('closed', true);
        await checkFocus(false);
        await shot('closed');
        await click('VictoryDeck');
        await check('overlay', 'bag');
        await shot('deck');
        await click('modal-close');
        await check('overlay', null);
        await check('closed', true);
        await click('VictoryReturn');
        await check('closed', false);
        await checkFocus(true);
        await check('selection', 1);
        await click('VictoryBag');
        await check('overlay', 'supply-bag');
        await shot('inventory');
        await click('modal-close');
        await check('overlay', null);
        await check('selection', 1);
        if (!phone) {
            await p.keyboard.press('Escape');
            await p.waitForTimeout(180);
            await check('closed', true);
            await p.keyboard.press('Escape');
            await p.waitForTimeout(180);
            await check('closed', false);
        }
        await shot('kept');
        await click(phone ? 'rewards-done' : 'discover-confirm');
        await p.waitForTimeout(460);
        const next = await check('deck', initial.deck + (phone ? 0 : 1));
        assert.equal(next.reward.length, 1);
        assert.deepEqual(next.old, []);
        await click('reward-select-0');
        await check('selection', 0);
        await shot('supply');
        await click('discover-confirm');
        await p.waitForTimeout(450);
        const end = await check('phase', 'map');
        await checkFocus(false);
        assert.equal(end.bag, initial.bag + 1);
        assert.deepEqual(errors, []);
        report.checks.push({ k, initial, next, end });
        console.log(k, 'OK', initial.deck, next.deck, end.bag);
    } catch (e) {
        await shot('error');
        report.errors.push([k, e.message]);
        console.error(e.message);
        throw e;
    } finally {
        await p.close();
    }
}
async function main() {
    const { server, url } = await serve(),
        b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const code of process.argv.length > 2
            ? process.argv.slice(2)
            : study.hover
              ? ['A5', 'A5t', 'A4', 'A6', 'A4t', 'A6t']
              : study.focus
                ? ['A2', 'A2t', 'A1', 'A1t', 'A3', 'A3t']
                : ['B', 'Bt', 'A', 'At', 'C', 'Ct'])
            await inspect(b, url, code.replace(/t$/, ''), code.endsWith('t'));
    } finally {
        fs.writeFileSync(file('checks.json'), JSON.stringify(report, null, 2));
        await b.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
