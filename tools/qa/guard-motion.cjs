// Exercise the real build with disposable saves. No review overlays or scripted HUD changes.
const { chromium, devices } = require('playwright');
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { once } = require('node:events');
const { servePreview } = require('../serve-preview.cjs');
const load = require('../load-ts.cjs').createGameLoader(),
    root = path.resolve(__dirname, '../..');
const { SurvivalGame } = load(path.join(root, 'assets/game/core/SurvivalGame.ts'));
const { FourSuitSaves } = load(path.join(root, 'assets/game/infrastructure/FourSuitSaves.ts'));
const out = path.join(root, 'output/playwright/guard-motion');

function fixture(job, restoring) {
    const game = new SurvivalGame(17);
    assert(game.start('standard', undefined, job).ok);
    assert(game.startPreviewEncounter('b07').ok);
    // Warrior starting hands can use the native guard instead of the shared suit card.
    const defense = game.battle.hand.find(
        (c) => c.kind === 'suit_b2' || c.kind === 'lab_guard_vitals'
    )?.kind;
    const defend = () => {
        const card = game.battle.hand.find((c) => c.kind === defense);
        assert(card, 'Need two actual defensive cards in the seed hand');
        assert(game.play(card.id).ok);
    };
    if (restoring) defend();
    const storage = new Map();
    const saves = new FourSuitSaves({
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, v) => storage.set(key, v),
    });
    const initial = game.exportState();
    saves.save(initial);
    assert(!saves.warning && storage.get(saves.key));
    if (!restoring) defend();
    defend();
    return {
        key: saves.key,
        value: storage.get(saves.key),
        initial,
        expected: game.exportState(),
        defense,
    };
}

async function verify(b, url, job, phone, restoring, reduced) {
    const f = fixture(job, restoring),
        p = await b.newPage({
            viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
            isMobile: phone,
            hasTouch: phone,
            deviceScaleFactor: phone ? 2 : 1,
            userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
            reducedMotion: reduced ? 'reduce' : 'no-preference',
        });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    try {
        await p.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
            key: f.key,
            value: f.value,
        });
        await p.goto(url + '?seed=17&save=on');
        await p.waitForFunction(() => window.__emberUI?.snapshot()?.ready, null, {
            timeout: 65000,
        });
        const data = await p.evaluate(
            ({ restoring, defense }) => {
                if (window.guardRun || window.guardStudy || window.guardArt)
                    throw Error('Unexpected review hook');
                const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                    g = __survivalGame;
                if (g.phase !== 'battle') throw Error('Fixture did not restore into battle');
                const meter = d.renderer.combatMeter(-1),
                    slot = meter.defense;
                const initial = g.exportState(),
                    frame = slot.sprite.spriteFrame;
                const seen = [],
                    checks = [],
                    assemblies = () => slot.root.children.filter((n) => n.name === 'GuardAssembly');
                const inspect = () => {
                    const a = assemblies()[0],
                        phase = meter.guard.cue || 'idle';
                    if (phase !== seen.at(-1)) seen.push(phase);
                    const pieces =
                        a?.children.filter((n) => n.activeInHierarchy && n.name !== 'Light') ?? [];
                    if (pieces.length) {
                        if (phase !== 'gain' || pieces.length !== 3 || slot.sprite.enabled)
                            throw Error('Stale plate');
                        if (
                            pieces.some(
                                (n) =>
                                    n.getChildByName('GuardFace').getComponent('cc.Sprite')
                                        .spriteFrame !== frame
                            )
                        )
                            throw Error('Changed shield texture');
                    }
                    if (slot.root.active && Number(slot.amount.string) !== g.battle.block)
                        throw Error('Stale guard number');
                    if (phase === 'stack' && (!slot.sprite.enabled || pieces.length))
                        throw Error('Stack split shield');
                    if (phase === 'idle' && (a?.active || !slot.sprite.enabled))
                        throw Error('Unfinished guard effect');
                    return {
                        phase,
                        amount: slot.amount.string,
                        visible: slot.root.active,
                        plates: pieces.length,
                    };
                };
                const tick = (count) => {
                    for (let i = 0; i < count; i++) {
                        cc.director.tick(1 / 60);
                        inspect();
                    }
                };
                const play = () => {
                    const card = g.battle.hand.find((c) => c.kind === defense);
                    d.playCard(card.id);
                    checks.push(inspect());
                };
                cc.game.pause();
                try {
                    const start = inspect();
                    tick(20);
                    if (!restoring) {
                        play();
                        tick(3);
                        const age = meter.guard.age;
                        d.refresh();
                        if (meter.guard.age !== age)
                            throw Error('Ordinary refresh restarted the effect');
                    }
                    play();
                    tick(36);
                    const end = inspect();
                    return {
                        initial,
                        final: g.exportState(),
                        seen,
                        checks,
                        start,
                        end,
                        reduced: d.ui.reduced,
                        artist: frame.name,
                        roots: assemblies().length,
                        enemyGuard: !!d.renderer.combatMeter(0).guard,
                    };
                } finally {
                    cc.game.resume();
                }
            },
            { restoring, defense: f.defense }
        );
        assert.equal(data.reduced, reduced);
        assert.equal(data.enemyGuard, false);
        assert.deepEqual(data.initial, f.initial);
        assert.deepEqual(data.final, f.expected);
        assert.equal(data.start.phase, 'idle');
        assert.equal(data.start.visible, restoring);
        if (restoring) assert.equal(data.start.amount, '5');
        assert.equal(data.end.amount, '10');
        assert.equal(data.end.phase, 'idle');
        assert.equal(data.roots, reduced ? 0 : 1);
        assert.deepEqual(
            data.seen,
            reduced
                ? ['idle']
                : restoring
                  ? ['idle', 'stack', 'idle']
                  : ['idle', 'gain', 'stack', 'idle']
        );
        if (!restoring && !reduced) assert.equal(data.checks[0].plates, 3);
        assert.deepEqual(errors, []);
        delete data.initial;
        delete data.final;
        console.log(
            job,
            phone ? 'landscape' : 'desktop',
            restoring ? 'restored' : 'rapid',
            data.seen.join('/'),
            'save identical'
        );
        return { job, phone, restoring, ...data, errors, matchedRules: true };
    } finally {
        await p.close();
    }
}
(async () => {
    fs.mkdirSync(out, { recursive: true });
    const server = servePreview({
        port: 0,
        directory: path.join(root, 'build/web-desktop'),
        label: '格挡锻成原生验证',
    });
    await once(server, 'listening');
    const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const url = 'http://127.0.0.1:' + server.address().port + '/',
            report = [];
        for (const c of [
            ['magician', false, false, false],
            ['warrior', true, false, false],
            ['magician', true, true, false],
            ['warrior', false, true, false],
            ['magician', true, false, true],
        ]) {
            report.push(await verify(browser, url, ...c));
        }
        fs.writeFileSync(path.join(out, 'checks.json'), JSON.stringify(report, null, 2));
    } finally {
        await browser.close();
        server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
