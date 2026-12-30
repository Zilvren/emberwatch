// Render the live hand in batches without sending any game commands or saving the fixture.
const { chromium } = require('playwright'),
    { once } = require('node:events');
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { servePreview } = require('../serve-preview.cjs');
const root = path.resolve(__dirname, '../..');
const load = require('../load-ts.cjs').createGameLoader();
const { SUIT_CARDS } = load(path.resolve(root, 'assets/game/core/content/SuitCards.ts'));
const { card: style } = require('../../assets/config/presentation/theme.json');
const out = path.resolve(root, 'output/verification/hand-type');
fs.mkdirSync(out, { recursive: true });
const result = (name) => path.join(out, name);
const sample = ['b2', '63', 'b1', '34', '06', '36'];
const large = ['70', '34', '13', '36', 'b1', '06', 'b2', '63', '24', 'b3'];
async function main() {
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    const server = servePreview({
        port: 0,
        directory: process.env.THE_END_QA_WEB_DIR || 'build/web-desktop',
        label: 'Hand size QA',
    });
    await once(server, 'listening');
    try {
        const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
        const errors = [];
        p.on('pageerror', (e) => errors.push(e.message));
        await p.goto(
            'http://127.0.0.1:' +
                server.address().port +
                '/?seed=17&save=off&preview=encounter&enemy=s04&partner=s05'
        );
        await p.waitForFunction(
            () =>
                window.__emberUI?.snapshot()?.phase === 'battle' &&
                !__emberUI.snapshot().busy &&
                !__emberUI.snapshot().handMotion.dealing,
            null,
            { timeout: 42000 }
        );
        await p.waitForTimeout(700);
        const saved = () => p.evaluate(() => __survivalGame.exportState());
        const original = await saved();
        const batch = async (kinds) => {
            await p.evaluate((kinds) => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                    g = d.game,
                    b = g.battle,
                    old = b.hand;
                const hand = kinds.map((kind, i) => ({ id: 'example-' + i, kind }));
                const view = Object.create(g, { battle: { value: { ...b, hand } } });
                try {
                    b.hand = hand;
                    d.hand.refresh(view, '', false, true, true);
                } finally {
                    b.hand = old;
                }
            }, kinds);
            await p.waitForTimeout(220);
            return p.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                return d.hand.entries().map((c) => {
                    const marks = [c.effectLabel, c.descriptionLabel, c.exhaustLabel].filter(
                        (l) => l && l.string && l.node.activeInHierarchy
                    );
                    const lines = marks.flatMap((l) => l.string.split('\n'));
                    return {
                        id: c.kind,
                        lines,
                        requested: marks.map((l) => l.fontSize * l.node.scale.y),
                        actual: marks.map((l) => l.actualFontSize * l.node.scale.y),
                        spacing: marks.map((l) => l.lineHeight * l.node.scale.y),
                    };
                });
            });
        };
        const rows = [];
        for (let from = 0; from < SUIT_CARDS.length; from += 8)
            rows.push(...(await batch(SUIT_CARDS.slice(from, from + 8).map((c) => c.id))));
        const distribution = {};
        for (const r of rows) distribution[r.actual[0]] = (distribution[r.actual[0]] || 0) + 1;
        const smaller = rows.filter((row) => row.actual.some((f, i) => f !== row.requested[i]));
        console.log(
            'Card sizes',
            rows.length,
            distribution,
            'engine shrink',
            JSON.stringify(smaller.slice(0, 10))
        );
        fs.writeFileSync(result('rendered.json'), JSON.stringify(rows, null, 2));
        for (const [label, cards] of [
            ['six', sample],
            ['ten', large],
        ]) {
            await batch(cards.map((n) => 'suit_' + n));
            await p.screenshot({ path: result('final-' + label + '.png') });
        }
        await p.setViewportSize({ width: 844, height: 390 });
        await p.waitForTimeout(560);
        await batch(sample.map((n) => 'suit_' + n));
        await p.screenshot({ path: result('final-landscape.png') });
        assert.deepEqual(await saved(), original);
        assert.deepEqual(errors, []);
        assert.deepEqual(rows.map((r) => r.id).sort(), SUIT_CARDS.map((c) => c.id).sort());
        for (const row of rows) {
            assert(row.actual.length > 0, row.id);
            assert(new Set(row.actual).size === 1, row.id + ' has mixed font sizes');
            assert(new Set(row.spacing).size === 1, row.id + ' has mixed leading');
            const maximum = style.suitHandSize + (4 - row.lines.length) * style.suitHandStep;
            assert(
                row.actual[0] >= style.suitHandSize && row.actual[0] <= maximum,
                row.id + ': ' + row.actual[0]
            );
        }
        console.log('All live prints and both hand counts verified');
    } finally {
        await b.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
