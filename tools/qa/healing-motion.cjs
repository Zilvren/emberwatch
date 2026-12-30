// Run the exported game without any review scripts. Only the local browser context gets the prepared save.
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
const { once } = require('node:events');
const { servePreview } = require('../serve-preview.cjs');
const load = require('../load-ts.cjs').createGameLoader(),
    root = path.resolve(__dirname, '../..');
const { SurvivalGame } = load(path.join(root, 'assets/game/core/SurvivalGame.ts'));
const { FourSuitSaves } = load(path.join(root, 'assets/game/infrastructure/FourSuitSaves.ts'));
const settings = require('../../assets/config/presentation/motion.json').healing;
const out = path.join(root, 'output/playwright/healing-motion');

function fixture(missing) {
    const g = new SurvivalGame(17);
    assert(g.start('standard', undefined, 'warrior').ok);
    assert(g.startPreviewEncounter('b07').ok);
    g.health -= missing;
    const ids = ['repair', 'dragon_blood'].map((kind) => {
        const id = 'slash-' + ++g.nextId;
        g.battle.hand.push({ kind, id, temporary: true });
        return id;
    });
    const store = new Map();
    const saves = new FourSuitSaves({
        getItem: (key) => store.get(key) ?? null,
        setItem: (key, v) => store.set(key, v),
    });
    const initial = g.exportState();
    saves.save(initial);
    assert(!saves.warning && store.get(saves.key));
    const control = SurvivalGame.fromState(initial);
    const amounts = ids.map((id) => {
        const before = control.health;
        assert(control.play(id).ok);
        return control.health - before;
    });
    return {
        key: saves.key,
        value: store.get(saves.key),
        ids,
        initial,
        amounts,
        expected: control.exportState(),
    };
}

async function run(browser, origin, { phone, missing, gap, reduced }) {
    const sample = fixture(missing);
    const p = await browser.newPage({
        viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        isMobile: phone,
        hasTouch: phone,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
        deviceScaleFactor: phone ? 2 : 1,
        reducedMotion: reduced ? 'reduce' : 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    try {
        await p.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
            key: sample.key,
            value: sample.value,
        });
        await p.goto(origin + '?seed=17&save=on');
        await p.waitForFunction(() => window.__emberUI?.snapshot()?.ready, null, {
            timeout: 60000,
        });
        const r = await p.evaluate(
            ({ ids, gap }) => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                    g = __survivalGame;
                if (window.healStudy || window.healRun || g.phase !== 'battle')
                    throw Error('Expected native battle');
                const m = d.renderer.combatMeter(-1),
                    fill = m.progress.paintedFill,
                    number = m.current.node;
                const nodes = () => m.root.children.filter((n) => n.name === 'HealingEdge');
                const pose = () => ({
                    hp: g.health,
                    display: m.current.string,
                    fill: fill.fillRange,
                    sy: fill.node.scale.y,
                    digit: number.scale.x,
                    dy: number.position.y,
                    active: nodes().some((n) => n.activeInHierarchy),
                });
                const initial = g.exportState(),
                    before = pose(),
                    frames = [],
                    gains = [];
                cc.game.pause();
                try {
                    for (let i = 0; i < 16; i++) cc.director.tick(1 / 60);
                    for (let i = 0; i < gap + 74; i++) {
                        if (i === 0 || i === gap) {
                            const hp = g.health;
                            d.playCard(ids[i === 0 ? 0 : 1]);
                            gains.push(g.health - hp);
                        }
                        if (i === 3 || i === gap + 5) {
                            const at = pose();
                            d.refresh();
                            const after = pose();
                            if (JSON.stringify(at) !== JSON.stringify(after))
                                throw Error('Refresh changed the visible edge or pulse');
                        }
                        cc.director.tick(1 / 60);
                        frames.push(pose());
                        if (
                            d.effectsRoot.children.some(
                                (n) =>
                                    n.activeInHierarchy &&
                                    ['HealBurst', 'FloatingText'].includes(n.name)
                            )
                        )
                            throw Error('Unexpected actor overlay');
                        if (d.renderer.combatMeter(0).root.getChildByName('HealingEdge'))
                            throw Error('Enemy bar gained the player effect');
                    }
                    const end = pose();
                    d.refresh(true);
                    return {
                        before,
                        initial,
                        gains,
                        frames,
                        end,
                        restored: pose(),
                        count: nodes().length,
                        busy: d.ui.busy,
                        reduced: d.ui.reduced,
                        final: g.exportState(),
                        max: m.state.max,
                    };
                } finally {
                    cc.game.resume();
                }
            },
            { ids: sample.ids, gap }
        );
        assert.deepEqual(errors, []);
        assert.deepEqual(r.initial, sample.initial);
        assert.deepEqual(r.final, sample.expected);
        assert.deepEqual(r.gains, sample.amounts);
        assert.equal(r.reduced, reduced);
        assert(!r.before.active && !r.end.active && !r.busy);
        assert.deepEqual(r.end, r.restored);
        assert.equal(r.count, reduced ? 0 : 1);
        let prior = r.before.fill,
            peak = 1;
        for (const f of r.frames) {
            assert.equal(f.display, String(f.hp));
            assert(f.fill >= prior - 0.00001 && f.fill <= f.hp / r.max + 0.00001 && f.fill <= 1);
            assert(f.sy <= 1 + settings.pulse + 0.00001);
            if (reduced) assert(!f.active && f.sy === 1 && f.digit === 1);
            peak = Math.max(peak, f.sy);
            prior = f.fill;
        }
        assert.equal(r.end.fill, r.end.hp / r.max);
        assert.equal(r.end.sy, 1);
        assert.equal(r.end.digit, 1);
        assert.equal(r.end.dy, r.before.dy);
        if (!reduced) assert(Math.abs(peak - (1 + settings.pulse)) < 0.003);
        delete r.initial;
        delete r.final;
        const activeFrames = r.frames.filter((f) => f.active).length;
        delete r.frames;
        console.log(
            phone ? 'landscape' : 'desktop',
            gap,
            reduced ? 'reduced' : 'motion',
            'gains',
            r.gains,
            'peak',
            peak.toFixed(3),
            'HP',
            r.end.hp,
            'no residue, save matches'
        );
        return { phone, missing, gap, activeFrames, peak, matchedControl: true, ...r, errors };
    } finally {
        await p.close();
    }
}
(async () => {
    const server = servePreview({
        port: 0,
        directory: path.join(root, 'build/web-desktop'),
        label: '原生回血验证',
    });
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const checks = [];
        for (const [phone, missing, gap, reduced] of [
            [false, 21, 78, false],
            [true, 5, 78, false],
            [false, 21, 8, false],
            [true, 5, 8, true],
        ]) {
            checks.push(await run(b, url, { phone, missing, gap, reduced }));
        }
        fs.mkdirSync(out, { recursive: true });
        fs.writeFileSync(path.join(out, 'checks.json'), JSON.stringify(checks, null, 2));
    } finally {
        await b.close();
        server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
