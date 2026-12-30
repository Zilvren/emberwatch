// A targeted interaction check of the isolated Web Desktop build.
const { chromium } = require('playwright');
const path = require('node:path'),
    fs = require('node:fs'),
    assert = require('node:assert/strict');
const { base } = require('./fixture.cjs');
require(path.join(base, 'tools/stage-art-review.cjs')).runReview(__filename);
const f = (n) => path.join(__dirname, n),
    origin = fs.readFileSync(f('origin.txt'), 'utf8').trim();
const test = process.argv[2] || 'main',
    desktop = { width: 1440, height: 900 };
const shots = [],
    errors = [],
    results = [];
const pause = (p, ms = 370) => p.waitForTimeout(ms);
async function state(p) {
    return p.evaluate(() => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector'),
            b = d.game.battle,
            s = b.suit;
        const trial = suitStudy.view();
        const rect = (n) => {
            const r = n.getComponent('cc.UITransform').getBoundingBoxToWorld();
            const frame = document.querySelector('#GameCanvas').getBoundingClientRect();
            const k = Math.min(frame.width / 1440, frame.height / 900);
            return [
                frame.x + frame.width / 2 + (r.x + r.width / 2 - 720) * k,
                frame.y + frame.height / 2 - (r.y + r.height / 2 - 450) * k,
            ].map(Math.round);
        };
        return {
            layout: suitStudy.layout,
            mode: trial?.model.mode,
            lit: s.lit,
            face: s.face,
            stamina: b.stamina,
            played: s.turn.played,
            rounds: s.rounds,
            options: s.choice?.options.map((o) => o.id),
            pot: s.pot,
            ticket: s.ticket,
            suits: trial?.model.suits,
            preview: trial?.model.preview(),
            pending: trial ? [...trial.model.pending] : undefined,
            action: trial?.submit?.interactable,
            spots: trial?.controls.map((c) => rect(c.hit)),
            place: trial?.submit ? rect(trial.submit.node) : undefined,
            cancel: trial?.root?.getChildByName('Cancel')
                ? rect(trial.root.getChildByName('Cancel'))
                : undefined,
            balance: rect(d.renderer.combatMeter(-1).wagerHit),
            hand: b.hand.map((c) => c.kind),
        };
    });
}
async function ready(p) {
    await p.waitForFunction(
        () =>
            suitStudy.error ||
            (suitStudy.ready &&
                !__emberUI.snapshot().busy &&
                !__emberUI.snapshot().handMotion?.dealing),
        null,
        { timeout: 30000 }
    );
    const err = await p.evaluate(() => suitStudy.error);
    assert(!err, err);
}
async function opt(p, key) {
    const s = await state(p),
        point = typeof key === 'number' ? s.spots[key] : s[key];
    const click =
        p.viewportSize().width === 844
            ? (x, y) => p.touchscreen.tap(x, y)
            : (x, y) => p.mouse.click(x, y);
    await click(...point);
    await p.mouse.move(18, 50);
    await pause(p, 245);
}
async function screenshot(p, name) {
    await pause(p);
    const s = await state(p);
    shots.push({ name, state: s });
    await p.screenshot({ path: f(name + '.png') });
    console.log(name, JSON.stringify([s.suits, s.pending, s.pot, s.ticket?.colors]));
}
async function scenario(browser, task, options = {}) {
    const p = await browser.newPage({ viewport: desktop, ...options });
    p.on('pageerror', (e) => errors.push(e.stack));
    p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 430));
    });
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    await p.goto(origin + '/battle.html?save=on&qa=1&v=B&task=' + task);
    await ready(p);
    await pause(p);
    const snapshot = await state(p);
    results.push({ task, initial: snapshot });
    console.log(task, JSON.stringify([snapshot.suits, snapshot.spots, snapshot.place]));
    return p;
}
async function compare(p, name) {
    for (const v of ['O', 'A', 'B', 'C']) {
        await p.keyboard.press(v);
        await screenshot(p, v + '-' + name);
    }
    await p.keyboard.press('B');
    await pause(p);
}
async function main(b) {
    const p = await scenario(b, 'wager');
    const initial = await state(p);
    assert.equal(initial.suits.length, 4);
    assert.equal(initial.action, false);
    const { pot, stamina, played } = initial;
    await compare(p, 'open');
    await opt(p, 'place');
    assert.equal((await state(p)).pot, pot);
    await opt(p, 3);
    assert.equal((await state(p)).preview[0].gross, 24);
    await screenshot(p, 'B-single');
    await opt(p, 0);
    await opt(p, 2);
    assert.deepEqual((await state(p)).pending, ['♥', '♠']);
    assert.equal((await state(p)).preview[0].gross, 12);
    for (const v of ['A', 'B', 'C']) {
        await p.keyboard.press(v);
        await screenshot(p, v + '-double');
    }
    await p.keyboard.press('B');
    await pause(p);
    await opt(p, 3);
    assert.deepEqual((await state(p)).pending, ['♠']);
    await opt(p, 0);
    assert.equal((await state(p)).action, false);
    await opt(p, 2);
    await opt(p, 'cancel');
    const cancelled = await state(p);
    assert.equal(cancelled.pot, pot);
    assert(!cancelled.ticket && !cancelled.options);
    await opt(p, 'balance');
    await p.keyboard.press('1');
    await p.keyboard.press('2');
    await p.keyboard.press('Escape');
    assert(!(await state(p)).ticket);
    await opt(p, 'balance');
    assert.equal((await state(p)).pending.length, 0);
    await opt(p, 3);
    await opt(p, 0);
    const pending = await state(p);
    assert.equal(pending.pot, pot);
    assert.equal(pending.ticket, undefined);
    await opt(p, 'place');
    await ready(p);
    const after = await state(p);
    assert.equal(after.pot, 0);
    assert.deepEqual(after.ticket.colors, ['♠', '♥']);
    assert.equal(after.stamina, stamina);
    assert.equal(after.played, played);
    assert.equal(after.ticket.entries.length, 1);
    assert.equal(after.ticket.entries[0].amount, pot);
    await screenshot(p, 'B-placed');
    await p.evaluate(() => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        d.playCard(d.game.battle.hand.find((c) => c.kind === 'suit_59').id);
    });
    await p.waitForFunction(() => __survivalGame.battle.suit.pot > 0);
    await ready(p);
    await pause(p, 550);
    await opt(p, 'balance');
    const followed = await state(p);
    assert.deepEqual(followed.ticket.colors, after.ticket.colors);
    assert.equal(followed.pot, 0);
    assert.equal(followed.ticket.entries.length, 2);
    assert(!followed.options);
    results.push({ cancelled, pending, after, followed });
    await p.close();
}
async function moves(b) {
    for (const [task, count] of [
        ['advance', 3],
        ['pair', 2],
        ['round', 4],
        ['last', 0],
    ]) {
        const p = await scenario(b, task),
            s = await state(p);
        if (count === 0) {
            assert(!s.options);
            assert.equal(s.lit.length, 4);
        } else {
            assert.equal(s.suits.length, count);
            assert.deepEqual(s.suits, s.options);
            assert(!s.place && !s.cancel);
            if (task === 'advance') await compare(p, 'advance');
            else await screenshot(p, 'B-' + task);
            await p.keyboard.press('Escape');
            assert.equal((await state(p)).suits.length, count);
            await opt(p, count - 1);
            await ready(p);
            const next = await state(p);
            assert.equal(next.face, s.suits.at(-1));
            assert.deepEqual(next.ticket, s.ticket);
            assert.equal(next.pot, s.pot);
            assert.equal(next.lit.length, task === 'round' ? 1 : s.lit.length + 1);
            assert.equal(next.rounds, s.rounds + Number(task === 'round'));
            assert(!next.mode);
            if (task === 'advance') await screenshot(p, 'B-advanced');
            results.push({ task, next });
        }
        await p.close();
    }
}
async function specials(b) {
    for (const task of ['card', 'high', 'narrow', 'whole']) {
        const p = await scenario(b, task),
            s = await state(p);
        assert.equal(s.suits.length, task === 'narrow' ? 2 : 4);
        await opt(p, 0);
        await opt(p, s.suits.length - 1);
        const selected = await state(p);
        assert.equal(selected.pending.length, task === 'whole' ? 2 : 1);
        assert.equal(
            selected.preview[0].gross,
            { card: 48, high: 36, narrow: 48, whole: 18 }[task]
        );
        await screenshot(p, 'B-' + task);
        if (task === 'card') {
            await p.keyboard.press('Escape');
            const next = await state(p);
            assert.equal(next.stamina, s.stamina);
            assert.deepEqual(next.hand, s.hand);
            assert(!next.ticket);
            assert.equal(next.pot, s.pot);
        } else {
            if (task !== 'whole') assert(!s.cancel);
            if (task === 'whole') await opt(p, 0);
            await p.keyboard.press('Enter');
            await ready(p);
            const next = await state(p);
            assert.equal(next.pot, 0);
            assert.deepEqual(next.ticket.colors, ['♥']);
            if (task === 'narrow')
                assert.deepEqual(
                    next.ticket.entries.map((e) => e.amount),
                    [3, 6]
                );
            results.push({ task, next });
        }
        await p.close();
    }
}
async function touch(b) {
    const p = await scenario(b, 'wager', {
        viewport: { width: 844, height: 390 },
        hasTouch: true,
        isMobile: true,
        reducedMotion: 'reduce',
    });
    await opt(p, 0);
    await opt(p, 1);
    await screenshot(p, 'B-touch');
    assert.deepEqual((await state(p)).pending, ['♠', '♦']);
    await opt(p, 'place');
    assert.deepEqual((await state(p)).ticket.colors, ['♠', '♦']);
    await p.close();
    const q = await scenario(b, 'pair', {
        viewport: { width: 844, height: 390 },
        hasTouch: true,
        isMobile: true,
    });
    await screenshot(q, 'B-touch-pair');
    await opt(q, 1);
    assert.equal((await state(q)).face, '♥');
    await q.close();
}
(async () => {
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    let ok = false;
    try {
        await { main, moves, specials, touch }[test](b);
        assert.deepEqual(errors, []);
        ok = true;
    } finally {
        fs.writeFileSync(
            f('result-' + test + '.json'),
            JSON.stringify({ ok, results, shots, errors }, null, 2)
        );
        console.log('CHECK', test, ok, errors.slice(0, 3));
        await b.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
