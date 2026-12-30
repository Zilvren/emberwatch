// Run against the unmodified Pink export from serve.cjs --native. Only save data is supplied.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const origin = fs.readFileSync(path.join(__dirname, 'native/origin.txt'), 'utf8').trim();
const out = path.join(root, 'output/verification/tooltip-review');
const config = require(path.join(root, 'assets/config/presentation/motion.json')).cards;
const checks = [],
    errors = [];
fs.mkdirSync(out, { recursive: true });

function handPositions() {
    const d = cc.director.getScene().getComponentInChildren('GameDirector');
    const r = cc.game.canvas.getBoundingClientRect();
    const t = d.cardTooltip;
    return d.hand.entries().map((c) => {
        const pos = c.node.worldPosition,
            base = d.node.worldPosition;
        return {
            kind: c.kind,
            id: c.cardId,
            count: c.tooltipEntries.length,
            x: r.left + r.width * (0.5 + (pos.x - base.x) / t.windowWidth),
            y: r.top + r.height * (0.5 - (pos.y - base.y + 14) / t.windowHeight),
        };
    });
}
function report() {
    const t = cc.director.getScene().getComponentInChildren('GameDirector').cardTooltip;
    const get = (n) => n.getComponent('cc.UITransform');
    const rect = (n) => {
        const b = get(n).getBoundingBoxToWorld();
        return [b.xMin, b.yMin, b.xMax, b.yMax].map((v) => Math.round(v * 100) / 100);
    };
    return {
        ...t.inspect(),
        elapsed: t.pendingElapsed,
        stage: [t.windowWidth, t.windowHeight, t.unitsPerPixel],
        canvas: [cc.game.canvas.width, cc.game.canvas.height],
        paper: t.paper?.rect,
        width: t.sheetWidth,
        height: t.stackHeight,
        scale: t.layer.scale.x,
        alpha: t.opacity.opacity,
        position: [t.layer.position.x, t.layer.position.y],
        boxes: t.boxes
            .filter((b) => b.node.activeInHierarchy)
            .map((b) => {
                const labels = {};
                for (const name of ['title', 'meta', 'status', 'body']) {
                    const l = b[name];
                    if (!l.node.activeInHierarchy) continue;
                    labels[name] = {
                        text: l.string,
                        pixels: l.fontSize,
                        texture: l.ttfSpriteFrame?.texture?.width,
                        rect: rect(l.node),
                        scale: l.node.scale.x,
                        shadow: l.enableShadow,
                    };
                }
                return { rect: rect(b.node), paper: !!b.node.getChildByName('RulePaper'), labels };
            }),
    };
}
function verify(info, count, side) {
    assert.equal(info.visible, true);
    assert.equal(info.alpha, 255);
    assert.equal(info.boxes.length, count);
    if (side) assert.equal(info.side, side);
    const [w, h] = info.stage,
        [x, y] = info.position;
    assert.ok(Math.abs(x) + info.width / 2 <= w / 2 - 12);
    assert.ok(y + info.height / 2 <= h / 2 - 82);
    assert.ok(y - info.height / 2 >= -h / 2 + 14);
    let prev;
    for (const box of info.boxes) {
        assert.ok(box.paper);
        const [xl, yb, xr, yt] = box.rect;
        if (prev !== undefined) assert.ok(prev - yt >= config.boxGap * info.scale - 0.1);
        prev = yb;
        for (const [key, l] of Object.entries(box.labels)) {
            assert.equal(l.shadow, false);
            assert.equal(l.scale, 0.5);
            assert.ok(l.texture > 0);
            assert.ok(
                l.rect[0] >= xl && l.rect[2] <= xr && l.rect[1] >= yb && l.rect[3] <= yt,
                key
            );
        }
    }
}
async function run() {
    const browser = await chromium.launch({
        channel: 'chrome',
        args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    });
    try {
        const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => {
            if (m.type() === 'error') errors.push(m.text().slice(0, 280));
        });
        for (const [scene, w, h, modes] of [
            ['hand', 1440, 900, [[1, 'hand', 'right']]],
            ['long', 1440, 900, [[-1, 'long', 'left']]],
            [
                'edges',
                1440,
                900,
                [
                    [0, 'left', 'right'],
                    [-1, 'right', 'left'],
                ],
            ],
            ['single', 1440, 900, [[2, 'single']]],
            ['hand', 1920, 1080, [[1, 'fullhd']]],
            ['hand', 1920, 1200, [[1, 'desktop']]],
            ['long', 844, 390, [[-1, 'landscape', 'left']]],
        ]) {
            await page.mouse.move(24, 70);
            await page.setViewportSize({ width: w, height: h });
            await page.emulateMedia({
                reducedMotion: scene === 'single' ? 'reduce' : 'no-preference',
            });
            await page.goto(origin + '/' + scene + '.html?save=on');
            await page.waitForFunction(
                () => {
                    const d = window.cc?.director
                        ?.getScene?.()
                        ?.getComponentInChildren('GameDirector');
                    return d?.cardTooltip && d.hand?.entries()?.length && !d.ui.busy;
                },
                null,
                { timeout: 45000 }
            );
            await page.waitForTimeout(540);
            assert.equal(await page.evaluate(() => !!window.tipReview), false);
            const cards = await page.evaluate(handPositions);
            if (scene === 'edges') assert.equal(cards.length, 10);
            for (const [idx, name, side] of modes) {
                const card = cards.at(idx);
                await page.mouse.move(card.x, card.y);
                await page.waitForTimeout(Math.min(100, config.tooltipDelay * 300));
                const dwell = await page.evaluate(report);
                if (config.tooltipDelay >= 0.2) {
                    assert.ok(dwell.pending && !dwell.visible, JSON.stringify({ scene, card, dwell }));
                    assert.ok(Math.abs(dwell.elapsed + dwell.delayRemaining - config.tooltipDelay) <= 0.006);
                }
                await page.waitForFunction(
                    () => {
                        const t = cc.director
                            .getScene()
                            .getComponentInChildren('GameDirector').cardTooltip;
                        return t.inspect().visible && t.opacity.opacity === 255;
                    },
                    null,
                    { timeout: 7000 }
                );
                await page.waitForTimeout(100);
                const after = await page.evaluate(report);
                assert.ok(after.elapsed >= config.tooltipDelay);
                assert.ok(after.elapsed - config.tooltipDelay < 0.15, 'Unexpected delay after dwell');
                await page.screenshot({ path: path.join(out, name + '.png') });
                console.log(name, after.side, after.width, after.height, after.titles.join(' / '));
                checks.push({ name, w, h, card, dwell, after });
                verify(after, Math.min(config.tooltipCount, card.count), side);
                if (name === 'hand') {
                    assert.equal(after.boxes.length, 2);
                    assert.equal(after.boxes[0].labels.body.pixels, 2 * config.tooltipBodySize);
                    const textWidth = config.tooltipWidth - 2 * config.tooltipPadding;
                    const texture = after.boxes[0].labels.body.texture;
                    assert.ok(
                        texture >= 2 * textWidth &&
                            texture <= 2 * (textWidth + Math.ceil(config.tooltipBodySize / 2))
                    );
                    assert.ok(after.boxes[1].labels.status);
                }
                if (scene === 'long') assert.equal(after.boxes.length, 4);
                await page.mouse.move(23, 70);
                await page.waitForTimeout(260);
                const left = await page.evaluate(report);
                assert.ok(!left.pending && !left.visible && !left.boxes.length);
            }
        }
        assert.deepEqual(errors, []);
    } finally {
        fs.writeFileSync(
            path.join(out, 'checks.json'),
            JSON.stringify({ checks, errors }, null, 2)
        );
        await browser.close();
    }
}
run().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
