'use strict';

// Observe the real Pink/Web Desktop renderer at the same poses, text and
// fixed animation steps before and after a sampling change.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');

const root = path.resolve(__dirname, '../..');
const fallback = process.argv.includes('--webgl1');
const qhd = process.argv.includes('--2k');
const captureSize = qhd ? {width:2560,height:1440} : {width:1920,height:1080};
const setResolution = () => localStorage.setItem('the-end.display.resolution','2560x1440');
const mode = process.argv.includes('--before') ? 'before' : fallback ? 'fallback' : 'after';
const output = path.resolve(root, process.env.PLAYWRIGHT_EVIDENCE_DIR ??
    'output/playwright/card-rendering', mode);
const builds = process.env.CARD_RENDERING_BUILD ?? 'build/web-desktop';
const trialCount = process.argv.includes('--quick') ? 1 : 3;
assert.ok(output.startsWith(path.join(root, 'output/playwright') + path.sep));
const executablePath = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
    chromium.executablePath(),
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(p => p && fs.existsSync(p));
fs.mkdirSync(output, { recursive: true });

function fixture() {
    const load = require('../load-ts.cjs').createGameLoader();
    const { SurvivalGame } = load('assets/game/core/SurvivalGame.ts');
    const { FOUR_SUIT_SCENARIO } = load('assets/game/core/content/GameScenario.ts');
    const { FourSuitSaves } = load('assets/game/infrastructure/FourSuitSaves.ts');
    const values = new Map();
    const store = new FourSuitSaves({
        getItem: k => values.get(k) ?? null,
        setItem: (k, v) => values.set(k, v),
    });
    const game = new SurvivalGame(17, FOUR_SUIT_SCENARIO);
    assert.ok(game.start('standard').ok);
    const codes = ['25', '32', '45', '47', '65', '45', 'b3', 'b4', 'b2', 'b1', '21', '38'];
    codes.forEach((code, i) => { game.cards[i].kind = 'suit_' + code; });
    assert.ok(game.startPreviewEncounter('s04', 's05').ok);
    const b = game.battle;
    const pile = [...b.hand, ...b.draw, ...b.discard];
    const cards = codes.map(code => pile.splice(pile.findIndex(c => c.kind === 'suit_' + code), 1)[0]);
    b.hand = cards.slice(0, 5);
    b.draw = cards.slice(5);
    b.discard = [];
    b.suit.face = '♠';
    b.suit.lit = ['♠'];
    store.save(game.exportState());
    return { key: store.key, body: values.get(store.key) };
}

async function ready(page) {
    await page.waitForFunction(() => {
        const state = globalThis.__emberUI?.snapshot();
        return state?.ready && state.phase === 'battle' && !state.busy && !state.handMotion.dealing;
    }, null, { timeout: 45000 });
}

async function capture(page, url) {
    if (qhd) await page.addInitScript(setResolution);
    await page.goto(url + '/?seed=17&save=off&preview=encounter&enemy=s04&partner=s05');
    await ready(page);
    await page.mouse.move(5, 5);
    const before = await page.evaluate(() => __survivalGame.exportState());
    await page.evaluate(() => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const b = d.game.battle;
        const hand = ['40', '30', 'b4', '06', 'b2'].map((k, i) => ({ ...b.hand[i], kind: 'suit_' + k }));
        const view = Object.create(d.game, {
            battle: { value: { ...b, hand } },
            cardBlocked: { value: () => '' },
        });
        d.hand.refresh(view, '', false, true, true);
    });
    await page.waitForTimeout(350);
    const data = await page.evaluate(() => {
        const hand = cc.director.getScene().getComponentInChildren('GameDirector').hand;
        const canvas = cc.game.canvas;
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        const debug = gl.getExtension('WEBGL_debug_renderer_info');
        const texture = t => t && ({
            width: t.width, height: t.height, levels: t.mipmapLevel ?? null,
            gpuLevels: t.getGFXTexture()?.levelCount ?? null,
            filters: [t.getSamplerInfo().minFilter, t.getSamplerInfo().magFilter, t.getSamplerInfo().mipFilter],
        });
        const label = l => ({
            text: l.string, font: l.fontSize, lineHeight: l.lineHeight,
            active: l.enabledInHierarchy,
            handInk: !!l.customMaterial && l.customMaterial === hand.handTextMaterial &&
                l.customMaterial.effectAsset === hand.handTextEffect,
            localScale: l.node.scale.x, worldScale: l.node.worldScale.x,
            width: l.node.getComponent('cc.UITransform').width * l.node.scale.x,
            height: l.node.getComponent('cc.UITransform').height * l.node.scale.y,
            texture: texture(l.ttfSpriteFrame?.texture),
        });
        return {
            canvas: [canvas.width, canvas.height],
            graphicsAPI: gl.getParameter(gl.VERSION),
            renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
            multisamples: gl.getParameter(gl.SAMPLES),
            cards: hand.entries().map(c => ({
                id: c.cardId, title: c.titleLabel.string, angle: c.node.angle,
                width: c.node.getComponent('cc.UITransform').width * c.node.worldScale.x,
                titlePosition: [c.titleLabel.node.worldPosition.x, c.titleLabel.node.worldPosition.y],
                labels: [c.titleLabel, c.typeLabel, c.effectLabel, c.descriptionLabel, c.costLabel].map(label),
                trim: texture(c.faceSurface.trim.spriteFrame.texture),
                painting: texture(c.artwork.spriteFrame.texture),
                curtain: texture(c.sideTabSprite.spriteFrame.texture),
            })),
        };
    });
    assert.deepEqual(await page.evaluate(() => __survivalGame.exportState()), before);
    await page.screenshot({ path: path.join(output, 'battle.png') });
    if (qhd) assert.deepEqual(data.canvas, [2560,1440]);
    const clip = qhd ? {x:500,y:960,width:1560,height:480} : {x:450,y:915,width:1020,height:165};
    await page.screenshot({ path: path.join(output, 'hand.png'), clip });
    fs.writeFileSync(path.join(output, 'capture.json'), JSON.stringify(data, null, 2));
    if (mode !== 'before') {
        assert.match(data.graphicsAPI, fallback ? /WebGL 1\.0/ : /WebGL 2\.0/);
        for (const card of data.cards) {
            for (const label of card.labels) {
                assert.equal(label.localScale, .5);
                if (!label.active || !label.text) continue;
                assert.ok(label.texture, 'visible label has its own texture');
                assert.equal(label.handInk, !fallback, 'shared hand text material, built-in sampler on WebGL 1');
                assert.equal(label.texture.filters[2], fallback ? 0 : 2, 'label mip filter');
                if (!fallback) assert.ok(label.texture.gpuLevels > 1, 'visible label has GPU mipmaps');
            }
            for (const t of [card.trim, card.painting, card.curtain]) {
                assert.equal(t.filters[2], 2, 'linear interpolation between mip levels');
                if (!fallback) {
                    assert.ok(t.levels > 1 || t.gpuLevels > 1, 'texture was created with mipmaps: ' + JSON.stringify(t));
                }
            }
        }
        const reference = path.join(path.dirname(output), 'before', 'report.json');
        if (fs.existsSync(reference)) {
            const original = JSON.parse(fs.readFileSync(reference, 'utf8')).capture.cards;
            data.cards.forEach((card, i) => {
                assert.equal(card.title, original[i].title);
                assert.equal(card.width, original[i].width);
                assert.equal(card.angle, original[i].angle);
                assert.deepEqual(card.titlePosition, original[i].titlePosition);
                card.labels.forEach((label, j) => {
                    const prev = original[i].labels[j];
                    assert.equal(label.font, prev.font * 2);
                    assert.equal(label.lineHeight, prev.lineHeight * 2);
                    assert.ok(Math.abs(label.width - prev.width) < 1.5, 'visible text box width');
                    assert.ok(Math.abs(label.height - prev.height) < 1.5, 'visible text box height');
                    if (label.text && prev.texture) {
                        assert.ok(label.texture.width >= prev.texture.width * 1.8, 'text texture width');
                        assert.ok(label.texture.height >= prev.texture.height * 1.8, 'text texture height');
                    }
                });
            });
        }
    }
    return data;
}

async function measure(page, url) {
    if (qhd) await page.addInitScript(setResolution);
    await page.goto(url + '/?seed=17&save=on');
    await ready(page);
    await page.waitForTimeout(2700);
    return page.evaluate(async () => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const hand = d.hand;
        cc.game.pause();
        const gl = cc.game.canvas.getContext('webgl2') || cc.game.canvas.getContext('webgl');
        const actions = { 36: '65', 77: '32', 112: '25', 147: '47', 212: '45', 288: '45' };
        const rows = [];
        // A 20-tick dwell also opens the keyword tooltip. Attribute just its own
        // canvases separately, even if the engine recycles one between labels.
        const tooltipLabels = d.cardTooltip.layer.getComponentsInChildren(cc.Label);
        let paints = 0, tooltipPaints = 0;
        const canvas = CanvasRenderingContext2D.prototype;
        const original = canvas.fillText;
        canvas.fillText = function (...args) {
            paints++;
            if (tooltipLabels.some(label => label.assemblerData?.context === this)) tooltipPaints++;
            return original.apply(this, args);
        };
        const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
        try {
            for (let i = 0; i < 12; i++) {
                await frame();
                cc.director.tick(1 / 60);
            }
            let previous = await frame();
            // Warm the five-card fan, then move the cursor along actual title positions.
            for (let i = -120; i <= 380; i++) {
                const timestamp = await frame();
                const start = performance.now(), paintStart = paints, tooltipStart = tooltipPaints;
                if (i < 0 && i % 20 === 0) {
                    const cards = hand.entries();
                    const p = cards[(-i / 20) % cards.length].titleLabel.node.worldPosition;
                    hand.updatePointerHover(new cc.Vec2(p.x, p.y));
                }
                if (i === 0) hand.updatePointerHover(null);
                if (actions[i]) {
                    const card = d.game.battle.hand.find(c => c.kind === 'suit_' + actions[i]);
                    if (!card) throw Error('Missing test card ' + actions[i]);
                    d.playCard(card.id);
                }
                const actionMs = performance.now() - start;
                const tickStart = performance.now();
                cc.director.tick(1 / 60);
                rows.push({
                    frame: i, interval: timestamp - previous,
                    ms: performance.now() - tickStart, actionMs,
                    paints: paints - paintStart, tooltipPaints: tooltipPaints - tooltipStart,
                    cards: d.game.battle.hand.length,
                    dealing: hand.inspectMotion().dealing,
                    action: actions[i] ?? null,
                });
                previous = timestamp;
            }
            const summary = frames => {
                const stats = key => {
                    const values = frames.map(r => r[key]).sort((a, b) => a - b);
                    const p = fraction => values[Math.ceil(values.length * fraction) - 1];
                    return { median: p(.5), p95: p(.95), p99: p(.99), max: p(1) };
                };
                return {
                    frames: frames.length, intervalMs: stats('interval'), tickMs: stats('ms'),
                    actionMs: stats('actionMs'), missed33ms: frames.filter(r => r.interval > 34).length,
                    textPaints: frames.reduce((sum, r) => sum + r.paints, 0),
                    tooltipPaints: frames.reduce((sum, r) => sum + r.tooltipPaints, 0),
                };
            };
            return {
                hover: summary(rows.filter(r => r.frame < 0)),
                play: summary(rows.filter(r => r.frame >= 0)),
                actions: rows.filter(r => r.action),
                input: rows.filter(r => r.action).map(r => r.cards),
                glError: gl.getError(), rows,
            };
        } finally {
            canvas.fillText = original;
            cc.game.resume();
        }
    });
}

(async () => {
    const server = servePreview({ directory: path.resolve(root, builds), port: 0, label: 'Card rendering QA' });
    await once(server, 'listening');
    let browser;
    try {
        const args = ['--enable-unsafe-swiftshader'];
        if (fallback) args.push('--disable-webgl2');
        browser = await chromium.launch({ executablePath, headless: true, args });
        const url = 'http://127.0.0.1:' + server.address().port;
        const context = await browser.newContext({ viewport: captureSize, reducedMotion: 'reduce' });
        const page = await context.newPage();
        const errors = [];
        const fallbackDiagnostics = [];
        const observe = page => {
            page.on('pageerror', error => errors.push(String(error)));
            page.on('console', message => {
                if (message.type() !== 'error') return;
                // Cocos reports an unavailable WebGL 2 context before creating
                // the WebGL 1 device. The explicit fallback run exercises it.
                const content = message.text();
                if (fallback && /^Error 16405,/.test(content)) fallbackDiagnostics.push(content);
                else errors.push(content);
            });
        };
        observe(page);
        const captureData = await capture(page, url);
        await context.close();
        const trials = [];
        for (let i = 0; i < trialCount; i++) {
            const trial = await browser.newContext({ viewport: qhd ? captureSize : { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
            await trial.addInitScript(({ key, body }) => localStorage.setItem(key, body), fixture());
            const gamePage = await trial.newPage();
            observe(gamePage);
            const result = await measure(gamePage, url);
            assert.deepEqual(result.input, [4, 3, 2, 1, 4, 7]);
            assert.equal(result.glError, 0);
            assert.equal(result.hover.textPaints - result.hover.tooltipPaints, 0,
                'hovering a warm hand must reuse all text outside the keyword tooltip');
            trials.push(result);
            console.log(mode, 'trial', i + 1, JSON.stringify({ hover: result.hover, play: result.play }));
            await trial.close();
        }
        fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify({ mode, capture: captureData, trials, fallbackDiagnostics, errors }, null, 2));
        assert.deepEqual(errors, []);
    } finally {
        await browser?.close();
        server.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
