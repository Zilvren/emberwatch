// Create review media from the actual Web Desktop frames. No effect is drawn here.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process'),
    { chromium } = require('playwright');
const study = require('./study.json'),
    { fps } = study;
const release = { fps, scenes: {}, hasArchive: fs.existsSync(path.join(__dirname, 'timing.json')) };
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-hide_banner', '-v', 'error', '-y', '-nostdin', '-filter_complex_threads', '3', ...args],
        { cwd: __dirname, windowsHide: true, maxBuffer: 12 * 1024 * 1024 }
    );
const h264 = [
    '-an',
    '-c:v',
    'libx264',
    '-crf',
    '15',
    '-threads',
    '4',
    '-preset',
    'fast',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
];
const src = 'series-live.mp4',
    box = 'crop=594:672:1268:234';
const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
function movies() {
    const inputs = [];
    for (const scene of ['series', 'double', 'strike', 'lizard']) {
        const { contacts, profile, marks, end } = read(scene + '-live.json');
        const first = contacts[0].n,
            last = contacts.at(-1).n;
        assert.equal(end.fx, 0);
        release.scenes[scene] = {
            frames: profile.frames,
            first,
            last,
            peak: first + 2,
            contacts,
            paths: contacts.map((h) => marks[h.n].paths[0]),
            dims: [profile.width, profile.height],
        };
        inputs.push('-i', scene + '-live.mp4');
    }
    fs.writeFileSync(path.join(__dirname, 'release.json'), JSON.stringify(release, null, 2) + '\n');
    ff(
        ...inputs,
        '-filter_complex',
        '[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0,scale=1728:1080:flags=lanczos[v]',
        '-map',
        '[v]',
        ...h264,
        'approved.mp4'
    );
    const { contacts } = release.scenes.series;
    const moments = contacts.map((h) => h.n);
    // A quarter-speed view leaves room to see the moving point and its trailing edge.
    const cuts = moments.map((n) => 'between(n,' + (n - 5) + ',' + (n + 16) + ')').join('+');
    const focused = "select='" + cuts + "'," + box;
    ff(
        '-i',
        src,
        '-vf',
        focused + ',setpts=4*N/(' + fps + '*TB),fps=' + fps,
        ...h264,
        'details.mp4'
    );
    // Each shot retains the frames just before impact and immediately after the blade vanishes.
    const sample = moments.map((n) => 'between(n,' + (n - 5) + ',' + (n + 22) + ')').join('+');
    const filter =
        "[0:v]select='" +
        sample +
        "'," +
        box +
        ',setpts=2*N/(' +
        fps +
        '*TB),fps=25,scale=414:-2:flags=lanczos,split[p][q];[p]palettegen=stats_mode=diff:reserve_transparent=0[pal];[q][pal]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle[v]';
    ff('-i', src, '-filter_complex', filter, '-map', '[v]', '-loop', '0', 'summary.gif');
}
async function still() {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await browser.newPage({ viewport: { width: 1290, height: 1100 } });
        const tiles = release.scenes.series.contacts.map(({ n }, i) => {
            const img = ff(
                '-i',
                src,
                '-vf',
                "select='eq(n," + (n + 2) + ")'," + box + ',scale=398:450:flags=lanczos',
                '-frames:v',
                '1',
                '-f',
                'image2pipe',
                '-c:v',
                'png',
                'pipe:1'
            ).toString('base64');
            return (
                '<figure><img src="data:image/png;base64,' +
                img +
                '"><figcaption>0' +
                (i + 1) +
                '</figcaption></figure>'
            );
        });
        await p.setContent(
            '<meta charset="utf-8"><style>*{box-sizing:border-box;margin:0}body{background:#0e1823;color:#f4e8d8;font:20px/1.4 "Microsoft YaHei",sans-serif;padding:32px 36px}header{display:flex;align-items:center;gap:25px;padding:0 0 20px;border-bottom:1px solid #655847;margin-bottom:22px}b{font:23px Georgia;letter-spacing:4px;color:#ddbd86}h1{font:600 28px SimSun}header span{margin-left:auto;color:#c1cfdb}section{display:grid;grid-template-columns:repeat(3,398px);gap:12px}figure{position:relative}img{display:block;width:100%}figcaption{position:absolute;left:18px;top:13px;color:#fff5df;font:24px Georgia;text-shadow:0 1px 5px #001229}footer{margin-top:17px;color:#abbccd;font-size:17px;display:flex;justify-content:space-between}</style><main><header><b>THE END</b><h1>打击　/　01B 疾切</h1><span>同一目标　·　两回合六刀</span></header><section>' +
                tiles.join('') +
                '</section><footer><span>巨钟铸师　/　上排第一回合　下排第二回合</span><span>同机位　·　命中后第 2 帧　·　60 帧 / 秒</span></footer></main>'
        );
        await p.evaluate(() => document.fonts.ready);
        const area = await p.locator('main').boundingBox();
        await p.screenshot({
            path: path.join(__dirname, 'series.jpg'),
            type: 'jpeg',
            quality: 96,
            clip: { x: 0, y: 0, width: 1290, height: Math.ceil(area.y + area.height + 27) },
        });
    } finally {
        await browser.close();
    }
}
movies();
still().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
