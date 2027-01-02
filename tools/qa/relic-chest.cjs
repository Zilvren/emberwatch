// Open an inner gate, collect a relic, and verify the next battle in the Web Desktop game.
// The initial save is isolated to this browser. Subsequent moves and choices use Cocos inputs.
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const root = path.resolve(__dirname, '../..');
const output = path.resolve(root, process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright/floor70', 'relics');
assert.ok(output.startsWith(path.join(root, 'output/playwright') + path.sep));
fs.mkdirSync(output, { recursive: true });
const load = require('../load-ts.cjs').createGameLoader();
const from = (name) => load(path.join(root, 'assets/game', name + '.ts'));
const { FourSuitSaves } = from('infrastructure/FourSuitSaves');
const { SurvivalGame } = from('core/SurvivalGame');
const { FOUR_SUIT_SCENARIO } = from('core/content/GameScenario');
const { offerRelics, RELIC_CHEST } = from('core/content/ExpeditionRelics');
const { resolveCurrentNode } = from('core/systems/ExtractionMapState');
const { relicFrames } = require('../../assets/config/presentation/artwork.json');
const { config } = require('../../assets/config/gameplay/extraction.json');
const expectedBoxes = (map, percent) => Math.round(map.nodes.length * percent / 100);
const { fight, route, reward } = require('../balance/four-suit.cjs');

function saveForBrowser(g) {
    const store = new Map();
    const repo = new FourSuitSaves({
        getItem: (key) => store.get(key) ?? null,
        setItem: (key, val) => store.set(key, val),
    });
    repo.save(g.exportState());
    assert.equal(repo.warning, '');
    assert.ok(repo.load().state);
    return { key: repo.key, text: store.get(repo.key) };
}

// Clear the approaches with game commands. In the browser, walk the remaining
// branches out and back to open each chest without challenging the boss.
function chestRoutes(seed) {
    const g = new SurvivalGame(seed, FOUR_SUIT_SCENARIO);
    assert.ok(g.start('standard').ok);
    const e = g.extractionMap,
        m = e.map;
    function walk({ edge, next }) {
        const target = m.nodes.find((n) => n.id === next);
        if (!e.revealedSectors.includes(target.sectorId)) assert.ok(g.breachGate(edge.id).ok);
        assert.ok(g.enterNode(next).ok);
        if (g.phase === 'battle') fight(g);
        if (g.phase === 'rest') {
            if (g.health < g.maxHealth) assert.ok(g.rest().ok);
            assert.ok(g.finishRest().ok);
        }
        while (g.phase === 'rewards') assert.ok(g.discover(reward(g)).ok);
        assert.equal(g.phase, 'map');
        assert.equal(e.relicOffer, undefined);
    }
    route(m, m.startNodeId, m.bossNodeId).forEach(walk);
    const chests = m.nodes.filter((n) => n.role === 'relicChest');
    assert.equal(chests.length, expectedBoxes(m, config.relicChestPercent));
    const paths = {};
    for (const chest of chests) {
        const path = route(m, m.bossNodeId, chest.id);
        paths[chest.id] = path.map(step => step.next);
        path.slice(0, -1).forEach(walk);
        if (!e.revealedSectors.includes(chest.sectorId))
            assert.ok(g.breachGate(path.at(-1).edge.id).ok);
        route(m, e.currentNodeId, m.bossNodeId).forEach(walk);
    }
    return { ...saveForBrowser(g), start: m.bossNodeId, paths };
}

function fixture(profession, seed, stacked) {
    const g = new SurvivalGame(seed, FOUR_SUIT_SCENARIO);
    g.storedRelics = { keeper_watch: 1 };
    assert.ok(g.start('standard', 'keeper_watch', profession).ok);
    const e = g.extractionMap,
        m = e.map;
    const node = (id) => m.nodes.find((n) => n.id === id);
    const chests = m.nodes.filter((n) => n.role === 'relicChest');
    assert.equal(chests.length, expectedBoxes(m, config.relicChestPercent));
    assert.equal(m.nodes.filter((n) => n.role === 'chest').length, expectedBoxes(m, config.chestPercent));
    const chest = chests.find(
        (n) =>
            n.sectorId !== m.startInnerSectorId &&
            m.edges.some(
                (edge) =>
                    edge.innerLink &&
                    [edge.from, edge.to].includes(n.id) &&
                    edge.sectors.includes(m.startInnerSectorId)
            )
    );
    assert.ok(chest);
    const links = m.edges.filter((edge) => edge.from === chest.id || edge.to === chest.id);
    const other = (edge) => (edge.from === chest.id ? edge.to : edge.from);
    const gate = links.find(
        (edge) => edge.innerLink && node(other(edge)).sectorId === m.startInnerSectorId
    );
    assert.ok(gate);
    const start = other(gate);
    const next = links
        .map(other)
        .find(
            (id) =>
                id !== start && node(id).role === 'monster' && node(id).sectorId === chest.sectorId
        );
    assert.ok(next);
    e.revealedSectors.push(m.startInnerSectorId, m.coreSectorId);
    e.breachCount = 1;
    e.currentNodeId = start;
    e.exploredNodeIds.push(start);
    resolveCurrentNode(e);
    if (stacked) {
        // Test the last unseen item and a repeat when every other item has already been found.
        e.foundRelics = Object.fromEntries(
            RELIC_CHEST.pool
                .filter((id) => id !== 'keeper_watch' && id !== 'victory_bell')
                .map((id) => [id, 1])
        );
        e.relicCountAtEntry = Object.keys(e.foundRelics).length;
        e.stage = Math.ceil(e.relicCountAtEntry / chests.length) + 1;
    }
    return {
        ...saveForBrowser(g),
        start,
        gate: gate.id,
        chest: chest.id,
        next,
        sector: chest.sectorId,
        offer: offerRelics(m.seed, g.carriedRelics, e.foundRelics, chest.id),
        seed,
        previous: e.foundRelics ?? {},
    };
}

async function verify(browser, url, mode, profession, seed) {
    const phone = mode === 'phone' || mode === 'portrait';
    const page = await browser.newPage(
        phone
            ? {
                  ...devices['Pixel 5'],
                  viewport:
                      mode === 'portrait'
                          ? { width: 390, height: 844 }
                          : { width: 844, height: 390 },
                  deviceScaleFactor: 2,
              }
            : { viewport: { width: 1440, height: 900 } }
    );
    const log = [],
        errors = [];
    const stacked = mode === 'stacked';
    const fixtureData =
        mode === 'floor' ? chestRoutes(seed) : fixture(profession, seed, stacked);
    const { gate, start, chest, sector, offer, next } = fixtureData;
    const ui = () => page.evaluate(() => __emberUI.snapshot());
    const state = () => page.evaluate(() => __survivalGame.exportState());
    const ready = async (phase = 'map') => {
        await page.waitForFunction(
            (phase) => {
                const s = window.__emberUI?.snapshot();
                return s?.ready && s.phase === phase && !s.busy && !s.handMotion?.dealing;
            },
            phase,
            { timeout: 40000 }
        );
        await page.evaluate(() => framesForPad(3));
    };
    const click = async (id, payload) => {
        const s = await ui(),
            h = s.hits.find((h) => h.id === id && h.enabled && (!payload || h.payload === payload));
        assert.ok(h, 'Missing ' + id + ' in ' + s.hits.map((h) => h.id));
        const f = await page.locator('#GameCanvas').boundingBox(),
            k = Math.min(f.width / 1440, f.height / 900);
        const x = f.x + f.width / 2 + (h.x + h.width / 2 - 720) * k,
            y = f.y + f.height / 2 + (h.y + h.height / 2 - 450) * k;
        assert.ok(x >= 0 && x < f.width && y >= 0 && y < f.height, id + ' outside map ' + [x, y]);
        log.push([id, payload, Math.round(x), Math.round(y)]);
        if (phone) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await page.evaluate(() => framesForPad(4));
    };
    const tap = async (index) => {
        await page.evaluate(async (index) => {
            const button = window.testController.buttons[index];
            button.pressed = true;
            button.value = 1;
            await framesForPad(2);
            button.pressed = false;
            button.value = 0;
            await framesForPad(3);
        }, index);
        const { gamepad } = await ui();
        log.push([index, gamepad?.scope, gamepad?.id, gamepad?.payload]);
        return gamepad;
    };
    const shot = async (name) => {
        if (name === 'before' || name === 'after') {
            await page.waitForFunction(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                return !d.toastRoot?.activeInHierarchy;
            });
        }
        await page.waitForTimeout(180);
        await page.screenshot({ path: path.join(output, mode + '-' + name + '.png') });
    };
    const reload = async (phase) => {
        const before = await state();
        await page.reload();
        await ready(phase);
        assert.deepEqual(await state(), before);
    };
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 450));
    });
    page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    try {
        await page.addInitScript(({ key, text }) => {
            if (!localStorage.getItem(key)) localStorage.setItem(key, text);
            const pad = (window.testController = {
                index: 1,
                mapping: 'standard',
                connected: true,
                id: 'Chest test',
                axes: [0, 0, 0, 0],
                buttons: Array.from({ length: 17 }, () => ({
                    pressed: false,
                    touched: false,
                    value: 0,
                })),
            });
            Object.defineProperty(navigator, 'getGamepads', {
                value: () => [null, pad, null, null],
            });
            window.framesForPad = async (count) => {
                for (let i = 0; i < count; i++)
                    await new Promise((done) =>
                        cc.director.once(cc.Director.EVENT_AFTER_UPDATE, () => done())
                    );
            };
        }, fixtureData);
        await page.goto(url + '?qa=1');
        await ready();
        assert.equal((await state()).extractionMap.currentNodeId, start);
        if (mode === 'floor') {
            const chosen = {},
                offers = [];
            const { paths } = fixtureData;
            const boxes = Object.keys(paths);
            const follow = async ids => {
                for (const target of ids) {
                    await click('enter-' + target);
                    await ready();
                    await page.waitForFunction(() => !__emberUI.snapshot().routeMap.cameraMoving);
                    assert.equal((await state()).extractionMap.currentNodeId, target);
                }
            };
            const back = id => follow([...paths[id].slice(0, -1).reverse(), start]);
            await shot('before');
            for (const id of boxes) {
                await follow(paths[id]);
                const offer = (await ui()).relicOffer;
                assert.equal(new Set(offer).size, 3);
                assert.ok(offer.every((key) => !chosen[key]));
                offers.push(offer);
                if (offers.length === 2) await reload('map');
                await click('relic-select', offer[0]);
                await shot('choice-' + offers.length);
                await click('relic-claim');
                chosen[offer[0]] = 1;
                await ready();
                assert.deepEqual((await state()).extractionMap.foundRelics, chosen);
                await back(id);
            }
            await reload('map');
            await shot('after');
            for (const id of boxes) {
                await follow(paths[id]);
                assert.equal((await state()).extractionMap.currentNodeId, id);
                assert.equal((await ui()).relicOffer, undefined);
                await back(id);
            }
            const end = (await state()).extractionMap;
            assert.equal(end.bossDefeated, false);
            assert.deepEqual(end.foundRelics, chosen);
            assert.equal(end.claimedNormalNodeIds.filter((id) => boxes.includes(id)).length, boxes.length);
            assert.deepEqual(errors, []);
            return { mode, seed, boxes, offers, chosen, log };
        }
        assert.ok(!(await ui()).hits.some((h) => h.id === 'enter-' + chest && h.enabled));
        await shot('route');
        await click('gate-preview-' + gate);
        await shot('gate');
        await click('gate-breach-' + gate);
        const e = (await state()).extractionMap;
        assert.ok(e.revealedSectors.includes(sector));
        assert.equal(e.currentNodeId, start);
        assert.equal(e.bossDefeated, false);
        await shot('map');
        const sprite = (name) =>
            page.evaluate((name) => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                return d.scene.screens.map
                    .getComponentsInChildren(cc.Sprite)
                    .find((s) => s.node.activeInHierarchy && s.node.name === name)?.spriteFrame
                    ?.name;
            }, name);
        if (mode === 'desktop') {
            assert.equal(await sprite('node-' + chest), 'relic-relicChest');
            const [x, y] = await page.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                const button = d.scene.screens.map
                    .getComponentsInChildren(cc.Button)
                    .find((b) => b.node.activeInHierarchy && b.node.name === 'ZoomLegendBtn');
                const p = button.node.worldPosition;
                return [p.x, 900 - p.y];
            });
            await page.mouse.click(x, y);
            await ready();
            assert.equal(await sprite('Key-relicChest'), 'relic-relicChest');
            assert.equal(await sprite('Key-chest'), 'terrace-chest');
            await shot('legend');
            await page.mouse.click(x, y);
            await ready();
        }
        await click('enter-' + chest);
        assert.deepEqual((await ui()).relicOffer, offer);
        assert.equal((await ui()).hits.find((h) => h.id === 'relic-claim').enabled, false);
        const pictures = await page.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            return d.relicChest.choices.map((c) => c.picture.spriteFrame?.name);
        });
        assert.deepEqual(
            pictures,
            offer.map((id) => relicFrames[id])
        );
        await shot('offer');
        if (mode === 'desktop') {
            await click('relic-select', offer[0]);
            await reload('map');
            assert.deepEqual((await ui()).relicOffer, offer);
            assert.equal((await ui()).selectedChestRelic, '');
        }
        const selected = stacked ? offer[1] : 'scale_shield';
        if (stacked) assert.equal(offer[0], 'victory_bell');
        if (mode === 'pad') {
            let pad = await tap(0);
            assert.equal(pad.scope, 'relic-chest');
            assert.ok(pad.order.every((key) => key.startsWith('relic-')));
            for (let i = 0; i < 3 && pad.payload !== 'scale_shield'; i++) pad = await tap(5);
            assert.equal(pad.payload, 'scale_shield');
            assert.equal((await tap(0)).id, 'relic-claim');
            await shot('selected');
            await tap(0);
        } else {
            await click('relic-select', selected);
            assert.equal((await ui()).selectedChestRelic, selected);
            await shot('selected');
            await click('relic-claim');
        }
        await ready();
        const won = (await state()).extractionMap;
        const expected = { ...fixtureData.previous, [selected]: stacked ? 2 : 1 };
        assert.deepEqual(won.foundRelics, expected);
        assert.equal(won.relicOffer, undefined);
        if (mode === 'desktop') {
            await click('enter-' + start);
            assert.equal(await sprite('node-' + chest), 'relic-openedChest');
            await shot('opened');
            await click('enter-' + chest);
            assert.deepEqual((await state()).extractionMap.foundRelics, { scale_shield: 1 });
            assert.ok(!(await ui()).relicOffer);
        }
        await click('enter-' + next);
        await ready('battle');
        const battle = (await state()).battle;
        assert.equal(battle.block, RELIC_CHEST.items.scale_shield.amount * expected.scale_shield);
        assert.ok(battle.calm?.freeSkill || battle.suit?.turn?.freeSkill);
        const slots = await page.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            return d.scene.screens.battle
                .getChildByName('BattleRelicBar')
                .children.filter((n) => n.activeInHierarchy)
                .map((n) => n.getChildByName('Icon').getComponent(cc.Sprite).spriteFrame?.name);
        });
        const owned = ['keeper_watch', ...Object.keys(expected)].map((key) => relicFrames[key]);
        assert.deepEqual(slots.slice(-owned.length), owned);
        await shot('battle');
        if (mode === 'desktop') await reload('battle');
        assert.deepEqual(errors, []);
        return { mode, profession, seed, gate, chest, offer, slots, block: battle.block, log };
    } catch (error) {
        console.error(mode, errors.slice(0, 4), log);
        await shot('error').catch(() => {});
        throw error;
    } finally {
        await page.close();
    }
}
async function verifyCamp(browser, url) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const wait = async () => {
        await page.waitForFunction(
            () => window.__emberUI?.snapshot()?.ready && !__emberUI.snapshot().busy
        );
        await page.waitForTimeout(180);
    };
    const click = async (id) => {
        const h = await page.evaluate(
            (id) => __emberUI.snapshot().hits.find((h) => h.id === id && h.enabled),
            id
        );
        assert.ok(h, id);
        await page.mouse.click(h.x + h.width / 2, h.y + h.height / 2);
        await wait();
    };
    const shown = () =>
        page.evaluate(() => {
            const scene = cc.director.getScene();
            return scene
                .getComponentsInChildren('ButtonAction')
                .filter(
                    (b) =>
                        b.node.activeInHierarchy &&
                        (b.actionId === 'camp-stock-inspect' ||
                            b.actionId === 'camp-relic-' + b.payload)
                )
                .map((b) => [
                    b.payload,
                    b.node
                        .getChildByName('ButtonSurface')
                        .getChildByName('Object')
                        .getComponent(cc.Sprite).spriteFrame?.name,
                ]);
        });
    try {
        await page.goto(url + '?seed=17&save=on&qa=1');
        await wait();
        await click('camp-keeper');
        const shop = await shown();
        const ids = await page.evaluate(() => __survivalGame.relicShop.items);
        assert.equal(new Set(ids).size, 3);
        assert.ok(ids.every(id => RELIC_CHEST.pool.includes(id)));
        assert.deepEqual(
            shop,
            ids.map((id) => [id, relicFrames[id]])
        );
        await page.screenshot({ path: path.join(output, 'shop.png') });
        await click('camp-buy-relic');
        assert.deepEqual(await shown(), shop.slice(1));
        await click('camp-back');
        await click('camp-warehouse');
        await click('camp-stock-relics');
        assert.deepEqual(await shown(), [shop[0]]);
        await page.screenshot({ path: path.join(output, 'warehouse.png') });
        assert.deepEqual(errors, []);
        return { mode: 'camp', shop };
    } finally {
        await page.close();
    }
}
async function main() {
    const server = servePreview({
        directory: path.join(root, 'build/web-desktop'),
        port: 0,
        label: 'Relics',
    });
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    const browser = await chromium.launch({
        channel: 'chrome',
        args: ['--enable-unsafe-swiftshader', '--mute-audio'],
    });
    const results = [];
    try {
        if (process.argv.length === 2 || process.argv.includes('camp'))
            results.push(await verifyCamp(browser, url));
        for (const [mode, profession, seed] of [
            ['floor', 'magician', 197],
            // These fixtures put a relic chest beyond an inner gate with an
            // adjacent fight, and offer scale_shield under the current placement.
            ['desktop', 'magician', 79],
            ['phone', 'warrior', 41],
            ['pad', 'magician', 79],
            ['portrait', 'warrior', 79],
            ['stacked', 'magician', 79],
        ]) {
            if (process.argv.length > 2 && !process.argv.includes(mode)) continue;
            const row = await verify(browser, url, mode, profession, seed);
            results.push(row);
            console.log(
                mode,
                profession,
                seed,
                row.offer ?? row.offers,
                row.slots ?? row.chosen,
                'passed'
            );
        }
        assert.ok(results.length);
        fs.writeFileSync(
            path.join(output, process.argv.length > 2 ? 'partial.json' : 'report.json'),
            JSON.stringify(results, null, 2)
        );
    } finally {
        await browser.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
