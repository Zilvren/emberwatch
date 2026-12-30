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
        const nodesOf = role => page.locator('.terrace-graph [data-role="' + role + '"]');
        const distribution = async () => {
            const result = {};
            for (const role of ['chest','relicChest','monster','elite','boss','campfire','rift','unknown','start'])
                result[role] = await nodesOf(role).count();
            return result;
        };
        const counts = await distribution();
        const size = m.nodes.length;
        const qty = percent => Math.round(size * percent / 100);
        const checkBudget = async (ordinary, relics) => {
            const chest = qty(ordinary), relicChest = qty(relics);
            const monster = counts.monster + counts.chest + counts.relicChest - chest - relicChest;
            assert.deepEqual(await distribution(),{...counts,chest,relicChest,monster});
        };
        const {totalNodes, chestPercent, relicChestPercent} = read('extraction').config;
        assert.equal(size, totalNodes);
        assert.equal(counts.chest, qty(chestPercent));
        assert.equal(counts.relicChest, qty(relicChestPercent));
        const fires = run.view.extractionMap.map.nodes.filter(n => n.role === 'campfire');
        assert.equal(fires.length, 4);
        assert.ok(fires.every(n => n.isLeaf && n.danger === 'low'));
        assert.match(await page.locator('.map-form').innerText(), /低危区支路尽头/);
        const relicSites = async () => nodesOf('relicChest').evaluateAll(nodes => nodes.map(n => n.dataset.node));
        const runRelics = run.view.extractionMap.map.nodes.filter(n => n.role === 'relicChest');
        assert.equal(new Set(runRelics.map(n => n.sectorId)).size, counts.relicChest);
        assert.ok(runRelics.some(n => n.ring === 'outer' && n.danger === 'high'));
        assert.deepEqual(await relicSites(), runRelics.map(n => n.id));
        assert.equal(counts.monster + counts.elite + counts.boss,
            size - counts.unknown - counts.chest - counts.relicChest - counts.campfire - counts.rift - counts.start);
        const summary = await page.locator('.terrain-summary b').allTextContents();
        assert.equal(summary.reduce((total, qty) => total + Number(qty), 0), size);
        await shot('distribution');
        const nodeTotal = page.locator('[data-bind="extraction.config.totalNodes"]');
        await nodeTotal.fill('60');
        assert.equal(await nodesOf('chest').count(), Math.round(60 * chestPercent / 100));
        assert.equal(await nodesOf('relicChest').count(), Math.round(60 * relicChestPercent / 100));
        await nodeTotal.fill(String(size));
        assert.deepEqual(await distribution(), counts);
        await page.fill('[data-bind="extraction.config.chestPercent"]','5');
        await checkBudget(5,relicChestPercent);
        await page.fill('[data-bind="extraction.config.relicChestPercent"]','2');
        await checkBudget(5,2);
        await page.fill('[data-bind="extraction.config.chestPercent"]',String(chestPercent));
        await page.fill('[data-bind="extraction.config.relicChestPercent"]',String(relicChestPercent));
        assert.deepEqual(await distribution(),counts);
        assert.deepEqual(await nodesOf('campfire').evaluateAll(nodes => nodes.map(n => n.dataset.node)),
            fires.map(n => n.id));
        assert.deepEqual(await relicSites(), runRelics.map(n => n.id));
        check('Relic locations match the game again after editing node count and both chest percentages');
        const chest = nodesOf('relicChest').first();
        assert.equal(await page.locator('.terrace-graph [data-inner-link]').count(),
            m.edges.filter(e => e.innerLink).length);
        assert.equal(await chest.locator('[data-glyph=relicChest] image').getAttribute('href'),
            '/studio-art/' + encodeURIComponent(read('terrace').relicSheet.resource));
        await chest.locator('.node-hit').click();
        await page.waitForSelector('.relic-pool');
        assert.equal(await page.locator('.relic-pool [data-relic] .sprite-panel').count(), 9);
        const first = 'extraction.relicChest.items.scale_shield';
        await page.fill('[data-bind="' + first + '.amount"]','7');
        await click('[data-relic=quill_book] label.toggle');
        assert.match(await page.locator('[data-bind="' + first + '.effect"]').inputValue(), /7 点格挡/);
        await shot('relic-chest');
        await click('[data-target=chest-art]');
        await page.waitForSelector('[data-bind="terrace.relicSheet.resource"]');
        assert.equal(await page.locator('[data-chest-crop] image').count(), 2);
        await page.fill('[data-bind="terrace.landmarks.size.relicChest"]', '62');
        await shot('chest-art');
        await tab('artworkTab','relics');
        assert.equal(await page.locator('.relic-bindings .sprite-panel').count(),10);
        await click('[data-target="extraction.relicChest.title"]');
        await page.waitForSelector('.relic-pool');
        assert.equal(await page.isChecked('[data-bind="@relic-pool.quill_book"]'), false);
        await click('[data-target="extraction.config.relicChestPercent"]');
        await page.fill('[data-bind="extraction.config.chestPercent"]', '7');
        await page.fill('[data-bind="extraction.config.relicChestPercent"]', '3');
        await checkBudget(7,3);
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
        const [lead, partner] = read('suit-enemies').pairs[0];
        assert.equal(await page.locator('[data-bind="@assetEnemy"] option[value*="+"][value*="s02"]').count(), 0);
        await select('@assetEnemy', lead + '+' + partner);
        assert.equal(await page.locator('.field-picture .monster-clip').count(), 2);
        await select('@actorSlot', partner);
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
        for (const key of ['weak', 'vulnerable', 'reduction', 'guard', 'armor']) {
            const button = page.locator('[data-target="battle-hud.frames.' + key + '.0"]');
            assert.equal((await button.innerText()).trim(), read('texts').groups.BattleVitals[key]);
            assert.equal(await button.locator('.hud-clip').count(), 1);
        }
        const gap = read('battle-hud').vitals.statusGap === 48 ? 49 : 48;
        await page.fill('[data-bind="battle-hud.vitals.statusGap"]', String(gap));
        await shot('battle-vitals');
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
        assert.equal(read('battle-hud').vitals.statusGap, gap);
        assert.equal(read('card-atlases').paintings.sheets[0].codes[0], 'B2');
        assert.equal(read('terrace').glyphs[1], 'hero');
        assert.equal(read('extraction').relicChest.items.scale_shield.amount,7);
        assert.ok(!read('extraction').relicChest.pool.includes('quill_book'));
        assert.equal(read('terrace').landmarks.size.relicChest,62);
        assert.equal(read('extraction').config.chestPercent, 7);
        assert.equal(read('extraction').config.relicChestPercent, 3);
        check('Both chest percentages, surplus combat encounters, inner passages and relics round-trip');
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
        await tab('motionTab', 'vitals');
        assert.equal(await page.locator('[data-bind^="motion.vitals."]').count(), Object.keys(read('motion').vitals).length);
        const interval = read('motion').vitals.hitGap === .18 ? .19 : .18;
        await page.fill('[data-bind="motion.vitals.hitGap"]', String(interval));
        await click('[data-action="auth-motion"][data-key="double"]');
        await page.waitForFunction(() => document.querySelector('#hit-count')?.textContent === '第 1 击');
        await shot('vital-impact');
        await page.waitForFunction(() => document.querySelector('#hit-count')?.textContent === '第 2 击');
        await click('[data-action="auth-motion"][data-key="rush"]');
        await page.waitForFunction(() => document.querySelector('#hit-count')?.textContent === '第 6 击');
        await tab('motionTab', 'numbers');
        const numbers = read('motion').numbers;
        assert.equal(await page.locator('[data-bind^="motion.numbers."]').count(), Object.keys(numbers).length);
        const lastSize = numbers.finisher === 45 ? 44 : 45;
        await page.fill('[data-bind="motion.numbers.finisher"]', String(lastSize));
        await page.waitForFunction(size => document.querySelector('#damage-floats text:last-child')
            ?.getAttribute('font-size') === String(size), lastSize);
        assert.deepEqual(await page.locator('#damage-floats text').allTextContents(), ['−4', '−6']);
        await shot('damage-numbers');
        await click('[data-action="auth-motion"][data-key="rush"]');
        await page.waitForFunction(() => document.querySelectorAll('#damage-floats text').length === 3);
        await click('[data-action="auth-motion"][data-key="guard"]');
        await page.waitForFunction(() => document.querySelector('#damage-floats text')?.textContent === '完全格挡');
        await tab('motionTab', 'status');
        const status = read('motion').status;
        assert.equal(await page.locator('[data-bind^="motion.status."]').count(), Object.keys(status).length);
        const split = status.split === 4 ? 3.6 : 4;
        await page.fill('[data-bind="motion.status.split"]', String(split));
        await page.waitForSelector('#status-study');
        assert.deepEqual(await page.locator('#status-effects text').allTextContents(), ['1', '4', '2']);
        await shot('status-motion');
        await click('[data-action="auth-motion"][data-key="row"]');
        await page.waitForFunction(() => document.querySelector('#status-effects')?.dataset.playing === 'row'
            && document.querySelectorAll('#status-effects [data-effect]').length === 2);
        await click('[data-action="auth-motion"][data-key="use"]');
        await page.waitForFunction(() => document.querySelectorAll('#status-effects [clip-path]').length === 2);
        await click('[data-action="auth-motion"][data-key="expire"]');
        await page.waitForFunction(() => document.querySelector('#status-effects [data-effect="vulnerable"] text')?.textContent === '3');
        assert.equal(await page.locator('#status-effects [data-effect="weak"]').count(),0);
        await tab('motionTab','strike');
        const strike=read('motion').strike;
        assert.equal(await page.locator('[data-bind^="motion.strike."]').count(), Object.keys(strike).length);
        const beforeCut=await page.locator('#strike-strokes polygon').nth(2).getAttribute('points');
        const cutWidth=strike.width===9?8:9;
        const cutRadius=strike.centerRadius===0.04?0.06:0.04;
        const beforeCenter=await page.locator('#strike-strokes [data-cut]').getAttribute('transform');
        await page.fill('[data-bind="motion.strike.centerRadius"]',String(cutRadius));
        await page.waitForFunction(center => {
            const cut=document.querySelector('#strike-strokes [data-cut]');
            return cut && cut.getAttribute('transform')!==center;
        },beforeCenter);
        await page.fill('[data-bind="motion.strike.width"]',String(cutWidth));
        await page.waitForFunction(points => document.querySelector('#strike-strokes polygon:nth-of-type(3)')
            ?.getAttribute('points')!==points,beforeCut);
        assert.equal(await page.locator('#strike-strokes polygon').count(),4);
        await shot('strike-flash');
        // The blade only lasts a fraction of a second. Observe each rendered path, not a polling interval.
        await page.evaluate(() => {
            const seen = new Map();
            const observer = new MutationObserver(() => {
                const cut = document.querySelector('#strike-strokes [data-cut] polygon');
                if (cut) seen.set(cut.parentElement.dataset.cut, cut.parentElement.getAttribute('transform'));
            });
            observer.observe(document.querySelector('#motion-preview'), {subtree: true, childList: true});
            window.strikePlayback = {seen, observer};
        });
        await click('[data-action="auth-motion"][data-key="streak"]');
        await page.waitForFunction(() => window.strikePlayback.seen.size === 6 &&
            !document.querySelector('#strike-strokes polygon'));
        assert.equal(await page.evaluate(() => {
            const {seen,observer}=window.strikePlayback;
            observer.disconnect();
            delete window.strikePlayback;
            return new Set(seen.values()).size;
        }),6);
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
            4
        );
        assert.equal(await page.locator('#template-matrix .face[data-rarity="red"]').count(), 1);
        await tab('profession', 'warrior');
        assert.equal(await page.locator('#template-matrix .die-divider').count(), 0);
        assert.equal(await page.locator('#template-matrix .warrior-divider[data-rail-frame="11"]').count(), 9);
        assert.equal(await page.locator('#template-matrix .warrior-relic').count(), 9);
        assert.equal(await page.locator('#template-matrix [data-template="supply"] .warrior-relic').count(), 0);
        assert.equal(await page.locator('#template-matrix [data-template="standard"]').count(), 9);
        assert.equal(await page.locator('#template-matrix [data-template="supply"]').count(), 4);
        assert.equal(await page.locator('#template-matrix [data-template="supply"][data-rarity="red"]').count(), 1);
        await click('#template-matrix [data-key="B1"]');
        assert.equal(await page.locator('#main-face [data-template="standard"]').count(), 1);
        const heartURL = '/studio-art/' + encodeURIComponent(read('starting-relic-art').arsenal_heart.resource);
        const heart = page.locator('#main-face .warrior-relic');
        assert.equal(await heart.getAttribute('src'), heartURL);
        await heart.evaluate(img => img.decode());
        await go('journey');
        assert.equal(await page.locator('.relic-source .warrior-relic').getAttribute('src'), heartURL);
        const source = page.locator('[data-bind="starting-relic-art.arsenal_heart.resource"]');
        const art = read('starting-relic-art');
        assert.equal(await source.inputValue(), art.arsenal_heart.resource);
        for (const { resource } of [art.four_suit_die, art.arsenal_heart]) {
            await source.fill(resource);
            await source.blur();
            const icon = page.locator('.relic-source .warrior-relic');
            assert.equal(await icon.getAttribute('src'), '/studio-art/' + encodeURIComponent(resource));
            await icon.evaluate(img => img.decode());
        }
        assert.equal(await page.locator('[data-bind="camp-presentation.warrior.name"]').count(), 1);
        await page.fill('[data-bind="starting-relics.warrior.arsenal_heart.amount"]', '4');
        assert.equal(await page.locator('[data-bind*="four_suit_die"]').count(), 0);
        await select('camp-presentation.warrior.actorId', 's02');
        await go('artwork');
        await tab('artworkTab', 'rooms');
        assert.equal(await page.locator('.field-picture .warrior-hero').count(), 1);
        await go('motion');
        await tab('motionTab', 'cards');
        assert.equal(await page.locator('.fan-card [data-template="standard"]').count(), 4);
        assert.equal(await page.locator('.fan-card .warrior-relic').count(), 4);
        await go('rewards');
        await tab('pool', 'rules');
        assert.equal(await page.locator('[data-bind="rewards.grades.battle.scarce.0"]').count(), 1);
        assert.equal(await page.locator('[data-bind="suit-expedition.bossRareChance"]').count(), 0);
        assert.equal(await page.locator('.supply-rates input[data-bind]').count(), 16);
        const rate = (field) => `[data-bind="rewards.grades.supply.${field}"]`;
        await page.fill(rate('rare.low'), '27');
        await page.fill(rate('scarce.low'), '2.5');
        await page.fill(rate('common.low'), '70');
        await page.fill(rate('red.low'), '1');
        assert.equal(await page.locator('#supply-totals .invalid').count(), 1);
        await page.fill(rate('common.low'), '69.5');
        await page.fill(rate('red.foil'), '12.5');
        assert.equal(await page.locator('#supply-totals .valid').count(), 3);
        assert.match(await page.locator('#probability').innerText(), /红闪 0\.125%/);
        await go('theme');
        await tab('themeTab', 'layout');
        const original = read('theme').layout.titleY;
        await page.fill('[data-bind="theme.warriorLayout.gemSize"]', '48');
        await page.fill('[data-bind="theme.warriorLayout.titleY"]', '230');
        const ratio = await page.locator('#layout-card .warrior-relic').evaluate(img =>
            img.getBoundingClientRect().width / img.closest('.face').getBoundingClientRect().width);
        assert.ok(Math.abs(ratio - 48 / 224) < 0.001, `warrior relic width: ${ratio}`);
        await tab('profession', 'magician');
        assert.equal(await page.inputValue('[data-bind="theme.layout.titleY"]'), String(original));
        await save();
        assert.equal(read('theme').layout.titleY, original);
        assert.equal(read('theme').warriorLayout.titleY, 230);
        assert.equal(read('theme').warriorLayout.gemSize, 48);
        assert.equal(read('rewards').grades.supply.red.foil, 12.5);
        assert.equal(read('rewards').grades.supply.common.low, 69.5);
        assert.equal(read('rewards').grades.supply.red.low, 1);
        assert.equal(read('camp-presentation').warrior.actorId, 's02');
        assert.equal(read('starting-relics').warrior.arsenal_heart.amount, 4);
        assert.equal(read('motion').vitals.hitGap, interval);
        assert.equal(read('motion').numbers.finisher, lastSize);
        assert.equal(read('motion').status.split, split);
        assert.equal(read('motion').strike.width,cutWidth);
        assert.equal(read('motion').strike.centerRadius,cutRadius);
        check(
            'Profession changes reach layout, template, actor, motion and rewards without editing the other layout'
        );
        await page.reload();
        await page.waitForSelector('#main[aria-busy=false]');
        await go('rewards');
        await tab('pool', 'rules');
        assert.equal(await page.inputValue(rate('red.foil')), '12.5');
        assert.equal(await page.inputValue(rate('red.low')), '1');
        assert.match(await page.locator('#probability').innerText(), /红闪 0\.125%/);
        check('Supply odds, totals and conditional foil rates survive save and reload');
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
