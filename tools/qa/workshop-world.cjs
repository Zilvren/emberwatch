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
    const checkMagicianArt = async () => {
        const role = read('camp-presentation').magician;
        for (const [selector, file] of [['.role-figure', role.figure], ['.role-room', role.background]]) {
            const image = page.locator('.role-art ' + selector);
            assert.equal(await image.count(), file ? 1 : 0);
            if (!file) continue;
            assert.equal(await image.getAttribute('src'), '/studio-interface/' + encodeURIComponent(file));
            await image.evaluate((img) => img.decode());
            assert.ok(await image.isVisible());
        }
    };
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
        if (response.status() !== 200) assert.fail(response.status() + ' ' + (await response.text()).slice(0, 250));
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
        const m = buildParchmentMapView(run.view, 1440, 900);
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
        assert.deepEqual(
            await page.locator('.terrace-graph [data-glyph=gate], .terrace-graph [data-glyph=gateHigh]')
                .evaluateAll(nodes => nodes.map(node => node.dataset.glyph)),
            m.gates.map(gate => gate.targetDanger === 'high' ? 'gateHigh' : 'gate')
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
        for (const id of ['salvage_magnet', 'survey_map']) {
            const toggle = page.locator(`[data-bind="@relic-pool.${id}"]`);
            assert.equal(await toggle.isDisabled(), true);
            assert.equal(await toggle.isChecked(), false);
            assert.equal(await page.locator(`[data-relic="${id}"] .sprite-panel`).isVisible(), true);
        }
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
        await tab('profession', 'magician');
        const lights = read('shoulder-lighting').magician;
        const channels = page.locator('[data-bind^="shoulder-lighting.magician.scenes."]');
        const fields = read('terrace').battlefields;
        const order = [fields.default, ...fields.regions.map((r) => r.painting), 'depths'];
        for (const name of order) {
            await click('[data-kind="field"][data-key="' + name + '"]');
            await page.locator('.scene-backdrop').evaluate((el) => el.decode());
            const url = decodeURIComponent(
                await page.locator('.scene-backdrop').getAttribute('src')
            );
            assert.ok(url.endsWith('/' + name), url);
            const values = await channels.evaluateAll(nodes => nodes.map(node => [node.dataset.bind, Number(node.value)]));
            assert.equal(values.length, name === 'depths' ? 0 : 16);
            for (const [path, value] of values) {
                const [, , , room, group, index] = path.split('.');
                assert.equal(room, name);
                assert.equal(value, lights.scenes[name][group][index]);
            }
        }
        await click('[data-kind="field"][data-key="' + chosen + '"]');
        await tab('profession', 'warrior');
        assert.equal(await channels.count(), 0);
        await tab('profession', 'magician');
        const lightKey = 'shoulder-lighting.magician.scenes.' + chosen + '.reflected.0';
        const reflection = lights.scenes[chosen].reflected[0] === -0.023 ? -0.021 : -0.023;
        const lightInput = '[data-bind="' + lightKey + '"]';
        await page.fill(lightInput, String(reflection));
        await page.locator(lightInput).blur();
        await shot('magician-light');
        await click('[data-target="shoulder-lighting.magician.scenes.' + chosen + '.openSky.0"]');
        await page.fill('.inspect-tools input', '地面反光红');
        await page.waitForSelector('#config-fields ' + lightInput);
        assert.equal(await channels.count(), order.length - 1);
        assert.equal(Number(await page.inputValue(lightInput)), reflection);
        await page.fill('.inspect-tools input', '魔术师受光材质');
        await page.waitForSelector('[data-bind="shoulder-lighting.magician.effect"]:disabled');
        await go('artwork');
        await tab('artworkTab', 'rooms');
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
        const ambience = read('terrace').ambience;
        const forest = read('terrace').forest;
        for (const k of ['near','middle','far']) {
            const field = page.locator('[data-bind="terrace.forest.' + k + '"]');
            assert.equal(await field.isChecked(),forest[k]);
            await field.click();
            forest[k] = !forest[k];
            assert.equal(await page.locator('.field-inset [data-forest="' + k + '"]').count(),Number(forest[k]));
        }
        // Keep one visible for the map preview.
        if (!forest.far) {
            await page.locator('[data-bind="terrace.forest.far"]').click();
            forest.far = true;
        }
        await page.waitForSelector('.field-inset [data-forest="far"][href^="blob:"]');
        const mapUI = read('terrace').interface;
        for (const [key, value] of Object.entries(mapUI)) {
            const field = page.locator('[data-bind="terrace.interface.' + key + '"]');
            assert.equal(Number(await field.inputValue()), value);
        }
        mapUI.transparency = mapUI.transparency === 52 ? 40 : 52;
        for (const [key, testValue] of Object.entries({
            reachLight: 135, hoverScale: 1.16, flagWind: .76, paperBrightness: 85,
            travelSeconds: .38, unlockSeconds: .36, revealSeconds: .68,
        })) {
            const input = page.locator('[data-bind="terrace.interface.' + key + '"]');
            mapUI[key] = testValue;
            await input.fill(String(testValue));
            await input.blur();
        }
        const plate = page.locator('[data-bind="terrace.interface.transparency"]');
        await plate.fill(String(mapUI.transparency));
        await plate.blur();
        const weather = page.locator('[data-bind^="terrace.ambience."]');
        assert.equal(await weather.count(), Object.keys(ambience).length);
        for (const [key, value] of Object.entries(ambience)) {
            const field = page.locator('[data-bind="terrace.ambience.' + key + '"]');
            assert.equal(Number(await field.inputValue()), value);
            ambience[key] = value === 0.49 ? 0.63 : 0.49;
            await field.fill(String(ambience[key]));
            await field.blur();
        }
        await shot('terrain-motion');
        await go('config');
        await click('[data-action=inspect-table][data-key=terrace]');
        await page.fill('.inspect-tools input', '地图青石横栏透明度');
        assert.equal(Number(await page.inputValue('#config-fields [data-bind="terrace.interface.transparency"]')), mapUI.transparency);
        await page.fill('.inspect-tools input', '近景树林');
        const near = page.locator('#config-fields [data-bind="terrace.forest.near"]');
        assert.equal(await near.isChecked(),forest.near);
        for (const [key, label] of [['water', '湖面波光'], ['trees', '树冠摇曳']]) {
            await page.fill('.inspect-tools input', label);
            await page.waitForSelector('#config-fields [data-bind="terrace.ambience.' + key + '"]');
            assert.equal(await weather.count(), 1);
            assert.equal(Number(await weather.first().inputValue()), ambience[key]);
        }
        await go('artwork');
        await tab('artworkTab', 'map');
        assert.equal(
            await page.locator('[data-kind="icon"]').count(),
            read('terrace').glyphs.length
        );
        const navAtlas = read('terrace');
        assert.ok(!navAtlas.glyphs.includes('floor'));
        for (const key of ['deck', 'bag', 'settings', 'overview', 'locate', 'legend', 'gateHigh']) {
            const slot = navAtlas.glyphs.indexOf(key);
            assert.ok(slot >= 0, 'Missing map control ' + key);
            const { tile, columns } = navAtlas;
            const icon = page.locator('[data-kind="icon"][data-key="' + key + '"] .terrace-icon');
            assert.equal(await icon.getAttribute('viewBox'), [
                (slot % columns) * tile + 2, Math.floor(slot / columns) * tile + 2, tile - 4, tile - 4,
            ].join(' '));
        }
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
        await checkMagicianArt();
        const desk = page.locator('[data-key="行者桌案.png"] img');
        await desk.scrollIntoViewIfNeeded();
        assert.deepEqual(await desk.evaluate(async img => {
            await img.decode();
            return [img.naturalWidth,img.naturalHeight];
        }), [2560,1440]);
        const copy = read('texts').groups.TitleScreen;
        for (const id of ['continue','new','settings','quit'])
            assert.equal(await page.locator('[data-bind="texts.groups.TitleScreen.' + id + '"]').inputValue(), copy[id]);
        await page.fill('[data-bind="texts.groups.TitleScreen.continue"]', '继续上次旅程');
        check('Title screen shares the 2K desk and all four menu captions with the workshop');
        await select('camp-presentation.lighting', 'night');
        assert.match(await page.locator('#camp-illustration img').getAttribute('src'), /night/);
        await shot('camp');
        await tab('artworkTab', 'hud');
        assert.equal(
            await page.locator('.hud-clip').count(),
            Object.keys(read('battle-hud').frames).length
        );
        const battleAtlas = read('battle-hud');
        const swordSources = {};
        for (const key of ['swords', 'sword', 'cards', 'bag', 'map', 'settings']) {
            const icon = page.locator('[data-target="battle-hud.frames.' + key + '.0"] .hud-clip');
            assert.equal(await icon.getAttribute('viewBox'),
                battleAtlas.frames[key].map(n => n * battleAtlas.density).join(' '));
            if (key === 'sword' || key === 'swords')
                swordSources[key] = await icon.locator('image').getAttribute('href');
        }
        await shot('navigation-atlas');
        check('Map and battle navigation previews use the native sprite rectangles');
        const rail = page.locator('img[alt="地表青石顶板"]');
        await rail.evaluate(img => img.decode());
        assert.ok(await rail.evaluate(img => img.naturalWidth > img.naturalHeight));
        assert.equal(+await rail.evaluate(img => img.style.opacity), 1 - battleAtlas.navigation.transparency / 100);
        const navigationSizes = { ...battleAtlas.navigation, transparency: 45, iconSize: 52, touchIconSize: 58 };
        for (const [key, size] of Object.entries(navigationSizes)) {
            if (key === 'stoneRail') continue;
            const field = page.locator('[data-bind="battle-hud.navigation.' + key + '"]');
            assert.equal(await field.inputValue(), String(battleAtlas.navigation[key]));
            await field.fill(String(size));
        }
        for (const key of ['weak', 'vulnerable', 'reduction', 'guard', 'armor']) {
            const button = page.locator('[data-target="battle-hud.frames.' + key + '.0"]');
            assert.equal((await button.innerText()).trim(), read('texts').groups.BattleVitals[key]);
            assert.equal(await button.locator('.hud-clip').count(), 1);
        }
        const gap = read('battle-hud').vitals.statusGap === 48 ? 49 : 48;
        const period = read('battle-hud').magician.breathSeconds === 3.2 ? 3.6 : 3.2;
        const dieOffset = read('battle-hud').magician.buttonOffset === 94 ? 98 : 94;
        assert.ok((await page.locator('#main').innerText()).includes('战斗骰与能量球中心距离'));
        const openLight = read('battle-hud').magician.openLight === 2 ? 1 : 2;
        await page.fill('[data-bind="battle-hud.magician.openLight"]', String(openLight));
        const glowRise = read('battle-hud').magician.glowRiseSeconds === .64 ? .76 : .64;
        await page.fill('[data-bind="battle-hud.magician.glowRiseSeconds"]', String(glowRise));
        const rollHeight = read('battle-hud').magician.rollHeight === 26 ? 24 : 26;
        await page.fill('[data-bind="battle-hud.magician.rollHeight"]', String(rollHeight));
        const rowGap = read('battle-hud').vitals.statusRowGap === 36 ? 38 : 36;
        await page.fill('[data-bind="battle-hud.magician.buttonOffset"]', String(dieOffset));
        await page.fill('[data-bind="battle-hud.vitals.statusRowGap"]', String(rowGap));
        assert.equal(await page.locator('.suit-mark').count(), 11);
        assert.ok(await page.getByText('红色裂筹显示尚未使用的亏损筹码', { exact: false }).isVisible());
        assert.equal(await page.locator('.full-suit-glow').count(), 5);
        assert.equal(await page.locator('.suit-picker-sample .picker-print').count(), 4);
        assert.equal(await page.locator('.suit-picker-sample .picker-token').count(), 1);
        assert.equal(await page.locator('.suit-picker-sample .hand-preview').count(),4);
        assert.equal(await page.locator('.suit-picker-sample .badge, .suit-picker-sample .cloth').count(),0);
        const pickerLift = read('battle-hud').magician.pickerLift === 29 ? 24 : 29;
        const choiceGap = read('battle-hud').magician.choiceGap === 39 ? 42 : 39;
        const choiceMuted = read('battle-hud').magician.choiceMuted === 112 ? 117 : 112;
        await page.fill('[data-bind="battle-hud.magician.choiceGap"]',String(choiceGap));
        await page.fill('[data-bind="battle-hud.magician.choiceMuted"]',String(choiceMuted));
        const pickerPose = () => page.locator('.suit-picker-sample .marked').first().getAttribute('style');
        const startPose = await pickerPose();
        await page.fill('[data-bind="battle-hud.magician.pickerLift"]',String(pickerLift));
        await page.fill('[data-bind="battle-hud.magician.breathSeconds"]', String(period));
        assert.notEqual(await pickerPose(),startPose);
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
        assert.equal(read('texts').groups.TitleScreen.continue, '继续上次旅程');
        assert.deepEqual(read('terrace').ambience, ambience);
        assert.deepEqual(read('terrace').forest, forest);
        assert.deepEqual(read('terrace').interface, mapUI);
        check('地图青石横栏与节点显示设置可编辑、检索和保存回读');
        check('星辉高台的底画动效支持编辑、检索和保存回读');
        lights.scenes[chosen].reflected[0] = reflection;
        assert.deepEqual(read('shoulder-lighting').magician, lights);
        check('每处地表场景的魔术师受光支持编辑、检索和保存，切换战士或地下隐藏控件');
        assert.equal(read('camp-presentation').lighting, 'night');
        assert.equal(read('battle-hud').vitals.statusGap, gap);
        assert.deepEqual(read('battle-hud').navigation, navigationSizes);
        check('Battle navigation display sizes round-trip independently of the atlas');
        assert.equal(read('battle-hud').magician.breathSeconds, period);
        assert.equal(read('battle-hud').magician.buttonOffset, dieOffset);
        assert.equal(read('battle-hud').magician.openLight, openLight);
        assert.equal(read('battle-hud').magician.pickerLift, pickerLift);
        assert.equal(read('battle-hud').magician.choiceGap,choiceGap);
        assert.equal(read('battle-hud').magician.choiceMuted,choiceMuted);
        assert.equal(read('battle-hud').magician.glowRiseSeconds, glowRise);
        assert.equal(read('battle-hud').magician.rollHeight, rollHeight);
        assert.equal(read('battle-hud').vitals.statusRowGap, rowGap);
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
        await tab('motionTab', 'title');
        const titleMotion = read('motion').title;
        assert.equal(await page.locator('[data-bind^="motion.title."]').count(), Object.keys(titleMotion).length);
        const travel = titleMotion.wallTravel === 28 ? 32 : 28;
        await page.fill('[data-bind="motion.title.wallTravel"]',String(travel));
        const mistSpeed = titleMotion.mistSpeed === 10 ? 8 : 10;
        const twinkle = titleMotion.twinkleStrength === 0.8 ? 1 : 0.8;
        await page.fill('[data-bind="motion.title.mistSpeed"]',String(mistSpeed));
        await page.fill('[data-bind="motion.title.twinkleStrength"]',String(twinkle));
        await click('[data-action="auth-motion"][data-key="ambient"]');
        const deskPreview = page.locator('#desk-atmosphere');
        await deskPreview.hover({position:{x:50,y:50}});
        await page.waitForFunction(() => {
            const c = document.querySelector('#desk-atmosphere');
            const ctx = c.getContext('2d');
            return c.parentElement.style.transform && ctx.getImageData(1308,626,1,1).data[3] > 0 &&
                ctx.getImageData(1016,206,1,1).data[3] > 0;
        });
        await shot('title-motion');
        await click('[data-action="auth-motion"][data-key="static"]');
        assert.equal(await deskPreview.evaluate(c => c.getContext('2d').getImageData(1308,626,1,1).data[3]), 0);
        await tab('motionTab', 'camera');
        assert.ok(await page.locator('#zoom-mini .terrace-graph').count());
        await tab('motionTab', 'dye');
        const dyeTiming = read('motion').dye;
        const inkTime = dyeTiming.duration === .75 ? .76 : .75;
        assert.equal(await page.locator('[data-bind^="motion.dye."]').count(), Object.keys(dyeTiming).length);
        await page.fill('[data-bind="motion.dye.duration"]',String(inkTime));
        await click('[data-action="auth-motion"][data-key="inspect"]');
        await page.waitForFunction(() => {
            const canvas = document.querySelector('.dye-card canvas');
            return canvas && canvas.getContext('2d').getImageData(140,145,70,75).data
                .some((v,i) => i%4===3 && v>40);
        });
        await shot('card-dye');
        assert.equal(await page.locator('.dye-card .face > canvas[data-ink] ~ .badge').count(), 1);
        assert.equal(await page.locator('.dye-card > canvas[data-drop]').count(), 1);
        await page.waitForSelector('.dye-card [data-die-suit="♥"]');
        for (const suit of ['♠', '♦', '♣']) {
            await click('[data-action="auth-motion"][data-key="'+suit+'"]');
            await page.waitForSelector('.dye-card [data-die-suit="'+suit+'"]');
        }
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
        const tearDuration = status.tearDuration === .46 ? .48 : .46;
        await page.fill('[data-bind="motion.status.tearDuration"]', String(tearDuration));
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
        await click('[data-action="auth-motion"][data-key="tear"]');
        await page.waitForFunction(() => document.querySelectorAll('#status-effects [data-effect="stake"] image').length === 2);
        const chipHeight = status.chipHeight === 62 ? 64 : 62;
        await page.fill('[data-bind="motion.status.chipHeight"]', String(chipHeight));
        await click('[data-action="auth-motion"][data-key="chip-slow"]');
        await page.waitForFunction(() => document.querySelectorAll('#status-effects [data-chip-drop]').length === 2);
        await shot('chip-fall');
        await page.waitForFunction(() => !document.querySelector('#status-effects [data-chip-drop]') &&
            document.querySelector('#status-effects [data-effect="chips"] text')?.textContent==='8');
        await click('[data-action="auth-motion"][data-key="chip-one"]');
        await page.waitForFunction(() => document.querySelector('#status-effects [data-chip-drop]'));
        await page.waitForFunction(() => document.querySelector('#status-effects [data-effect="chips"] text')?.textContent==='7');
        const chipEase = status.chipCountEase === .68 ? .67 : .68;
        await page.fill('[data-bind="motion.status.chipCountEase"]',String(chipEase));
        await click('[data-action="auth-motion"][data-key="chip-many"]');
        await page.waitForFunction(() => document.querySelector('#status-effects [data-effect="chips"] text')?.textContent==='10');
        await page.waitForFunction(() => document.querySelector('#status-effects [data-effect="chips"] text')?.textContent==='14');
        await tab('motionTab','healing');
        const recovery = read('motion').healing;
        assert.equal(await page.locator('[data-bind^="motion.healing."]').count(), Object.keys(recovery).length);
        const heightBefore = await page.locator('#recovery-bar').getAttribute('transform');
        const pulse = recovery.pulse === 0.1 ? 0.2 : 0.1;
        await page.fill('[data-bind="motion.healing.pulse"]', String(pulse));
        await page.waitForFunction(before => {
            const bar = document.querySelector('#recovery-bar');
            return bar && bar.getAttribute('transform') !== before;
        }, heightBefore);
        assert((await page.locator('#recovery-edge polygon').count()) > 0);
        await shot('healing-feedback');
        await click('[data-action="auth-motion"][data-key="limit"]');
        await page.waitForFunction(({max, width}) => {
            const value = document.querySelector('#recovery-value');
            // The real HP counter updates before the first visible sliver and pulse.
            return Number(value?.textContent) === max &&
                Number(document.querySelector('#recovery-clip')?.getAttribute('width')) === width &&
                document.querySelector('#recovery-bar')?.getAttribute('transform') === 'scale(1 1)' &&
                !document.querySelector('#recovery-edge polygon');
        }, {max:read('suit-expedition').startingHealth, width:read('battle-hud').vitals.barWidth});
        assert.equal(await page.locator('#recovery-bar').getAttribute('transform'), 'scale(1 1)');
        await tab('motionTab','guard');
        const guardTiming = read('motion').guard;
        assert.equal(await page.locator('[data-bind^="motion.guard."]').count(), Object.keys(guardTiming).length);
        const firstPlate = page.locator('#guard-demo [data-piece="0"]');
        const previousTransform = await firstPlate.getAttribute('transform');
        const plateReach = guardTiming.reach === 9 ? 10 : 9;
        await page.fill('[data-bind="motion.guard.reach"]',String(plateReach));
        await page.waitForFunction((before)=>{
            const plate=document.querySelector('#guard-demo [data-piece="0"]');
            return plate && plate.getAttribute('transform')!==before;
        },previousTransform);
        assert.equal(await page.locator('#guard-demo [data-piece]').count(),3);
        await shot('guard-assembly');
        await click('[data-action="auth-motion"][data-key="inspect"]');
        await page.waitForFunction(()=>document.querySelector('#guard-demo')?.dataset.phase==='stack');
        assert.equal(await page.locator('#guard-demo [data-piece]').count(),0);
        assert.equal(await page.locator('#guard-value').textContent(),'10');
        await page.waitForFunction(()=>document.querySelector('#guard-demo')?.dataset.phase==='absorb');
        assert.equal(await page.locator('#guard-value').textContent(),'5');
        await page.waitForFunction(()=>document.querySelector('#guard-demo')?.dataset.phase==='break');
        assert.equal(await page.locator('#guard-value').count(),0);
        await tab('motionTab','turnBanner');
        const banner=read('motion').turnBanner;
        assert.equal(await page.locator('[data-bind^="motion.turnBanner."]').count(),Object.keys(banner).length);
        const title=page.locator('#turn-banner-demo');
        const lastFacet=title.locator('polygon').last();
        const originalLine=await lastFacet.getAttribute('points');
        const bannerReach=banner.reach===91?103:91;
        await page.fill('[data-bind="motion.turnBanner.reach"]', String(bannerReach));
        await page.waitForFunction(prev=>Array.from(document.querySelectorAll('#turn-banner-demo polygon')).at(-1)?.getAttribute('points')!==prev,originalLine);
        await click('[data-action="auth-motion"][data-key="inspect"]');
        await page.waitForFunction(()=>document.querySelector('#turn-banner-demo')?.dataset.side==='enemy');
        await page.waitForFunction(()=>document.querySelector('#turn-banner-demo[data-side="player"] g')?.getAttribute('opacity')==='1');
        assert.match(await title.textContent(),/2/);
        await shot('turn-banner');
        await tab('motionTab','victory');
        const victory=read('motion').victory;
        assert.equal(await page.locator('[data-bind^="motion.victory."]').count(),Object.keys(victory).length);
        const veil=victory.veil===0.74?0.69:0.74;
        await page.fill('[data-bind="motion.victory.veil"]',String(veil));
        await page.waitForFunction(v=>Number(document.querySelector('#victory-demo [data-shade]')?.style.opacity)===v,veil);
        const listGap= victory.listGap===68 ? 64 : 68;
        await page.fill('[data-bind="motion.victory.listGap"]',String(listGap));
        await click('[data-action="auth-motion"][data-key="list"]');
        await page.waitForFunction(()=>document.querySelector('#victory-demo[data-mode="list"] [data-list]')?.style.opacity>0.8);
        const rows=page.locator('#victory-demo [data-list-row]');
        assert.equal(await rows.count(),2);
        const topRow=await rows.first().getAttribute('transform');
        assert.equal(await rows.last().getAttribute('transform'),'translate(0 '+(listGap+34-196)+')');
        await shot('victory-list');
        await click('[data-action="auth-motion"][data-key="single"]');
        await page.waitForFunction(()=>document.querySelector('#victory-demo')?.dataset.mode==='single');
        assert.equal(await rows.count(),1);
        assert.equal(await rows.first().getAttribute('transform'),topRow);
        const meadow=read('battle-breeze').scavenge;
        const windSpeed=meadow.windSpeed===0.8 ? 1 : 0.8;
        await page.fill('[data-bind="battle-breeze.scavenge.windSpeed"]',String(windSpeed));
        await click('[data-action="auth-motion"][data-key="scavenge"]');
        await page.waitForFunction(()=>{
            const canvas=document.querySelector('#victory-demo [data-blooms]');
            if (!canvas) return false;
            const patch=canvas.getContext('2d').getImageData(1145,1292,80,50).data;
            if (!patch.some(channel=>channel>200)) return false;
            if (!canvas.firstPatch) canvas.firstPatch=patch;
            return patch.some((channel,i)=>Math.abs(channel-canvas.firstPatch[i])>18);
        });
        await page.waitForFunction(()=>document.querySelector('#victory-demo[data-mode="scavenge"] [data-list]')?.style.opacity>0.9);
        assert.ok((await page.locator('#victory-demo [data-list]').textContent()).includes(read('texts').groups.Victory.scavenge));
        const bag = page.locator('#victory-demo [data-clip="pack"]');
        const { pack } = from('presentation/effects/RewardArt').rewardClips;
        const { cellWidth, cellHeight } = pack.raster;
        const bagRatio = await bag.evaluate(node => node.getBoundingClientRect().width / node.getBoundingClientRect().height);
        assert.ok(Math.abs(bagRatio - cellWidth / cellHeight) < 0.01);
        assert.equal(await bag.evaluate(node => node.style.backgroundSize),
            `${pack.columns * 100}% ${Math.ceil(pack.frames / pack.columns) * 100}%`);
        await shot('scavenge-list');
        await click('[data-action="auth-motion"][data-key="hover"]');
        await page.waitForFunction(()=>document.querySelectorAll('#victory-demo[data-mode="hover"] [data-offer] .face').length===3);
        await page.waitForFunction(()=>document.querySelectorAll('#victory-demo [data-offer]')[0]?.style.opacity>0 && Number(document.querySelectorAll('#victory-demo [data-offer]')[1]?.style.opacity)===1 && Number(document.querySelectorAll('#victory-demo [data-offer]')[0]?.style.opacity)<0.95);
        await shot('victory-hover');
        await click('[data-action="auth-motion"][data-key="supply"]');
        await page.waitForFunction(()=>document.querySelectorAll('#victory-demo[data-mode="supply"] [data-offer] [data-template="supply"]').length===3);
        assert.deepEqual(await page.locator('#victory-demo [data-clip]').evaluateAll(nodes=>nodes.map(n=>n.dataset.clip)),['rare','scarce','red']);
        await page.waitForFunction(() => {
            const layers = document.querySelectorAll('#victory-demo reward-light');
            return layers.length === 3 && Array.from(layers).every(n => {
                if (!n.halo?.naturalWidth || n.index < 0) return false;
                if (n.firstSample === undefined) n.firstSample = n.index;
                if (n.index === n.firstSample) return false;
                // The blue reflection has a short blank interval between passes.
                const [canvas] = n.querySelectorAll('canvas');
                const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
                return data.some((value, i) => i % 4 === 3 && value > 80);
            });
        });
        assert.deepEqual(await page.locator('#victory-demo reward-light').evaluateAll(nodes => nodes.map(n => {
            const [canvas] = n.querySelectorAll('canvas');
            return [n.halo.naturalWidth, canvas.width, canvas.height, n.layers.length];
        })), [[288,288,404,2], [336,816,912,1], [408,816,912,1]]);
        assert.equal(await page.locator('#victory-demo [data-foot]').textContent(),read('texts').groups.Victory.skip);
        await shot('victory-supply');
        await tab('motionTab','defeat');
        const loss=read('motion').defeat;
        assert.equal(await page.locator('[data-bind^="motion.defeat."]').count(),Object.keys(loss).length);
        const stack=loss.stackOffset===14?12:14;
        await page.fill('[data-bind="motion.defeat.stackOffset"]',String(stack));
        await page.waitForFunction(()=>document.querySelectorAll('#defeat-demo [data-print]').length===8);
        await shot('defeat-stack');
        await click('[data-action="auth-motion"][data-key="small"]');
        await page.waitForFunction(()=>document.querySelectorAll('#defeat-demo[data-mode="small"] [data-print]').length===3);
        await tab('motionTab','intent');
        const intent=read('motion').intent;
        for (const [id, key] of [['intent-sword','sword'], ['intent-rest','swords']]) {
            const cell = page.locator('#' + id + ' svg');
            assert.equal(await cell.getAttribute('viewBox'),
                battleAtlas.frames[key].map(n => n * battleAtlas.density).join(' '));
            assert.equal(await cell.locator('image').getAttribute('href'),
                swordSources[key]);
        }
        check('Both animated blades and the resting pair share the battle atlas in the motion preview');
        assert.equal(await page.locator('[data-bind^="motion.intent."]').count(), Object.keys(intent).length);
        const swordReach=intent.reach===12?11.5:12;
        const blade=page.locator('#intent-demo [data-blade="1"]');
        const swordPose=await blade.getAttribute('transform');
        await page.fill('[data-bind="motion.intent.reach"]',String(swordReach));
        await page.waitForFunction(previous=>document.querySelector('#intent-demo [data-blade="1"]')?.getAttribute('transform')!==previous,swordPose);
        await click('[data-action="auth-motion"][data-key="inspect"]');
        await page.waitForFunction(()=>document.querySelector('#intent-demo polygon'));
        await shot('intent-contact');
        await page.waitForFunction(()=>document.querySelector('#intent-demo use[href="#intent-rest"]'));
        await tab('motionTab','breakthrough');
        const breakthrough=read('motion').breakthrough;
        assert.equal(await page.locator('[data-bind^="motion.breakthrough."]').count(), Object.keys(breakthrough).length);
        const finishShape=page.locator('#strike-strokes [data-cut="2"] polygon').nth(2);
        const previousEdge=await finishShape.getAttribute('points');
        const heavyWidth=breakthrough.heavyWidth===1.5?1.55:1.5;
        await page.fill('[data-bind="motion.breakthrough.heavyWidth"]',String(heavyWidth));
        await page.waitForFunction(before=>{
            const part=document.querySelector('#strike-strokes [data-cut="2"] polygon:nth-of-type(3)');
            return part && part.getAttribute('points')!==before;
        },previousEdge);
        assert.equal(await page.locator('#strike-strokes [data-cut]').count(),2);
        await shot('breakthrough');
        await click('[data-action="auth-motion"][data-key="inspect"]');
        await page.waitForFunction(()=>document.querySelectorAll('#strike-strokes [data-cut]').length===1);
        await page.waitForFunction(()=>document.querySelectorAll('#strike-strokes [data-cut]').length===2);
        await page.waitForFunction(()=>document.querySelectorAll('#strike-strokes [data-cut]').length===0);
        // The multi-hit preview must render every beat, including the closing pair.
        await page.evaluate(()=>{
            const seen=new Set();
            const observer=new MutationObserver(()=>{
                for(const el of document.querySelectorAll('#strike-strokes [data-cut]'))
                    if(el.querySelector('polygon'))seen.add(Number(el.dataset.cut));
            });
            observer.observe(document.querySelector('#motion-preview'),{childList:true,subtree:true});
            window.multiStrokeSample={seen,observer};
        });
        await click('[data-action="auth-motion"][data-key="8"]');
        await page.waitForFunction(()=>window.multiStrokeSample.seen.has(8)&&!document.querySelector('#strike-strokes [data-cut]'));
        assert.deepEqual(await page.evaluate(()=>{
            const {seen,observer}=window.multiStrokeSample;
            observer.disconnect();
            delete window.multiStrokeSample;
            return [...seen].sort((a,b)=>a-b);
        }),[1,2,3,4,5,6,7,8]);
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
        await tab('themeTab', 'layers');
        await select('@tint-group', 'CardDye');
        assert.equal(await page.locator('[data-swatch^="theme.layers.CardDye."]').count(),
            Object.keys(read('theme').layers.CardDye).length);
        const inkColor = read('theme').layers.CardDye.heartInk === '#ab2441' ? '#ab2442' : '#ab2441';
        await page.fill('[data-field="theme.layers.CardDye.heartInk"]', inkColor);
        await select('@tint-group', 'CardHoverTooltip');
        const notesPalette = read('theme').layers.CardHoverTooltip;
        assert.equal(await page.locator('[data-swatch^="theme.layers.CardHoverTooltip."]').count(),
            Object.keys(notesPalette).length);
        const notesTitle = notesPalette.title === '#edcf9e' ? '#edcf9f' : '#edcf9e';
        await page.fill('[data-field="theme.layers.CardHoverTooltip.title"]', notesTitle);
        assert.equal(await page.locator('.card-note-stack').evaluate(node =>
            getComputedStyle(node).getPropertyValue('--note-title').trim()), notesTitle);
        if (read('motion').cards.tooltipCount >= 2) assert.equal(await page.locator('.card-note .note-active').count(), 1);
        assert.ok(await page.locator('.card-note .note-head').first().evaluate(head =>
            head.offsetHeight <= head.querySelector('strong').offsetHeight + 1));
        await shot('magician-hover-notes');
        await tab('themeTab', 'card');
        assert.equal(
            await page.locator('.tone-card .die-divider').getAttribute('data-die-frame'),
            String(suitDividerIndex('♠', true))
        );
        const handSize = read('theme').card.suitHandSize;
        const handInput = '[data-bind="theme.card.suitHandSize"]';
        const stepInput = '[data-bind="theme.card.suitHandStep"]';
        const stepSize = read('theme').card.suitHandStep;
        const selectPreview = code => page.selectOption('[data-bind="@tone-card"]',code);
        const shownSize = () => page.locator('.tone-card .hand-preview').evaluate(face => {
            const ink = face.querySelector('.printed-rule > span');
            return Math.round(parseFloat(getComputedStyle(ink).fontSize) * 174 / face.clientWidth * 10) / 10;
        });
        await selectPreview('34');
        assert.equal(await shownSize(), handSize);
        await selectPreview('B1');
        assert.equal(await shownSize(), handSize+3*stepSize);
        const editedStep=stepSize===.5?1:.5;
        await page.fill(stepInput,String(editedStep));
        await page.locator(stepInput).blur();
        assert.equal(await shownSize(),handSize+3*editedStep);
        await selectPreview('34');
        const editedSize = handSize === 10.5 ? 11 : 10.5;
        await page.fill(handInput, String(editedSize));
        await page.locator(handInput).blur();
        assert.equal(await shownSize(), editedSize);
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
        assert.equal(await page.locator('.role-art').count(), 0);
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
        await click('[data-action="auth-motion"][data-key="notes"]');
        const notes = page.locator('#motion-preview .card-note');
        const settings = read('motion').cards;
        assert.ok(await notes.count() >= 1 && await notes.count() <= settings.tooltipCount);
        assert.ok(await notes.locator('.note-meta').count() > 0);
        assert.ok(!(await notes.allTextContents()).join('').includes('当令'));
        assert.ok(await notes.first().evaluate(node =>
            node.getBoundingClientRect().top >= node.closest('.motion-bed').getBoundingClientRect().top));
        const bodyField = page.locator('[data-bind="motion.cards.tooltipBodySize"]');
        const notesSize = settings.tooltipBodySize === 18 ? 17 : 18;
        assert.equal(await bodyField.inputValue(), String(settings.tooltipBodySize));
        await bodyField.fill(String(notesSize));
        await bodyField.blur();
        assert.equal(await notes.first().locator('.note-copy').evaluate(node =>
            getComputedStyle(node).fontSize), notesSize + 'px');
        await shot('card-hover-notes');
        await go('rewards');
        await tab('pool', 'rules');
        assert.equal(await page.locator('[data-bind^="rewards.field"]').count(), 0);
        const fieldChoices = '[data-bind="rewards.supplyChoices.field"]';
        const changedChoices = read('rewards').supplyChoices.field === 3 ? 2 : 3;
        assert.equal(await page.inputValue(fieldChoices), String(read('rewards').supplyChoices.field));
        await page.fill(fieldChoices, String(changedChoices));
        await page.locator(fieldChoices).blur();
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
        await go('journey');
        await checkMagicianArt();
        await shot('magician-portrait');
        await click('[data-target="camp-presentation.magician"]');
        for (const field of ['figure', 'background']) {
            assert.equal(
                await page.inputValue('[data-bind="camp-presentation.magician.' + field + '"]'),
                read('camp-presentation').magician[field] ?? ''
            );
        }
        await go('journey');
        check('Both magician previews use the configured figure and room, separate from warrior art');
        for (const [key, value] of [['wagerSingleOdds', 5], ['wagerDualOdds', 3]]) {
            const odds = page.locator('[data-bind="suit-expedition.' + key + '"]');
            assert.equal(await odds.inputValue(), String(read('suit-expedition')[key]));
            await odds.fill(String(value));
            await odds.blur();
        }
        await save();
        assert.equal(read('suit-expedition').wagerSingleOdds, 5);
        assert.equal(read('suit-expedition').wagerDualOdds, 3);
        assert.equal(read('rewards').supplyChoices.field, changedChoices);
        assert.equal(read('rewards').fieldSupplies, undefined);
        assert.equal(read('theme').layout.titleY, original);
        assert.equal(read('theme').layers.CardDye.heartInk, inkColor);
        assert.equal(read('theme').layers.CardHoverTooltip.title, notesTitle);
        assert.equal(read('motion').cards.tooltipBodySize, notesSize);
        check('Independent card notes use the shared text, editable font size and palette after save');
        assert.equal(read('motion').dye.duration, inkTime);
        assert.equal(read('motion').title.wallTravel, travel);
        assert.equal(read('motion').title.mistSpeed, mistSpeed);
        assert.equal(read('motion').title.twinkleStrength, twinkle);
        check('Title window uses the native night shader and saves fog and star settings independently');
        check('Title light, painted dust, static comparison and edited travel survive a workshop save');
        assert.equal(read('theme').card.suitHandSize, editedSize);
        assert.equal(read('theme').card.suitHandStep, editedStep);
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
        assert.equal(read('motion').status.tearDuration, tearDuration);
        assert.equal(read('motion').status.chipHeight, chipHeight);
        assert.equal(read('motion').status.chipCountEase, chipEase);
        assert.equal(read('motion').strike.width,cutWidth);
        assert.equal(read('motion').breakthrough.heavyWidth,heavyWidth);
        assert.equal(read('motion').strike.centerRadius,cutRadius);
        assert.equal(read('motion').guard.reach,plateReach);
        assert.equal(read('motion').intent.reach,swordReach);
        assert.equal(read('motion').turnBanner.reach,bannerReach);
        assert.equal(read('motion').victory.veil,veil);
        assert.equal(read('motion').victory.listGap,listGap);
        assert.equal(read('battle-breeze').scavenge.windSpeed,windSpeed);
        assert.equal(read('motion').defeat.stackOffset,stack);
        assert.equal(read('motion').healing.pulse,pulse);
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
