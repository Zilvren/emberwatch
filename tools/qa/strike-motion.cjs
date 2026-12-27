// Isolated saves and real Web Desktop gameplay. The gallery and its helper scripts are not loaded.
const { chromium, devices } = require('playwright');
const path = require('node:path'),
    fs = require('node:fs'),
    assert = require('node:assert/strict');
const { once } = require('node:events');
const { servePreview } = require('../serve-preview.cjs');
const root = path.resolve(__dirname, '../..'),
    out = path.resolve(root, 'output/playwright/strike-motion');
const load = require('../load-ts.cjs').createGameLoader();
const { SurvivalGame } = load(path.join(root, 'assets/game/core/SurvivalGame.ts'));
const { FourSuitSaves } = load(path.join(root, 'assets/game/infrastructure/FourSuitSaves.ts'));
const { strike } = require('../../assets/config/presentation/motion.json');
const { strikeSize } = load(path.join(root, 'assets/game/presentation/effects/StrikeMotion.ts'));

function sample(job) {
    const game = new SurvivalGame(17);
    assert(game.start('standard', undefined, job).ok);
    assert(game.startPreviewEncounter('s04', 's05').ok);
    const list =
        job === 'magician'
            ? ['suit_b1', 'suit_b1_plus', 'suit_55']
            : ['lab_throw_stone', 'lab_blood_erosion', 'fist_left_hook'];
    const cards = list.map((kind, index) => {
        const id = 'slash-' + ++game.nextId;
        game.battle.hand.push({ id, kind, temporary: true });
        return { id, kind, slot: index % 2 };
    });
    const store = new Map();
    const saves = new FourSuitSaves({
        getItem: (key) => store.get(key) ?? null,
        setItem: (key, v) => store.set(key, v),
    });
    const before = game.exportState();
    saves.save(before);
    assert(!saves.warning && store.get(saves.key));
    // Resolve exactly the same commands using the rules without a presentation layer.
    const control = SurvivalGame.fromState(before);
    for (const card of cards) assert(control.play(card.id, card.slot).ok);
    return { cards, key: saves.key, value: store.get(saves.key), expected: control.exportState() };
}

async function play(browser, origin, job, phone, reduced) {
    const fixture = sample(job);
    const page = await browser.newPage({
        viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        isMobile: phone,
        hasTouch: phone,
        deviceScaleFactor: phone ? 2 : 1,
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
        reducedMotion: reduced ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    try {
        await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
            key: fixture.key,
            value: fixture.value,
        });
        await page.goto(origin + '?seed=17&save=on');
        await page.waitForFunction(() => window.__emberUI?.snapshot()?.ready, null, {
            timeout: 65000,
        });
        const data = await page.evaluate(
            ({ cards, quick }) => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                    g = __survivalGame;
                if (g.phase !== 'battle' || window.impactCheck)
                    throw Error('Expected a native battle without a gallery');
                const layer = d.dragLayer ?? d.effectsRoot,
                    seen = new Set(),
                    effects = [],
                    hits = [];
                let frame = 0;
                const paths = () =>
                    layer.children.filter((n) => n.name === 'StrikeFlash' && n.activeInHierarchy);
                const anchor = (actor) =>
                    layer
                        .getComponent('cc.UITransform')
                        .convertToNodeSpaceAR(actor.impactAnchor.worldPosition);
                const opponents = d.renderer.opponents.filter((actor) => actor?.sculpt);
                opponents.forEach((actor, slot) => {
                    const meter = d.renderer.combatMeter(slot),
                        paint = meter.impact.bind(meter);
                    meter.impact = (hit, flag) => {
                        paint(hit, flag);
                        if (!hit.loss) return;
                        const center = anchor(actor),
                            body = actor.node.getComponent('cc.UITransform');
                        hits.push({
                            frame,
                            slot,
                            kind: hit.sourceCardKind,
                            loss: hit.loss,
                            center: [center.x, center.y],
                            body: [body.width, body.height],
                        });
                    };
                });
                function observe() {
                    for (const n of paths())
                        if (!seen.has(n)) {
                            seen.add(n);
                            effects.push({
                                frame,
                                x: n.position.x,
                                y: n.position.y,
                                angle: n.angle,
                            });
                        }
                }
                function advance(frames) {
                    for (let i = 0; i < frames; i++) {
                        frame++;
                        cc.director.tick(1 / 60);
                        observe();
                    }
                }
                cc.game.pause();
                try {
                    advance(20);
                    const onLoad = effects.length;
                    for (const c of cards) {
                        d.playCard(c.id, c.slot);
                        observe();
                        advance(quick ? 5 : 42);
                    }
                    advance(75);
                    return {
                        onLoad,
                        hits,
                        effects,
                        remaining: paths().length,
                        busy: d.ui.busy,
                        reduced: d.ui.reduced,
                        state: g.exportState(),
                    };
                } finally {
                    cc.game.resume();
                }
            },
            { cards: fixture.cards, quick: job === 'warrior' && !reduced }
        );
        assert.deepEqual(errors, []);
        assert.equal(data.onLoad, 0);
        assert.equal(data.remaining, 0);
        assert.equal(data.busy, false);
        assert.equal(data.reduced, reduced);
        assert.deepEqual(
            data.hits.map((h) => [h.kind, h.slot]),
            fixture.cards.map((c) => [c.kind, c.slot])
        );
        const attacks = data.hits;
        assert.equal(data.effects.length, reduced ? 0 : attacks.length);
        const relative = data.effects.map(({ frame, x, y, angle }, i) => {
            const hit = attacks[i],
                size = strikeSize(...hit.body, strike);
            assert.equal(frame, hit.frame);
            const dx = (x - hit.center[0]) / size,
                dy = (y - hit.center[1]) / size;
            assert(Math.hypot(dx, dy) <= strike.centerRadius + 1e-6, 'cut left the target disk');
            return { dx, dy, angle };
        });
        for (let i = 1; i < relative.length; i++) {
            const a = relative[i];
            for (const prev of relative.slice(0, i)) {
                assert(Math.hypot(a.dx - prev.dx, a.dy - prev.dy) > 1e-4);
                assert(Math.abs(Math.sin(((a.angle - prev.angle) * Math.PI) / 180)) > 0.01);
            }
        }
        assert.deepEqual(
            data.state,
            fixture.expected,
            'visuals changed gameplay or the saved state'
        );
        delete data.state;
        console.log(
            job,
            phone ? 'landscape' : 'desktop',
            reduced ? 'reduced' : 'standard',
            data.effects.length,
            'cuts, same save as rules'
        );
        return { job, phone, reduced, ...data, relative, errors, matchedControl: true };
    } finally {
        await page.close();
    }
}
(async () => {
    fs.mkdirSync(out, { recursive: true });
    const server = servePreview({
        port: 0,
        directory: path.resolve(process.env.STRIKE_WEB_DIR || path.join(root, 'build/web-desktop')),
        label: '原生打击验证',
    });
    await once(server, 'listening');
    const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const report = [];
        for (const row of [
            ['magician', false, false],
            ['warrior', true, false],
            ['magician', true, true],
        ]) {
            report.push(
                await play(browser, 'http://127.0.0.1:' + server.address().port + '/', ...row)
            );
        }
        fs.writeFileSync(path.join(out, 'direct.json'), JSON.stringify(report, null, 2));
    } finally {
        await browser.close();
        server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
