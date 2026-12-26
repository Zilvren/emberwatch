'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { temporaryStudio } = require('./workshop-copy.cjs');
const { createGameLoader } = require('../load-ts.cjs');
const root = path.resolve(__dirname, '../..');
const output = path.resolve(
    root,
    process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright',
    'workshop-world'
);
assert.ok(output.startsWith(path.join(root, 'output/playwright') + path.sep));
fs.mkdirSync(output, { recursive: true });
const report = { passed: false, checks: [], errors: [], screens: [], tabs: [], nodes: 0 };
function check(label) {
    report.checks.push(label);
    console.log('✓ ' + label);
}
async function main() {
    const { origin, api, read, close } = await temporaryStudio();
    const browser = await chromium.launch({
        executablePath: [
            process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
            chromium.executablePath(),
            'C:/Program Files/Google/Chrome/Application/chrome.exe',
            'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        ].find((file) => file && fs.existsSync(file)),
        headless: true,
        args: ['--enable-unsafe-swiftshader', '--mute-audio'],
    });
    const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(12000);
    page.on('pageerror', (error) => report.errors.push(error.stack));
    page.on('response', (r) => {
        if (r.status() >= 400) report.errors.push(r.status() + ' ' + r.url());
    });
    const click = (q) => page.locator(q).first().click();
    const go = async (id) => {
        await click('.workshop-nav a[data-page="' + id + '"]');
        await page.waitForSelector('#main[data-page="' + id + '"]');
    };
    const tab = async (k, id) => {
        await click('[data-ui="' + k + '"][data-key="' + id + '"]');
        await page.waitForSelector(
            '[data-ui="' + k + '"][data-key="' + id + '"][aria-pressed=true]'
        );
    };
    const select = (key, value) => page.selectOption('[data-bind="' + key + '"]', value);
    const shot = async (name) => {
        await page.waitForTimeout(150);
        await page.screenshot({ path: path.join(output, name + '.png') });
        report.screens.push(name);
    };
    const save = async () => {
        const res = page.waitForResponse(
            (r) => r.url().endsWith('/api/studio') && r.request().method() === 'PUT'
        );
        await click('#save:enabled');
        const response = await res;
        assert.equal(response.status(), 200, (await response.text()).slice(0, 250));
        await page.waitForFunction(() =>
            document.querySelector('#save-state').innerText.includes('无待保存')
        );
    };
    try {
        await page.goto(origin + '/extraction');
        await page.waitForSelector('.terrace-graph');
        const load = createGameLoader(),
            from = (id) => load(path.resolve(root, 'assets/game', id + '.ts'));
        const { GameSession } = from('application/GameSession');
        const { buildParchmentMapView } = from('presentation/map/ExtractionMapViewModel');
        const { expeditionPainting } = from('presentation/IllustrationCatalog');
        const { suitDividerIndex } = from('presentation/cards/SuitFace');
        const run = new GameSession(17);
        assert.ok(run.execute({ type: 'start', tier: 'standard' }).ok);
        const m = buildParchmentMapView(run.view, '', 1440, 900);
        const marks = await page.locator('.terrace-graph [data-node]').evaluateAll((nodes) =>
            nodes.map((n) => {
                const point = n.querySelector('.node-hit');
                return [
                    n.dataset.node,
                    n.dataset.role,
                    n.dataset.painting,
                    Number(point.getAttribute('cx')),
                    Number(point.getAttribute('cy')),
                    n.querySelector('[data-glyph="hidden"]') !== null,
                ];
            })
        );
        assert.deepEqual(
            marks,
            m.nodes.map((n) => [
                n.id,
                n.role,
                expeditionPainting({
                    extractionMap: { ...run.view.extractionMap, currentNodeId: n.id },
                }),
                n.x + m.worldHalfWidth,
                m.worldHalfHeight - n.y,
                !n.revealed && !['rift', 'boss'].includes(n.role),
            ])
        );
        report.nodes = marks.length;
        assert.equal(
            await page.locator('.terrace-graph [data-glyph=gate]').count(),
            m.gates.length
        );
        await shot('opening');
        await tab('mapMode', 'regions');
        assert.equal(
            await page.locator('.terrace-graph .region-overlay polygon').count(),
            read('terrace').battlefields.regions.flatMap((r) => r.polygons).length
        );
        await shot('regions');
        const node = page.locator('.terrace-graph [data-role=monster]').first();
        const chosen = await node.getAttribute('data-painting');
        await node.locator('.node-hit').click();
        await page.waitForSelector('.field-picture');
        assert.equal(await page.locator('.field-picture').getAttribute('data-backdrop'), chosen);
        await shot('battlefield');
        await click('[data-target="region/' + chosen + '"]');
        assert.ok((await page.locator('.node-hit.highlighted').count()) > 0);
        await page.fill('[data-bind="@mapStage"]', '2');
        await tab('mapMode', 'all');
        assert.equal(
            await page
                .locator('.terrace-graph [data-role=monster]:not([data-painting=depths])')
                .count(),
            0
        );
        await page.fill('[data-bind="@mapStage"]', '1');
        check('Native map positions, reveal rules, gates, paintings and depth mapping agree');
        await go('artwork');
        await tab('artworkTab', 'rooms');
        const fields = read('terrace').battlefields;
        const order = [fields.default, ...fields.regions.map((r) => r.painting), 'depths'];
        for (const name of order) {
            await click('[data-kind="field"][data-key="' + name + '"]');
            await page.locator('.scene-backdrop').evaluate((el) => el.decode());
            const url = decodeURIComponent(
                await page.locator('.scene-backdrop').getAttribute('src')
            );
            assert.ok(url.endsWith('/' + name), url);
        }
        await click('[data-kind="field"][data-key="' + chosen + '"]');
        const other = chosen === order[0] ? order[1] : order[0];
        await select('@regionPainting', other);
        await go('extraction');
        await tab('mapMode', 'all');
        const pickedId = marks.find(([, role]) => role === 'monster')[0];
        assert.equal(
            await page.locator('[data-node="' + pickedId + '"]').getAttribute('data-painting'),
            other
        );
        await go('artwork');
        await tab('artworkTab', 'map');
        assert.equal(
            await page.locator('[data-kind="icon"]').count(),
            read('terrace').glyphs.length
        );
        await select('@glyphSlot', '1');
        await shot('atlas');
        await tab('artworkTab', 'paintings');
        assert.equal(
            await page.locator('#painting-list button').count(),
            read('four-suit-cards').length
        );
        await select('@paintingSlot', 'B2');
        await shot('paintings');
        await tab('artworkTab', 'actors');
        await select('@assetEnemy', 's01+s02');
        assert.equal(await page.locator('.field-picture .monster-clip').count(), 2);
        await select('@actorSlot', 's02');
        await shot('actors');
        await tab('artworkTab', 'camp');
        await select('camp-presentation.lighting', 'night');
        assert.match(await page.locator('#camp-illustration img').getAttribute('src'), /night/);
        await shot('camp');
        await tab('artworkTab', 'hud');
        assert.equal(
            await page.locator('.hud-clip').count(),
            Object.keys(read('battle-hud').frames).length
        );
        await tab('artworkTab', 'relics');
        assert.equal(await page.locator('.die-icon').count(), 4);
        await go('sound');
        await tab('soundTab', 'entry');
        const roster = Object.keys(read('suit-enemies').enemies);
        assert.deepEqual(
            await page
                .locator('.entry-picks input')
                .evaluateAll((nodes) => nodes.map((n) => n.dataset.bind)),
            roster.map((id) => '@arrival.' + id)
        );
        await click('[data-bind="@arrival.s01"]');
        await shot('arrivals');
        await save();
        assert.equal(read('camp-presentation').lighting, 'night');
        assert.equal(read('card-atlases').paintings.sheets[0].codes[0], 'B2');
        assert.equal(read('terrace').glyphs[1], 'hero');
        assert.ok(read('sound').arrivals.includes('s01'));
        assert.equal(
            read('terrace').battlefields.default,
            chosen === fields.default ? other : chosen
        );
        check(
            'All surface paintings, underground, atlas slots, camp lighting, pair poses, relics and current arrival cues are editable'
        );
        await go('profession');
        const pos = await page
            .locator('#main-face .suit-art')
            .evaluate((e) => e.style.getPropertyValue('--pos'));
        assert.ok(pos.startsWith('100%'), pos);
        await go('motion');
        await tab('motionTab', 'camera');
        assert.ok(await page.locator('#zoom-mini .terrace-graph').count());
        await go('theme');
        await tab('themeTab', 'card');
        assert.equal(
            await page.locator('.tone-card .die-divider').getAttribute('data-die-frame'),
            String(suitDividerIndex('♠', true))
        );
        await go('templates');
        assert.equal(await page.locator('#template-matrix .die-divider').count(), 9);
        assert.equal(
            await page.locator('#template-matrix .supply-divider[data-die-frame="10"]').count(),
            3
        );
        await tab('profession', 'warrior');
        assert.equal(await page.locator('#template-matrix .die-divider').count(), 0);
        assert.equal(await page.locator('#template-matrix [data-template="standard"]').count(), 9);
        assert.equal(await page.locator('#template-matrix [data-template="supply"]').count(), 3);
        await click('#template-matrix [data-key="B1"]');
        assert.equal(await page.locator('#main-face [data-template="standard"]').count(), 1);
        await go('journey');
        assert.equal(await page.locator('[data-bind="camp-presentation.warrior.name"]').count(), 1);
        assert.equal(await page.locator('[data-bind*="four_suit_die"]').count(), 0);
        await select('camp-presentation.warrior.actorId', 's02');
        await go('artwork');
        await tab('artworkTab', 'rooms');
        assert.equal(await page.locator('.field-picture .warrior-hero').count(), 1);
        await go('motion');
        await tab('motionTab', 'cards');
        assert.equal(await page.locator('.fan-card [data-template="standard"]').count(), 4);
        await go('rewards');
        await tab('pool', 'rules');
        assert.equal(await page.locator('[data-bind="rewards.grades.battle.scarce.0"]').count(), 1);
        assert.equal(await page.locator('[data-bind="suit-expedition.bossRareChance"]').count(), 0);
        await go('theme');
        await tab('themeTab', 'layout');
        const original = read('theme').layout.titleY;
        await page.fill('[data-bind="theme.warriorLayout.titleY"]', '230');
        await tab('profession', 'magician');
        assert.equal(await page.inputValue('[data-bind="theme.layout.titleY"]'), String(original));
        await save();
        assert.equal(read('theme').layout.titleY, original);
        assert.equal(read('theme').warriorLayout.titleY, 230);
        assert.equal(read('camp-presentation').warrior.actorId, 's02');
        check(
            'Profession changes reach layout, template, actor, motion and rewards without editing the other layout'
        );
        await click('#save-state');
        await click('#modal [data-action="proofread"]');
        await page.fill('#link-query', '薄壳螺');
        assert.ok((await page.locator('.copy-row:visible').count()) > 0);
        await page.fill('#link-query', '小注突袭');
        assert.ok((await page.locator('.copy-row:visible').count()) > 0);
        await page.keyboard.press('Escape');
        check(
            'Card grid, motion camera, templates, component theme and linked text use current data'
        );
        const pages = await page
            .locator('.workshop-nav a')
            .evaluateAll((items) => items.map((i) => i.dataset.page));
        for (const width of [1440, 390]) {
            await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
            for (const name of pages) {
                await go(name);
                const tabKeys = await page
                    .locator('#main [data-tab-group] [data-ui]')
                    .evaluateAll((items) => items.map((x) => [x.dataset.ui, x.dataset.key]));
                // Profession controls disappear when the parent switches to supplies or camera.
                tabKeys.sort(([a], [b]) => Number(b === 'profession') - Number(a === 'profession'));
                for (const [key, id] of tabKeys) {
                    if (
                        width < 960 &&
                        key === 'suitScope' &&
                        !(await page.locator('.library').isVisible())
                    )
                        await click('[data-action="open-list"]');
                    await tab(key, id);
                    if (width < 960 && key === 'suitScope' && id === 'dirty')
                        await click('.library [data-action="close-list"]');
                    const mismatches = await page.evaluate(() => {
                        const a = document.querySelector('#main');
                        const issues = [];
                        if (
                            a.querySelector(
                                '[src^="/portraits/"],[src^="/media/rooms/"],[data-goto="recipes"],[data-goto="encounters"],[data-goto="enemies"]'
                            )
                        )
                            issues.push('retired binding');
                        if (
                            a.querySelector(
                                '[data-bind^="encounters."],[data-bind^="chapter.initialHealth"],[data-bind^="artwork.rooms."]'
                            )
                        )
                            issues.push('wrong source table');
                        if (document.documentElement.scrollWidth > innerWidth + 1)
                            issues.push('page overflow');
                        for (const el of a.querySelectorAll('input,select,textarea')) {
                            if (
                                !el.offsetWidth ||
                                el.closest('.library,details:not([open]),.segmented')
                            )
                                continue;
                            const b = el.getBoundingClientRect();
                            if (b.left < -3 || b.right > innerWidth + 3)
                                issues.push('control outside window ' + el.dataset.bind);
                        }
                        return issues;
                    });
                    assert.deepEqual(mismatches, [], [width, name, key, id, mismatches].join(' '));
                    report.tabs.push({ width, name, key, id });
                }
                if (width === 390 && ['artwork', 'extraction', 'theme'].includes(name))
                    await shot('narrow-' + name);
            }
        }
        check(
            'Every navigation page and ' +
                report.tabs.length +
                ' tab visits checked for obsolete references and overflow'
        );
        assert.deepEqual(report.errors, []);
        report.passed = true;
    } catch (e) {
        report.failure = String(e.stack);
        await shot('failure').catch(() => {});
        throw e;
    } finally {
        fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
        await browser.close();
        await close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
