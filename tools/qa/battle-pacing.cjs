'use strict';

// Measure real browser refreshes. Never advance the game manually or force the frame rate.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const { snapshotWeb } = require('./web-snapshot.cjs');

const root = path.resolve(__dirname, '../..');
const out = path.resolve(root, process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright', 'battle-pacing');
const launch = require('../playwright.config.json').browser.launchOptions;

async function exercise(page, origin) {
    await page.goto(origin + '/?seed=17&save=off&preview=encounter&enemy=s04&partner=s05');
    await page.waitForFunction(() => {
        const state = window.__emberUI?.snapshot();
        return state?.ready && state.phase === 'battle' && !state.busy && !state.handMotion.dealing;
    }, null, { timeout: 60000 });
    await page.waitForFunction(() => {
        const intents = cc.director.getScene().getComponentsInChildren('EnemyIntent').filter(i => i.enabledInHierarchy);
        return intents.length === 2 && intents.every(i => !i.hint.active &&
            i.hint.getComponentsInChildren(cc.Label).every(label => !label.string || label.ttfSpriteFrame?.texture));
    });
    const start = await page.evaluate(() => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const canvas = cc.game.canvas;
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        const rect = canvas.getBoundingClientRect();
        const scale = Math.min(rect.width / 1440, rect.height / 900);
        const point = p => [rect.x + rect.width / 2 + (p.x - 720) * scale,
            rect.y + rect.height / 2 - (p.y - 450) * scale];
        const cards = d.hand.entries();
        const defense = d.game.battle.hand.find(c => c.kind === 'suit_b2');
        const probe = window.pacing = { moves: 0, hovers: 0, shaders: 0, fullRefreshes: 0, frames: [] };
        const count = (obj, method, key) => {
            const original = obj[method];
            obj[method] = function (...args) {
                probe[key]++;
                return original.apply(this, args);
            };
        };
        count(d.hand, 'updatePointerHover', 'hovers');
        count(d.renderer, 'render', 'fullRefreshes');
        count(gl, 'shaderSource', 'shaders');
        window.addEventListener('pointermove', () => probe.moves++, true);
        let frame = cc.director.getTotalFrames();
        requestAnimationFrame(function sample(t) {
            const next = cc.director.getTotalFrames();
            if (next !== frame) probe.frames.push(t);
            frame = next;
            requestAnimationFrame(sample);
        });
        return {
            frameRate: cc.game.frameRate, canvas: [canvas.width, canvas.height], count: cards.length,
            first: point(cards[0].titleLabel.node.worldPosition),
            last: point(cards.at(-1).titleLabel.node.worldPosition),
            defense: point(d.hand.getCard(defense.id).titleLabel.node.worldPosition),
            target: point(d.renderer.enemyTargetBox(0).center),
        };
    });
    assert.deepEqual(start.canvas, [1920, 1080]);
    await page.mouse.move(...start.first);
    await page.mouse.move(...start.last, { steps: 100 });
    await page.mouse.move(100, 260);
    await page.waitForTimeout(220);
    const sweep = await page.evaluate(() => {
        const { moves, hovers, frames } = window.pacing;
        return { moves, hovers, frames };
    });
    assert.ok(sweep.moves > 0);
    assert.equal(sweep.hovers, sweep.moves, 'Handle each pointer movement once');
    await page.mouse.move(...start.defense);
    await page.mouse.down();
    await page.mouse.move(...start.target, { steps: 36 });
    await page.waitForFunction(() => cc.director.getScene().getComponentsInChildren('EnemyIntent')
        .some(intent => intent.hint.activeInHierarchy));
    await page.mouse.move(920, 480, { steps: 22 });
    await page.mouse.up();
    await page.waitForFunction(() => window.__survivalGame.battle.block > 0);
    await page.waitForTimeout(850);
    const result = await page.evaluate(() => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        return { ...window.pacing, remaining: d.game.battle.hand.length,
            current: d.game.revision === d.renderer.revision, block: d.game.battle.block };
    });
    assert.equal(result.remaining, start.count - 1);
    assert.ok(result.current);
    assert.equal(result.fullRefreshes, 0, 'Ordinary card play must stay in battle');
    assert.equal(result.shaders, 0, 'The first guard must reuse the stencil shader');
    // Hardware and system load vary. Record latency without a machine-specific pass threshold.
    const gaps = sweep.frames.slice(1).map((t, i) => t - sweep.frames[i]).sort((a, b) => a - b);
    assert.ok(gaps.length > 0);
    return { start, sweepP95: gaps[Math.ceil(.95 * gaps.length) - 1], result };
}

(async () => {
    const build = snapshotWeb(path.join(root, 'build/web-desktop'));
    const server = servePreview({ directory: build.directory, port: 0, label: 'Hand pacing' });
    let browser;
    try {
        await once(server, 'listening');
        const executablePath = [process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, launch.executablePath,
            chromium.executablePath(), 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f => f && fs.existsSync(f));
        browser = await chromium.launch({ ...launch, executablePath, args: ['--mute-audio'] });
        const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'no-preference' });
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        const report = await exercise(page, 'http://127.0.0.1:' + server.address().port);
        assert.deepEqual(errors, []);
        assert.ok(out.startsWith(path.join(root, 'output/playwright') + path.sep));
        fs.mkdirSync(out, { recursive: true });
        fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
        console.log('Hand sweep P95', report.sweepP95.toFixed(2), 'ms, guard', report.result.block);
    } finally {
        await browser?.close();
        server.close();
        build.dispose();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
