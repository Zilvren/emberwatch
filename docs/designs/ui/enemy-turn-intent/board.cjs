if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    { execFileSync } = require('node:child_process'),
    assert = require('node:assert/strict'),
    { chromium } = require('playwright');
const { study, file, root } = require('./edition.cjs'),
    { fps, frames, crop, options } = study;
const ids = Object.keys(options);
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-v', 'error', '-y', '-nostdin', '-filter_complex_threads', '4', ...args],
        { cwd: root, windowsHide: true }
    );
function verify() {
    const data = ids.map((id) => JSON.parse(fs.readFileSync(file(id + '.json'), 'utf8')));
    const base = data[0],
        hits = base.events.filter((e) => e.event === 'hit');
    assert.deepEqual(
        hits.map((h) => h.slot),
        [0, 1]
    );
    assert.equal(base.marks.at(-1).turn, base.marks[0].turn + 1);
    const timeline = (run) =>
        run.marks.map((m) => [
            m.actors,
            m.busy,
            m.discarding,
            m.life,
            m.turn,
            m.badges.map((b) => [b.value, b.box]),
        ]);
    for (const run of data) {
        assert.deepEqual(run.errors, []);
        assert.equal(run.start, base.start);
        assert.equal(run.end, base.end);
        assert.equal(run.marks.length, frames);
        assert.deepEqual(run.events, base.events);
        assert.deepEqual(timeline(run), timeline(base));
        assert.deepEqual(run.marks[0], base.marks[0]);
        assert.deepEqual(run.marks.at(-1), base.marks.at(-1));
        if (run !== base)
            for (const m of run.marks)
                for (const badge of m.badges) if (badge.value === '0') assert.equal(badge.alpha, 0);
    }
    const inspect = hits[0].frame - 4;
    if (study.clash) {
        for (const run of data.slice(1))
            for (const { slot, frame } of hits) {
                const ready = run.marks[frame - 4].badges[slot].blades;
                const contact = run.marks[frame].badges[slot].blades;
                const approaching = run.marks[frame - 1].badges[slot].blades;
                assert(approaching[0] <= 12 && !approaching[3]);
                assert(ready && ready[0] < 3 && ready[1] === -ready[0]);
                assert(
                    contact[0] === study.options[run.key].impact &&
                        contact[1] === -contact[0] &&
                        contact[3]
                );
                assert.equal(run.marks.filter((m) => m.badges[slot].blades?.[3]).length, 1);
                assert(run.marks.every((m) => m.badges.every((b) => b.scale === 1 && b.y === 0)));
            }
    } else {
        assert(data[1].marks[inspect].badges[0].scale > 1.15);
        assert(
            data[2].marks[inspect].badges[0].y > 0 && data[2].marks[hits[0].frame].badges[0].y < 0
        );
        assert(
            data[3].marks[inspect].badges[1].shade < 220 &&
                data[3].marks[hits[1].frame].badges[0].shade < 220
        );
    }
    const timing = {
        fps,
        frames,
        events: base.events,
        first: base.marks[0].life,
        last: base.marks.at(-1).life,
        zeroFrames: base.marks.filter((m) => m.badges[0].value === '0').map((m) => m.frame),
        start: base.start,
        end: base.end,
        restored: base.marks.find((m) => !m.busy && m.turn === 2).frame,
    };
    fs.writeFileSync(file('timing.json'), JSON.stringify(timing, null, 2));
    return timing;
}
async function headers() {
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await b.newPage({ viewport: { width: crop[2] * 2 + 4, height: 54 } });
        const notes = study.clash
            ? ids.map((k) => options[k].caption)
            : ['原有节奏', '提亮、放大后收起', '上提，随命中落下', '另一只暂时压暗'];
        for (const row of [0, 1]) {
            const group = ids.slice(row * 2, row * 2 + 2);
            await page.setContent(
                `<style>*{box-sizing:border-box;margin:0}
                body{background:#101923;color:#f2e7d1;display:flex;gap:4px;font:600 24px SimSun}
                div{width:50%;display:flex;align-items:center;gap:16px;height:54px;padding:0 20px;border-bottom:1px solid #937956}
                b{color:#ebc68b;font:600 26px Cambria}span{margin-left:auto;color:#aec3d4;font:18px "Microsoft YaHei"}
            </style>` +
                    group
                        .map(
                            (id, i) =>
                                '<div><b>' +
                                (id === 'base' ? '00' : id) +
                                '</b>' +
                                options[id].name +
                                '<span>' +
                                notes[row * 2 + i] +
                                '</span></div>'
                        )
                        .join('')
            );
            await page.screenshot({ path: file('row' + row + '.png') });
        }
    } finally {
        await b.close();
    }
}
async function main() {
    const timing = verify();
    await headers();
    const [x, y, w, h] = crop;
    const inputs = ids.flatMap((id) => ['-i', id + '.mp4']);
    for (const i of [0, 1])
        inputs.push('-loop', '1', '-framerate', String(fps), '-i', 'row' + i + '.png');
    const filter =
        ids
            .map(
                (_, i) =>
                    '[' +
                    i +
                    ':v]crop=' +
                    [w, h, x, y].join(':') +
                    (i % 2 ? '' : ',pad=iw+4:ih:0:0:0x101923') +
                    '[v' +
                    i +
                    '];'
            )
            .join('') +
        '[v0][v1]hstack[first];[v2][v3]hstack[last];[4:v][first][5:v][last]vstack=inputs=4:shortest=1,format=yuv420p[out]';
    const codec = [
        '-an',
        '-movflags',
        '+faststart',
        '-c:v',
        'libx264',
        '-threads',
        '5',
        '-preset',
        'fast',
        '-crf',
        '14',
    ];
    ff(
        ...inputs,
        '-filter_complex',
        filter,
        '-map',
        '[out]',
        '-frames:v',
        String(frames),
        ...codec,
        'comparison.mp4'
    );
    const [first, second] = timing.events.filter((e) => e.event === 'hit');
    const excerpt =
        'trim=start_frame=' +
        (first.frame - 19) +
        ':end_frame=' +
        (second.frame + 36) +
        ',setpts=4*(PTS-STARTPTS)';
    ff('-i', 'comparison.mp4', '-vf', excerpt + ',fps=30', ...codec, 'slow.mp4');
    ff(
        '-i',
        'slow.mp4',
        '-vf',
        'fps=15,scale=800:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=full:reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
        '-loop',
        '0',
        'comparison.gif'
    );
    ff(
        '-i',
        'comparison.mp4',
        '-vf',
        'select=eq(n\\,' + (second.frame - 4) + ')',
        '-frames:v',
        '1',
        '-q:v',
        '2',
        'board.jpg'
    );
    console.log(
        'Native timing matched for all four recordings. Hidden transient zero at',
        timing.zeroFrames[0],
        timing.zeroFrames.at(-1)
    );
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
