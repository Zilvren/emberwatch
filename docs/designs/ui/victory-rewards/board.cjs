if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict'),
    { chromium } = require('playwright'),
    { execFileSync } = require('node:child_process');
const { file, root, study: cfg } = require('./edition.cjs');
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-v', 'error', '-y', '-nostdin', '-filter_complex_threads', '3', ...args],
        { cwd: root, windowsHide: true }
    );
const ids = Object.keys(cfg.options).filter((k) => k !== 'base');
function verify() {
    const base = require(file('base.json'));
    const flow = (run) => run.marks.map(({ elapsed, poses, ...rest }) => rest);
    for (const id of ['base', ...ids]) {
        const r = require(file(id + '.json'));
        assert.equal(r.start, base.start);
        assert.equal(r.end, base.end);
        assert.equal(r.marks.length, cfg.frames);
        assert.deepEqual(flow(r), flow(base));
        if (cfg.hover) {
            const poses = (frame) => r.marks[frame].poses;
            for (const [at, slot] of cfg.passes.slice(0, 4)) {
                const m = r.marks[at + 18];
                assert.equal(m.selection, -1);
                for (const [j, [scale, y, alpha]] of m.poses.entries()) {
                    const hovered = id !== 'base' && slot === j;
                    const darkened = id !== 'base' && slot >= 0 && slot !== j;
                    assert(
                        Math.abs(scale / poses(119)[j][0] - (hovered ? cfg.hover.zoom : 1)) < 0.005
                    );
                    assert(Math.abs(y - poses(119)[j][1] - (hovered ? cfg.hover.rise : 0)) < 0.5);
                    assert(Math.abs(alpha - 255 * (darkened ? cfg.hover.others : 1)) <= 2);
                }
            }
        }
        assert(
            r.marks.every((m, i) => m.continuous && (!i || m.elapsed >= r.marks[i - 1].elapsed))
        );
        if (cfg.claim) {
            assert.equal(r.marks[cfg.open - 1].picker, false);
            assert.equal(r.marks[cfg.open].picker, true);
            assert.equal(r.marks[cfg.take].picker, false);
        }
        assert.equal(r.marks[cfg.choose ?? cfg.select].selection, 1);
        assert.equal(r.marks[cfg.take ?? cfg.confirm].items.length, 1);
        assert.equal(r.marks.at(-1).cards, r.marks[0].cards + 1);
    }
    const first = base.events[0].frame;
    const timing = {
        fps: cfg.fps,
        frames: cfg.frames,
        events: base.events,
        start: base.start,
        end: base.end,
        moments: cfg.claim
            ? [
                  ['领取栏', cfg.rowHover - 10],
                  ['选牌', cfg.highlight - 6],
                  ['悬停', cfg.highlight + 22],
                  ['领取后', cfg.take + 40],
              ]
            : cfg.hover
              ? [
                    ['常态', 119],
                    ['悬停', cfg.passes[1][0] + 20],
                    ['选中', cfg.select + 38],
                    ['物资', cfg.frames - 6],
                ]
              : [
                    ['致胜', cfg.trigger + 13],
                    ['亮牌', first + 21],
                    ['选牌', cfg.select + 24],
                    ['物资', cfg.frames - 5],
                ],
    };
    fs.writeFileSync(file('timing.json'), JSON.stringify(timing, null, 2));
    console.log('Verified', cfg.frames, 'frames for', ids.join(','));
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
    for (const id of ids) {
        still(id, cfg.claim ? cfg.rowHover - 10 : 126, id + '-offer');
        if (cfg.hover) still(id, cfg.passes[1][0] + 20, id + '-hover');
        if (cfg.claim) still(id, cfg.highlight - 6, id + '-picker');
        still(id, (cfg.choose ?? cfg.select) + (cfg.hover ? 38 : 30), id + '-selected');
        still(id, cfg.frames - 5, id + '-stock');
    }
    still('comparison', cfg.claim ? cfg.rowHover - 10 : 126, 'board');
    if (cfg.claim) {
        // Native pixel detail. Keep all three crops on the exact same camera and frame.
        ff(
            ...ids.flatMap((id) => ['-i', id + '-offer.jpg']),
            '-i', 'labels.png',
            '-filter_complex',
            ids.map((_, i) => '[' + i + ':v]crop=516:380:462:254,pad=520:380:2:0:0x0b1421[v' + i + '];').join('') +
                '[3:v]scale=1560:44:flags=lanczos[head];[v0][v1][v2]hstack=inputs=3[row];[head][row]vstack=inputs=2',
            '-frames:v', '1', '-q:v', '1', 'choices.jpg'
        );
    }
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
