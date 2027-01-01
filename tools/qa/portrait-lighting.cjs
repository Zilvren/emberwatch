'use strict';
// A single, save-disabled battle with real map locations. Reuse the running Cocos
// stage so the same sprite actually visits every preset, then changes jobs/floors.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { snapshotWeb } = require('./web-snapshot.cjs');
const { servePreview } = require('../serve-preview.cjs');
const { dieRegion } = require('./battle-die-region.cjs');
const { createGameLoader } = require('../load-ts.cjs');
const { browser } = require('../playwright.config.json');
const { magician, surface } = require('../../assets/config/presentation/shoulder-lighting.json');
const { player } = require('../../assets/config/catalogs/actor-atlases.json');
const root = path.resolve(__dirname, '../..');
const output = path.resolve(root, process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright', 'portrait-light');
assert.ok(output.startsWith(path.join(root, 'output/playwright') + path.sep));
fs.mkdirSync(output, { recursive: true });

function locations() {
    const load = createGameLoader();
    const read = name => load(path.join(root, 'assets/game', name + '.ts'));
    const { GameSession } = read('application/GameSession');
    const { FOUR_SUIT_SCENARIO } = read('core/content/GameScenario');
    const { expeditionPainting } = read('presentation/IllustrationCatalog');
    const result = {};
    for (let seed = 1; seed <= 100 && Object.keys(result).length < Object.keys(magician.scenes).length; seed++) {
        const game = new GameSession(seed, undefined, FOUR_SUIT_SCENARIO);
        assert.ok(game.execute({ type: 'start', tier: 'standard' }).ok);
        const map = game.view.extractionMap;
        for (const node of map.map.nodes) {
            if (!['monster', 'elite', 'boss'].includes(node.role)) continue;
            const key = expeditionPainting({ extractionMap: { ...map, currentNodeId: node.id } });
            result[key] ??= node;
        }
    }
    assert.deepEqual(Object.keys(result).sort(), Object.keys(magician.scenes).sort());
    return result;
}

function show({ node, profession, depth }) {
    const director = cc.director.getScene().getComponentInChildren('GameDirector');
    const { game, renderer } = director;
    const stage = renderer.shoulder;
    const { battle } = game;
    const extractionMap = { stage: depth, currentNodeId: node.id, map: { nodes: [node] } };
    stage.show({ profession, extractionMap, scenario: game.scenario }, [battle, ...(battle.companions ?? [])]);
    const room = stage.backdrop.spriteFrame.name;
    renderer.breeze.bind(room, stage.backdrop);
    const sprite = stage.hero.node.getChildByName('Clay').getComponent(cc.Sprite);
    const material = sprite.customMaterial;
    const channels = {};
    if (material && profession === 'magician') {
        for (const name of ['openSky','reflected','keyLight','edgeLight','frameRect','cutRect']) {
            const v = material.getProperty(name);
            channels[name] = [v.x,v.y,v.z,v.w].map(n => Number(n.toFixed(6)));
        }
    }
    return { room, name: sprite.spriteFrame.name, grayscale: sprite.grayscale,
        effect: material?.effectAsset?.name ?? null, channels };
}

async function verify(page, port) {
    const nodes = locations();
    const errors = [], report = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
        if (m.type() === 'error' || /lighting unavailable|shader error|failed to compile/i.test(m.text()))
            errors.push(m.text().slice(0, 200));
    });
    await page.goto('http://127.0.0.1:' + port + '/?save=off&preview=encounter&seed=17&enemy=s04&partner=s05');
    await page.waitForFunction(() => {
        const ui = window.__emberUI?.snapshot();
        return ui?.phase === 'battle' && !ui.busy && !ui.handMotion?.dealing;
    }, null, { timeout: 65000 });
    const state = () => page.evaluate(() => __survivalGame.exportState());
    const initial = await state();
    const first = Object.keys(nodes).find(key => magician.scenes[key].edgeLight[3] > 0) ?? Object.keys(nodes)[0];
    const frame = await page.evaluateHandle(() =>
        cc.director.getScene().getComponentInChildren('GameDirector').renderer.shoulder.hero.node
            .getChildByName('Clay').getComponent(cc.Sprite).spriteFrame);
    async function visit(key, profession = 'magician', depth = 1) {
        const view = await page.evaluate(show, { node: nodes[key], profession, depth });
        assert.equal(view.room, depth === 1 ? key : 'depths');
        if (profession === 'warrior') {
            assert.notEqual(view.name, player);
            assert.ok(view.effect?.endsWith('/' + surface.effect));
            return;
        }
        assert.equal(view.name, player);
        assert.equal(view.grayscale, false);
        assert.ok(await page.evaluate(saved => saved === cc.director.getScene().getComponentInChildren('GameDirector')
            .renderer.shoulder.hero.node.getChildByName('Clay').getComponent(cc.Sprite).spriteFrame, frame));
        const preset = magician.scenes[key];
        const active = depth === 1 && !!(preset.openSky[0] || preset.openSky[1] ||
            preset.reflected[3] || preset.keyLight[3] || preset.edgeLight[3]);
        if (active) {
            assert.ok(view.effect?.endsWith('/' + magician.effect), view.effect);
            assert.deepEqual(view.channels, { ...preset, frameRect: [0, 0, 1, 1], cutRect: [0, 0, 1, 1] });
        } else assert.equal(view.effect, null);
        return view;
    }
    for (const [size,width,height] of [['fullhd',1920,1080],['phone',844,390]]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(520);
        const hud = await page.evaluate(dieRegion);
        for (const key of Object.keys(magician.scenes)) {
            const view = await visit(key);
            await page.waitForTimeout(180);
            assert.deepEqual(await page.evaluate(dieRegion), hud);
            const shot = path.join(output, size + '-' + key);
            await page.screenshot({ path: shot + '-scene.png' });
            // Control capture: disable only the material on this isolated preview sprite.
            await page.evaluate(() => {
                cc.director.getScene().getComponentInChildren('GameDirector').renderer.shoulder.hero.node
                    .getChildByName('Clay').getComponent(cc.Sprite).customMaterial = null;
            });
            await page.waitForTimeout(130);
            await page.screenshot({ path: shot + '-raw.png' });
            await page.evaluate(() => {
                const sh = cc.director.getScene().getComponentInChildren('GameDirector').renderer.shoulder;
                sh.fit(sh.currentWindow);
            });
            report.push({ size, ...view, hud });
            console.log(size, key, view.effect ?? 'original');
        }
    }
    await visit(first);
    await visit(first, 'warrior');
    await visit(first);
    await visit(first, 'magician', 2);
    await visit(first);
    await visit('surface');
    await frame.dispose();
    assert.deepEqual(await state(), initial);
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({ report, errors }, null, 2));
    console.log('Same sprite, all presets, profession and depth changes verified.');
}

async function run() {
    const snap = snapshotWeb(path.join(root, 'build/web-desktop'));
    const server = servePreview({ directory: snap.directory, port: 0, label: 'Portrait light test' });
    let client;
    try {
        await once(server, 'listening');
        const opts = browser.launchOptions;
        client = await chromium.launch({ ...opts, args: [...(opts.args || []), '--mute-audio'] });
        const page = await client.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
        await verify(page, server.address().port);
    } finally {
        await client?.close();
        server.closeAllConnections();
        server.close();
        snap.dispose();
    }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
