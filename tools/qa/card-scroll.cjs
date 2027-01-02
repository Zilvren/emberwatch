// Native card browsing. Tests use save-off fixtures, physical clicks and wheel events.
const { chromium } = require('playwright'),
    fs = require('node:fs'),
    assert = require('node:assert/strict'),
    path = require('node:path');
const { servePreview } = require('../serve-preview.cjs'),
    { once } = require('node:events');
const root = path.resolve(__dirname, '../..'),
    out = path.join(root, 'output/playwright/card-scroll');
fs.mkdirSync(out, { recursive: true });
const results = [];
(async () => {
    const server = servePreview({
        port: 0,
        directory: process.env.THE_END_QA_WEB_DIR ?? path.join(root, 'build/web-desktop'),
        label: 'Card scroll',
    });
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/?seed=2&save=off';
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }),
        errors = [];
    p.on('pageerror', (e) => {
        if (errors.length < 2) console.error(e.stack);
        errors.push(e.message);
    });
    const shot = (n) => p.screenshot({ path: path.join(out, n + '.jpg'), quality: 94 });
    const ui = () => p.evaluate(() => __emberUI.snapshot());
    const ready = () =>
        p.waitForFunction(
            () =>
                window.__emberUI?.snapshot()?.ready &&
                !__emberUI.snapshot().busy &&
                !__emberUI.snapshot().handMotion?.dealing,
            null,
            { timeout: 20000 }
        );
    const screenPoint = async (x, y) => {
        const frame = await p.locator('#GameCanvas').boundingBox();
        const k = Math.min(frame.width / 1440, frame.height / 900);
        return [frame.x + frame.width / 2 + (x - 720) * k,
            frame.y + frame.height / 2 + (y - 450) * k];
    };
    const click = async (id, idx = 0) => {
        await ready();
        const f = (await ui()).hits.filter((h) => h.enabled && h.id === id)[idx];
        if (!f)
            throw Error(
                'missing ' +
                    id +
                    ' ' +
                    (await ui()).hits
                        .filter((h) => h.enabled)
                        .slice(0, 28)
                        .map((x) => x.id)
            );
        await p.mouse.click(...await screenPoint(f.x + f.width / 2, f.y + f.height / 2));
        await p.mouse.move(10, 45);
        await p.waitForTimeout(290);
    };
    const get = async (name) =>
        await p.evaluate((name) => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                ss = d.node
                    .getComponentsInChildren('cc.ScrollView')
                    .filter((s) => s.enabledInHierarchy && s.content);
            const sc =
                ss.find((s) => s.node.name === name) ||
                (!name && ss.find((s) => s.getMaxScrollOffset().y > 0));
            if (!sc) throw Error(name + ' absent ' + ss.map((s) => s.node.name));
            const center = d.node
                .getComponent('cc.UITransform')
                .convertToNodeSpaceAR(sc.node.worldPosition);
            const viewport = sc.node.getComponent('cc.UITransform');
            const badge = sc.content
                .getComponentsInChildren('SelectableCard')
                .filter((v) => v.node.activeInHierarchy)
                .at(-1)?.badge;
            const captionClearance = badge?.node.activeInHierarchy
                ? viewport.convertToNodeSpaceAR(badge.node.worldPosition).y +
                  viewport.height / 2 -
                  (badge.node.getComponent('cc.UITransform').height * badge.node.worldScale.y) /
                      (2 * sc.node.worldScale.y)
                : null;
            return {
                name: sc.node.name,
                captionClearance,
                x: 720 + center.x,
                y: 450 - center.y,
                count: sc.content.children.filter((n) => n.active).length,
                top: sc.getScrollOffset().y,
                max: sc.getMaxScrollOffset().y,
            };
        }, name);
    const roll = async (name, prefix) => {
        const geometry = await p.evaluate(() => {
            const root = cc.director.getScene();
            const viewport = root
                .getComponentsInChildren('cc.ScrollView')
                .find((s) => s.enabledInHierarchy && s.node.name === 'CardScroll').node;
            const marker = viewport.parent;
            const heading = marker.getChildByName('Caption');
            const box = viewport.getComponent('cc.UITransform');
            const back = marker.children.find((n) => n.position.x === -485 && n.position.y === 355);
            const label = back?.getChildByName('Text')?.getComponent('cc.Label');
            if (!label?.enabledInHierarchy || !label.string.startsWith('‹')) {
                throw Error('Shared navigation caption was replaced or hidden');
            }
            return [
                heading.position.y,
                marker.getChildByName('Quantity').position.x,
                back?.position.x,
                box.width,
                box.height,
            ];
        });
        assert.deepEqual(geometry, [355, 485, -485, 1144, prefix === 'choice' ? 585 : 655]);
        const pos = await get(name);
        await shot(prefix + '-start');
        if (pos.max > 1) {
            await p.mouse.move(...await screenPoint(pos.x, pos.y));
            // A stocked warehouse can be several screens longer than a deck.
            for (let j = 0; j < Math.ceil(pos.max / 300) + 2; j++) {
                if ((await get(name)).top >= pos.max - 1) break;
                await p.mouse.wheel(0, 720);
                await p.waitForTimeout(90);
            }
            await p.waitForTimeout(780);
            const end = await get(name);
            await p.mouse.move(4, 4);
            await shot(prefix + '-bottom');
            console.log(prefix, pos.count, pos.top, end.top, end.max);
            assert(Math.abs(end.max - end.top) < 3, prefix + ' scroll');
            if (end.captionClearance !== null)
                assert(
                    end.captionClearance >= -1,
                    prefix + ' clipped caption ' + end.captionClearance
                );
            results.push({ prefix, pos, end });
            return end;
        }
        console.log('fits', prefix, pos);
        results.push({ prefix, pos });
        return pos;
    };
    const open = async (query) => {
        await p.goto(url + query);
        await ready();
        await p.waitForTimeout(530);
    };
    const initialize = async (mode) => {
        await open('&preview=map');
        await p.evaluate((mode) => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                g = d.game,
                m = g.extractionMap;
            const node =
                mode === 'fire' ? m.map.nodes.find((n) => n.role === 'campfire').id : 'b0-n7';
            const edge = m.map.edges.find((e) => e.from === node || e.to === node);
            m.currentNodeId = edge.from === node ? edge.to : edge.from;
            m.revealedSectors = m.map.sectors.map((n) => n.id);
            m.exploredNodeIds = [...new Set([m.map.startNodeId, m.currentNodeId])];
            for (let i = 0; i < 12; i++) g.inventoryRules.addDiscovery(g.usableCards[i % 12].kind);
            if (mode === 'deck') g.inventoryRules.acceptReward('sealed_battery');
            const r = g.enterNode(node);
            if (!r.ok) throw Error(r.message);
            if (g.battle) {
                const b = g.battle;
                if (mode === 'discard') {
                    b.discard = b.draw.splice(0);
                }
                if (mode === 'choice') {
                    b.discard = b.draw.splice(0);
                    b.cardChoice = { mode: 'discard-to-top', ids: b.discard.map((c) => c.id) };
                }
            }
            d.refresh(true);
        }, mode);
        await p.waitForTimeout(690);
    };
    try {
        for (const mode of process.argv.length > 2
            ? process.argv.slice(2)
            : ['draw', 'discard', 'deck', 'choice', 'fire', 'warehouse']) {
            console.log(mode);
            try {
                if (mode === 'map') {
                    await open('&preview=map');
                    const before = await p.evaluate(() => __survivalGame.exportState());
                    await click('bag');
                    await roll('CardScroll', 'map');
                    await click('bag-filter-found');
                    await shot('found-empty');
                    await click('bag-filter-all');
                    await click('modal-close');
                    assert.deepEqual(await p.evaluate(() => __survivalGame.exportState()), before);
                } else if (mode === 'warehouse') {
                    await open('');
                    await p.evaluate(() => {
                        const d = cc.director.getScene().getComponentInChildren('GameDirector');
                        d.game.storedSupplies = Object.fromEntries(
                            Object.values(d.game.content.cards)
                                .filter((c) => c.role === 'supply')
                                .map((c) => [c.id, 2])
                        );
                        d.refresh();
                    });
                    await click('camp-warehouse');
                    const last = await roll('CardScroll', mode);
                    await click('camp-stock-inspect', last.count - 1);
                    await shot('warehouse-reader');
                    assert((await ui()).hits.some((h) => h.id === 'camp-stock-sell' && h.enabled));
                    await click('camp-stock-close');
                    await click('camp-stock-relics');
                    await click('camp-stock-supplies');
                } else {
                    await initialize(mode);
                    if (mode === 'draw' || mode === 'discard') {
                        await click(mode + '-pile');
                        const geometry = await p.evaluate(() => {
                            const panel = cc.director
                                .getScene()
                                .getComponentInChildren('BattlePilePanel').node;
                            const detail = panel.getChildByName('Detail');
                            const list = detail
                                .getChildByName('CardScroll')
                                .getComponent('cc.UITransform');
                            return {
                                width: list.width,
                                height: list.height,
                                title: detail
                                    .getChildByName('Caption')
                                    .children.map((n) => n.getComponent('cc.Label').string)
                                    .join(''),
                                back: detail.getChildByName('modal-close').position.x,
                                count: detail.getChildByName('Quantity').position.x,
                                tablet: !!panel.getChildByName('InsetTablet'),
                            };
                        });
                        assert.deepEqual(geometry, {
                            width: 1144,
                            height: 655,
                            title: mode === 'draw' ? '抽牌堆' : '弃牌堆',
                            back: -485,
                            count: 485,
                            tablet: false,
                        });
                        const pos = await roll('CardScroll', mode);
                        const n = await p.evaluate(
                            (mode) => __survivalGame.battle[mode].length,
                            mode
                        );
                        assert.equal(pos.count, n);
                        await click('pile-inspect-' + (n - 1));
                        await shot(mode + '-read');
                        assert.equal((await ui()).overlay, mode + '-pile');
                        await click('modal-close');
                        assert(Math.abs((await get('CardScroll')).top - pos.top) < 3);
                        await click('modal-close');
                        assert.equal((await ui()).overlay, null);
                        await shot(mode + '-closed');
                        await click(mode + '-pile');
                        assert(Math.abs((await get('CardScroll')).top) < 2);
                        await p.keyboard.press('Escape');
                        await p.waitForTimeout(240);
                        assert.equal((await ui()).overlay, null);
                        assert.equal(
                            await p.evaluate(
                                () =>
                                    cc.director
                                        .getScene()
                                        .getComponentsInChildren('cc.Camera')
                                        .filter(
                                            (c) =>
                                                c.node.name.startsWith('RewardFocus') &&
                                                c.enabledInHierarchy
                                        ).length
                            ),
                            0
                        );
                    } else if (mode === 'deck') {
                        await click('bag');
                        const pos = await roll('CardScroll', mode);
                        assert.equal(pos.count, 24);
                        const last = (await ui()).hits
                            .filter((h) => h.enabled && h.id.startsWith('inspect-'))
                            .at(-1);
                        assert.ok(last);
                        await click(last.id);
                        assert((await ui()).inventoryReader);
                        await shot('deck-reader');
                        await click('bag-reader-close');
                        assert(Math.abs((await get('CardScroll')).top - pos.top) < 3);
                        await click('bag-filter-found');
                        assert.equal((await get('CardScroll')).count, 12);
                        await click('bag-filter-deck');
                        assert.equal((await get('CardScroll')).count, 12);
                        await click('bag-sort');
                        await click('bag-filter-all');
                        await click('bag-filter-supplies');
                        await shot('deck-supplies');
                        assert.equal((await get('CardScroll')).count, 1);
                        await click('bag-filter-all');
                        await click('modal-close');
                        assert.equal((await ui()).overlay, null);
                    } else if (mode === 'choice') {
                        const sec = await roll('CardScroll', mode);
                        await click('reward-select-' + (sec.count - 1));
                        assert.equal((await ui()).rewardSelection, sec.count - 1);
                        assert(Math.abs((await get('CardScroll')).top - sec.top) < 3);
                        await shot('choice-selected');
                    } else if (mode === 'fire') {
                        await click('rest-synthesis');
                        const pos = await roll('CardScroll', mode);
                        await click('campfire-card', pos.count - 1);
                        await shot('upgrade-selected');
                        await click('campfire-back');
                        assert(Math.abs((await get('CardScroll')).top - pos.top) < 3);
                    }
                }
                assert.deepEqual(errors, []);
                console.log('OK ' + mode);
            } catch (e) {
                console.log('FAIL', mode, e.message);
                await shot(mode + '-error');
                process.exitCode = 1;
            }
        }
    } finally {
        fs.writeFileSync(
            path.join(out, 'report.json'),
            JSON.stringify({ results, errors }, null, 2)
        );
        await b.close();
        server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
