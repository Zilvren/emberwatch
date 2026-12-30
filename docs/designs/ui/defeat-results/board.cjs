if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict'),
    { chromium } = require('playwright'),
    { execFileSync } = require('node:child_process');
const cfg = require('./study.json'),
    root = __dirname,
    file = (n) => path.join(root, n);
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-v', 'error', '-y', '-nostdin', '-filter_complex_threads', '3', ...args],
        { cwd: root, windowsHide: true }
    );
const ids = Object.keys(cfg.options).filter((k) => k !== 'base');
function verify() {
    const base = require('./base.json'),
        sample = require('./A.json'),
        ok = [];
    for (const id of ids) {
        const r = require(file(id + '.json'));
        assert.equal(r.start, base.start);
        assert.equal(r.end, base.end);
        assert.deepEqual(r.events, sample.events);
        assert.equal(r.marks.length, cfg.frames);
        assert.deepEqual(r.errors, []);
        const result = r.marks[cfg.hover - 15],
            end = r.marks.at(-1);
        assert.equal(result.phase, 'failure');
        assert(result.continuous && result.landing?.visible);
        assert.equal(end.phase, 'shelter');
        ok.push({ id, first: result.first, impact: result.impact, returned: end.returned });
    }
    const { impact, first } = ok[0];
    const moments = [
        ['致命一击', impact],
        ['退场', first + 22],
        ['结算', cfg.hover - 18],
        ['返营', cfg.leave + 58],
    ];
    fs.writeFileSync(
        file('timing.json'),
        JSON.stringify(
            {
                fps: cfg.fps,
                frames: cfg.frames,
                events: sample.events,
                moments,
                ok,
                start: sample.start,
                end: sample.end,
            },
            null,
            2
        )
    );
    console.log(ok);
}
async function main() {
    verify();
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await b.newPage({ viewport: { width: 1932, height: 54 } });
        await p.setContent(
            `<style>*{margin:0;box-sizing:border-box}body{background:#0b1421;color:#f1e4ca;font:600 26px SimSun;height:54px;display:flex}div{display:flex;flex:1;gap:18px;align-items:center;justify-content:center;border-bottom:1px solid #927956}b{font:600 29px Cambria;color:#edc686}</style>` +
                ids.map((k) => '<div><b>' + k + '</b>' + cfg.options[k].name + '</div>').join('')
        );
        await p.screenshot({ path: file('labels.png') });
    } finally {
        await b.close();
    }
    const filter =
        ids
            .map(
                (id, i) =>
                    '[' + i + ':v]scale=640:400:flags=lanczos,pad=644:400:2:0:0x0b1421[v' + i + '];'
            )
            .join('') +
        '[v0][v1][v2]hstack=inputs=3[group];[3:v][group]vstack=shortest=1,format=yuv420p[out]';
    ff(
        ...ids.flatMap((id) => ['-i', id + '.mp4']),
        '-loop',
        '1',
        '-framerate',
        String(cfg.fps),
        '-i',
        'labels.png',
        '-filter_complex',
        filter,
        '-map',
        '[out]',
        '-frames:v',
        String(cfg.frames),
        '-an',
        '-pix_fmt',
        'yuv420p',
        '-c:v',
        'libx264',
        '-threads',
        '5',
        '-crf',
        '15',
        '-movflags',
        '+faststart',
        'comparison.mp4'
    );
    function still(id, n, suffix) {
        ff(
            '-i',
            id + '.mp4',
            '-vf',
            'select=eq(n\\,' + n + ')',
            '-frames:v',
            '1',
            '-q:v',
            '2',
            suffix + '.jpg'
        );
    }
    still('comparison', cfg.hover - 18, 'board');
    ff(
        '-i',
        'comparison.mp4',
        '-vf',
        'fps=18,scale=1260:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=170:reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
        '-loop',
        '0',
        'comparison.gif'
    );
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
