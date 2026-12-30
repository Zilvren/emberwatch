const { chromium } = require('playwright');
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { base } = require('./fixture.cjs');
require(path.join(base, 'tools/stage-art-review.cjs')).runReview(__filename);
const file = (n) => path.join(__dirname, n);
const origin = fs.readFileSync(file('origin.txt'), 'utf8').trim();
const v = process.argv[2] || 'B';
const viewport = { width: 1440, height: 900 };
(async () => {
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const p = await b.newPage({
            viewport,
            recordVideo: { dir: file('recordings'), size: viewport },
        });
        const errors = [];
        p.on('pageerror', (e) => errors.push(e.stack));
        const wait = (ms) => p.waitForTimeout(ms),
            move = (x, y, steps = 8) => p.mouse.move(x, y, { steps });
        const click = async (x, y, pause) => {
            await move(x, y);
            await wait(170);
            await p.mouse.click(x, y);
            await wait(pause);
        };
        const start = Date.now();
        await p.goto(origin + '/battle.html?task=wager&hold&qa=1&save=on&v=' + v);
        await p.waitForFunction(() => window.suitStudy?.ready);
        await wait(300);
        const from = (Date.now() - start) / 1000;
        await wait(560);
        await click(79, 185, 680);
        await click(493, 407, 800);
        await click(945, 407, 690);
        await click(800, 610, 850);
        await p.waitForFunction(() => __survivalGame.battle.suit.ticket);
        await move(331, 756, 15);
        await wait(340);
        await p.mouse.down();
        await move(422, 554, 10);
        await move(1020, 394, 16);
        await wait(210);
        await p.mouse.up();
        await move(1325, 80, 3);
        await p.waitForFunction(() => suitStudy.view()?.model.advance, null, { timeout: 4500 });
        await wait(1020);
        await click(870, 470, 520);
        await wait(750);
        const end = await p.evaluate(() => {
            const b = __survivalGame.battle,
                s = b.suit;
            return {
                face: s.face,
                lit: s.lit,
                stake: s.ticket,
                stamina: b.stamina,
                pot: s.pot,
                choice: !!s.choice,
            };
        });
        console.log(JSON.stringify({ from, end, errors }));
        assert.equal(end.face, '♥');
        assert.equal(end.pot, 0);
        assert(!end.choice);
        assert.deepEqual(end.stake.colors, ['♠', '♥']);
        assert.deepEqual(errors, []);
        const video = p.video();
        await p.close();
        await video.saveAs(file('demo-source.webm'));
        fs.writeFileSync(file('demo.json'), JSON.stringify({ v, from, end, errors }, null, 2));
    } finally {
        await b.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
