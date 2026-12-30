// Capture the native overview, real scroll offset, enlarged print and return to the same copy.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { record } = require('../enemy-turn-intent/record.cjs'),
    cfg = require('./study.json'),
    serve = require('./serve.cjs');
const { chromium } = require('playwright'),
    fs = require('node:fs'),
    assert = require('node:assert/strict'),
    { execFileSync } = require('node:child_process');
(async () => {
    const { server, url } = await serve(),
        b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    p.on('pageerror', (e) => {
        if (!errors.length) console.error(e.stack);
        errors.push(e.message);
    });
    try {
        await p.goto(url + 'play.html?mode=B&full=1&capture=1');
        await p.waitForFunction(() => window.defeatRun || window.intentError, null, {
            timeout: 45000,
        });
        await p.waitForTimeout(420);
        await p.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            const hit = (id) => {
                const a = d.defeatTransition
                    .getComponentsInChildren('ButtonAction')
                    .find((a) => a.node.activeInHierarchy && a.actionId === id);
                if (!a) throw Error(id);
                a.activate();
            };
            const scroll = () =>
                d.defeatTransition
                    .getChildByPath('DefeatResult/Detail/CardScroll')
                    ?.getComponent('cc.ScrollView');
            window.nativeShow = {
                events: defeatRun.events,
                advance(i) {
                    if (i === 14) defeatRun.fire();
                    if (i === 216) hit('defeat-lost');
                    if (i === 275) scroll().scrollToBottom(1.42, false);
                    if (i === 400) hit('defeat-inspect-29');
                    if (i === 482 || i === 534) hit('defeat-back');
                    if (i === 590) hit('defeat-camp');
                },
                sample() {
                    return { ...defeatRun.sample(), offset: scroll()?.getScrollOffset().y };
                },
            };
        });
        const { movie, marks, end } = await p.evaluate(record, {
            ...cfg,
            frames: 670,
            driver: 'nativeShow',
        });
        assert.deepEqual(errors, []);
        assert.equal(end.phase, 'shelter');
        assert.ok(marks[397].offset > 1000 && Math.abs(marks[397].offset - marks[504].offset) < 2);
        fs.mkdirSync(__dirname + '/native', { recursive: true });
        execFileSync(
            process.env.FFMPEG_PATH || 'ffmpeg',
            [
                '-v',
                'error',
                '-nostdin',
                '-y',
                '-r',
                '60',
                '-f',
                'h264',
                '-i',
                'pipe:0',
                '-an',
                '-c:v',
                'copy',
                '-movflags',
                '+faststart',
                'stack-and-inspect.mp4',
            ],
            { cwd: __dirname + '/native', input: Buffer.from(movie, 'base64'), windowsHide: true }
        );
        console.log('Native defeat, 670 frames, final offset', marks[504].offset);
    } finally {
        await b.close();
        server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
