// Only the captions are drawn here. Each panel is cropped from the matching real Cocos capture.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright'),
    fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const study = require('./study.json'),
    keys = Object.keys(study.variants),
    scenes = ['enemy', 'hero', 'combo'];
const file = (n) => path.join(__dirname, n),
    fps = study.fps;
const run = (...args) =>
    require('node:child_process').execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-nostdin', '-hide_banner', '-y', '-v', 'error', '-filter_complex_threads', '4', ...args],
        { cwd: __dirname, windowsHide: true }
    );
const encode = [
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '14',
    '-pix_fmt',
    'yuv420p',
    '-threads',
    '4',
    '-movflags',
    '+faststart',
];
const dim = { w: 544, h: 272, pad: 18, header: 62, cap: 48 };
const notes = {
    enemy: [
        '获得易伤',
        '易伤叠加',
        '虚弱加入，易伤右移',
        '易伤生效',
        '虚弱生效',
        '虚弱消失，易伤减层归位',
    ],
    hero: ['获得力量', '力量叠加', '力量生效'],
    combo: ['第一击施加易伤', '第二击触发易伤', '易伤消失'],
};
function beats(scene, events) {
    const list = events.filter((e) => e.owner !== 1 && !['move', 'decay'].includes(e.type));
    assert.equal(list.length, notes[scene].length);
    return list.map((e, i) => ({
        label: notes[scene][i],
        at: e.frame,
        frame: e.frame + { gain: 6, stack: 4, use: 4, leave: 7 }[e.type],
        icon: e.icon,
        kind: e.type,
        from: e.from,
        to: e.to,
        decay: events.find(
            (other) => other.type === 'decay' && other.frame === e.frame && other.owner === e.owner
        ),
    }));
}
async function plate(b, scene) {
    const { w, h, pad, header, cap } = dim,
        W = w * 2 + 3 * pad,
        H = header + pad + 2 * (cap + h),
        t = study.scenes[scene];
    const p = await b.newPage({ viewport: { width: W, height: H } });
    const styles =
        '*{box-sizing:border-box;margin:0}body{padding:0 ' +
        pad +
        'px;background:#101a27;color:#f3ecde;font:22px Georgia,"Source Han Serif SC",SimSun,serif}header{display:flex;align-items:center;gap:24px;height:' +
        header +
        'px;border-bottom:1px solid #595348}header b{font:normal 20px Georgia;color:#e5bd82;letter-spacing:.16em}span{color:#bdcfde;margin-left:auto;font-size:19px}main{display:grid;grid-template-columns:1fr 1fr;column-gap:' +
        pad +
        'px}article{height:' +
        (h + cap) +
        'px;display:flex;align-items:baseline;gap:18px;line-height:' +
        cap +
        'px}article b{color:#ebcb93;font:normal 25px Georgia}';
    try {
        await p.setContent(
            '<!doctype html><meta charset="utf-8"><style>' +
                styles +
                '</style><header><b>THE END</b>状态反馈<span>' +
                {
                    enemy: '易伤与虚弱　·　叠加、换位、退场',
                    hero: '力量　·　获得、叠加、生效',
                    combo: '破局　·　第一击施加，第二击生效',
                }[scene] +
                '</span></header><main>' +
                keys
                    .map((k) => '<article><b>' + k + '</b>' + study.variants[k].name + '</article>')
                    .join('') +
                '</main>'
        );
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({ path: file(scene + '-plate.png') });
    } finally {
        await p.close();
    }
}
function render(scene, which) {
    const { pad, w, h, header, cap } = dim,
        frames = study.scenes[scene].frames;
    const [x, y] = scene === 'hero' ? [36, 136] : [1234, 770];
    const input = keys.flatMap((k) => ['-i', scene + '-' + k + '.mp4']);
    const filters = [
        '[4:v]format=yuv420p,setsar=1,trim=end_frame=' + frames + ',setpts=PTS-STARTPTS[b0]',
    ];
    for (const [index, k] of keys.entries()) {
        const l = pad + (index % 2) * (w + pad),
            top = header + cap + Math.floor(index / 2) * (h + cap);
        filters.push(
            '[' +
                index +
                ':v]crop=368:184:' +
                x +
                ':' +
                y +
                ',scale=' +
                w +
                ':' +
                h +
                ':flags=lanczos,setsar=1,setpts=PTS-STARTPTS[cell' +
                index +
                ']',
            '[b' +
                index +
                '][cell' +
                index +
                ']overlay=' +
                l +
                ':' +
                top +
                ':shortest=1[b' +
                (index + 1) +
                ']'
        );
    }
    const target = scene + '-grid';
    run(
        ...input,
        '-loop',
        '1',
        '-framerate',
        '60',
        '-i',
        scene + '-plate.png',
        '-filter_complex',
        filters.join(';'),
        '-map',
        '[b4]',
        '-frames:v',
        String(frames),
        '-r',
        '60',
        ...encode,
        target + '.mp4'
    );
    run(
        '-i',
        target + '.mp4',
        '-vf',
        "select='eq(n," + which + ")'",
        '-frames:v',
        '1',
        '-q:v',
        '1',
        target + '.jpg'
    );
}
function assemble() {
    // A complete battlefield reference complements the enlarged crops.
    fs.writeFileSync(
        file('full-scenes.txt'),
        scenes.map((scene) => "file '" + scene + "-B.mp4'").join('\n') + '\n'
    );
    run(
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        'full-scenes.txt',
        '-c',
        'copy',
        '-movflags',
        '+faststart',
        'side.mp4'
    );

    fs.writeFileSync(
        file('clips.txt'),
        scenes.map((k) => "file '" + k + "-grid.mp4'").join('\n') + '\n'
    );
    run(
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        'clips.txt',
        '-c',
        'copy',
        '-movflags',
        '+faststart',
        'compare.mp4'
    );
    const pieces = [
        [0, 24, 57],
        [0, 78, 114],
        [0, 131, 174],
        [0, 194, 229],
        [0, 302, 356],
        [1, 78, 116],
        [1, 146, 181],
        [2, 33, 91],
    ];
    const graph = [];
    for (const [i, key] of scenes.entries()) {
        const masks = pieces.map(([s], j) => (s === i ? '[src' + j + ']' : '')).join(''),
            count = pieces.filter((p) => p[0] === i).length;
        graph.push('[' + i + ':v]split=' + count + masks);
    }
    pieces.forEach(([i, a, b], j) =>
        graph.push(
            '[src' +
                j +
                ']trim=start_frame=' +
                a +
                ':end_frame=' +
                b +
                ',setpts=2*(PTS-STARTPTS),fps=60[beat' +
                j +
                ']'
        )
    );
    graph.push(
        pieces.map((_, j) => '[beat' + j + ']').join('') +
            'concat=n=' +
            pieces.length +
            ':v=1:a=0[v]'
    );
    run(
        ...scenes.flatMap((k) => ['-i', k + '-grid.mp4']),
        '-filter_complex',
        graph.join(';'),
        '-map',
        '[v]',
        ...encode,
        'moments.mp4'
    );
    run(
        '-i',
        'moments.mp4',
        '-t',
        '6.7',
        '-filter_complex',
        'fps=20,scale=876:-2:flags=lanczos,split[stats][raw];[stats]palettegen=stats_mode=diff:max_colors=200[pal];[raw][pal]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
        '-loop',
        '0',
        'preview.gif'
    );
    run(
        '-i',
        'enemy-grid.mp4',
        '-vf',
        "select='eq(n,203)'",
        '-frames:v',
        '1',
        '-q:v',
        '1',
        'focus.jpg'
    );
}
(async () => {
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    const report = { fps, scenes: {} };
    try {
        for (const scene of scenes) {
            const list = keys.map((key) =>
                JSON.parse(fs.readFileSync(file(scene + '-' + key + '.json'), 'utf8'))
            );
            const base = list[0];
            const timeline = beats(scene, base.end.events);
            for (const item of list) {
                assert.equal(item.before, base.before);
                assert.equal(item.after, base.after);
                assert.deepEqual(item.end.events, base.end.events);
                assert.deepEqual(
                    item.marks.map((x) => x.state),
                    base.marks.map((x) => x.state)
                );
                assert.deepEqual(item.errors, []);
            }
            report.scenes[scene] = {
                frames: base.profile.frames,
                beats: timeline,
                initial: base.start.state,
                final: base.end.state,
                before: base.before,
                after: base.after,
            };
            if (!process.env.STATUS_TIMING_ONLY) {
                await plate(b, scene);
                render(scene, timeline[1].frame);
            }
            console.log(scene, timeline.length, base.profile.frames);
        }
    } finally {
        await b.close();
    }
    fs.writeFileSync(file('timing.json'), JSON.stringify(report, null, 2));
    if (!process.env.STATUS_TIMING_ONLY) assemble();
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
