if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { record } = require('../enemy-turn-intent/record.cjs'),
    study = require('./study.json'),
    serve = require('./serve.cjs');
const { chromium } = require('playwright'),
    fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { createHash } = require('node:crypto'),
    { execFileSync } = require('node:child_process');
const file = (k) => path.join(__dirname, k),
    hash = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
async function take(browser, url, id) {
    const p = await browser.newPage({
            viewport: { width: study.width, height: study.height },
            reducedMotion: 'no-preference',
        }),
        errors = [];
    p.on('pageerror', (e) => {
        errors.push(e.message);
        console.error(e.message);
    });
    try {
        await p.goto(url + 'play.html?mode=' + id);
        await p.waitForFunction(() => window.turnBannerReview || window.intentError, null, {
            timeout: 45000,
        });
        await p.waitForTimeout(260);
        const { marks, movie, events, start, end, times } = await p.evaluate(record, study);
        assert.deepEqual(errors, []);
        assert.equal(times.length, study.frames);
        assert(times.every((t, i) => t === Math.round((i * 1e6) / study.fps)));
        const data = { id, events, marks, start: hash(start), end: hash(end) };
        fs.writeFileSync(file(id + '.json'), JSON.stringify(data));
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
                file(id + '.mp4'),
            ],
            { input: Buffer.from(movie, 'base64'), windowsHide: true }
        );
        console.log(
            id,
            JSON.stringify(events),
            marks.at(-1).life,
            marks.findLast((f) => f.draws > 0)?.frame
        );
    } finally {
        await p.close();
    }
}
async function main() {
    const { server, url } = await serve();
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const key of process.argv.length > 2
            ? process.argv.slice(2)
            : Object.keys(study.options))
            await take(b, url, key);
    } finally {
        await b.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
