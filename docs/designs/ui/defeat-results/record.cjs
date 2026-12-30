if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { record } = require('../enemy-turn-intent/record.cjs'),
    cfg = require('./study.json'),
    serve = require('./serve.cjs');
const { chromium } = require('playwright'),
    fs = require('node:fs'),
    assert = require('node:assert/strict'),
    { execFileSync } = require('node:child_process');
const signature = (s) =>
    require('node:crypto').createHash('sha256').update(JSON.stringify(s)).digest('hex');
const ff = (args, bytes) =>
    execFileSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-v', 'error', '-nostdin', '-y', ...args], {
        cwd: __dirname,
        input: bytes,
        windowsHide: true,
    });
(async () => {
    const { server, url } = await serve(),
        b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const mode of process.argv.length > 2
            ? process.argv.slice(2)
            : Object.keys(cfg.options)) {
            const p = await b.newPage({
                    viewport: { width: cfg.width, height: cfg.height },
                    reducedMotion: 'no-preference',
                }),
                errors = [];
            p.on('pageerror', (e) => {
                if (errors.length < 2) console.error(e.stack);
                errors.push(e.message);
            });
            p.on('console', (m) => {
                if (
                    ['error', 'warning'].includes(m.type()) &&
                    /focus fallback|error/i.test(m.text())
                )
                    console.log(m.text().slice(0, 220));
            });
            try {
                await p.goto(url + 'play.html?capture=1&mode=' + mode);
                await p.waitForFunction(() => window.defeatRun || window.intentError, null, {
                    timeout: 40000,
                });
                await p.waitForTimeout(460);
                const { movie, marks, events, start, end, times } = await p.evaluate(record, cfg);
                const first = marks.findIndex((m) => m.first >= 0);
                console.log(mode, first, events, marks.at(-1));
                assert.equal(times.length, cfg.frames);
                assert(times.every((t, i) => t === Math.round((i * 1e6) / cfg.fps)));
                ff(
                    [
                        '-r',
                        String(cfg.fps),
                        '-f',
                        'h264',
                        '-i',
                        'pipe:0',
                        '-an',
                        '-c:v',
                        'copy',
                        '-movflags',
                        '+faststart',
                        mode + '.mp4',
                    ],
                    Buffer.from(movie, 'base64')
                );
                const shots = [
                    ['result', cfg.hover - 18],
                    ['hover', cfg.leave - 10],
                    ['enter', first + 25],
                    ['camp', cfg.frames - 3],
                ];
                for (const [name, frame] of shots)
                    ff([
                        '-i',
                        mode + '.mp4',
                        '-vf',
                        'select=eq(n\\,' + frame + ')',
                        '-frames:v',
                        '1',
                        '-q:v',
                        '1',
                        mode + '-' + name + '.jpg',
                    ]);
                fs.writeFileSync(
                    __dirname + '/' + mode + '.json',
                    JSON.stringify(
                        { events, start: signature(start), end: signature(end), marks, errors },
                        null,
                        1
                    )
                );
                assert.deepEqual(errors, []);
                assert(first > cfg.trigger && first + 95 < cfg.hover);
                assert.equal(marks.at(-1).phase, 'shelter');
                assert(!marks.at(-1).busy && !marks.at(-1).active);
                assert.equal(end.day, start.day + 1);
                const stock = { ...start.storedSupplies };
                for (const c of start.cards)
                    if (c.zone === 'overflow') stock[c.kind] = (stock[c.kind] || 0) + 1;
                assert.deepEqual(end.storedSupplies, stock);
                if (mode !== 'base') {
                    assert(
                        marks
                            .slice(first, cfg.leave)
                            .every(
                                (m) =>
                                    m.continuous &&
                                    m.phase === 'failure' &&
                                    m.health === 0 &&
                                    m.busy
                            )
                    );
                    assert.equal(marks[cfg.leave - 1].landing.hot, true);
                }
            } catch (e) {
                console.error(mode, e);
                process.exitCode = 1;
            } finally {
                await p.close();
            }
        }
    } finally {
        await b.close();
        server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
