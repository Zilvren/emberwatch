// Synchronized side-by-side crops of the Web Desktop frames. Only the header sits outside the game.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright'),
    { execFileSync } = require('node:child_process'),
    fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { scenes, variants } = require('./study.json'),
    keys = Object.keys(variants);
const out = path.join(__dirname, 'current');
const file = (name) => path.join(out, name);
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-y', '-v', 'error', '-nostdin', '-hide_banner', '-filter_complex_threads', '4', ...args],
        { cwd: out, windowsHide: true }
    );
const encoder = [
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
const poses = {
    split: [1224, 294, 480, 666],
    fast: [1224, 294, 480, 666],
    single: [816, 196, 320, 444],
    area: [760, 178, 680, 446],
    guard: [16, 194, 482, 482],
    partial: [16, 194, 482, 482],
};
function strips(scene) {
    const [x, y, w, h] = poses[scene],
        rack = keys.map((k) =>
            JSON.parse(fs.readFileSync(file(scene + '-' + k + '.json'), 'utf8'))
        );
    const { profile, start, end, log, marks } = rack[0],
        { fps, frames } = profile;
    const results = [];
    for (const v of rack) {
        assert.equal(v.before, rack[0].before);
        assert.equal(v.after, rack[0].after);
        assert(!v.spawned.includes('PressureImpact'));
        assert.deepEqual(v.log, log);
        assert.deepEqual(
            v.marks.map(({ text, ...state }) => state),
            marks.map(({ text, ...state }) => state)
        );
        assert(!v.log.some((e) => e.caption.includes('破甲')));
        assert(!v.marks.some((frame) => frame.text.some((t) => t.text.includes('破甲'))));
        results.push({
            version: v.version,
            hits: v.log.map((e) => e.caption),
            spawned: v.spawned,
            before: v.before,
            after: v.after,
        });
    }
    const times = marks
        .filter(
            (z, i) =>
                i > profile.action &&
                ['shown', 'hero', 'armor', 'block'].some((key) => z[key] !== marks[i - 1][key])
        )
        .map((x) => x.n);
    assert(times.length > 0);
    const input = keys.flatMap((k) => ['-i', scene + '-' + k + '.mp4']);
    const filters = keys.map(
        (k, i) =>
            '[' +
            i +
            ':v]crop=' +
            [w, h, x, y].join(':') +
            ',setpts=PTS-STARTPTS,setsar=1[c' +
            i +
            ']'
    );
    filters.push(
        keys.map((_, i) => '[c' + i + ']').join('') + 'hstack=inputs=' + keys.length + '[strip]'
    );
    const strip = scene + '-strip.mp4';
    ff(
        ...input,
        '-filter_complex',
        filters.join(';'),
        '-map',
        '[strip]',
        '-frames:v',
        String(frames),
        '-an',
        ...encoder,
        strip
    );
    ff(
        '-i',
        strip,
        '-vf',
        "select='eq(n," + (times.at(-1) + 3) + ")'",
        '-frames:v',
        '1',
        '-q:v',
        '2',
        scene + '-strip.jpg'
    );
    const hitHealth = log.filter((e) => e.hit).map((e) => e.hit.hp);
    return { scene, results, w, h, fps, frames, start, end, times, strip, profile, hitHealth };
}
async function title(browser, scene, width, slow) {
    const p = await browser.newPage({ viewport: { width, height: 136 } });
    const filename = scene + '-' + (slow ? 'slow' : 'normal') + '.png';
    try {
        const caption = scene === 'split' ? '破局　·　两次命中' : '破局　·　接打击';
        await p.setContent(
            '<!doctype html><meta charset="UTF-8"><style>*{box-sizing:border-box;margin:0}body{background:#0e1825;color:#f2e9d8;font:28px Georgia,"Source Han Serif SC",SimSun,serif}header{height:71px;border-bottom:1px solid #5d594e;display:flex;align-items:center;margin:0 25px;gap:30px}header b{font:normal 25px Georgia;letter-spacing:.17em;color:#e6c88f}span{color:#b9c8d3;margin-left:auto;font-size:.91em}main{display:grid;grid-template-columns:repeat(3,1fr)}article{padding:0 25px;height:65px;display:flex;align-items:center;gap:18px}article b{font:normal 30px Georgia;color:#e5bd82}article span{margin-left:6px;font-size:.83em}</style><header><b>THE END</b>' +
                caption +
                '<span>' +
                (slow ? '慢放　×0.25' : '原速　×1') +
                '</span></header><main>' +
                keys
                    .map(
                        (k) =>
                            '<article><b>' +
                            k +
                            '</b>' +
                            variants[k].name +
                            (k === 'B' ? '<span>已选</span>' : '') +
                            '</article>'
                    )
                    .join('') +
                '</main>'
        );
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({ path: file(filename) });
        return filename;
    } finally {
        await p.close();
    }
}
async function board(browser, d) {
    const { scene, frames, w, strip, times } = d,
        totalWidth = w * keys.length,
        from = 24,
        to = 99,
        slowFrames = (to - from) * 4;
    const normal = await title(browser, scene, totalWidth, false),
        slow = await title(browser, scene, totalWidth, true);
    const layers = [
        '[0:v]settb=1/60,setpts=N,split[n][s]',
        '[s]trim=start_frame=' +
            from +
            ':end_frame=' +
            (to + 1) +
            ',setpts=4*(PTS-STARTPTS),fps=60,trim=end_frame=' +
            slowFrames +
            '[zoom]',
        '[n][zoom]concat=n=2:v=1:a=0,fps=60[full]',
        '[1:v]trim=end_frame=' + frames + ',setpts=PTS-STARTPTS,format=yuv420p[h1]',
        '[2:v]trim=end_frame=' + slowFrames + ',setpts=PTS-STARTPTS,format=yuv420p[h2]',
        '[h1][h2]concat=n=2:v=1:a=0,fps=60[head]',
        '[head][full]vstack=inputs=2:shortest=1[film]',
    ];
    const name = scene + '-view.mp4';
    ff(
        '-i',
        strip,
        '-loop',
        '1',
        '-framerate',
        '60',
        '-i',
        normal,
        '-loop',
        '1',
        '-framerate',
        '60',
        '-i',
        slow,
        '-filter_complex',
        layers.join(';'),
        '-map',
        '[film]',
        '-frames:v',
        String(frames + slowFrames),
        '-an',
        ...encoder,
        name
    );
    ff(
        '-i',
        name,
        '-vf',
        "select='eq(n," + (times.at(-1) + 3) + ")'",
        '-frames:v',
        '1',
        scene + '.png'
    );
    if (scene === 'split') {
        ff(
            '-i',
            name,
            '-filter_complex',
            'fps=15,scale=1056:-2:flags=lanczos,split[stats][base];[stats]palettegen=max_colors=176:stats_mode=diff[p];[base][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
            '-an',
            '-loop',
            '0',
            'preview.gif'
        );
    }
}
(async () => {
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const readings = {};
        for (const scene of Object.keys(scenes)) {
            const d = strips(scene);
            if (['split', 'fast'].includes(scene)) await board(b, d);
            readings[scene] = d;
            console.log(scene, d.results.length, d.times.join(','));
        }
        fs.writeFileSync(file('readings.json'), JSON.stringify(readings, null, 2));
        fs.writeFileSync(file('films.txt'), "file 'split-view.mp4'\nfile 'fast-view.mp4'\n");
        ff(
            '-f',
            'concat',
            '-safe',
            '0',
            '-i',
            'films.txt',
            '-c',
            'copy',
            '-movflags',
            '+faststart',
            'compare.mp4'
        );
    } finally {
        await b.close();
    }
})().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
});
