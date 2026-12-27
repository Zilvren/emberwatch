// Keep a full native recording plus a second, tightly cropped view of the very same frames.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const cfg = require('./study.json'),
    fps = cfg.fps;
const file = (n) => path.join(__dirname, n);
const cmd = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-nostdin', '-v', 'error', '-hide_banner', '-filter_complex_threads', '3', '-y', ...args],
        { cwd: __dirname, windowsHide: true }
    );
const enc = [
    '-an',
    '-c:v',
    'libx264',
    '-threads',
    '4',
    '-crf',
    '14',
    '-preset',
    'fast',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
];
const scenes = ['enemy', 'hero', 'combo'];
const report = { fps, total: 0, scenes: {} };
for (const key of scenes) {
    const shot = JSON.parse(fs.readFileSync(file(key + '-live.json'), 'utf8'));
    const { end, marks, profile } = shot;
    const selected = JSON.parse(fs.readFileSync(file(key + '-B.json'), 'utf8'));
    assert.deepEqual(
        selected.marks.map((s) => s.state),
        marks.map((s) => s.state)
    );
    assert.deepEqual(selected.plays, shot.plays);
    assert.equal(selected.after, shot.after);
    assert.equal(selected.before, shot.before);
    const uses = end.events.filter((e) => e.type === 'use');
    const split = marks.filter((s) => s.slots.states.some((o) => o.parts > 0));
    const tilt = marks.filter((s) => s.slots.states.some((o) => o.tilt));
    if (key !== 'hero') {
        assert(split.length > 0);
        assert(split[0].n >= uses.find((e) => e.icon === 'vulnerable').frame);
        assert(split.at(-1).n < profile.frames - 1);
    }
    if (key === 'enemy') {
        assert(tilt.length > 0);
        for (const owner of [0, 1]) {
            const first = tilt.find((f) => f.slots.states.some((x) => x.owner === owner && x.tilt));
            assert(
                first && first.n >= uses.find((e) => e.owner === owner && e.icon === 'weak').frame
            );
        }
    } else assert.equal(tilt.length, 0);
    const timeToStart = uses[0].frame;
    assert(marks.some((f) => f.n >= timeToStart && f.slots.states.some((s) => s.scale !== 1.01)));
    const frame = key === 'enemy' ? uses[0].frame + 3 : timeToStart + 5;
    const box = key === 'hero' ? '368:184:36:136' : '368:184:1234:770';
    cmd(
        '-i',
        key + '-live.mp4',
        '-vf',
        'crop=' + box + ',scale=992:496:flags=lanczos',
        ...enc,
        key + '-focus.mp4'
    );
    for (const v of ['live', 'focus']) {
        cmd(
            '-i',
            key + '-' + v + '.mp4',
            '-vf',
            "select='eq(n," + frame + ")'",
            '-frames:v',
            '1',
            '-q:v',
            '1',
            key + '-' + v + '.jpg'
        );
    }
    report.scenes[key] = {
        frames: profile.frames,
        events: end.events,
        before: shot.before,
        after: shot.after,
        countsMatch: true,
        tilt: tilt.length,
        split: split.length,
    };
    report.total += profile.frames;
    console.log(
        key,
        'verified',
        profile.frames,
        'frames, shield',
        split.length,
        'weak',
        tilt.length
    );
}
fs.writeFileSync(
    file('approved.txt'),
    scenes.map((x) => "file '" + x + "-live.mp4'").join('\n') + '\n'
);
cmd(
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    'approved.txt',
    '-c',
    'copy',
    '-movflags',
    '+faststart',
    'approved.mp4'
);
fs.writeFileSync(
    file('focused.txt'),
    scenes.map((x) => "file '" + x + "-focus.mp4'").join('\n') + '\n'
);
cmd(
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    'focused.txt',
    '-vf',
    'setpts=2*(PTS-STARTPTS),fps=30',
    ...enc,
    'close.mp4'
);
const clips = [
    [0, 18, 56],
    [0, 76, 111],
    [0, 128, 169],
    [0, 192, 231],
    [0, 297, 355],
    [1, 77, 111],
    [1, 145, 183],
    [2, 29, 87],
];
const graph = [];
for (const i of [0, 1, 2]) {
    const split = clips.flatMap(([j], n) => (i === j ? ['[s' + n + ']'] : []));
    graph.push('[' + i + ':v]split=' + split.length + split.join(''));
}
clips.forEach(([, x, y], i) =>
    graph.push(
        '[s' +
            i +
            ']trim=start_frame=' +
            x +
            ':end_frame=' +
            y +
            ',setpts=2*(PTS-STARTPTS),fps=20[c' +
            i +
            ']'
    )
);
graph.push(
    clips.map((_, i) => '[c' + i + ']').join('') +
        'concat=n=' +
        clips.length +
        ':v=1:a=0,scale=540:270:flags=lanczos,split[stats][raw];[stats]palettegen=stats_mode=diff:max_colors=216[pal];[raw][pal]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle'
);
cmd(
    ...scenes.flatMap((s) => ['-i', s + '-focus.mp4']),
    '-filter_complex',
    graph.join(';'),
    '-loop',
    '0',
    'approved.gif'
);
fs.writeFileSync(file('release.json'), JSON.stringify(report, null, 2));
console.log('total:', report.total);
