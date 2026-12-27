// All views share the native game clock, use silent captures and identical crops.
// The isolated plate is just typography. Every combat image is cropped from the live framebuffer.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright'),
    assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
const { execFileSync } = require('node:child_process'),
    study = require('./study.json');
const root = __dirname,
    mainKeys = Object.keys(study.modes),
    scenes = Object.keys(study.scenes).filter((key) => !study.scenes[key].series),
    fps = study.fps;
const file = (n) => path.join(root, n),
    read = (n) => JSON.parse(fs.readFileSync(file(n), 'utf8'));
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-y', '-nostdin', '-v', 'error', '-hide_banner', '-filter_complex_threads', '3', ...args],
        { cwd: root, windowsHide: true }
    );
const codec = [
    '-r',
    '60',
    '-c:v',
    'libx264',
    '-threads',
    '4',
    '-preset',
    'veryfast',
    '-crf',
    '15',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
];
const rect = {
    strike: [480, 666, 1224, 294],
    lizard: [480, 666, 1676, 210],
    double: [480, 666, 1224, 294],
};
function geometry(name, count) {
    const width = 480,
        height = 666,
        columns = count,
        gap = 12,
        header = 72,
        title = 58;
    return {
        width,
        height,
        columns,
        gap,
        header,
        title,
        w: width * columns + gap * (columns + 1),
        h: header + gap + ((title + height) * count) / columns,
    };
}
async function label(b, scene, geom, keys, layout) {
    const { width, height, columns, gap, header, title, w, h } = geom,
        plan = study.scenes[scene];
    const p = await b.newPage({ viewport: { width: w, height: h } });
    try {
        const style =
            '*{box-sizing:border-box;margin:0}body{background:#0e1825;color:#f1ebdf;padding:0 ' +
            gap +
            'px;font:27px Cambria,"Source Han Serif SC",SimSun,serif}header{display:flex;align-items:center;gap:34px;margin-inline:11px;height:' +
            header +
            'px;border-bottom:1px solid #605340;letter-spacing:.05em}header b{font:400 24px Georgia;color:#e4c187;letter-spacing:.18em}header span{margin-left:auto;color:#adc4d1;font-size:22px}main{display:grid;grid-template-columns:repeat(' +
            columns +
            ',1fr);column-gap:' +
            gap +
            'px}article{height:' +
            (title + height) +
            'px;padding-left:10px;line-height:' +
            title +
            'px}article b{display:inline-block;min-width:78px;color:#efcf94;font:500 29px Georgia}';
        await p.setContent(
            '<!doctype html><meta charset="utf-8"><style>' +
                style +
                '</style><header><b>THE END</b>细锋　·　' +
                plan.name +
                '<span>' +
                plan.actor +
                '　/　同步实机</span></header><main>' +
                keys
                    .map((k) => '<article><b>' + k + '</b>' + study.modes[k].name + '</article>')
                    .join('') +
                '</main>'
        );
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({ path: file(scene + '-' + layout + '-label.png') });
    } finally {
        await p.close();
    }
}

async function board(scene, b) {
    const { width, height, title, header, gap, w, h } = geometry(scene, 4),
        ids = mainKeys.map((v) => scene + '-' + v);
    await label(b, scene, geometry(scene, 4), mainKeys, 'grid');
    const clips = ids.map((id) => read(id + '.json')),
        native = clips[0];
    const { profile, contacts } = native;
    const fixed = (v) => v.marks.map(({ fx, ...state }) => state);
    for (const clip of clips) {
        assert.deepEqual(clip.contacts, contacts);
        assert.equal(clip.before, native.before);
        assert.equal(clip.after, native.after);
        assert.deepEqual(fixed(clip), fixed(native), 'non-effect frames changed');
    }
    const args = ids.flatMap((id) => ['-i', id + '.mp4']);
    const graph = [
        '[4:v]trim=end_frame=' +
            profile.frames +
            ',setpts=PTS-STARTPTS,format=yuv420p,setsar=1[b0]',
    ];
    for (let i = 0; i < ids.length; i++) {
        const x = gap + i * (width + gap),
            y = header + title;
        graph.push(
            '[' +
                i +
                ':v]crop=' +
                rect[scene].join(':') +
                ',setsar=1,setpts=PTS-STARTPTS[v' +
                i +
                ']',
            '[b' + i + '][v' + i + ']overlay=' + x + ':' + y + ':shortest=1[b' + (i + 1) + ']'
        );
    }
    const name = scene + '-grid';
    ff(
        ...args,
        '-loop',
        '1',
        '-framerate',
        '60',
        '-i',
        scene + '-grid-label.png',
        '-filter_complex',
        graph.join(';'),
        '-map',
        '[b4]',
        '-frames:v',
        String(profile.frames),
        '-an',
        ...codec,
        name + '.mp4'
    );
    const peak = contacts.at(-1).n + 3;
    ff(
        '-i',
        name + '.mp4',
        '-vf',
        "select='eq(n," + peak + ")'",
        '-frames:v',
        '1',
        '-q:v',
        '1',
        name + '.jpg'
    );
    console.log(
        scene,
        profile.frames,
        'native motion and damage match; contact',
        contacts.map((s) => s.n)
    );
    return {
        frames: profile.frames,
        contacts,
        peak,
        first: contacts[0].n,
        last: contacts.at(-1).n,
        dims: [w, h],
        before: native.before,
        after: native.after,
        tracks: clips.map((c) => ({
            mode: c.mode,
            visible: c.marks.filter((x) => x.fx > 0).length,
        })),
    };
}
function sequence(scenes, mode, speed, name) {
    const args = scenes.flatMap((s) => ['-i', s + '-' + mode + '.mp4']);
    const f = scenes.map(
        (s, i) =>
            '[' +
            i +
            ':v]' +
            (speed > 1 ? 'trim=start_frame=18:end_frame=' + (s === 'double' ? 74 : 56) + ',' : '') +
            'setpts=' +
            speed +
            '*(PTS-STARTPTS),fps=60,setsar=1[s' +
            i +
            ']'
    );
    f.push(
        scenes.map((_, i) => '[s' + i + ']').join('') +
            'concat=n=' +
            scenes.length +
            ':v=1:a=0[out]'
    );
    ff(...args, '-filter_complex', f.join(';'), '-map', '[out]', '-an', ...codec, name);
}
(async () => {
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] }),
        timing = { fps, scenes: {} };
    try {
        for (const s of scenes) timing.scenes[s] = await board(s, b);
    } finally {
        await b.close();
    }
    fs.writeFileSync(file('timing.json'), JSON.stringify(timing, null, 2));
    sequence(scenes, 'grid', 1, 'compare.mp4');
    sequence(scenes, 'grid', 4, 'slow.mp4');
    sequence(scenes, '01B', 1, 'ivory.mp4');
    ff(
        '-i',
        'slow.mp4',
        '-filter_complex',
        'fps=20,scale=1090:-2:flags=lanczos,split[raw][stats];[stats]palettegen=stats_mode=diff:max_colors=242[pal];[raw][pal]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
        '-an',
        '-loop',
        '0',
        'preview.gif'
    );
})().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
});
