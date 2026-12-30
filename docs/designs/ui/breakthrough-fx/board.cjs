// Assemble only synchronized crops from real Web Desktop footage. Captions occupy separate bands.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright'),
    { execFileSync } = require('node:child_process'),
    assert = require('node:assert/strict');
const path = require('node:path'),
    fs = require('node:fs'),
    cfg = require('./study.json');
const { fps, frames } = cfg,
    ids = ['A', 'B', 'C'],
    root = __dirname,
    file = (n) => path.join(root, n);
const timing = { fps, frames, scenes: {} };
const { hitGap } = require('../../../../assets/config/presentation/motion.json').vitals;
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-y', '-hide_banner', '-nostdin', '-v', 'error', '-filter_complex_threads', '4', ...args],
        { cwd: root, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }
    );
const codec = [
    '-an',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-threads',
    '4',
    '-preset',
    'fast',
    '-crf',
    '14',
    '-movflags',
    '+faststart',
];
const width = 1284,
    col = 424,
    h = 520;
const css =
    '*{box-sizing:border-box;margin:0}body{background:#0b1521;color:#f9eedb;font:21px/1.5 "Microsoft YaHei",sans-serif}em{font:normal 28px Cambria,Georgia,serif;color:#ecc38a;letter-spacing:.16em}h2{font:600 26px SimSun,serif;display:flex;align-items:center;padding:0 21px;gap:18px}h2 span{margin-left:auto;font:normal 21px Cambria;color:#b1c4d9}';
const captions = ids
    .map(
        (k) =>
            '<h2><em>' +
            k +
            '</em>' +
            cfg.modes[k].title +
            '<span>' +
            Math.round((cfg.modes[k].gap ?? hitGap) * 1000) +
            ' ms</span></h2>'
    )
    .join('');
function info(name) {
    const data = {};
    for (const id of Object.keys(cfg.modes)) {
        const r = JSON.parse(fs.readFileSync(file(name + '-' + id + '.json'), 'utf8'));
        assert.equal(r.marks.length, frames);
        data[id] = {
            first: r.contacts[0].frame,
            last: r.contacts[1].frame,
            overlap: r.overlap,
            peaks: r.peaks,
            amounts: r.contacts.map((c) => c.amount),
            start: r.marks[0].hp,
            end: r.marks.at(-1).hp,
        };
    }
    const steps = [
        ['首击', data.A.first + 2],
        ['C 交叉', data.C.last + 2],
        ['A 次击', data.A.last + 2],
        ['B 次击', data.B.last + 3],
        ['收锋', data.B.last + 9],
        ['结束', data.B.last + 26],
    ];
    timing.scenes[name] = { steps, data };
    return data;
}
function crop(name) {
    const r = JSON.parse(fs.readFileSync(file(name + '-base.json'), 'utf8')),
        p = r.marks[0].vitals;
    const x = Math.round(p[0] - 187) * 2,
        y = Math.round(900 - p[1] - 422) * 2;
    return 'crop=784:960:' + x + ':' + y;
}
function capture(name, key, frame) {
    const tile = ff(
        '-i',
        name + '-' + key + '.mp4',
        '-vf',
        "select='eq(n," + frame + ")'," + crop(name) + ',scale=380:466:flags=lanczos',
        '-frames:v',
        '1',
        '-f',
        'image2pipe',
        '-c:v',
        'png',
        'pipe:1'
    );
    return '<img src="data:image/png;base64,' + tile.toString('base64') + '">';
}
async function lettering() {
    const b = await chromium.launch({ channel: 'chrome' }),
        p = await b.newPage({ viewport: { width, height: 1300 } });
    try {
        await p.setContent(
            '<style>' +
                css +
                'header{height:76px;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;align-items:center;border-bottom:1px solid #866c48}</style><header>' +
                captions +
                '</header>'
        );
        await p.locator('header').screenshot({ path: file('heading.png') });
        const data = timing.scenes.forge.data;
        const first = ids.map((k) => capture('forge', k, data[k].first + 2)).join('');
        const last = ids
            .map((k) => capture('forge', k, data[k].last + (k === 'B' ? 3 : 2)))
            .join('');
        await p.setContent(
            '<style>' +
                css +
                'body{padding:28px 30px}header,footer{display:flex;align-items:center;justify-content:space-between}h1{font:600 30px SimSun,serif}header em{margin-right:28px;font-size:23px}header{padding-bottom:24px;border-bottom:1px solid #705737}header span,footer{font-size:18px;color:#aec2d8}main{display:grid;gap:8px;grid-template-columns:60px repeat(3,1fr);align-items:center}h2{padding:14px 7px}main div{font:600 25px SimSun;color:#e5c294;writing-mode:vertical-rl;letter-spacing:.3em;text-align:center;justify-self:center}footer{margin-top:18px}main img{display:block;width:100%}</style><header><h1><em>THE END</em>破局　/　双斩</h1><span>巨钟铸师　·　按命中动作对齐</span></header><main><aside></aside>' +
                captions +
                '<div>首击</div>' +
                first +
                '<div>次击</div>' +
                last +
                '</main><footer><span>每列分别截取该版两刀展开的画面</span><span>每秒 60 帧　·　间隔为设计值</span></footer>'
        );
        await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
        const f = await p.locator('footer').boundingBox();
        await p.screenshot({
            path: file('beats.jpg'),
            type: 'jpeg',
            quality: 97,
            clip: { x: 0, y: 0, width, height: Math.ceil(f.y + f.height + 22) },
        });
    } finally {
        await b.close();
    }
}
function make(name) {
    const view = timing.scenes[name],
        filter = ids
            .map(
                (id, i) =>
                    '[' +
                    i +
                    ':v]' +
                    crop(name) +
                    ',scale=' +
                    col +
                    ':' +
                    h +
                    ':flags=lanczos,setsar=1,format=yuv420p[u' +
                    i +
                    ']'
            )
            .join(';');
    const mux =
        filter +
        ';[u0][u1][u2]xstack=inputs=3:layout=0_0|430_0|860_0:fill=0x0b1521[row];[3:v]trim=end_frame=' +
        frames +
        ',setsar=1,format=yuv420p[hdr];[hdr][row]vstack=inputs=2:shortest=1[v]';
    ff(
        ...ids.flatMap((id) => ['-i', name + '-' + id + '.mp4']),
        '-loop',
        '1',
        '-framerate',
        String(fps),
        '-i',
        'heading.png',
        '-filter_complex',
        mux,
        '-map',
        '[v]',
        '-frames:v',
        String(frames),
        '-r',
        String(fps),
        ...codec,
        name + '-grid.mp4'
    );
    for (const id of ['base', ...ids, 'grid']) {
        const k = id === 'grid' ? 'C' : id,
            frame = view.data[k].last + (id === 'B' ? 3 : 2);
        ff(
            '-i',
            name + '-' + id + '.mp4',
            '-vf',
            "select='eq(n," +
                frame +
                ")',scale=" +
                (id === 'grid' ? width : 1440) +
                ':-2:flags=lanczos',
            '-frames:v',
            '1',
            '-q:v',
            '1',
            name + '-' + id + '.jpg'
        );
    }
}
async function main() {
    const names = ['forge', 'shell'];
    for (const name of names) info(name);
    assert.deepEqual(timing.scenes.forge.steps, timing.scenes.shell.steps);
    await lettering();
    for (const name of names) make(name);
    const { A, B } = timing.scenes.forge.data;
    const from = A.first - 10,
        to = B.last + 33;
    const cut = 'trim=start_frame=' + from + ':end_frame=' + to;
    ff(
        '-i',
        'forge-grid.mp4',
        '-i',
        'shell-grid.mp4',
        '-filter_complex',
        '[0:v][1:v]concat=n=2:a=0:v=1,fps=' + fps + '[v]',
        '-map',
        '[v]',
        ...codec,
        'compare.mp4'
    );
    ff(
        '-i',
        'forge-grid.mp4',
        '-i',
        'shell-grid.mp4',
        '-filter_complex',
        '[0:v]' +
            cut +
            ',setpts=PTS-STARTPTS[a];[1:v]' +
            cut +
            ',setpts=PTS-STARTPTS[b];[a][b]concat=n=2:a=0:v=1,setpts=4*N/(' +
            fps +
            '*TB),fps=' +
            fps +
            '[v]',
        '-map',
        '[v]',
        ...codec,
        'slow.mp4'
    );
    const loop =
        '[0:v]' +
        cut +
        ',setpts=2*N/(' +
        fps +
        '*TB),fps=30,scale=834:-2:flags=lanczos,split[p][q];[p]palettegen=stats_mode=full:reserve_transparent=0[pal];[q][pal]paletteuse=dither=none:diff_mode=rectangle[out]';
    ff(
        '-i',
        'forge-grid.mp4',
        '-filter_complex',
        loop,
        '-map',
        '[out]',
        '-loop',
        '0',
        'preview.gif'
    );
    fs.writeFileSync(file('timing.json'), JSON.stringify(timing, null, 2));
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
