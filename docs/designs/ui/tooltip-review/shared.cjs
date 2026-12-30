const fs = require('fs'),
    { chromium } = require('playwright'),
    assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const { tooltipDelay } = require(path.join(root, 'assets/config/presentation/motion.json')).cards;
const out = path.join(root, 'output/verification/tooltip-review'),
    origin = fs.readFileSync(path.join(__dirname, 'native/origin.txt'), 'utf8').trim();
fs.mkdirSync(out, { recursive: true });
(async () => {
    const b = await chromium.launch({
        channel: 'chrome',
        args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    });
    try {
        const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
        const errors = [];
        p.on('pageerror', (e) => errors.push(e.message));
        const captures = {};
        const view = async () =>
            p.evaluate(() => {
                const g = cc.director.getScene().getComponentInChildren('GameDirector'),
                    t = g.cardTooltip;
                return {
                    state: t.inspect(),
                    entries: t.boxes
                        .filter((x) => x.node.activeInHierarchy)
                        .map((x) => [
                            x.title.string,
                            x.meta.node.active ? x.meta.string : null,
                            x.body.string,
                        ]),
                    bounds: [t.layer.position.x, t.layer.position.y, t.sheetWidth, t.stackHeight],
                };
            });
        for (const name of ['deck', 'draw']) {
            await p.mouse.move(22, 81);
            await p.goto(origin + '/hand.html?save=on');
            await p.waitForFunction(
                () =>
                    window.cc?.director
                        ?.getScene?.()
                        ?.getComponentInChildren('GameDirector')
                        ?.hand?.entries()?.length,
                null,
                { timeout: 45000 }
            );
            await p.waitForTimeout(490);
            if (name === 'deck') {
                await p.mouse.move(48, 96);
                await p.waitForTimeout(400);
                captures.relic = await view();
                console.log('relic', captures.relic.state.titles);
                await p.screenshot({ path: out + '/relic.png' });
                await p.mouse.move(567, 771);
                await p.waitForTimeout(Math.min(100, tooltipDelay * 300));
                const changed = await view();
                console.log('switch', JSON.stringify(changed.state));
                captures.switched = changed.state;
                await p.mouse.move(210, 220);
                await p.waitForTimeout(150);
            }
            const [x, y] = name === 'deck' ? [1144, 32] : [68, 801];
            await p.mouse.click(x, y);
            await p.waitForTimeout(810);
            const cards = await p.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                return d.node
                    .getComponentsInChildren('SelectableCard')
                    .filter((x) => x.enabledInHierarchy && x.node.activeInHierarchy && x.card)
                    .map((x) => ({
                        name: x.node.name,
                        enabled: x.hoverTooltipEnabled,
                        k: x.card.kind,
                        entries: x.card.tooltipEntries.map((q) => q.title),
                        x: x.node.worldPosition.x,
                        y: 900 - x.node.worldPosition.y,
                    }))
                    .filter((q) => q.x > 15 && q.x < 1425 && q.y > 140 && q.y < 800);
            });

            const target =
                cards.find((q) => q.enabled && q.entries.length && q.x > 850) ||
                cards.find((q) => q.enabled && q.entries.length);
            if (target) {
                await p.mouse.move(target.x, target.y);
                await p.waitForFunction(
                    () =>
                        cc.director
                            .getScene()
                            .getComponentInChildren('GameDirector')
                            .cardTooltip.inspect().visible,
                    null,
                    { timeout: 6500 }
                );
                await p.waitForTimeout(225);
            }
            captures[name] = await view();
            console.log(name, JSON.stringify(captures[name].state));
            await p.screenshot({ path: out + '/' + name + '.png' });
        }
        fs.writeFileSync(out + '/shared.json', JSON.stringify({ captures, errors }, null, 2));
        assert.deepEqual(errors, []);
        for (const area of ['deck', 'draw', 'relic'])
            assert.equal(captures[area].state.visible, true, area);
        if (tooltipDelay >= 0.2) assert.ok(captures.switched.pending && !captures.switched.visible);
    } finally {
        await b.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
