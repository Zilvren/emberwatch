// Use the two actual Web Desktop recordings, with no added blades or damage values.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    { execFileSync } = require('node:child_process');
const { chromium } = require('playwright'),
    cfg = require('./study.json');
const out = (n) => path.join(__dirname, n),
    { fps, frames } = cfg;
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-y', '-v', 'error', '-nostdin', '-filter_complex_threads', '4', ...args],
        { cwd: __dirname, windowsHide: true }
    );
const codec = [
    '-an',
    '-c:v',
    'libx264',
    '-crf',
    '14',
    '-threads',
    '4',
    '-preset',
    'fast',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
];
const sample = require('./forge-live.json'),
    first = sample.contacts[0].frame,
    second = sample.contacts[1].frame;
function crop(scene) {
    const { marks } = require('./' + scene + '-live.json');
    const [x, y] = marks[0].vitals;
    return 'crop=784:960:' + Math.round(x - 187) * 2 + ':' + Math.round(900 - y - 422) * 2;
}
function movies() {
    ff(
        '-i',
        'forge-live.mp4',
        '-i',
        'shell-live.mp4',
        '-filter_complex',
        '[0:v][1:v]concat=n=2:a=0:v=1,scale=1728:1080:flags=lanczos,fps=' + fps + '[v]',
        '-map',
        '[v]',
        ...codec,
        'live.mp4'
    );
    const shot = (i, scene) =>
        '[' +
        i +
        ':v]' +
        crop(scene) +
        ',scale=474:580:flags=lanczos,setsar=1,format=yuv420p[c' +
        i +
        ']';
    ff(
        '-i',
        'forge-live.mp4',
        '-i',
        'shell-live.mp4',
        '-filter_complex',
        shot(0, 'forge') +
            ';' +
            shot(1, 'shell') +
            ';[c0][c1]xstack=inputs=2:layout=0_0|478_0:fill=0x0b1521[row]',
        '-map',
        '[row]',
        ...codec,
        'live-pair.mp4'
    );
    const cut = 'trim=start_frame=' + (first - 10) + ':end_frame=' + (second + 38);
    ff(
        '-i',
        'live-pair.mp4',
        '-vf',
        cut + ',setpts=4*N/(' + fps + '*TB),fps=' + fps,
        ...codec,
        'live-slow.mp4'
    );
    ff(
        '-i',
        'live-pair.mp4',
        '-filter_complex',
        '[0:v]' +
            cut +
            ',setpts=2*N/(' +
            fps +
            '*TB),fps=30,scale=624:-2:flags=lanczos,split[p][q];[p]palettegen=stats_mode=full:reserve_transparent=0[pal];[q][pal]paletteuse=dither=none:diff_mode=rectangle[v]',
        '-map',
        '[v]',
        '-loop',
        '0',
        'live.gif'
    );
    ff(
        '-i',
        'live-pair.mp4',
        '-vf',
        "select='eq(n," + sample.overlap.at(-1) + ")'",
        '-frames:v',
        '1',
        'crossing.png'
    );
}
async function compare() {
    const keys = ['B', 'live', 'C'];
    if (!keys.every((k) => fs.existsSync(out('forge-' + k + '.mp4')))) return;
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await b.newPage({ viewport: { width: 1284, height: 76 } });
        const gap = require('../../../../assets/config/presentation/motion.json').breakthrough.gap;
        const captions = keys
            .map((k) => {
                const id = k === 'live' ? 'B＋C' : k,
                    ms = Math.round((k === 'live' ? gap : cfg.modes[k].gap) * 1000);
                const name = k === 'live' ? '轻重交叉' : cfg.modes[k].title;
                return '<h2><em>' + id + '</em>' + name + '<span>' + ms + ' ms</span></h2>';
            })
            .join('');
        await p.setContent(
            '<style>*{box-sizing:border-box;margin:0}body{display:grid;height:76px;grid-template-columns:repeat(3,1fr);gap:6px;background:#0b1521;color:#f9eedb;border-bottom:1px solid #876e4b}h2{display:flex;align-items:center;padding:0 20px;gap:14px;font:600 25px SimSun}em{font:normal 27px Cambria;color:#ecc38a}span{margin-left:auto;color:#afc2d7;font:21px Cambria}</style>' +
                captions
        );
        await p.screenshot({ path: out('bc-head.png') });
    } finally {
        await b.close();
    }
    const rows = keys
        .map(
            (k, i) =>
                '[' +
                i +
                ':v]' +
                crop('forge') +
                ',scale=424:520:flags=lanczos,setsar=1,format=yuv420p[s' +
                i +
                ']'
        )
        .join(';');
    const mux =
        rows +
        ';[s0][s1][s2]xstack=inputs=3:layout=0_0|430_0|860_0:fill=0x0b1521[body];[3:v]trim=end_frame=' +
        frames +
        ',setsar=1,format=yuv420p[head];[head][body]vstack=inputs=2:shortest=1[out]';
    ff(
        ...keys.flatMap((k) => ['-i', 'forge-' + k + '.mp4']),
        '-loop',
        '1',
        '-framerate',
        String(fps),
        '-i',
        'bc-head.png',
        '-filter_complex',
        mux,
        '-map',
        '[out]',
        '-frames:v',
        String(frames),
        ...codec,
        'bc-compare.mp4'
    );
}
movies();
compare().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
