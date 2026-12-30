// Current default. Named historical checks below depend on the old route generator.
if (process.argv.length === 2) {
    require('./test-production-web.cjs');
    return;
}
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createEditorServer } = require('./card-editor-server.cjs');
const root = path.resolve(__dirname, '..');
const output = process.env.LABYRINTH_QA_OUTPUT || path.join(root, 'output/playwright/ashen-character-and-map');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || require.resolve('playwright', {
    paths: [root, path.join(process.env.USERPROFILE, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules')],
}));
const source = path.join(root, 'assets/resources/data/cards.json');
const report = { passed: false, platform: 'Pink/Cocos Web Desktop', runtimeErrors: [], consoleErrors: [], actions: [] };
fs.mkdirSync(output, { recursive: true });

function input(page, view = page) {
    const state = () => view.evaluate(() => globalThis.__emberUI.snapshot());
    const save = () => view.evaluate(() => globalThis.__survivalGame.exportState());
    const idle = () => view.waitForFunction(
        () => globalThis.__emberUI?.snapshot().ready && !globalThis.__emberUI.snapshot().busy,
        null, { timeout: 16000 });
    async function target(id, payload) {
        const current = await state(), match = current.hits.find((v) => v.id === id && v.enabled &&
            (payload === undefined || v.payload === payload));
        assert.ok(match, `${current.phase} · 缺少可用按钮 ${id}`);
        const rect = await view.locator('#GameCanvas').boundingBox();
        const scale = Math.min(rect.width / 1440, rect.height / 900);
        return [
            rect.x + (rect.width - 1440 * scale) / 2 + (match.x + match.width / 2) * scale,
            rect.y + (rect.height - 900 * scale) / 2 + (match.y + match.height / 2) * scale,
        ];
    }
    async function click(id, wait = true, payload) {
        await idle();
        const before = await state();
        await page.mouse.click(...await target(id, payload));
        if (wait) {
            await idle();
            const next = await state();
            report.actions.push({ id, source: before.currentNode, from: before.phase, to: next.phase });
        }
    }
    async function depart(tier, relic) {
        await click('camp-gate');
        if (tier) await click('entry-tier-' + tier);
        if (relic) await click('entry-relic', true, relic);
        await click('entry-confirm');
    }
    return { state, save, idle, click, depart, target };
}

async function chooseOffer(native, match) {
    const options = (await native.state()).routeMap.choices;
    const pick = options.find(match);
    assert.ok(pick, 'Expected one of the current candidates: ' + JSON.stringify(options));
    await native.click(pick.action);
}

async function enterNextFight(native) {
    while ((await native.state()).phase === 'map') {
        const options = (await native.state()).routeMap.choices;
        await native.click((options.find(p => p.icon === 'battle') ?? options[0]).action);
        if ((await native.state()).phase === 'rewards') await native.click('rewards-done');
    }
}

function assertVerticalMap({ points, edges }) {
    const position = new Map(points.map(point => [point.id, point.y]));
    assert.ok(edges.every(edge => position.get(edge.to) > position.get(edge.from)));
}

async function visitScrollableMap(page, native, name) {
    const before = await native.save();
    const fromBattle = before.phase === 'battle';
    if (fromBattle) await native.click('map');
    assert.equal((await native.state()).overlay, fromBattle ? 'map' : null);
    const overview = await page.evaluate(() => {
        const scene = cc.director.getScene();
        const map = scene.getComponentsInChildren('RouteMap')
            .find(view => view.node.activeInHierarchy);
        if (!map) return null;
        const director = scene.getComponentInChildren('GameDirector');
        const model = map.inspect();
        const markers = map.node.getComponentsInChildren('RoutePoint');
        const focused = model.points.find(point => point.state === 'current') ??
            model.points.find(point => point.state === 'available');
        const marker = markers.find(point => point.data?.id === focused?.id);
        return {
            ...model,
            verticalScrollRange: Math.abs(map.scroll.getMaxScrollOffset().y),
            mask: !!map.scroll.node.getComponent('cc.Mask')?.enabledInHierarchy,
            cancelsDraggedClick: map.scroll.cancelInnerEvents,
            atlas: map.atlas.spriteFrame.name,
            choiceCount: map.choices.filter(choice => choice.node.activeInHierarchy).length,
            closeButton: map.close.node.activeInHierarchy ? director.bounds(map.close.node) : null,
            readOnlyTarget: marker?.glyph ? director.bounds(marker.glyph.node) : null,
            glyphs: markers.map(point => ({
                id: point.data.id,
                correctFrame: point.glyph?.spriteFrame === point.frameFor(point.data.icon),
                width: point.glyph ? director.bounds(point.glyph.node).width : 0,
            })),
        };
    });
    assert.ok(overview && overview.verticalScrollRange > 900);
    assert.equal(overview.edges.length, before.expeditionMap.points.length - 1);
    assert.ok(overview.points.some(point => point.id === 'threshold') &&
        overview.points.some(point => point.id === 'lampCourt'));
    assertVerticalMap(overview);
    assert.equal(new Set(overview.points.map(point => point.layer)).size, overview.points.length);
    assert.ok(overview.mask && overview.cancelsDraggedClick);
    assert.equal(overview.atlas, 'trail-court');
    if (fromBattle) {
        assert.equal(overview.choiceCount, 0);
        assert.ok(overview.closeButton.x + overview.closeButton.width < 240);
    }
    const points = new Map(overview.points.map(point => [point.id, point]));
    assert.equal(overview.glyphs.length, points.size);
    for (const { correctFrame, width } of overview.glyphs) {
        assert.ok(correctFrame);
        assert.ok(width >= 39 && width <= 57);
    }
    await image(page, name);
    const rect = await page.locator('#GameCanvas').boundingBox();
    if (fromBattle) {
        assert.ok(overview.readOnlyTarget);
        const hit = overview.readOnlyTarget, scale = Math.min(rect.width / 1440, rect.height / 900);
        await page.mouse.click(rect.x + (rect.width - 1440 * scale) / 2 + (hit.x + hit.width / 2) * scale,
            rect.y + (rect.height - 900 * scale) / 2 + (hit.y + hit.height / 2) * scale);
        await native.idle();
        assert.equal((await native.state()).overlay, 'map');
    }
    assert.deepEqual(await native.save(), before);
    await page.mouse.move(rect.x + rect.width * .36, rect.y + rect.height / 2);
    const offset = overview.scrollOffset.y;
    await page.mouse.wheel(0, Math.abs(offset) > overview.verticalScrollRange / 2 ? -520 : 520);
    await page.waitForFunction(initial => {
        const map = cc.director.getScene().getComponentsInChildren('RouteMap')
            .find(view => view.node.activeInHierarchy);
        return Math.abs(map.inspect().scrollOffset.y - initial) > 5;
    }, offset, { timeout: 5000 });
    if (fromBattle) {
        if (name === 'mixed-trail') await native.click('modal-close');
        else await page.keyboard.press('Escape');
    } else {
        // Continue the route at the same place on the playable map.
        await page.evaluate(y => {
            const map = cc.director.getScene().getComponentsInChildren('RouteMap').find(m => m.node.activeInHierarchy);
            map.scroll.stopAutoScroll();
            const offset = map.scroll.getScrollOffset();
            offset.y = y;
            map.scroll.scrollToOffset(offset, 0);
        }, offset);
    }
    await native.idle();
    assert.deepEqual(await native.save(), before);
    return overview;
}
const image = (page, name) => page.screenshot({ path: path.join(output, name + '.png') });
function observe(page) {
    page.on('pageerror', (error) => report.runtimeErrors.push(error.message));
    page.on('console', (entry) => {
        if (entry.type() !== 'error') return;
        const url = entry.location().url;
        report.consoleErrors.push(url ? `${entry.text()} (${url})` : entry.text());
    });
}
async function campText(page) {
    return page.evaluate(() => {
        const panel = cc.director.getScene().getComponentInChildren('CampStationPanel');
        return panel.body.string;
    });
}
async function controlGlyph(page, id) {
    return page.evaluate(id => {
        const action = cc.director.getScene().getComponentsInChildren('ButtonAction')
            .find(item => item.node.activeInHierarchy && item.actionId === id);
        const surface = action?.getComponent('ButtonPresentation')?.surface;
        return {
            textShown: action?.caption?.enabled,
            symbol: (surface ?? action?.node)?.getChildByName('ControlGlyph')?.getComponent('cc.Sprite')?.spriteFrame?.name,
        };
    }, id);
}
async function visitSettings(page, native) {
    const before = await native.save(), snapshot = await native.state();
    for (const name of ['audio', 'restart', 'help', 'log'])
        assert.ok(!snapshot.hits.some(item => item.id === name), name);
    for (const [id, symbol] of [['settings', 'nav-settings'], ['map', 'nav-map'], ['bag', 'nav-deck'], ['supply-bag','nav-satchel']])
        assert.deepEqual(await controlGlyph(page, id), { textShown: false, symbol });
    const hud = await page.evaluate(() => {
        const bar = cc.director.getScene().getComponentInChildren('StatusBar');
        return {
            visibleBacking: bar.lintel.node.activeInHierarchy,
            labels: bar.node.getComponentsInChildren('cc.Label')
                .filter(label => label.enabledInHierarchy && label.string).map(label => label.string),
        };
    });
    assert.equal(hud.visibleBacking, true);
    assert.deepEqual(hud.labels.sort(), [`第 ${before.day} 天`, String(before.supplies),
        `第 ${before.battle.turn} 回合`, String(snapshot.statusBar.input.deckCount)].sort());
    await native.click('supply-bag');
    assert.equal((await native.state()).overlay, 'supply-bag');
    const bag = await page.evaluate(() => {
        const panel = cc.director.getScene().getComponentInChildren('SupplyBagPanel');
        return [panel.title.string, ...panel.zones.map(zone => zone.getChildByName('Load').getComponent('cc.Label').string)];
    });
    assert.deepEqual(bag, ['物资背包','负重 0 / 30','负重 0 / 10']);
    await native.click('modal-close');
    await native.click('settings');
    assert.equal((await native.state()).overlay, 'settings');
    assert.deepEqual(await controlGlyph(page, 'audio'), { textShown: false, symbol: 'ic-sound' });
    await native.click('audio');
    assert.deepEqual(await controlGlyph(page, 'audio'), { textShown: false, symbol: 'ic-muted' });
    await image(page, 'controls-settings');
    await native.click('audio');
    await native.click('restart');
    assert.equal((await native.state()).overlay, 'restart');
    await native.click('modal-cancel');
    assert.equal((await native.state()).overlay, 'settings');
    await native.click('help');
    assert.equal((await native.state()).overlay, 'help');
    await page.keyboard.press('Escape');
    assert.equal((await native.state()).overlay, 'settings');
    const [x, y] = await native.target('modal-close');
    const canvas = await page.locator('#GameCanvas').boundingBox();
    const scale = Math.min(canvas.width / 1440, canvas.height / 900);
    // The visible focus border used to extend past the close button's hit area.
    await page.mouse.click(x + 24 * scale, y + 18 * scale);
    await page.waitForFunction(() => globalThis.__emberUI.snapshot().overlay === null);
    assert.equal((await native.state()).overlay, null);
    assert.deepEqual(await native.save(), before);
    report.settings = { iconRow: true, backedHud: true, supplyBag: true, soundToggle: true, restartCancellation: true, helpReturnsToSettings: true };
}

async function visitPile(page, native, id) {
    const before = await native.save();
    await page.mouse.move(...await native.target(id));
    const hoveredSurfaceAlpha = await page.evaluate(id => {
        const action = cc.director.getScene().getComponentsInChildren('ButtonAction')
            .find(item => item.node.activeInHierarchy && item.actionId === id);
        return action.getComponent('ButtonPresentation').panel.fill.a;
    }, id);
    assert.equal(hoveredSurfaceAlpha, 0);
    await native.click(id);
    assert.equal((await native.state()).overlay, id);
    const panel = () => page.evaluate(() => {
        const view = cc.director.getScene().getComponentInChildren('BattlePilePanel');
        const detail = view.node.getChildByName('Detail');
        const list = detail.getChildByName('CardScroll');
        return {
            quantity: detail.getChildByName('Quantity').getComponent('cc.Label').string,
            hint: detail.getChildByName('Empty')?.getComponent('cc.Label').string,
            reading: !!view.node.getChildByName('Reader')?.activeInHierarchy,
            cards: list?.getComponentsInChildren('SelectableCard')
                .filter(card=>card.node.active).map(card => card.card.kind) ?? [],
        };
    });
    const expected = id === 'draw-pile' ? before.battle.draw : before.battle.discard;
    const current = await panel();
    assert.equal(parseInt(current.quantity,10),expected.length);
    assert.equal(current.cards.length,expected.length);
    if (expected.length) {
        if (id === 'discard-pile')
            assert.deepEqual(current.cards,expected.slice().reverse().map(card=>card.kind));
        else assert.deepEqual(current.cards.slice().sort(),expected.map(card=>card.kind).sort());
        await image(page, 'controls-' + id);
        await native.click('pile-inspect-0');
        assert.ok((await panel()).reading);
        await native.click('modal-close');
        assert.equal((await panel()).reading,false);
    } else {
        assert.equal(current.hint, '牌堆为空');
        assert.deepEqual(current.cards, []);
        await image(page, 'controls-empty-pile');
    }
    await page.keyboard.press('Escape');
    assert.equal((await native.state()).overlay, null);
    const focusAlpha = await page.evaluate(id => {
        const action = cc.director.getScene().getComponentsInChildren('ButtonAction')
            .find(item => item.node.activeInHierarchy && item.actionId === id);
        return action.getComponent('ButtonPresentation').focusRing.fill.a;
    }, id);
    assert.equal(focusAlpha, 0);
    assert.deepEqual(await native.save(), before);
}

async function clickCampArt(page, x, y) {
    const point = await page.evaluate(([x,y]) => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const art = d.bounds(d.scene.screens.camp.getChildByName('CampPainting'));
        const rect = document.querySelector('#GameCanvas').getBoundingClientRect();
        const scale = Math.min(rect.width / 1440, rect.height / 900);
        return [rect.left + (rect.width - 1440 * scale) / 2 + (art.x + art.width * x / 1440) * scale,
            rect.top + (rect.height - 900 * scale) / 2 + (art.y + art.height * y / 900) * scale];
    }, [x,y]);
    await page.mouse.click(...point);
}
async function assertCampPage(page, key) {
    await page.waitForFunction(key => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        return __emberUI.snapshot().campPage === key && !__emberUI.snapshot().overlay &&
            !d.scene.screens.camp.activeInHierarchy && d.scene.screens[key].activeInHierarchy &&
            Object.values(d.scene.popups).every(n => !n.activeInHierarchy);
    }, key);
}
async function pageLabels(page, key) {
    return page.evaluate(key => cc.director.getScene().getComponentInChildren('GameDirector').scene.screens[key]
        .getComponentsInChildren('cc.Label').filter(l => l.enabledInHierarchy).map(l => l.string).join(' '), key);
}
async function visitCamp(page, native) {
    const initial = await native.save();
    const snapshot = await native.state();
    const stations = ['camp-gate', 'camp-keeper', 'camp-skills', 'camp-warehouse', 'camp-journal'];
    assert.deepEqual(snapshot.hits.filter(hit => hit.enabled).map(hit => hit.id).sort(), [...stations].sort());
    await page.waitForFunction(() => !!cc.director.getScene().getComponentInChildren('GameDirector').audio.fire?.loop);
    const scene = await page.evaluate(() => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const camp = d.scene.screens.camp, painting = camp.getChildByName('CampPainting');
        return { hud: d.hud.activeInHierarchy,
            backgroundLoop: !!d.audio.fire?.loop && !!d.audio.fireBuffer,
            plates: camp.getComponentsInChildren('PaperPanel').length,
            labels: painting.getComponentsInChildren('cc.Label').filter(l => l.enabledInHierarchy)
                .map(l => l.string.replace(/　/g, '')).sort() };
    });
    assert.deepEqual(scene, { hud: false, plates: 0, backgroundLoop: true, labels: ['进入迷宫','技能树','仓库','日志','遗物商店'].sort() });
    await image(page, 'camp-arrival');

    // At design size click the artwork itself, away from its nameplate.
    await clickCampArt(page, 903, 548);
    await assertCampPage(page, 'camp-keeper');
    assert.match(await pageLabels(page, 'camp-keeper'), /守门人商店/);
    assert.doesNotMatch(await pageLabels(page, 'camp-keeper'), /持有后永久生效|出售物资卡/);
    assert.ok(!(await native.state()).hits.some(h => h.id === 'camp-trade'));
    const ambience = await page.waitForFunction(() => cc.director.getScene().getComponentInChildren('GameDirector').audio.fire);
    await image(page, 'camp-keeper');
    await native.click('camp-talk');
    const firstLine = await campText(page);
    await native.click('camp-talk-next');
    assert.notEqual(await campText(page), firstLine);
    await native.click('camp-talk-next');
    assert.match(await campText(page), /在那儿卖物资卡/);
    await image(page, 'keeper-dialogue');
    await native.click('modal-close');
    await assertCampPage(page, 'camp-keeper');
    await native.click('camp-back');
    await clickCampArt(page, 1213, 605);
    await assertCampPage(page, 'camp-warehouse');
    assert.match(await pageLabels(page, 'camp-warehouse'), /尚未存入物资卡/);
    assert.doesNotMatch(await pageLabels(page, 'camp-warehouse'), /已入库|守门人收购/);
    await image(page, 'camp-warehouse');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !globalThis.__emberUI.snapshot().campPage);
    await clickCampArt(page, 235, 556);
    await assertCampPage(page, 'camp-skills');
    assert.doesNotMatch(await pageLabels(page, 'camp-skills'), /耗费|每场战斗|已学会|循着刻痕/);
    assert.ok(!(await native.state()).hits.some(h => h.id === 'camp-learn'));
    await image(page, 'camp-skills');
    await native.click('camp-select-initiative');
    assert.match(await pageLabels(page, 'camp-skills'), /耗费 8 物资/);
    assert.ok(!(await native.state()).hits.some(h => h.id === 'camp-learn' && h.enabled));
    await image(page, 'camp-skill-inspected');
    assert.ok(!(await native.state()).hits.some(h => h.id === 'camp-equipment' || h.id === 'camp-repair'));
    await native.click('camp-back');
    await clickCampArt(page, 646, 637);
    assert.equal((await native.state()).campPage, null);
    await clickCampArt(page, 527, 681);
    await assertCampPage(page, 'camp-journal');
    assert.match(await pageLabels(page, 'camp-journal'), /进入迷宫/);
    await page.waitForTimeout(850);
    await image(page, 'camp-task-journal');
    const continuous = await page.evaluate(source => source.loop &&
        source === cc.director.getScene().getComponentInChildren('GameDirector').audio.fire, ambience);
    await ambience.dispose();
    assert.ok(continuous, 'Camp panels should share one continuous fireplace recording');
    await native.click('camp-audio');
    assert.match(await pageLabels(page, 'camp-journal'), /静音/);
    assert.equal(await page.evaluate(() => cc.director.getScene().getComponentInChildren('GameDirector').audio.fire), null);
    await native.click('camp-audio');
    await page.waitForFunction(() => !!cc.director.getScene().getComponentInChildren('GameDirector').audio.fire);
    await native.click('camp-back');
    await page.keyboard.press('Tab');
    const nextFocus = await page.evaluate(() => cc.director.getScene().getChildByName('Canvas')
        .getChildByName('GameRoot').getComponent('ButtonFocusGroup').inspect().focused);
    assert.ok(stations.includes(nextFocus));
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => { const s=globalThis.__emberUI.snapshot(); return s.overlay || s.campPage; });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => { const s=globalThis.__emberUI.snapshot(); return !s.overlay && !s.campPage; });
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.waitForTimeout(160);
    await image(page, 'camp-small');
    await native.click('camp-keeper');
    await assertCampPage(page, 'camp-keeper');
    await image(page, 'camp-keeper-small');
    await native.click('camp-back');
    await native.click('camp-gate');
    assert.equal((await native.state()).overlay, 'entry');
    await native.click('entry-tier-low');
    await native.click('modal-close');
    assert.deepEqual(await native.save(), initial);
    await page.setViewportSize({ width: 1021, height: 452 });
    await page.waitForFunction((stationCount) => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const camp = d.scene.screens.camp, painting = camp.getChildByName('CampPainting');
        const rect = document.querySelector('#GameCanvas').getBoundingClientRect();
        const scale = Math.min(rect.width / 1440, rect.height / 900);
        const visible = painting.getComponentsInChildren('cc.Label').filter(label => {
            const bounds = d.bounds(label.node);
            const x = rect.left + (rect.width - 1440 * scale) / 2 + bounds.x * scale;
            const y = rect.top + (rect.height - 900 * scale) / 2 + bounds.y * scale;
            return x >= 8 && y >= 8 && x + bounds.width * scale <= innerWidth - 8 &&
                y + bounds.height * scale <= innerHeight - 8;
        }).length;
        const art = d.bounds(painting);
        const hit = d.bounds(camp.getChildByName('CampControls').getChildByName('camp-gate'));
        const gateX = art.x + art.width * 1223 / 1671;
        const gateY = art.y + art.height * 402 / 941;
        const ink = d.bounds(painting.getChildByName('Inscriptions').getChildByName('camp-gate-sign'));
        const registered = Math.abs(ink.x + ink.width / 2 - gateX) < 2 &&
            Math.abs(ink.y + ink.height / 2 - gateY) < 2 &&
            gateX >= hit.x && gateX <= hit.x + hit.width && gateY >= hit.y && gateY <= hit.y + hit.height;
        return visible === stationCount && registered;
    }, stations.length, { timeout: 10000 });
    await page.setViewportSize({ width: 1440, height: 900 });
}
async function campPurchases(browser, url) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const native = input(page);
    observe(page);
    try {
        const rest = require('../tests/fixtures/rest-site.cjs').restCheckpoint({ cargo: false, materials: false });
        const fresh = rest.resume();
        assert.ok(fresh.execute({ type: 'new-game' }).ok);
        const camp = rest.withState({ ...fresh.game.exportState(), supplies: 38, storedSupplies: { salvage_rope: 1 } });
        await page.addInitScript(([key, encoded]) => {
            if (sessionStorage.getItem('camp-fixture')) return;
            localStorage.setItem(key, encoded);
            sessionStorage.setItem('camp-fixture', 'loaded');
        }, [camp.key, camp.disk.get(camp.key)]);
        await page.goto(url + '/play/?seed=17&save=on');
        await native.idle();
        assert.deepEqual(await native.save(), camp.before);
        await native.click('camp-keeper');
        await assertCampPage(page, 'camp-keeper');
        const shopLabels = () => pageLabels(page, 'camp-keeper');
        const canBuyRelic = async () => (await native.state()).hits.some(h => h.id === 'camp-buy-relic' && h.enabled);
        for (const price of [6, 10, 16])
            assert.ok((await shopLabels()).includes(`${price} 物资点 · ×3`));
        await image(page, 'relic-shop-initial-1440');
        for (const count of [2, 1]) {
            await native.click('camp-buy-relic');
            assert.ok((await shopLabels()).includes(`6 物资点 · ×${count}`));
            assert.equal(await canBuyRelic(), true);
        }
        await native.click('camp-buy-relic');
        assert.match(await shopLabels(), /6 物资点 · 售罄/);
        assert.match(await shopLabels(), /已售罄/);
        assert.equal(await canBuyRelic(), false);
        await native.click('camp-relic-salvage_magnet');
        await native.click('camp-buy-relic');
        const bought = { survey_map: 3, salvage_magnet: 1 };
        const save = await native.save();
        assert.deepEqual(save.storedRelics, bought);
        assert.deepEqual(save.relicShopSales, bought);
        assert.deepEqual(save.cards, []);
        assert.equal(save.supplies, 10);
        assert.match(await shopLabels(), /10 物资点 · ×2/);
        await native.click('camp-relic-keeper_watch');
        assert.match(await shopLabels(), /还差 6 物资点/);
        assert.equal(await canBuyRelic(), false);
        await native.click('camp-relic-survey_map');
        assert.match(await shopLabels(), /已售罄/);
        assert.equal(await canBuyRelic(), false);
        await image(page, 'relic-shop-1440');
        await page.setViewportSize({ width: 1024, height: 768 });
        await page.waitForFunction(() => {
            const canvas = document.getElementById('GameCanvas');
            const { width, height } = canvas.getBoundingClientRect();
            const dpr = cc.screen.devicePixelRatio;
            return Math.abs(canvas.width - width * dpr) <= 1 && Math.abs(canvas.height - height * dpr) <= 1;
        });
        await image(page, 'relic-shop-1024');
        await native.click('camp-back');
        assert.equal((await native.state()).campPage, null);
        await page.reload();
        await native.idle();
        assert.deepEqual(await native.save(), save);
        await native.click('camp-keeper');
        assert.match(await shopLabels(), /已售罄/);
        assert.equal(await canBuyRelic(), false);
        await native.click('camp-back');
        const entryText = () => page.evaluate(() => {
            const entry = cc.director.getScene().getComponentInChildren('GameDirector').scene.popups.entry;
            return entry.getComponentsInChildren('cc.Label').filter(l => l.enabledInHierarchy).map(l => l.string).join(' ');
        });
        for (const [width, height] of [[1440, 900], [1024, 768]]) {
            await page.setViewportSize({ width, height });
            await page.reload();
            await native.idle();
            await native.click('camp-warehouse');
            await assertCampPage(page, 'camp-warehouse');
            await native.click('camp-stock-inspect', true, 'salvage_rope');
            assert.ok((await native.state()).hits.some(h => h.id === 'camp-stock-sell' && h.enabled));
            await native.click('camp-stock-relics');
            await native.click('camp-stock-inspect', true, 'survey_map');
            assert.match(await pageLabels(page, 'camp-warehouse'), /勘测底图.*库存 ×3/);
            assert.ok(!(await native.state()).hits.some(h => h.id === 'camp-stock-sell'));
            assert.equal(await page.evaluate(() => cc.director.getScene().getComponentInChildren('CampWarehouse')
                .nameLabel.node.parent.getChildByName('Emblem').getComponent('cc.Sprite').spriteFrame.name), 'survey_map');
            await image(page, 'relic-warehouse-' + width);
            await native.click('camp-back');
            await native.click('camp-gate');
            assert.match(await entryText(), /遗物槽\s+0 \/ 1/);
            const focused = () => page.evaluate(() => cc.director.getScene().getComponentsInChildren('ButtonFocusGroup')
                .some(group => group.isCurrent && group.inspect().focused === 'entry-relic-two'));
            for (let i = 0; i < 16 && !(await focused()); i++) await page.keyboard.press('Tab');
            assert.ok(await focused());
            await page.keyboard.press('Enter');
            assert.match(await entryText(), /每次搜刮地点/);
            await native.click('entry-relic', true, 'survey_map');
            assert.match(await entryText(), /遗物槽\s+1 \/ 1.*勘明下一步.*探索结束时消耗/);
            await image(page, 'relic-entry-' + width);
            await page.keyboard.press('Escape');
            assert.equal((await native.state()).overlay, null);
            assert.deepEqual(await native.save(), save);
            assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).state.revision, camp.key), save.revision);
        }
        await native.depart('emergency', 'survey_map');
        const threshold = (await native.state()).routeMap.choices.find(choice => choice.action === 'enter-threshold');
        assert.ok(threshold);
        assert.deepEqual(threshold.supplyRange, [2, 2]);
        const departed = await native.save();
        assert.equal(departed.carriedRelic, 'survey_map');
        assert.deepEqual(departed.storedRelics, bought);
        await page.reload();
        await native.idle();
        assert.deepEqual(await native.save(), departed);
        const nearRest = { ...departed, expeditionMap: rest.before.expeditionMap, visited: rest.before.visited, fixedDone: true };
        const extraction = rest.withState(nearRest);
        await page.evaluate(([key, encoded]) => localStorage.setItem(key, encoded), [extraction.key, extraction.disk.get(extraction.key)]);
        await page.reload();
        await native.idle();
        assert.deepEqual(await native.save(), nearRest);
        await native.click('enter-' + rest.node);
        await native.click('rest-done');
        const afterFire = await native.save();
        assert.equal(afterFire.phase, 'map');
        assert.equal(afterFire.day, nearRest.day);
        assert.equal(afterFire.carriedRelic, nearRest.carriedRelic);
        const near = require('../tests/fixtures/rest-site.cjs').beforeRift(afterFire);
        const approach = rest.withState(near.state);
        await page.evaluate(([key, encoded]) => localStorage.setItem(key, encoded), [approach.key, approach.disk.get(approach.key)]);
        await page.reload();
        await native.idle();
        await native.click('enter-' + near.rift);
        await native.click('map-extract-camp');
        const returned = await native.save();
        assert.equal(returned.phase, 'shelter');
        assert.equal(returned.carriedRelic, undefined);
        assert.deepEqual(returned.storedRelics, { survey_map: 2, salvage_magnet: 1 });
        assert.deepEqual(returned.relicShopSales, bought);
        await native.click('camp-warehouse');
        await native.click('camp-stock-relics');
        await native.click('camp-stock-inspect', true, 'survey_map');
        assert.match(await pageLabels(page, 'camp-warehouse'), /库存 2 件/);
        await native.click('camp-back');
        await native.depart('emergency');
        assert.equal((await native.save()).carriedRelic, undefined);
        assert.equal((await native.state()).routeMap.choices[0].supplyRange, undefined);
        return { bought, afterExtraction: returned.storedRelics, shopSalesAfterExtraction: returned.relicShopSales,
            reloaded: true, cancelPreserved: true,
            surveyed: threshold.title, viewports: ['1440x900', '1024x768'] };
    } catch (error) {
        await image(page, 'relic-check-failure').catch(() => {});
        report.lastCamp = await native.state().catch(() => null);
        throw error;
    } finally {
        await page.close();
    }
}

async function verifyRewardDetails(page, native) {
    const viewport = page.viewportSize();
    const outside = [24, viewport.height / 2];
    const first = await native.target('reward-select-0');
    const second = await native.target('reward-select-1');
    const rightClick = ([x, y]) => page.mouse.click(x, y, { button: 'right' });
    const save = await native.save();
    const selection = (await native.state()).rewardSelection;
    const expanded = () => page.evaluate(() => cc.director.getScene().getComponentsInChildren('SelectableCard')
        .filter(view => view.node.activeInHierarchy && view.action?.actionId.startsWith('reward-select-') && view.card.expanded)
        .map(view => view.action.actionId));
    const contextMenuSuppressed = await page.evaluate(() => {
        const canvas = document.getElementById('GameCanvas');
        return !canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }));
    });
    assert.equal(contextMenuSuppressed, true);
    await page.mouse.move(...first);
    await page.waitForTimeout(2100);
    assert.deepEqual(await expanded(), []);
    await rightClick(first);
    assert.deepEqual(await expanded(), ['reward-select-0']);
    for (let i = 1; i <= 8; i++) {
        await page.mouse.move(first[0] + i * 3, first[1]);
        assert.deepEqual(await expanded(), ['reward-select-0']);
    }
    await page.mouse.move(...outside);
    await page.mouse.move(...second);
    assert.deepEqual(await expanded(), ['reward-select-0']);
    await image(page, 'reward-right-click-' + viewport.width);
    await rightClick(second);
    assert.deepEqual(await expanded(), ['reward-select-1']);
    await rightClick(second);
    assert.deepEqual(await expanded(), []);
    assert.equal((await native.state()).rewardSelection, selection);
    assert.deepEqual(await native.save(), save);

    await rightClick(first);
    await native.click('reward-select-0');
    assert.deepEqual(await expanded(), ['reward-select-0']);
    assert.equal((await native.state()).rewardSelection, 0);
    await rightClick(await native.target('discover-confirm'));
    assert.deepEqual(await native.save(), save);
    assert.deepEqual(await expanded(), ['reward-select-0']);
    return { viewport, contextMenuSuppressed, hoverKeptSummary: true, stableAcrossMouseMoves: true,
        switchedWithRightClick: true, sameCardClosed: true, selectedWithLeftClick: true, rightClickPreservedSave: true };
}

async function oneRoute(browser, url, lane) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: lane === 'A' ? 'no-preference' : 'reduce' });
    observe(page);
    const native = input(page);
    try {
        await page.goto(url + '/play/?cards=live&seed=17&save=on');
        await native.idle();
        assert.equal((await native.state()).scenario, 'ashen-labyrinth');
        assert.equal((await native.save()).cards.length, 0);
        if (lane === 'A') {
            await visitCamp(page, native);
        }
        await native.depart(lane === 'B' ? 'emergency' : 'standard');
        let snap = await native.state();
        const departure = await native.save(), graph = departure.expeditionMap;
        assert.equal(departure.cards.length, 10);
        const plan = [];
        assert.equal(graph.mode, 'trail-v1');
        assert.equal(graph.points.length, 1);
        assertVerticalMap(snap.routeMap);
        assert.ok(!snap.hits.some(hit => hit.id === 'map-enter'));
        assert.deepEqual(snap.routeMap.points.filter(p => p.state === 'available').map(p => p.id), ['threshold']);
        if (lane === 'A') {
            await image(page, '01-map-entrance');
            const rect = await page.locator('#GameCanvas').boundingBox();
            const offset = snap.routeMap.scrollOffset.y;
            await page.mouse.move(rect.x + rect.width * .36, rect.y + rect.height / 2);
            await page.mouse.wheel(0, -1400);
            await page.waitForFunction(initial => globalThis.__emberUI.snapshot().routeMap.scrollOffset.y !== initial, offset);
            await image(page, '02-map-scrolled');
            assert.deepEqual(await native.save(), departure);
            await page.reload();
            await native.idle();
            assert.deepEqual(await native.save(), departure);
            await visitScrollableMap(page, native, '02-scroll-map-1440');
        }
        const enemies = [], options = [], collected = [];
        let inspectedSupplies = false;
        const supplies = new Map(JSON.parse(fs.readFileSync(source, 'utf8')).cards
            .filter(card => card.role === 'supply').map(card => [card.id, card]));
        let crushed = false, choiceReload = false, battleReload = false, forkReload = false;
        let nextHand = false, chosen = null, laterFork = null, nextDeparture = null;
        const normalEnemyTurns = [];
        for (let i = 0; i < 300; i++) {
            snap = await native.state();
            const save = await native.save();
            if (snap.phase === 'shelter' && save.day === 2) break;
            if (snap.phase === 'failure') throw new Error(`Route ${lane} failed at ${snap.currentNode}`);
            if (snap.phase === 'map' && snap.currentNode === 'return') {
                if (save.expeditionMap.deferredRewards) await native.click('enter-return');
                await page.waitForFunction(() => globalThis.__emberUI.snapshot().phase === 'shelter');
                continue;
            }
            if (snap.phase === 'map') {
                const offered = snap.routeMap.choices;
                const pick = lane === 'A' ? offered.find(p => p.icon === 'battle')
                    : offered.find(p => p.detail.includes('物资卡')) ?? offered.find(p => p.icon === 'scavenge' || p.icon === 'supply');
                const next = (pick ?? offered[0]).action.slice(6);
                plan.push(next);
                if (save.visited.length > 1 && snap.currentNode === 'choice') {
                    const choices = offered.map(point => point.action.slice(6));
                    assert.ok(choices.length >= 2 && choices.includes(next));
                    laterFork = { from: save.visited.at(-1), choices, selected: next };
                    if (lane === 'A' && !forkReload) {
                        await image(page, '03-map-fork');
                        await page.setViewportSize({ width: 1024, height: 768 });
                        await page.reload();
                        await native.idle();
                        assert.deepEqual(await native.save(), save);
                        assertVerticalMap((await native.state()).routeMap);
                        await image(page, '04-map-fork-restored-1024');
                        await visitScrollableMap(page, native, '04-scroll-map-1024');
                        await native.click('enter-' + next);
                        const moved = await native.save();
                        assert.equal(moved.expeditionMap.activeNode ?? moved.visited.at(-1), next);
                        forkReload = true;
                        await page.setViewportSize({ width: 1440, height: 900 });
                        continue;
                    }
                }
                await native.click('enter-' + next);
                const moved = await native.save();
                assert.equal(moved.expeditionMap.activeNode ?? moved.visited.at(-1), next);
                continue;
            }
            if (snap.phase === 'rest') {
                if (lane === 'A') await image(page, '07-rest');
                while ((await native.save()).health < 10) await native.click('rest-heal');
                await native.click('rest-done');
                continue;
            }
            if (snap.phase === 'rewards') {
                assert.equal(save.rewards.discovery, true);
                const loot = supplies.get(save.rewards.cards[0]);
                if (loot) {
                    assert.deepEqual(save.rewards.cards, [loot.id]);
                    if (lane === 'A') {
                        await native.click(!chosen && save.rewards.nextCards?.length ? 'claim-supplies' : 'rewards-done');
                        continue;
                    }
                    if (!collected.length) {
                        await page.reload();
                        await native.idle();
                        assert.deepEqual(await native.save(), save);
                    }
                    await native.click('reward-select-0');
                    if (!(await native.state()).hits.some(hit => hit.id === 'discover-confirm' && hit.enabled)) {
                        await native.click('rewards-done');
                        continue;
                    }
                    if (!collected.length) await image(page, 'supply-pickup');
                    await native.click('discover-confirm');
                    const packed = await native.save();
                    assert.equal(packed.supplies, save.supplies);
                    assert.equal(packed.cards.at(-1).kind, loot.id);
                    collected.push(loot.id);
                    continue;
                }
                assert.equal(save.rewards.cards.length, 3);
                assert.ok(save.rewards.cards.every((id) => save.discoveryPool.includes(id)));
                options.push({ source: save.rewards.source, offers: save.rewards.cards });
                if (!choiceReload && lane === 'A') {
                    await page.reload();
                    await native.idle();
                    assert.deepEqual(await native.save(), save);
                    choiceReload = true;
                    await image(page, '06-discovery');
                }
                if (options.length === 1) {
                    if (lane === 'B') await page.setViewportSize({ width: 1024, height: 768 });
                    await page.waitForTimeout(100);
                    (report.rewardDetails ??= []).push(await verifyRewardDetails(page, native));
                    if (lane === 'B') await page.setViewportSize({ width: 1440, height: 900 });
                }
                if (lane === 'A' && chosen === null) {
                    chosen = save.rewards.cards[0];
                    await native.click('reward-select-0');
                    await native.click('discover-confirm');
                } else await native.click('rewards-done');
                continue;
            }
            assert.equal(snap.phase, 'battle');
            if (collected.length && !inspectedSupplies) {
                await native.click('bag');
                await native.click('bag-filter-supplies');
                assert.equal((await native.state()).overlay, 'supply-bag');
                await image(page, 'supply-bag');
                await native.click('modal-close');
                inspectedSupplies = true;
            }
            const b = save.battle;
            assert.ok(snap.heroRig.runtimeReady && snap.enemyRig.runtimeReady);
            assert.equal(snap.heroRig.actor, 'ashen-lantern-keeper');
            assert.equal(snap.enemyRig.actor, 'ashen-' + b.enemy);
            assert.equal(b.discovery, undefined);
            if (lane === 'A' && !battleReload) {
                await page.reload();
                await native.idle();
                assert.deepEqual(await native.save(), save);
                if ((await native.state()).hits.some(hit => hit.id === 'map' && hit.enabled)) {
                    await visitSettings(page, native);
                    await visitScrollableMap(page, native, '05-map-during-combat');
                }
                battleReload = true;
            }
            if (enemies.at(-1)?.node !== snap.currentNode) {
                enemies.push({ node: snap.currentNode, actor: b.enemy, health: save.health, hp: b.maxHp });
                if (chosen && [...b.draw, ...b.hand].some((c) => c.kind === chosen)) nextHand = true;
                if (lane === 'A' && ['ash-moth', 'stone-claw', 'veil-idol'].includes(b.enemy) &&
                    !enemies.slice(0, -1).some((e) => e.actor === b.enemy)) {
                    await page.waitForTimeout(180);
                    const hud = await page.evaluate(() => {
                        const d = cc.director.getScene().getComponentInChildren('GameDirector');
                        const battle = d.scene.screens.battle;
                        const intent = battle.getComponentInChildren('EnemyIntent');
                        const side = battle.getChildByName('EnemyVitals');
                        return {
                            health: d.hud.getComponent('StatusBar').health.node.activeInHierarchy,
                            hp: side.getChildByName('battle-text5').getComponent('cc.Label').string,
                            toRight: side.worldPosition.x > d.enemy.node.worldPosition.x,
                            attack: intent.attackGlyph.activeInHierarchy,
                            amount: intent.amount.node.getComponent('cc.Label').string,
                            detail: intent.hint.activeInHierarchy,
                        };
                    });
                    assert.deepEqual(hud, {
                        health: false, hp: `${b.hp}/${b.maxHp}`, toRight: true,
                        attack: true, amount: String(b.attack), detail: false,
                    });
                    await image(page, '03-' + b.enemy);
                    if (enemies.length === 1) {
                        const topShadeVisible = await page.evaluate(() => cc.director.getScene()
                            .getComponentsInChildren('SceneShade')
                            .some(shade => shade.node.activeInHierarchy && shade.top > 0));
                        assert.equal(topShadeVisible, false);
                        await visitPile(page, native, 'draw-pile');
                        await visitPile(page, native, 'discard-pile');
                    }
                    await page.emulateMedia({ reducedMotion: 'no-preference' });
                    await page.waitForFunction(() => !globalThis.__emberUI.snapshot().reducedMotion);
                    await Promise.all([
                        page.waitForFunction(() => globalThis.__emberUI.snapshot().enemyMotion === 'attack'),
                        native.click('end-turn', false),
                    ]);
                    await native.idle();
                    assert.equal((await native.state()).health, snap.health - b.attack);
                    if (enemies.length === 1) {
                        await visitPile(page, native, 'discard-pile');
                        report.piles = { drawGrouped: true, discardNewestFirst: true, emptyPile: true, checkpointUnchanged: true };
                    }
                    normalEnemyTurns.push(b.enemy);
                    if (crushed) await page.emulateMedia({ reducedMotion: 'reduce' });
                    continue;
                }
            }
            if (b.cardChoice) {
                await native.click('reward-select-0');
                await native.click('resolve-choice-confirm');
                continue;
            }
            const move = await page.evaluate(() => {
                const g = globalThis.__survivalGame, b = g.battle;
                const available = b.hand.filter((c) => !g.cardBlocked(c));
                const def = (c) => g.content.cards[c.kind].effect;
                const hits = available.filter((c) => def(c).type === 'damage')
                    .sort((a, b) => g.attackDamage(b.kind) - g.attackDamage(a.kind));
                const foes = [b, ...(b.companions ?? [])];
                const target = foes.findIndex(enemy => enemy.hp > 0);
                const card = available.find((c) => def(c).labyrinth?.rule === 'gain-stamina')
                    ?? hits.find((c) => g.attackDamage(c.kind) >= foes[target].hp)
                    ?? (g.incomingDamage > b.block && !b.calm.deferred
                        ? available.find((c) => def(c).type === 'block') : undefined)
                    ?? hits[0] ?? available.find((c) => def(c).type === 'draw');
                return card ? { id: card.id, attack: def(card).type === 'damage', target } : null;
            });
            if (!move) {
                await native.click('end-turn');
                continue;
            }
            const before = await native.save();
            await native.click('card-' + move.id);
            if (!move.attack) continue;
            assert.deepEqual(await native.save(), before, 'Selecting alone settled an attack.');
            assert.deepEqual((await native.state()).heroRig.paper, { visible: true, fragments: 0 });
            if (lane === 'A' && !crushed) {
                const [crush] = await Promise.all([
                    page.waitForFunction(() => {
                        const state = globalThis.__emberUI.snapshot();
                        const paper = state.heroRig.paper;
                        return paper && !paper.visible && paper.fragments > 0 &&
                            { motion: state.heroMotion, rig: state.heroRig.motion };
                    }),
                    native.click('enemy-target', false),
                ]);
                assert.deepEqual(await crush.jsonValue(), { motion: 'attack', rig: 'attack' });
                await crush.dispose();
                await image(page, '04-left-hand-paper-crush');
                await native.idle();
                const after = await native.save();
                assert.ok(!after.battle || (after.battle.hp < before.battle.hp && !after.battle.hand.some((c) => c.id === move.id)));
                crushed = true;
                await page.setViewportSize({ width: 1024, height: 768 });
                await page.waitForTimeout(180);
                await image(page, '05-smaller-viewport');
                await page.setViewportSize({ width: 1440, height: 900 });
                await page.emulateMedia({ reducedMotion: 'reduce' });
            } else await native.click(move.target === 0 ? 'enemy-target' : 'enemy-target-' + move.target);
        }
        const beforeReturn = await native.save();
        assert.equal(beforeReturn.day, 2);
        assert.equal(beforeReturn.cards.length, 0);
        assert.deepEqual(beforeReturn.visited, plan);
        assert.equal(plan.length, 17);
        assert.equal(beforeReturn.settlement.discoveredCards, lane === 'A' ? 1 : 0);
        if (lane === 'A') {
            assert.ok(crushed && choiceReload && nextHand && battleReload && forkReload);
            assert.deepEqual([...new Set(normalEnemyTurns)].sort(), ['ash-moth', 'stone-claw', 'veil-idol']);
        }
        assert.equal(beforeReturn.phase, 'shelter');
        if (lane === 'A') await image(page, '08-shelter');
        const returned = await native.save();
        await page.reload();
        await native.idle();
        assert.deepEqual(await native.save(), returned);
        if (lane === 'B' && [...supplies.values()].some(card => card.reward)) {
            const stock = {};
            for (const kind of collected) stock[kind] = (stock[kind] ?? 0) + 1;
            assert.ok(collected.length, 'The service duct should yield a supply card.');
            assert.deepEqual(returned.storedSupplies, stock);
            assert.equal(returned.settlement.returnedCards, collected.length);
            await native.click('camp-warehouse');
            await assertCampPage(page, 'camp-warehouse');
            const kinds = Object.keys(stock);
            assert.ok(!(await native.state()).hits.some(hit => hit.id === 'camp-stock-sell'));
            await native.click('camp-stock-inspect');
            assert.ok((await native.state()).hits.some(hit => hit.id === 'camp-stock-inspect' && hit.payload === kinds[0]));
            await image(page, 'supply-warehouse');
            await page.setViewportSize({ width: 1024, height: 768 });
            await page.waitForTimeout(180);
            await image(page, 'supply-warehouse-small');
            await native.click('camp-back');
            const paid = await native.save();
            assert.deepEqual(paid, returned);
            report.supplyCards = { collected, shown: kinds, balance: paid.supplies, remaining: stock };
            const saleKind = Object.keys(stock)[0];
            if (saleKind) {
                const sale = supplies.get(saleKind);
                await native.click('camp-warehouse');
                await native.click('camp-stock-inspect');
                assert.ok((await native.state()).hits.some(h => h.enabled && h.id === 'camp-stock-sell' && h.payload === saleKind));
                await native.click('camp-stock-sell');
                const sold = await native.save();
                assert.equal(sold.supplies, paid.supplies + sale.supplyValue);
                assert.equal(sold.storedSupplies[saleKind] ?? 0, stock[saleKind] - 1);
                await assertCampPage(page, 'camp-warehouse');
                if (stock[saleKind] === 1) assert.ok(!(await native.state()).hits.some(h => h.id === 'camp-stock-sell'));
                await image(page, 'warehouse-sale');
                await page.reload();
                await native.idle();
                assert.deepEqual(await native.save(), sold);
                report.warehouseSale = { kind: saleKind, price: sale.supplyValue, balance: sold.supplies, reloadPreserved: true };
                await native.click('camp-keeper');
                await native.click('camp-relic-keeper_watch');
                await native.click('camp-buy-relic');
                const equipped = await native.save();
                assert.deepEqual(equipped.storedRelics, { keeper_watch: 1 });
                assert.equal(equipped.supplies, sold.supplies - 16);
                await native.click('camp-back');
                await native.depart('emergency', 'keeper_watch');
                await native.click('enter-threshold');
                await native.click('rewards-done');
                await enterNextFight(native);
                assert.equal((await native.save()).battle.calm.freeSkill, true);
                assert.equal(await page.evaluate(() => __survivalGame.cardCost('lab_screen')), 0);
                report.watch = { boughtAfterReturn:true, balance:equipped.supplies, firstSkillCost:0 };
            }
        }
        if (lane === 'A') {
            await native.click('camp-journal');
            await assertCampPage(page, 'camp-journal');
            assert.match(await pageLabels(page, 'camp-journal'), /第 2 天/);
            assert.match(await pageLabels(page, 'camp-journal'), /已完成/);
            await native.click('camp-back');
            await native.click('camp-skills');
            assert.ok(!(await native.state()).hits.some(hit => ['camp-deck','camp-equipment','camp-repair'].includes(hit.id)));
            await native.click('camp-back');
            assert.equal(returned.settlement.treatmentCost, 0);
            assert.deepEqual(returned.cards, []);
            await native.click('camp-gate');
            assert.equal((await native.state()).overlay, 'entry');
            await native.click('modal-close');
            assert.deepEqual(await native.save(), returned);
            report.camp = { locations:5, separatePages:4, returnedWithEmptyDeck:true, automaticFreshStart:true };
            await native.depart('standard');
            const fresh = await native.save();
            assert.equal(fresh.day, 2);
            assert.equal(fresh.health, 10);
            assert.ok(fresh.cards.length && !fresh.cards.some(card => card.found));
            assert.notEqual(fresh.expeditionMap.seed, graph.seed);
            assert.notDeepEqual(fresh.expeditionMap.points, graph.points);
            assert.deepEqual(fresh.visited, []);
            nextDeparture = { day: fresh.day, seed: fresh.expeditionMap.seed };
        }
        return { lane, enemies, options, initialHealth: 10, finalHealth: returned.health,
            visited: returned.visited.length, crushed, nextHand, choiceReload, restoredReturn: true, normalEnemyTurns,
            map: { seed: graph.seed, traveled: plan, laterFork, forkReload, battleReload, nextDeparture } };
    } catch (error) {
        await image(page, 'failure-' + lane).catch(() => {});
        throw error;
    } finally {
        await page.close();
    }
}

async function fullSupplyBag(browser, url) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    observe(page);
    const native = input(page);
    try {
        await page.goto(url + '/play/?cards=live&seed=17&save=on');
        await native.idle();
        await native.depart();
        await native.click('enter-threshold');
        const checkpoint = await native.save(), kind = checkpoint.rewards?.cards[0];
        if (!kind) return { dropsEnabled: false };
        const { catalog } = await (await page.request.get(url + '/api/cards')).json();
        const item = catalog.cards.find(card => card.id === kind);
        const base = Math.floor(30 / item.weight), overflow = Math.floor(10 / item.weight);
        const packed = [];
        for (let i = 0; i < base + overflow; i++) {
            const card = { id: 'card-' + ++checkpoint.nextId, kind, selected: false, found: true,
                packedWeight: item.weight, zone: i < base ? 'base' : 'overflow' };
            checkpoint.cards.push(card);
            packed.push(card);
        }
        const from = require('./load-ts.cjs').createGameLoader();
        from(path.join(root, 'assets/game/core/content/CardCatalog.ts')).installCatalog(catalog);
        const { SaveRepository } = from(path.join(root, 'assets/game/infrastructure/SaveRepository.ts'));
        const disk = new Map();
        const repository = new SaveRepository({ getItem: id => disk.get(id) ?? null, setItem: (id, value) => disk.set(id, value) });
        repository.save(checkpoint);
        assert.ok(disk.get(repository.key));
        await page.evaluate(([id, value]) => localStorage.setItem(id, value), [repository.key, disk.get(repository.key)]);
        await page.reload();
        await native.idle();
        assert.deepEqual(await native.save(), checkpoint);
        await native.click('reward-select-0');
        assert.ok(!(await native.state()).hits.some(hit => hit.id === 'discover-confirm' && hit.enabled));
        await image(page, 'supply-full-bag');
        await native.click('reward-bag');
        assert.equal((await native.state()).overlay, 'supply-bag');
        await native.click('supply-inspect', true, packed[0].id);
        await native.click('supply-discard', true, packed[0].id);
        await native.click('modal-confirm');
        const freed = await native.save();
        assert.ok(!freed.cards.some(card => card.id === packed[0].id));
        if (overflow) assert.equal(freed.cards.find(card => card.id === packed[base].id).zone, 'overflow');
        await native.click('modal-close');
        await native.click('reward-select-0');
        await native.click('discover-confirm');
        const picked = (await native.save()).cards.at(-1);
        assert.equal(picked.kind, kind);
        assert.equal(picked.zone, 'base');
        return { kind, weight: item.weight, base, overflow, discarded: 1, pickedZone: picked.zone };
    } finally {
        await page.close();
    }
}

async function editor(browser, url) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    observe(page);
    try {
        const oldAtlasUrl = '**/shared/ui-art.json';
        await page.route(oldAtlasUrl, route => route.fulfill({
            json: { width: 1536, height: 1024, frames: { attack: { x: 0, y: 0, width: 120, height: 120 } } },
        }));
        await page.goto(url);
        const rewardLink = page.getByRole('link', { name: '奖励池', exact: true });
        const grid = page.locator('#reward-grid');
        const toggles = grid.getByRole('checkbox');
        const savePool = async () => {
            await page.getByRole('button', { name: /保存到项目/ }).click();
            await page.waitForFunction(() => document.querySelector('#save-state').textContent.startsWith('已保存'));
        };
        await page.locator('#preview-asset-note').waitFor();
        const live = await (await page.request.get(url + '/api/cards')).json();
        assert.equal(await page.locator('#preview-art .painted-tile').count(), 0);
        await rewardLink.click();
        assert.ok(await toggles.count() > 5);
        const fallbackArt = await grid.locator('.painted-tile').evaluateAll(tiles =>
            tiles.map(tile => tile.style.backgroundImage));
        assert.ok(fallbackArt.every(image => image.includes('/art/materials.png')),
            '章节图集不可用时，只有独立物资图集提供的插画可以显示');
        await page.getByRole('link', { name: '卡牌编辑', exact: true }).click();
        await page.unroute(oldAtlasUrl);
        await page.getByRole('button', { name: '重新载入', exact: true }).click();
        await page.locator('#preview-art .painted-tile').waitFor();
        assert.equal(await page.locator('#preview-asset-note').isVisible(), false);

        await page.getByRole('link', { name: '物资卡', exact: true }).click();
        assert.match(page.url(), /\/supplies$/);
        const goods = live.catalog.cards.filter(card => card.role === 'supply');
        assert.equal(await page.locator('#card-list [data-select]').count(), goods.length);
        const example = goods.find(card => card.art === 'rope' || card.art === 'battery') ?? goods[0];
        if (example) {
            await page.locator(`#card-list [data-select="${live.catalog.cards.indexOf(example)}"]`).click();
            assert.equal(await page.getByRole('spinbutton', { name: '物资卡重量' }).inputValue(), String(example.weight));
            assert.equal(await page.getByRole('spinbutton', { name: '兑换物资点' }).inputValue(), String(example.supplyValue));
            assert.equal(await page.locator('#preview-keywords').isVisible(), false);
            assert.equal(await page.locator('#preview-name').textContent(), example.name);
            assert.equal(await page.locator('#preview-supply-value').textContent(), `价值 ${example.supplyValue} 物资点`);
            assert.equal(await page.locator('#preview-weight-mark').getAttribute('aria-label'), `负重 ${example.weight}`);
            assert.equal(await page.locator('#preview-detail-toggle').isVisible(), false);
            if (example.art === 'rope' || example.art === 'battery')
                assert.match(await page.locator('#preview-art .painted-tile').getAttribute('style'), /materials\.png/);
        }
        await image(page, 'supply-editor');
        await page.getByRole('button', { name: '新增物资卡' }).click();
        await page.getByRole('textbox', { name: '卡牌名称' }).fill('备用线圈');
        const probeId = await page.getByRole('textbox', { name: '卡牌 ID' }).inputValue();
        await page.getByRole('spinbutton', { name: '兑换物资点' }).fill('8');
        await page.getByRole('spinbutton', { name: '物资卡重量' }).fill('0');
        assert.equal(await page.locator('#save').isDisabled(), true);
        await page.getByRole('spinbutton', { name: '物资卡重量' }).fill('3');
        const rewardWeight = page.getByRole('spinbutton', { name: '同档权重' });
        await rewardWeight.fill('0.5');
        await page.getByRole('checkbox', { name: '加入随机奖励池' }).uncheck();
        await page.getByRole('link', { name: '配方编辑' }).click();
        await page.goBack();
        assert.equal(await page.getByRole('textbox', { name: '卡牌名称' }).inputValue(), '备用线圈');
        const written = page.waitForResponse(response => response.url().endsWith('/api/cards') && response.request().method() === 'PUT');
        await page.locator('#save').click();
        assert.equal((await written).status(), 200);
        await page.locator('#save-state').filter({ hasText: '已保存' }).waitFor();
        await page.reload();
        await page.getByRole('searchbox', { name: '搜索卡牌' }).fill(probeId);
        await page.getByRole('button', { name: '选择卡牌：备用线圈' }).click();
        assert.equal(await page.getByRole('spinbutton', { name: '物资卡重量' }).inputValue(), '3');
        assert.equal(await page.getByRole('spinbutton', { name: '兑换物资点' }).inputValue(), '8');
        assert.equal(await rewardWeight.inputValue(), '0.5');
        assert.equal(await page.getByRole('checkbox', { name: '加入随机奖励池' }).isChecked(), false);
        const search = page.getByRole('searchbox', { name: '搜索卡牌' });
        const drop = page.getByRole('checkbox', { name: '加入随机奖励池' });
        await search.fill('');
        for (const item of goods.filter(card => card.reward)) {
            await page.locator(`#card-list [data-select="${live.catalog.cards.indexOf(item)}"]`).click();
            await drop.uncheck();
        }
        await search.fill(probeId);
        await page.getByRole('button', { name: '选择卡牌：备用线圈' }).click();
        await drop.check();
        const updated = page.waitForResponse(r => r.url().endsWith('/api/cards') && r.request().method() === 'PUT');
        await page.locator('#save').click();
        assert.equal((await updated).status(), 200);
        await page.getByRole('button', { name: /试玩游戏/ }).click();
        await page.waitForFunction(() => document.querySelector('#game-frame').contentWindow?.__emberUI?.snapshot().ready);
        const supplyTrial = input(page, page.frames().find(frame => frame.url().includes('/play/')));
        await supplyTrial.depart();
        await supplyTrial.click('enter-threshold');
        assert.deepEqual((await supplyTrial.save()).rewards.cards, [probeId]);
        await supplyTrial.click('reward-select-0');
        await supplyTrial.click('discover-confirm');
        const picked = (await supplyTrial.save()).cards.at(-1);
        assert.equal(picked.kind, probeId);
        assert.equal(picked.packedWeight, 3);
        await page.locator('#close-game').click();
        report.supplyEditor = { category: '/supplies', persisted: probeId, weight: 3, value: 8, dropWeight: 0.5,
            savedDisabled: true, enabledTrialPickup: picked.kind };
        await page.getByRole('link', { name: '卡牌编辑', exact: true }).click();

        await rewardLink.click();
        await image(page, '09-reward-pool');
        const selected = ['lab_bracelet', 'lab_calibration', 'lab_valve'];
        for (const toggle of await toggles.all()) {
            const id = await toggle.getAttribute('data-reward-card');
            if (await toggle.isChecked() !== selected.includes(id)) await toggle.click();
        }
        assert.match(await page.locator('#reward-pool-count').textContent(), /已加入 3 \/ /);
        await savePool();
        await page.reload();
        await toggles.first().waitFor();
        assert.deepEqual(await grid.locator('input:checked').evaluateAll(inputs =>
            inputs.map(input => input.dataset.rewardCard).sort()), selected);
        await page.getByRole('button', { name: /试玩游戏/ }).click();
        await page.waitForFunction(() => document.querySelector('#game-frame').contentWindow?.__emberUI?.snapshot().ready);
        const frame = page.frames().find((f) => f.url().includes('/play/'));
        const native = input(page, frame);
        const visitDiscoverySite = async (view) => {
            await view.depart();
            await view.click('enter-threshold');
            await view.click('rewards-done');
            await chooseOffer(view, choice => choice.emblem === 'cards');
        };
        await visitDiscoverySite(native);
        const offered = (await native.save()).rewards.cards;
        assert.deepEqual(offered.slice().sort(), selected);
        await image(page, '10-filtered-test-run');
        await page.locator('#close-game').click();
        while (await grid.locator('input:checked').count()) await grid.locator('input:checked').first().click();
        await page.getByRole('combobox', { name: '加入状态' }).selectOption('included');
        assert.match(await page.locator('#reward-empty').textContent(), /奖励池为空/);
        await savePool();
        await page.getByRole('button', { name: /试玩游戏/ }).click();
        await page.waitForFunction(() => document.querySelector('#game-frame').contentWindow?.__emberUI?.snapshot().ready);
        const empty = input(page, page.frames().find((f) => f.url().includes('/play/')));
        await visitDiscoverySite(empty);
        assert.equal((await empty.state()).phase, 'rewards');
        assert.deepEqual((await empty.save()).rewards.cards, [live.catalog.fixedReward]);
        return { mismatchedAtlasKeptControls: true, correctAtlasRecoveredOnReload: true,
            selectionPersistedAfterReload: true, selectedCards: offered, emptyPoolFallback: live.catalog.fixedReward };
    } catch (error) {
        await image(page, 'failure-editor').catch(() => {});
        throw error;
    } finally {
        await page.close();
    }
}

async function legacy(browser, url) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    observe(page);
    const native = input(page);
    try {
        await page.goto(url + '/play/?cards=live&seed=18&scenario=tide&save=on');
        await native.idle();
        await native.click('shelter-done');
        await native.click('entry-confirm');
        const saved = await native.save();
        await page.goto(url + '/play/?cards=live&seed=18&save=on');
        await native.idle();
        assert.deepEqual(await native.save(), saved);
        return { id: saved.scenarioId, version: saved.scenarioVersion, preserved: true };
    } finally {
        await page.close();
    }
}

async function defeat(browser, url, reviewCamp = false, normalMotion = reviewCamp) {
    const width = normalMotion ? 1440 : 1024;
    const page = await browser.newPage({ viewport: { width, height: normalMotion ? 900 : 768 },
        reducedMotion: normalMotion ? 'no-preference' : 'reduce' });
    observe(page);
    const native = input(page);
    try {
        await page.goto(url + '/play/?cards=live&seed=19&save=off');
        await native.idle();
        if (reviewCamp) await visitCamp(page, native);
        await native.click('camp-keeper');
        await native.click('camp-relic-salvage_magnet');
        await native.click('camp-buy-relic');
        assert.equal((await native.save()).supplies, 0);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => globalThis.__emberUI.snapshot().campPage === null);
        report.actions.push({ id: 'Escape', from: 'camp-keeper', to: 'camp' });
        await native.depart('emergency', 'salvage_magnet');
        assert.equal(await page.evaluate(() => cc.director.getScene().getComponentInChildren('GameDirector').audio.fire), null);
        assert.ok(!(await native.state()).hits.some(hit => hit.id === 'settings'));
        const firstMap = (await native.save()).expeditionMap;
        await native.click('enter-threshold');
        assert.equal((await native.save()).supplies, 6);
        await native.click('rewards-done');
        await enterNextFight(native);
        if (reviewCamp) {
            await visitSettings(page, native);
            await image(page, 'battle-navigation');
        }
        await page.evaluate(() => {
            const director = cc.director.getScene().getComponentInChildren('GameDirector');
            const transition = director.defeatTransition;
            const curtain = transition.getComponent('cc.Graphics');
            const caption = transition.getChildByName('Caption').getComponent('cc.UIOpacity');
            const frames = globalThis.__defeatFrames = [];
            function sample() {
                if (transition.active) frames.push({
                    time: performance.now(), curtain: curtain.fillColor.a, caption: caption.opacity,
                    battle: director.scene.screens.battle.active, camp: director.scene.screens.camp.active,
                    busy: director.ui.busy,
                });
                else if (frames.length) return;
                requestAnimationFrame(sample);
            }
            requestAnimationFrame(sample);
        });
        let previous;
        for (let turn = 0; turn < 40; turn++) {
            const state = await native.save();
            if (state.phase === 'failure') break;
            assert.equal(state.phase, 'battle');
            previous = state;
            await native.idle();
            const endTurnFocused = () => page.evaluate(() => cc.director.getScene()
                .getComponentsInChildren('ButtonFocusGroup').some(group => group.isCurrent &&
                    group.inspect().focused === 'end-turn'));
            for (let tab = 0; tab < 32 && !(await endTurnFocused()); tab++) await page.keyboard.press('Tab');
            assert.ok(await endTurnFocused(), 'Keyboard could not focus End Turn');
            await page.keyboard.press('Enter');
            await page.waitForFunction(revision => {
                const game = globalThis.__survivalGame;
                return game.phase === 'failure' || (game.revision !== revision && !globalThis.__emberUI.snapshot().busy);
            }, state.revision);
            report.actions.push({ id: 'end-turn', from: 'battle', to: (await native.state()).phase });
        }
        const dead = await native.save();
        assert.equal(dead.phase, 'failure');
        assert.deepEqual(dead.storedRelics, {});
        assert.equal(dead.carriedRelic, undefined);
        assert.equal(dead.health, 0);
        assert.equal(dead.day, 2);
        assert.ok(previous.health > 0 && [previous.battle, ...(previous.battle.companions ?? [])]
            .some(enemy => enemy.hp > 0 && enemy.intent === 'attack'));
        await page.waitForFunction(() => {
            const layer = cc.director.getScene().getComponentInChildren('GameDirector').defeatTransition;
            return layer.active && layer.getChildByName('Caption').getComponent('cc.UIOpacity').opacity === 255;
        });
        const black = await page.evaluate(() => {
            const director = cc.director.getScene().getComponentInChildren('GameDirector');
            const layer = director.defeatTransition;
            return { black: layer.getComponent('cc.Graphics').fillColor.a,
                caption: layer.getChildByName('Caption').getComponent('cc.Label').string,
                locked: !globalThis.__emberUI.snapshot().hits.some(hit => hit.enabled),
                musicStopped: !director.audio.labyrinth.active };
        });
        assert.deepEqual(black, { black: 255, caption: '轮回不会停止', locked: true, musicStopped: true });
        const fallen = (await native.state()).heroRig;
        assert.equal(fallen.actor, 'ashen-lantern-keeper');
        assert.equal(fallen.motion, 'death');
        await image(page, `defeat-caption-${width}`);
        await native.idle();
        const frames = await page.evaluate(() => globalThis.__defeatFrames);
        assert.ok(frames.length > 2 && frames.every(frame => frame.busy));
        assert.ok(frames.some(frame => frame.battle && frame.caption === 255 && frame.curtain === 255));
        assert.ok(frames.every(frame => frame.caption === 0 || (frame.battle && frame.curtain === 255)));
        if (normalMotion) {
            assert.ok(frames.some(frame => frame.battle && frame.curtain > 0 && frame.curtain < 255));
            assert.ok(frames.some(frame => frame.camp && frame.curtain > 0 && frame.curtain < 255));
        } else assert.ok(frames.every(frame => frame.curtain === 255));
        const effectsCleared = await page.evaluate(() => {
            const effects = cc.director.getScene().getChildByName('Canvas').getChildByName('GameRoot').getChildByName('Effects');
            return effects.children.every((child) => !child.activeInHierarchy);
        });
        assert.equal(effectsCleared, true);
        const recovered = await native.save();
        const initialHealth = await page.evaluate(() => globalThis.__survivalGame.scenario.initialHealth);
        assert.equal(recovered.phase, 'shelter');
        assert.equal(recovered.day, dead.day);
        assert.equal(recovered.health, initialHealth);
        assert.deepEqual(recovered.taskRewards, dead.taskRewards);
        assert.deepEqual(recovered.storedSupplies, dead.storedSupplies);
        assert.ok((await native.state()).hits.some(hit => hit.id === 'camp-gate' && hit.enabled));
        await image(page, `defeat-camp-${width}`);
        assert.ok(!(await native.state()).hits.some(hit => hit.id === 'settings'));
        await page.waitForFunction(() => !!cc.director.getScene().getComponentInChildren('GameDirector').audio.fire);
        await native.depart('standard');
        const retry = await native.save();
        assert.deepEqual(retry.storedRelics, {});
        assert.equal(retry.carriedRelic, undefined);
        assert.notEqual(retry.expeditionMap.seed, firstMap.seed);
        assert.deepEqual(retry.visited, []);
        return { caption: black.caption, reducedMotion: !normalMotion, width,
            durationMs: Math.round(frames.at(-1).time - frames[0].time), frames: frames.length,
            finalHealth: 0, nextDay: dead.day, recoveredHealth: recovered.health, effectsCleared, newMap: true };
    } finally {
        await page.close();
    }
}

async function followTrailToCamp(page, native) {
    const rests = [];
    for (let i = 0; i < 280; i++) {
        const state = await native.save();
        if (state.day === 2) {
            assert.equal(state.visited.at(-1), 'lampCourt');
            assert.equal(state.visited.length, 17);
            assert.deepEqual(rests, [6, 11, 16]);
            return { day: state.day, path: state.visited, rests };
        }
        if (state.phase === 'map') {
            const ui = await native.state();
            if (ui.currentNode === 'return') {
                if (state.expeditionMap.deferredRewards) await native.click('enter-return');
                await page.waitForFunction(() => __survivalGame.day === 2);
                continue;
            }
            const options = ui.routeMap.choices;
            const layer = state.expeditionMap.points.at(-1).layer;
            const nextFire = [5, 10, 15].find(floor => floor > layer);
            const remaining = nextFire === undefined ? undefined : nextFire - layer - 1;
            assert.equal(ui.routeMap.campfireSteps, remaining);
            const distance = await page.evaluate(() => {
                const map = cc.director.getScene().getComponentsInChildren('RouteMap').find(m => m.node.activeInHierarchy);
                return map.distance.node.activeInHierarchy ? map.distance.string : null;
            });
            assert.equal(distance, remaining === undefined ? null : remaining === 0 ? '下一步到篝火' : '距篝火 ' + remaining + ' 步');
            if (state.visited.length === 5) await image(page, 'first-rest-ahead');
            if (state.visited.length === 16) await image(page, 'guardian');
            if (state.visited.length === 14) {
                assert.ok(options.some(p => p.icon === 'scavenge' || p.icon === 'supply'));
                await image(page, 'last-ordinary-offer');
            }
            const pick = options.find(p => p.icon === 'scavenge' || p.icon === 'supply') ?? options[0];
            await native.click(pick.action);
        } else if (state.phase === 'rewards') await native.click('rewards-done');
        else if (state.phase === 'rest') {
            rests.push(state.visited.length + 1);
            while ((await native.save()).health < 10) await native.click('rest-heal');
            await native.click('rest-done');
        } else {
            assert.equal(state.phase, 'battle');
            const next = await page.evaluate(() => {
                const g = __survivalGame;
                const hand = g.battle.hand.filter(c => !g.cardBlocked(c));
                const foes = [g.battle, ...(g.battle.companions ?? [])];
                const target = foes.findIndex(foe => foe.hp > 0);
                const card = hand.find(c => g.content.cards[c.kind].effect.type === 'damage' && g.attackDamage(c.kind) >= foes[target].hp)
                    ?? (g.incomingDamage > g.battle.block ? hand.find(c => g.content.cards[c.kind].effect.type === 'block') : null)
                    ?? hand.find(c => g.content.cards[c.kind].effect.type === 'damage');
                return card ? { id: card.id, attack: g.content.cards[card.kind].effect.type === 'damage', target } : null;
            });
            if (!next) await native.click('end-turn');
            else {
                await native.click('card-' + next.id);
                if (next.attack) await native.click(next.target === 0 ? 'enemy-target' : 'enemy-target-' + next.target);
            }
        }
    }
    throw new Error('Trail did not reach camp');
}

async function checkTrail(browser, url) {
    const runs = [];
    for (const [seed, width, height, name] of [[17, 1440, 900, 'double-search'], [18, 1024, 768, 'double-battle'], [4, 1440, 900, 'mixed']]) {
        const page = await browser.newPage({ viewport: { width, height }, reducedMotion: name === 'mixed' ? 'no-preference' : 'reduce' });
        observe(page);
        const native = input(page);
        try {
            await page.goto(url + '/play/?seed=' + seed + '&save=on');
            await native.idle();
            await native.depart('standard');
            const initial = (await native.state()).routeMap;
            assert.deepEqual(initial.points.map(p => p.id), ['threshold', 'warmAlcove', 'leeAlcove', 'innerAlcove', 'lampCourt']);
            assert.equal(initial.edges.length, 0);
            const entryHits = (await native.state()).hits.filter(hit => hit.id === 'enter-threshold' && hit.enabled);
            assert.equal(entryHits.length, 1);
            assert.ok(Math.abs(entryHits[0].x + entryHits[0].width / 2 - 720) <= 2);
            if (name === 'double-search') {
                const placement = () => page.evaluate(() => {
                    const m = cc.director.getScene().getComponentsInChildren('RouteMap').find(v => v.node.activeInHierarchy);
                    const stone = m.points.get('threshold').node;
                    const at = m.node.getComponent('cc.UITransform').convertToNodeSpaceAR(stone.worldPosition);
                    return { x: at.x, y: at.y, stoneVisible: stone.activeInHierarchy, chooserY: m.chooser.position.y };
                });
                const beforePan = await native.save(), center = await placement();
                assert.ok(!center.stoneVisible && Math.hypot(center.x, center.y) <= 2);
                await page.mouse.move(520, 480);
                await page.mouse.wheel(0, -480);
                await page.waitForFunction(() => cc.director.getScene().getComponentsInChildren('RouteMap')
                    .find(v => v.node.activeInHierarchy)?.points.get('threshold').node.activeInHierarchy);
                const panned = await placement();
                assert.ok(Math.abs(panned.y) > 90 && panned.chooserY === 0);
                assert.deepEqual(await native.save(), beforePan);
            }
            await native.click('enter-threshold');
            await native.click('rewards-done');
            const before = await native.save();
            const choices = (await native.state()).routeMap.choices;
            assert.equal(choices.length, 2);
            assert.notEqual(choices[0].detail, choices[1].detail);
            await page.reload();
            await native.idle();
            assert.deepEqual(await native.save(), before);
            assert.deepEqual((await native.state()).routeMap.choices, choices);
            await page.waitForFunction(() => {
                const map = cc.director.getScene().getComponentsInChildren('RouteMap').find(m => m.node.activeInHierarchy);
                return map?.chooser.scale.x === 1;
            });
            const layout = await page.evaluate(() => {
                const scene = cc.director.getScene(), director = scene.getComponentInChildren('GameDirector');
                const map = scene.getComponentsInChildren('RouteMap').find(m => m.node.activeInHierarchy);
                const points = map.node.getComponentsInChildren('RoutePoint');
                const viewport = map.scroll.node.getComponent('cc.UITransform').contentSize;
                const painted = map.atlas.node.getComponent('cc.UITransform').contentSize;
                const search = points[0].frameFor('scavenge');
                return { viewport: { width: viewport.width, height: viewport.height }, atlas: map.atlas.spriteFrame.name,
                    fullBleed: painted.width >= viewport.width && painted.height >= map.model.height,
                    distanceBounds: director.bounds(map.distance.node),
                    texts: map.node.getComponentsInChildren('cc.Label').filter(l => l.enabledInHierarchy).map(l => l.string),
                    chooserLabels: map.chooser.getComponentsInChildren('cc.Label').length,
                    nodeLabels: points.reduce((sum, p) => sum + p.node.getComponentsInChildren('cc.Label').length, 0),
                    interactivePoints: points.filter(p => p.action.enabled).map(p => p.data.id),
                    marks: map.inspect().choices.map((c, i) => ({ main: map.choiceIcons[i].spriteFrame.name,
                        emblem: c.emblem, drawn: map.imprints[i].enabledInHierarchy })),
                    searchShared: points.every(p => p.frameFor('supply') === search && p.frameFor('scavenge') === search),
                    choices: map.choices.filter(b => b.node.activeInHierarchy).map(b => director.bounds(b.node)),
                    distance: map.distance.string };
            });
            assert.ok(layout.fullBleed && layout.atlas === 'trail-court');
            assert.ok(layout.distanceBounds.x > 1050);
            assert.equal(layout.nodeLabels + layout.chooserLabels, 0);
            assert.deepEqual(layout.interactivePoints, ['threshold']);
            assert.deepEqual(layout.texts, ['距篝火 4 步']);
            assert.notEqual(layout.marks[0].emblem, layout.marks[1].emblem);
            assert.ok(layout.marks.every(m => m.drawn && ['trail-lens','trail-blades'].includes(m.main)));
            assert.ok(layout.searchShared && layout.choices.length === 2);
            const centers = layout.choices.map(c => ({ x: c.x + c.width / 2, y: c.y + c.height / 2 }));
            assert.ok(Math.abs((centers[0].x + centers[1].x) / 2 - 720) <= 2);
            assert.ok(centers.every(c => Math.abs(c.y - 450) <= 2));
            assert.ok(layout.choices[0].x + layout.choices[0].width < layout.choices[1].x);
            await image(page, name);
            const selected = choices.find(c => c.icon === 'battle') ?? choices[0];
            if (name === 'double-search') {
                // Focus a real choice via native keyboard traversal and activate it.
                const row = choices.indexOf(selected);
                for (let i = 0; i < 32; i++) {
                    await page.keyboard.press('Tab');
                    const focus = await page.evaluate(row => cc.director.getScene().getComponentsInChildren('ButtonFocusGroup')
                        .some(g => g.enabledInHierarchy && g.inspect().focused === 'MapChoice' + row), row);
                    if (focus) break;
                }
                await page.keyboard.press('Enter');
                await native.idle();
            } else await native.click(selected.action);
            const entered = await native.save(), id = selected.action.slice(6);
            assert.equal(entered.expeditionMap.activeNode ?? entered.visited.at(-1), id);
            assert.deepEqual(entered.expeditionMap.points.map(p => p.id), ['threshold', id]);
            if (entered.phase === 'battle') {
                const overlay = await visitScrollableMap(page, native, name + '-trail');
                assert.deepEqual(overlay.edges.map(e => [e.from, e.to]), [['threshold', id]]);
                assert.equal((await native.state()).overlay, null);
            } else {
                if (entered.phase === 'rewards') await native.click('rewards-done');
                const model = (await native.state()).routeMap;
                assert.equal(model.edges.length, 1);
                assert.ok(model.points.some(p => p.id === id));
                assert.ok(!model.points.some(p => p.id === choices[1].action.slice(6)));
                await image(page, name + '-trail');
            }
            const completed = name === 'double-search' ? await followTrailToCamp(page, native) : undefined;
            runs.push({ name, width, height, choices, selected: id, layout, completed });
        } finally { await page.close(); }
    }
    return runs;
}

async function main() {
    const temporary = fs.mkdtempSync(path.join(root, 'temp/labyrinth-browser-'));
    const working = path.join(temporary, 'cards.json');
    const catalog = JSON.parse(fs.readFileSync(source, 'utf8'));
    catalog.labyrinth = {
        starter: catalog.labyrinth.starter,
        discoveryPool: ['lab_probe', 'lab_bypass', 'lab_bracelet', 'lab_calibration', 'lab_valve', 'lab_vent', 'lab_damper'],
    };
    fs.writeFileSync(working, JSON.stringify(catalog, null, 2) + '\n');
    const server = createEditorServer({ catalogFile: working, backupDirectory: path.join(temporary, 'backups'), buildDirectory: process.env.CARD_EDITOR_BUILD_DIR });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port;
    let browser;
    try {
        browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? undefined,
            args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
        if (process.argv.includes('--defeat')) {
            report.defeat = [await defeat(browser, url, false, true), await defeat(browser, url)];
            assert.deepEqual(report.runtimeErrors, []);
            assert.deepEqual(report.consoleErrors, []);
            report.passed = true;
            return;
        }
        if (process.argv.includes('--trail')) {
            report.trail = await checkTrail(browser, url);
            assert.deepEqual(report.runtimeErrors, []);
            assert.deepEqual(report.consoleErrors, []);
            report.passed = true;
            return;
        }
        if (process.argv.includes('--relics')) {
            report.campPurchases = await campPurchases(browser, url);
            assert.deepEqual(report.runtimeErrors, []);
            assert.deepEqual(report.consoleErrors, []);
            report.passed = true;
            return;
        }
        const campOnly = process.argv.includes('--camp');
        report.campPurchases = await campPurchases(browser, url);
        if (!campOnly) {
            report.routes = [];
            for (const lane of ['A', 'B']) report.routes.push(await oneRoute(browser, url, lane));
            report.legacy = await legacy(browser, url);
            report.supplyBagCapacity = await fullSupplyBag(browser, url);
            report.editor = await editor(browser, url);
        }
        report.defeat = await defeat(browser, url, campOnly);
        assert.deepEqual(report.runtimeErrors, []);
        assert.deepEqual(report.consoleErrors, []);
        report.passed = true;
    } finally {
        try {
            await browser?.close();
        } finally {
            await new Promise((done) => server.close(done));
        }
    }
}
main().catch((error) => {
    report.error = String(error.stack ?? error);
    process.exitCode = 1;
}).finally(() => {
    fs.writeFileSync(path.join(output, 'verification.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify({ passed: report.passed, routes: report.routes, editor: report.editor,
        legacy: report.legacy, actions: report.actions.length, errors: report.runtimeErrors, error: report.error }));
});
