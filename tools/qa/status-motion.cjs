// Read an isolated, real save, then exercise the shipped Cocos nodes without the review page.
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict'),
    path = require('node:path'),
    fs = require('node:fs');
const { once } = require('node:events');
const { servePreview } = require('../serve-preview.cjs');
const load = require('../load-ts.cjs').createGameLoader();
const root = path.resolve(__dirname, '../..');
const { SurvivalGame } = load(path.join(root, 'assets/game/core/SurvivalGame.ts'));
const { FourSuitSaves } = load(path.join(root, 'assets/game/infrastructure/FourSuitSaves.ts'));
const out = path.resolve(root, 'output/playwright/status-motion');
const results = [];
function fixture() {
    const g = new SurvivalGame(17);
    assert(g.start('standard').ok);
    assert(g.startPreviewEncounter('s04', 's05').ok);
    for (const code of ['62', '65']) {
        const id = 'slash-' + ++g.nextId;
        g.battle.hand.push({ kind: 'suit_' + code, id, temporary: true });
        assert(g.play(id, 0).ok);
    }
    const data = new Map();
    const saves = new FourSuitSaves({
        getItem: (k) => data.get(k) ?? null,
        setItem: (k, v) => data.set(k, v),
    });
    const state = g.exportState();
    saves.save(state);
    assert(!saves.warning);
    assert(data.get(saves.key));
    return { key: saves.key, value: data.get(saves.key), state: JSON.stringify(state) };
}
async function verify(b, url, phone, reduced) {
    const f = fixture(),
        p = await b.newPage({
            viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
            isMobile: phone,
            hasTouch: phone,
            deviceScaleFactor: phone ? 2 : 1,
            userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
            reducedMotion: reduced ? 'reduce' : 'no-preference',
        });
    const errors = [];
    p.on('pageerror', (err) => errors.push(err.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    const label = (phone ? 'touch' : 'mouse') + (reduced ? '-reduced' : '');
    try {
        await p.addInitScript(
            ({ key, value }) => {
                if (!localStorage.getItem(key)) localStorage.setItem(key, value);
            },
            { key: f.key, value: f.value }
        );
        await p.goto(url + '?seed=17&save=on');
        await p.waitForFunction(() => window.__emberUI?.snapshot()?.ready, null, {
            timeout: 60000,
        });
        const data = await p.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                g = __survivalGame;
            if (g.phase !== 'battle') throw Error('The fixture did not restore into battle');
            const m = d.renderer.combatMeter(0),
                other = d.renderer.combatMeter(1);
            const observe = (meter) =>
                meter.statuses.tracks.map((row) => ({
                    name: row.icon,
                    amount: row.amount,
                    entry: Number.isFinite(row.at),
                    triggered: Number.isFinite(row.usedAt),
                    moving: Number.isFinite(row.moveAt),
                    scale: meter.badges[row.index].sprite.node.scale.x,
                    opacity: meter.badges[row.index].root.getComponent('cc.UIOpacity').opacity,
                }));
            const restored = {
                state: JSON.stringify(g.exportState()),
                rows: observe(m),
                second: observe(other),
                reduced: d.ui.reduced,
                overlay: !!window.motionCheck,
            };
            let splitFrames = 0,
                peak = 0;
            cc.game.pause();
            try {
                for (let i = 0; i < 20; i++) cc.director.tick(1 / 60);
                d.playCard(g.battle.hand.find((c) => c.kind === 'suit_b1').id, 0);
                for (let n = 0; n < 90; n++) {
                    cc.director.tick(1 / 60);
                    const parts = m.root.children.filter(
                        (node) => node.name === 'StatusTrace' && node.activeInHierarchy
                    ).length;
                    if (parts) {
                        splitFrames++;
                        peak = Math.max(peak, parts);
                    }
                    if (
                        other.root.children.some(
                            (node) => node.name === 'StatusTrace' && node.activeInHierarchy
                        )
                    )
                        throw Error('wrong status owner');
                }
                return {
                    restored,
                    splitFrames,
                    peak,
                    hp: g.battle.hp,
                    remaining: m.statuses.exits.length,
                    live: m.root.children.filter((node) => node.name === 'StatusTrace').length,
                    enabled: m.badges[1].sprite.enabled,
                    busy: d.ui.busy,
                };
            } finally {
                cc.game.resume();
            }
        });
        assert.equal(data.restored.overlay, false);
        assert.deepEqual(JSON.parse(data.restored.state), JSON.parse(f.state));
        delete data.restored.state;
        assert.deepEqual(
            data.restored.rows.map((r) => [r.name, r.amount]),
            [
                ['weak', 1],
                ['vulnerable', 2],
            ]
        );
        assert.deepEqual(
            data.restored.second.map((r) => [r.name, r.amount]),
            [['weak', 1]]
        );
        for (const row of [...data.restored.rows, ...data.restored.second]) {
            assert(!row.entry && !row.triggered && !row.moving);
            assert.equal(row.opacity, 255);
            assert(Math.abs(row.scale - 1.01) < 0.001);
        }
        assert.equal(data.restored.reduced, reduced);
        assert.equal(data.hp, 20);
        assert.equal(data.peak, reduced ? 0 : 2);
        assert.equal(data.splitFrames > 0, !reduced);
        assert.equal(data.remaining, 0);
        assert.equal(data.live, 0);
        assert(data.enabled);
        assert(!data.busy);
        assert.deepEqual(errors, []);
        results.push({ label, ...data, errors });
        console.log(
            label,
            'restored without entry, shield split frames',
            data.splitFrames,
            'hp',
            data.hp
        );
    } finally {
        await p.close();
    }
}
(async () => {
    fs.mkdirSync(out, { recursive: true });
    const server = servePreview({
        port: 0,
        directory: path.join(root, 'build/web-desktop'),
        label: '状态回读',
    });
    await once(server, 'listening');
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const [phone, reduced] of [
            [false, false],
            [true, false],
            [true, true],
        ])
            await verify(b, 'http://127.0.0.1:' + server.address().port + '/', phone, reduced);
        fs.writeFileSync(path.join(out, 'reload.json'), JSON.stringify(results, null, 2));
    } finally {
        await b.close();
        server.close();
    }
})().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
