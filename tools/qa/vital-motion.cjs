// Isolated export. Only the dealing fixture is synthetic. All hits and card previews come from the game.
const { chromium, devices } = require('playwright');
const path = require('node:path'),
    fs = require('node:fs'),
    assert = require('node:assert/strict');
const { once } = require('node:events');
const { servePreview } = require('../serve-preview.cjs');
const root = path.resolve(__dirname, '../..'),
    out = path.resolve(root, process.env.VITAL_EVIDENCE_DIR || 'output/playwright/vital-motion');
const report = { aim: {}, cases: {}, errors: [] };
const plans = {
    aim: ['s04', 's05'],
    solo: ['s02'],
    rapid: ['s04', 's05'],
    finish: ['s07'],
    down: ['s04', 's05'],
    two: ['s04', 's05'],
    receive: ['s07'],
    reduced: ['s04', 's05'],
    group: ['s04', 's05'],
};
async function test(browser, url, name, phone = false) {
    const key = name + (phone ? '-phone' : '');
    const page = await browser.newPage({
        viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 900 },
        isMobile: phone,
        hasTouch: phone,
        deviceScaleFactor: 2,
        reducedMotion: name === 'reduced' ? 'reduce' : 'no-preference',
        userAgent: phone ? devices['Pixel 5'].userAgent : undefined,
    });
    const tap = phone && (await page.context().newCDPSession(page));
    const shot = (label) =>
        page.screenshot({ path: path.join(out, key + '-' + label + '.png'), scale: 'css' });
    page.setDefaultTimeout(45000);
    page.on('pageerror', (e) => report.errors.push(key + ': ' + e.message));
    page.on('response', (r) => {
        if (r.status() >= 400) report.errors.push(r.status() + ' ' + r.url());
    });
    async function ready() {
        await page.waitForFunction(() => {
            const s = window.__emberUI?.snapshot();
            return s?.ready && s.phase === 'battle' && !s.busy && !s.handMotion?.dealing;
        });
        await page.waitForTimeout(360);
    }
    const point = async (xy) => {
        const box = await page.locator('#GameCanvas').boundingBox(),
            k = Math.min(box.width / 1440, box.height / 900);
        return [
            box.x + box.width / 2 + (xy[0] - 720) * k,
            box.y + box.height / 2 + (xy[1] - 450) * k,
        ];
    };
    const read = () =>
        page.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            return __survivalGame.battle.hand
                .filter((c) => c.kind === 'suit_b1')
                .map((c) => {
                    const a = d.hand.getCard(c.id);
                    return [
                        c.id,
                        a.effectLabel.string,
                        a.descriptionLabel.string,
                        a.detailsLabel?.string,
                        d.hand.aimedCard === c.id ? d.hand.aimedSlot : null,
                        __survivalGame.suitPreview(c, d.hand.aimedCard === c.id ? d.hand.aimedSlot : null).damage,
                    ];
                });
        });
    const state = () => page.evaluate(() => JSON.stringify(__survivalGame.exportState()));
    try {
        const [enemy, partner] = plans[name];
        await page.goto(
            url +
                '?seed=17&save=off&preview=encounter&enemy=' +
                enemy +
                (partner ? '&partner=' + partner : '')
        );
        await ready();
        await page.evaluate((mode) => {
            const game = window.__survivalGame,
                d = cc.director.getScene().getComponentInChildren('GameDirector'),
                b = game.battle;
            const check = (r) => {
                if (!r.ok) throw Error(r.message);
            };
            let id = 0;
            const deal = (kind, at = b.hand.length) => {
                const card = { kind: 'suit_' + kind, id: 'qa-card-' + ++id, temporary: true };
                b.hand.splice(at, 0, card);
                return card.id;
            };
            const use = (code, slot = 0) => check(game.play(deal(code), slot));
            switch (mode) {
                case 'solo':
                case 'aim':
                    use('62');
                    break;
                case 'two':
                case 'rapid':
                case 'reduced':
                    check(game.endTurn());
                    use('b1');
                    use('b1');
                    check(game.endTurn());
                    deal('06', 2);
                    // Both motion modes exercise a shield break. This encounter
                    // no longer grants armor automatically on the setup turn.
                    if (mode === 'two' || mode === 'reduced') b.armor = 2;
                    break;
                case 'receive':
                    check(game.endTurn());
                    use('b2');
                    break;
                case 'group':
                    deal('02', 2);
                    break;
                case 'down':
                case 'finish': {
                    // Set up a surviving first hit and a lethal second hit in a disposable test battle.
                    b.hp = 10;
                    deal('06', 2);
                    break;
                }
            }
            d.refresh(true);
        }, name);
        await ready();
        if (name === 'aim' || name === 'solo') {
            const snap = await state(),
                log = [];
            const title = async (id) =>
                page.evaluate((cardId) => {
                    const d = cc.director.getScene().getComponentInChildren('GameDirector');
                    const p = d.hand.getCard(cardId).titleLabel.node.worldPosition;
                    return [p.x, 900 - p.y - 17];
                }, id);
            async function record(stage, aim) {
                await page.waitForTimeout(170);
                const rows = await read(),
                    values = rows.map((x) => Number(x[1].match(/\d+/)?.[0]));
                const preview = rows.map(row => row[5]);
                log.push({ stage, values, preview });
                console.log(key, stage, values);
                if (!phone || stage === 'easy') await shot(stage);
                // A magician's printed attack stays fixed. Only the aimed card's
                // combat preview includes the targeted enemy's vulnerability.
                assert.deepEqual(values, rows.map(() => 6));
                assert.deepEqual(preview, rows.map((r, i) => (aim && i === 0 ? 9 : 6)));
                const plain = stage === 'plain' || stage === 'click-switch';
                assert.equal(rows[0][4], aim ? 0 : plain ? 1 : null);
                if (aim || stage === 'plain') {
                    const showing = await page.evaluate(() =>
                        cc.director.getScene().getComponentInChildren('GameDirector').scene.screens.battle
                            .getComponentsInChildren('EnemyIntent').some(intent => intent.hint.activeInHierarchy)
                    );
                    assert.equal(showing, false, 'ability hint should not cover the targeting path');
                }
                assert.equal(await state(), snap);
            }
            await record('rest', false);
            const rows = await read(),
                id = rows[0][0];
            assert(rows.length >= 2);
            const places = await page.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                return d.renderer.opponents.map((a, i) => {
                    const pos = d.renderer.enemyTargetBox(i).center;
                    return [pos.x, 900 - pos.y];
                });
            });
            if (!phone) {
                await page.mouse.move(...(await point(await title(id))));
                await page.waitForTimeout(450);
            }
            const [x, y] = await point(await title(id));
            if (phone)
                await tap.send('Input.dispatchTouchEvent', {
                    type: 'touchStart',
                    touchPoints: [{ x, y }],
                });
            else {
                await page.mouse.move(x, y);
                await page.mouse.down();
            }
            const move = async (p) => {
                const [x, y] = await point(p);
                if (phone)
                    await tap.send('Input.dispatchTouchEvent', {
                        type: 'touchMove',
                        touchPoints: [{ x, y }],
                    });
                else await page.mouse.move(x, y, { steps: 6 });
            };
            await move([700, 486]);
            await record('air', false);
            await move(places[0]);
            await record('easy', true);
            if (places[1]) {
                await move(places[1]);
                await record('plain', false);
            }
            await move(places[0]);
            await record('return', true);
            await move([630, 555]);
            await record('away', false);
            await move([625, 852]);
            if (phone)
                await tap.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            else await page.mouse.up();
            await ready();
            await record('cancel', false);
            if (!phone && name === 'aim') {
                await move(places[0]);
                await record('hover-only', false);
                await move(await title(id));
                await page.waitForTimeout(450);
                await page.mouse.click(...await point(await title(id)));
                await page.waitForFunction(expected=>__emberUI.snapshot().selectedCard===expected,id);
                await move(places[0]);
                await record('click-aim', true);
                await move(places[1]);
                await record('click-switch', false);
                await move(places[0]);
                await page.mouse.click(...await point(places[0]));
                await page.mouse.move(5,5);
                const initialHp = JSON.parse(snap).battle.hp;
                await page.waitForFunction(hp => __survivalGame.battle.hp === hp, initialHp - 9);
                await ready();
                const rest=await read();
                assert.equal(rest.length,rows.length-1);
                assert(rest.every(r=>r[1].includes('6')));
                log.push({stage:'hit',lost:initialHp-JSON.parse(await state()).battle.hp});
                await shot('committed');
            }
            report.aim[key] = log;
        } else {
            const frames = await page.evaluate((mode) => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                    g = __survivalGame;
                const b = g.battle,
                    history = [],
                    effects = [],
                    spawned = [],
                    base = d.effect.bind(d);
                d.effectsRoot.on(cc.Node.EventType.CHILD_ADDED, node => spawned.push(node.name));
                let n = 0;
                d.effect = (kind, actor, text, hit) => {
                    effects.push([n, text, hit?.slot]);
                    base(kind, actor, text, hit);
                };
                const id = (kind) => g.battle.hand.find((c) => c.kind === kind)?.id;
                const row = (slot) => {
                    const m = d.renderer.combatMeter(slot);
                    if (!m) return null;
                    return {
                        hp: m.state.hp,
                        shown: Number(m.current.string),
                        bar: m.progress.paintedFill.fillRange,
                        guard: m.state.defense.amount,
                        text: m.state.effects.map((e) => e.icon),
                        x: m.root.position.x,
                        y: m.root.position.y,
                        edge: m.motion.edge,
                        shard: Number.isFinite(m.motion.broken),
                        live: m.root.activeInHierarchy,
                        hold: m.awaitingContact,
                    };
                };
                const startTarget = g.battle.hp;
                const strike = b.hand.find(card => card.kind === 'suit_06');
                const expected = strike && g.suitPreview(strike, 0);
                const hits = expected && [expected.damage - (b.armor ?? 0), expected.nextDamage];
                cc.game.pause();
                try {
                    const sample = () =>
                        history.push({
                            n,
                            phase: g.phase,
                            turn: b.turn,
                            busy: d.ui.busy,
                            health: g.health,
                            hp: b.hp,
                            ally: b.companions?.[0].hp,
                            rows: [row(0), row(1), row(-1)],
                            floats: d.effectsRoot.children
                                .filter((node) => node.name === 'FloatingText' && node.activeInHierarchy)
                                .map((node) => {
                                    const label = node.getComponentInChildren('cc.Label');
                                    const scale = label.node.worldScale.y;
                                    const pos = label.node.worldPosition;
                                    return {
                                        text: label.string, x: pos.x, y: pos.y,
                                        height: label.lineHeight * scale,
                                        width: label.node.getComponent('cc.UITransform').width * scale,
                                        font: label.fontSize * scale,
                                        alpha: label.node.getComponent('cc.UIOpacity')?.opacity,
                                    };
                                }),
                        });
                    sample();
                    for (n = 1; n <= 180; n++) {
                        if (n === 4) {
                            if (mode === 'receive') d.enemyTurn();
                            else d.playCard(id(mode === 'group' ? 'suit_02' : 'suit_06'), 0);
                        }
                        if (n === 7 && mode === 'rapid') d.playCard(id('suit_b1'), 0);
                        cc.director.tick(1 / 60);
                        sample();
                    }
                    return { startTarget, hits, history, effects, spawned, reduced: d.ui.reduced };
                } finally {
                    cc.game.resume();
                }
            }, name);
            const h = frames.history,
                end = h.at(-1);
            console.log(key, frames.effects, end.phase, end.busy, end.hp, end.rows[0].hp);
            fs.writeFileSync(path.join(out, key + '-frames.json'), JSON.stringify(frames));
            assert(!end.busy, 'input remained locked');
            assert(!end.rows.some((m) => m?.hold), 'pending impacts remained');
            assert(!frames.spawned.includes('PressureImpact'), 'retired impact rings must not spawn');
            assert(!h.some((f) => f.floats.some(({text}) => text.includes('破甲'))));
            if (name === 'two') {
                const [first, second] = frames.hits;
                const afterFirst = frames.startTarget - first, afterBoth = afterFirst - second;
                assert.equal(h[0].rows[0].guard, 2);
                assert(first > 0 && second > 0 && afterBoth > 0);
                assert.equal(h[4].hp, afterBoth);
                assert.equal(h[4].rows[0].shown, frames.startTarget);
                assert(
                    h.some(
                        (f) =>
                            f.rows[0].shown === afterFirst &&
                            f.rows[0].shard &&
                            f.rows[0].text.includes('vulnerable')
                    )
                );
                assert(h.some((f) => f.rows[0].shown === afterBoth && f.rows[0].edge > 0));
                assert.equal(end.rows[0].shown, afterBoth);
                assert.equal(end.rows[0].edge, 0);
                assert(Math.abs(end.rows[0].x - h[0].rows[0].x) < 0.001);
                assert.deepEqual(
                    frames.effects.map((e) => e[1]),
                    frames.hits.map(hit => '−' + hit)
                );
                // Check the actual text boxes in screen space, including the horizontal stagger.
                const pairs = h.filter((f) => f.floats.length === 2);
                assert(pairs.length > 1, 'expected overlapping lifetimes for the two strikes');
                for (const { n, floats: [a, b] } of pairs) {
                    assert.deepEqual([a.text, b.text], frames.hits.map(hit => '−' + hit));
                    const dy = a.y - b.y, dx = b.x - a.x;
                    assert(dx > 0 && dy > 0, `frame ${n} · wrong hit order`);
                    assert(dy >= (a.height + b.height) / 2 || dx >= (a.width + b.width) / 2,
                        `frame ${n} · damage lines collide (${dx}, ${dy})`);
                }
                assert.deepEqual(end.floats, []);
            }
            if (name === 'down') {
                assert.equal(end.hp, 0);
                assert(!end.rows[0].live);
                assert(end.rows[1].live);
                assert.equal(end.phase, 'battle');
            }
            if (name === 'finish') {
                assert.equal(end.phase, 'rewards');
                assert(frames.effects.some((e) => e[1] === '−4'));
            }
            if (name === 'group') {
                assert(end.hp < 29 && end.ally < 30);
                assert.equal(end.rows[1].hp, end.ally);
            }
            if (name === 'rapid') {
                assert.equal(end.hp, 0);
                assert(!end.rows[0].live);
                assert(end.rows[1].live);
            }
            if (name === 'receive') {
                assert(h.some((f) => f.rows[2].guard === 2 && f.rows[2].hp === 59));
                assert.equal(end.health, 58);
                assert.equal(end.rows[2].hp, 58);
                assert.equal(end.turn, 3);
            }
            if (name === 'reduced') {
                assert(frames.reduced);
                assert.equal(h[0].rows[0].guard, 2);
                assert.equal(h[4].rows[0].guard, 0);
                assert.equal(h[4].hp, frames.startTarget - frames.hits[0] - frames.hits[1]);
                assert.equal(h[4].rows[0].shown, h[4].hp);
                assert(!h.some((f) => f.rows[0].edge || f.rows[0].shard));
            }
            report.cases[key] = {
                phase: end.phase,
                effects: frames.effects,
                busy: end.busy,
                health: end.health,
                hp: end.hp,
            };
        }
        assert.deepEqual(report.errors, []);
    } catch (error) {
        await shot('error');
        console.error(name, report.errors);
        throw error;
    } finally {
        await page.close();
    }
}
async function main() {
    fs.mkdirSync(out, { recursive: true });
    const server = servePreview({
        directory: path.resolve(root, 'build/web-desktop'),
        port: 0,
        label: '正式版受击与手牌指向',
    });
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        for (const key of process.argv.length > 2
            ? process.argv.slice(2)
            : [
                  'aim',
                  'two',
                  'solo',
                  'rapid',
                  'finish',
                  'receive',
                  'down',
                  'group',
                  'reduced',
                  'aim-phone',
              ]) {
            const [name, mode] = key.split('-');
            await test(b, url, name, mode === 'phone');
            fs.writeFileSync(
                path.join(out, process.argv.length > 2 ? 'partial.json' : 'report.json'),
                JSON.stringify(report, null, 2)
            );
        }
    } finally {
        await b.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
