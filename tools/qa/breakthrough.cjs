// Test the unmodified Web Desktop entry with disposable saves, without the art-review harness.
const { chromium, devices } = require('playwright');
const { once } = require('node:events'),
    fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { servePreview } = require('../serve-preview.cjs');
const load = require('../load-ts.cjs').createGameLoader(),
    root = path.resolve(__dirname, '../..');
const { SurvivalGame } = load(path.join(root, 'assets/game/core/SurvivalGame.ts'));
const { FourSuitSaves } = load(path.join(root, 'assets/game/infrastructure/FourSuitSaves.ts'));
const { breakthrough } = require('../../assets/config/presentation/motion.json');
const out = path.join(root, 'output/playwright/breakthrough-native');
const cases = [
    { name: 'standard', expected: ['opening', 'heavy'] },
    { name: 'upgrade', plus: true, phone: true, slot: 1, expected: ['opening', 'heavy'] },
    { name: 'absorbed', shell: true, expected: ['heavy'] },
    { name: 'lethal', kill: true, expected: ['light'] },
    { name: 'reduced', phone: true, slot: 1, reduced: true, expected: [] },
    { name: 'rapid', quick: true, expected: ['opening', 'heavy', 'ordinary'] },
];
function fixture(row) {
    const g = new SurvivalGame(17);
    assert(g.start('standard', undefined, 'magician').ok);
    assert(g.startPreviewEncounter(row.shell ? 's01' : 's04', row.shell ? undefined : 's05').ok);
    if (row.kill) g.battle.hp = 3;
    const card = {
        id: 'slash-' + ++g.nextId,
        temporary: true,
        kind: row.plus ? 'suit_06_plus' : 'suit_06',
    };
    g.battle.hand.push(card);
    const follow = g.battle.hand.find((c) => c.kind === 'suit_b1');
    const storage = new Map(),
        saves = new FourSuitSaves({
            getItem: (k) => storage.get(k) ?? null,
            setItem: (k, v) => storage.set(k, v),
        });
    const initial = g.exportState();
    saves.save(initial);
    assert(!saves.warning && storage.get(saves.key));
    const control = SurvivalGame.fromState(initial),
        slot = row.slot ?? 0;
    assert(control.play(card.id, slot).ok);
    const hits = control.lastCombatEvents.filter((e) => e.type === 'damage-enemy');
    if (row.quick) assert(control.play(follow.id, slot).ok);
    return {
        slot,
        key: saves.key,
        value: storage.get(saves.key),
        id: card.id,
        second: row.quick ? follow.id : null,
        initial,
        expected: control.exportState(),
        hits: hits.map((e) => [e.enemySlot, e.amount, e.remainingHp]),
    };
}
async function run(browser, url, row) {
    const f = fixture(row),
        phone = !!row.phone;
    const p = await browser.newPage({
        viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
        isMobile: phone,
        hasTouch: phone,
        deviceScaleFactor: phone ? 2 : 1,
        reducedMotion: row.reduced ? 'reduce' : 'no-preference',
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
        await p.goto(url + '?save=on&seed=17');
        await p.waitForFunction(() => window.__emberUI?.snapshot()?.ready, null, {
            timeout: 60000,
        });
        const r = await p.evaluate(
            ({ slot, id, second }) => {
                if (window.doubleRun || window.makeDoubleCut || window.cutGeometry)
                    throw Error('Study loaded in live game');
                const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                    g = __survivalGame;
                if (g.phase !== 'battle') throw Error('Battle failed to restore');
                const seen = new Set(),
                    cuts = [],
                    contacts = [];
                let frame = 0,
                    overlap = 0;
                const initial = g.exportState();
                const m = d.renderer.combatMeter(slot),
                    base = m.impact.bind(m);
                m.impact = (hit, flag) => {
                    base(hit, flag);
                    if (hit.sourceCardKind?.startsWith('suit_06'))
                        contacts.push({
                            frame,
                            slot: hit.slot,
                            amount: hit.loss,
                            hp: hit.hp,
                            use: !!hit.uses?.some((u) => u.icon === 'vulnerable'),
                            vulnerable: m.state.effects.some((e) => e.icon === 'vulnerable'),
                        });
                };
                function inspect() {
                    const live = d.strikeFlash.live.filter((s) => s.node.activeInHierarchy);
                    if (live.filter((s) => s.blade.part).length === 2) overlap++;
                    for (const s of live) {
                        if (seen.has(s.node)) continue;
                        seen.add(s.node);
                        cuts.push({
                            frame,
                            slot: s.slot,
                            part: s.blade.part ?? 'ordinary',
                            angle: s.node.angle,
                            center: [s.origin.x, s.origin.y],
                            offset: Math.hypot(
                                s.node.position.x - s.origin.x,
                                s.node.position.y - s.origin.y
                            ),
                            radius: s.size * s.blade.cut.centerRadius,
                        });
                    }
                }
                const advance = (n) => {
                    for (let i = 0; i < n; i++) {
                        frame++;
                        cc.director.tick(1 / 60);
                        inspect();
                    }
                };
                cc.game.pause();
                try {
                    advance(18);
                    if (seen.size) throw Error('Save replayed an effect');
                    d.playCard(id, slot);
                    inspect();
                    if (second) {
                        advance(11);
                        d.playCard(second, slot);
                        inspect();
                    }
                    advance(98);
                    return {
                        initial,
                        final: g.exportState(),
                        cuts,
                        contacts,
                        overlap,
                        reduced: d.ui.reduced,
                        busy: d.ui.busy,
                        remaining: d.dragLayer.children.filter(
                            (n) => n.name === 'StrikeFlash' && n.activeInHierarchy
                        ).length,
                    };
                } finally {
                    cc.game.resume();
                }
            },
            { slot: f.slot, id: f.id, second: f.second }
        );
        assert.deepEqual(errors, []);
        assert.deepEqual(r.initial, f.initial);
        assert.deepEqual(r.final, f.expected);
        assert.equal(r.reduced, !!row.reduced);
        assert(!r.busy && !r.remaining);
        assert.deepEqual(
            r.cuts.map((k) => k.part),
            row.expected
        );
        assert(r.cuts.every((k) => k.slot === f.slot && k.offset <= k.radius + 0.001));
        assert.deepEqual(
            r.contacts.map((c) => [c.slot, c.amount, c.hp]),
            f.hits
        );
        if (!row.kill) {
            assert(r.contacts[0].vulnerable && !r.contacts[0].use && r.contacts[1].use);
            if (!row.quick && !row.reduced)
                assert.equal(
                    r.contacts[1].frame - r.contacts[0].frame,
                    Math.ceil(breakthrough.gap * 60 - 1e-6)
                );
        }
        if (row.expected[0] === 'opening') {
            assert(r.overlap > 0);
            assert.deepEqual(r.cuts[0].center, r.cuts[1].center);
        }
        delete r.initial;
        delete r.final;
        console.log(
            row.name,
            r.cuts.map((c) => c.part).join('/') || 'no flash',
            f.hits.map((h) => h[1]),
            'state identical, cleared'
        );
        return { name: row.name, matchedRules: true, errors, ...r };
    } finally {
        await p.close();
    }
}
(async () => {
    const server = servePreview({
        directory: path.join(root, 'build/web-desktop'),
        port: 0,
        label: '破局验证',
    });
    await once(server, 'listening');
    const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    const results = [];
    try {
        fs.mkdirSync(out, { recursive: true });
        for (const row of cases) {
            results.push(
                await run(browser, 'http://127.0.0.1:' + server.address().port + '/', row)
            );
            fs.writeFileSync(path.join(out, 'checks.json'), JSON.stringify(results, null, 2));
        }
    } finally {
        await browser.close();
        server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
