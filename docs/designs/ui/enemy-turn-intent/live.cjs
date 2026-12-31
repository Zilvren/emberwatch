// Record and verify the shipped Web Desktop game, without loading trial.js or modifying the battle.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium, devices } = require('playwright');
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process'),
    { once } = require('node:events');
const { record } = require('./record.cjs'),
    study = require('./clash/study.json');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const { dragHandCard } = require('../../../../tools/qa/hand-gesture.cjs');
const file = (name) => path.join(__dirname, 'live', name);
const report = { errors: [], checks: [] };
function connect(trigger) {
    const d = cc.director.getScene().getComponentInChildren('GameDirector'),
        g = __survivalGame;
    const rows = d.renderer.battleLayout.enemyControls.slice(0, d.renderer.opponents.length);
    let frame = 0;
    window.intentRun = {
        advance(n) {
            frame = n;
            if (n === trigger)
                d.scene.screens.battle
                    .getChildByName('end-turn')
                    .getComponent('ButtonAction')
                    .activate();
        },
        sample() {
            return {
                frame,
                life: g.health,
                turn: g.battle.turn,
                busy: d.ui.busy,
                block: g.battle.block,
                discarding: d.hand.discarding,
                actors: d.renderer.opponents.map((a) => {
                    const p = a.node.getChildByName('Clay').position;
                    return [p.x, p.y].map((n) => +n.toFixed(3));
                }),
                badges: rows.map(({ clash: r, intent }) => {
                    const node = intent.amount.node;
                    return {
                        value: node.getComponent('cc.Label').string,
                        phase: r.phase,
                        age: r.age,
                        active: r.root.activeInHierarchy,
                        original: r.original.enabled,
                        angle: r.root.activeInHierarchy ? +r.right.angle.toFixed(2) : null,
                        other: r.root.activeInHierarchy ? +r.left.angle.toFixed(2) : null,
                        alpha: r.opacity.opacity,
                        amount: [node.position.x, node.position.y, node.scale.x, node.scale.y],
                    };
                }),
            };
        },
    };
}
function verify(name, marks, type) {
    const initial = marks[0],
        last = marks.at(-1);
    const actions = [];
    assert.equal(last.turn, initial.turn + 1);
    assert.equal(last.busy, false);
    for (const [i, row] of initial.badges.entries()) {
        const values = marks.map((m) => m.badges[i]);
        const hits = marks.filter((m) => m.badges[i].phase === 'contact' && m.badges[i].age === 0);
        assert.equal(hits.length, type === 'reduced' ? 0 : 1, name + ' contacts for ' + i);
        const end = values.at(-1);
        assert.equal(end.phase, 'idle');
        assert(end.original && !end.active && end.alpha === 255);
        assert(values.every((v) => v.value !== '0' || v.alpha === 0));
        if (type === 'reduced') {
            assert(values.every((v) => !v.active));
            continue;
        }
        const f = hits[0].frame;
        const hit = values[f];
        assert.equal(hit.angle, 43);
        assert(values[f - 1].angle <= 12 && values[f - 1].active);
        assert(values.filter((v) => v.active).every((v) => v.angle === -v.other && !v.original));
        assert.deepEqual(row.amount, hit.amount);
        assert(values.some((v) => v.active && v.angle < 4));
        actions.push({ slot: i, shown: row.value, hit: f, life: hits[0].life });
    }
    if (type === 'blocked') assert.equal(last.life, initial.life);
    if (type === 'multi') assert.match(actions[0].shown, /[×x]/);
    report.checks.push({ name, actions, hp: [initial.life, last.life] });
    console.log(name, JSON.stringify(report.checks.at(-1)));
}
async function run(browser, origin, name, query, types, mobile = false) {
    const page = await browser.newPage({
        viewport: mobile ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        isMobile: mobile,
        hasTouch: mobile,
        userAgent: mobile ? devices['Pixel 5'].userAgent : undefined,
        reducedMotion: types[0] === 'reduced' ? 'reduce' : 'no-preference',
    });
    page.on('pageerror', (e) => report.errors.push(String(e)));
    const ready = async () => {
        await page.waitForFunction(
            () => {
                const s = window.__emberUI?.snapshot();
                return s?.ready && s.phase === 'battle' && !s.busy && !s.handMotion?.dealing;
            },
            null,
            { timeout: 40000 }
        );
        await page.waitForTimeout(360);
    };
    try {
        await page.goto(
            origin + '/?seed=' + study.seed + '&save=off&preview=encounter&enemy=' + query
        );
        await ready();
        assert.equal(
            await page.evaluate(
                () => !!window.intentStudy || !!window.intentRun || !!window.swordStudy
            ),
            false
        );
        const sources = await page.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            return d.renderer.battleLayout.enemyControls
                .slice(0, d.renderer.opponents.length)
                .map(({ intent, clash }) =>
                    [intent.attackGlyph, clash.right, clash.left].map(
                        (node) => node.getComponent('cc.Sprite').spriteFrame.name
                    )
                );
        });
        assert.ok(sources.length);
        for (const frames of sources)
            assert.deepEqual(frames, ['battle-swords', 'battle-sword', 'battle-sword']);
        if (name === 'pair') {
            report.sources = sources;
            await page.screenshot({ path: file('idle.png') });
        }
        await page.evaluate(connect, study.trigger);
        if (types[0] === 'blocked') {
            const x = await page.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                return d.hand.entries().find((c) => c.kind === 'suit_b2').node.worldPosition.x;
            });
            await dragHandCard(page, null, [x, 800], [x, 610]);
            await ready();
            assert((await page.evaluate(() => __survivalGame.battle.block)) > 0);
        }
        for (const [i, type] of types.entries()) {
            if (name === 'pair') {
                const result = await page.evaluate(record, study);
                const { marks, movie, cuts } = result;
                fs.writeFileSync(file('pair.json'), JSON.stringify(marks));
                execFileSync(
                    process.env.FFMPEG_PATH || 'ffmpeg',
                    [
                        '-v',
                        'error',
                        '-y',
                        '-r',
                        String(study.fps),
                        '-f',
                        'h264',
                        '-i',
                        'pipe:0',
                        '-an',
                        '-c:v',
                        'copy',
                        '-movflags',
                        '+faststart',
                        file('battle.mp4'),
                    ],
                    { input: Buffer.from(movie, 'base64'), windowsHide: true }
                );
                fs.mkdirSync(file('frames'), { recursive: true });
                cuts.forEach((png, n) =>
                    fs.writeFileSync(file('frames/' + n + '.png'), Buffer.from(png, 'base64'))
                );
                verify(name, marks, type);
                const chosen = path.join(__dirname, 'clash/D1.json');
                if (fs.existsSync(chosen)) {
                    const expected = JSON.parse(fs.readFileSync(chosen, 'utf8')).marks;
                    const delta = [];
                    for (const [n, m] of marks.entries()) {
                        const old = expected[n];
                        assert.deepEqual(
                            [m.life, m.turn, m.busy, m.discarding, m.actors],
                            [old.life, old.turn, old.busy, old.discarding, old.actors]
                        );
                        for (const [j, actual] of m.badges.entries()) {
                            const draft = old.badges[j];
                            assert.equal(actual.value, draft.value);
                            assert.deepEqual(actual.amount, draft.layers[0]);
                            if (
                                actual.alpha !== draft.alpha ||
                                (draft.alpha > 0 && actual.angle !== (draft.blades?.[0] ?? null))
                            )
                                delta.push({
                                    n,
                                    j,
                                    angle: [actual.angle, draft.blades?.[0]],
                                    opacity: [actual.alpha, draft.alpha],
                                });
                        }
                    }
                    console.log('Comparison', delta.length, delta.slice(0, 5));
                    report.delta = delta;
                }
            } else {
                const marks = await page.evaluate(() => {
                    const rows = [];
                    cc.game.pause();
                    try {
                        for (let n = 0; n < 220; n++) {
                            intentRun.advance(n);
                            cc.director.tick(1 / 60);
                            rows.push(intentRun.sample());
                        }
                    } finally {
                        cc.game.resume();
                    }
                    return rows;
                });
                verify(name + '-' + (i + 1), marks, type);
                await ready();
            }
        }
    } finally {
        await page.close();
    }
}
async function main() {
    // A correct animation can still be playing an obsolete cut of the artwork.
    execFileSync(process.execPath, ['tools/author-battle-hud.cjs', '--check-swords'], {
        windowsHide: true,
        stdio: 'inherit',
    });
    fs.mkdirSync(file(''), { recursive: true });
    const srv = servePreview({
        directory: path.resolve(process.env.THE_END_QA_WEB_DIR || 'build/web-desktop'),
        port: 0,
        label: 'D1 正式版核对',
    });
    await once(srv, 'listening');
    const origin = 'http://127.0.0.1:' + srv.address().port;
    const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const pair = study.enemy + '&partner=' + study.partner;
        await run(browser, origin, 'pair', pair, ['attack']);
        await run(browser, origin, 'boss', 'b07', ['attack', 'multi', 'heavy']);
        await run(browser, origin, 'guard', 's01', ['blocked']);
        await run(browser, origin, 'phone', pair, ['attack', 'attack'], true);
        await run(browser, origin, 'reduce', pair, ['reduced']);
        assert.deepEqual(report.errors, []);
    } finally {
        fs.writeFileSync(file('checks.json'), JSON.stringify(report, null, 2));
        await browser.close();
        srv.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
