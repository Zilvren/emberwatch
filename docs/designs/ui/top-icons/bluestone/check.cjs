const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const local = (f) => path.join(__dirname, f);
const origin = fs.readFileSync(local('origin.txt'), 'utf8').trim();
const checks = { errors: [], actions: [] };
(async () => {
    const b = await chromium.launch({
        channel: 'chrome',
        args: ['--enable-unsafe-swiftshader', '--mute-audio'],
    });
    try {
        const p = await b.newPage({
            viewport: { width: 1232, height: 730 },
            reducedMotion: 'reduce',
        });
        p.on('pageerror', (e) => checks.errors.push(e.message));
        p.on('response', (r) => {
            if (r.status() >= 400) checks.errors.push([r.status(), r.url()]);
        });
        async function open(exportMode) {
            await p.goto(origin + (exportMode ? '/?export' : '/'));
            await p.waitForFunction(() => window.board || window.boardError, null, {
                timeout: 12000,
            });
            assert.equal(await p.evaluate(() => window.boardError), undefined);
            assert.equal(await p.locator('.row').count(), 4);
        }
        await open(true);
        await p.locator('main').screenshot({ path: local('compare.png') });
        await open(false);
        for (const width of [390, 844, 1080, 1440]) {
            await p.setViewportSize({ width, height: 900 });
            assert.ok(
                await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
            );
        }
        for (const size of [100, 115, 125]) {
            await p.locator('button[data-size="' + size + '"]').click();
            await p.waitForFunction((s) => window.board.size === s, size);
            assert.ok(
                (await p.locator('.row[data-id=B]').getAttribute('href')).includes('size=' + size)
            );
        }
        for (const scene of ['grass', 'forest']) {
            await p.locator('button[data-scene="' + scene + '"]').click();
            await p.waitForFunction((s) => window.board.scene === s, scene);
            assert.ok(
                (await p.locator('.row[data-id=B]').getAttribute('href')).includes(
                    scene === 'grass' ? 'partner=s05' : 'save=on'
                )
            );
        }
        const dest = await p.locator('.row[data-id=B]').getAttribute('href');
        await p.locator('.row[data-id=B]').click();
        for (const [i, action] of ['bag', 'supply-bag', 'map', 'settings'].entries()) {
            if (i) await p.goto(origin + '/' + dest);
            await p.waitForFunction(
                () => window.iconReview?.ready || window.iconReview?.error,
                null,
                { timeout: 40000 }
            );
            await p.waitForTimeout(480);
            const mode = ['A', 'B', 'B', 'C'][i];
            await p.keyboard.press(mode);
            await p.waitForTimeout(170);
            const state = await p.evaluate(() => ({
                mode: iconReview.selected,
                size: iconReview.size,
                slots: iconReview.inspect(),
            }));
            assert.equal(state.mode, mode);
            assert.equal(state.size, 125);
            const { box, id } = state.slots[i];
            assert.equal(id, action);
            await p.mouse.click(box.x + box.w / 2, box.y + box.h / 2);
            await p.waitForFunction(
                (s) =>
                    cc.director.getScene().getComponentInChildren('GameDirector').ui.overlay === s,
                action,
                { timeout: 5000 }
            );
            checks.actions.push({ action, mode, opened: true });
            console.log(action, mode, 'opened');
        }
        assert.deepEqual(checks.errors, []);
        checks.ok = true;
    } finally {
        fs.writeFileSync(local('interaction.json'), JSON.stringify(checks, null, 2));
        await b.close();
    }
})().catch((e) => {
    console.error(e.stack);
    process.exitCode = 1;
});
