// Crop-only comparison. Plates sit outside the rendered viewport and show the actual resolved amounts.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { execFileSync } = require('node:child_process'),
    fs = require('node:fs'),
    path = require('node:path');
const { chromium } = require('playwright'),
    cfg = require('./study.json'),
    base = require('./base.json');
const root = __dirname,
    file = (n) => path.join(root, n),
    ids = ['A', 'B', 'C'],
    { fps, frames } = cfg;
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-v', 'error', '-hide_banner', '-y', '-nostdin', '-filter_complex_threads', '4', ...args],
        { cwd: root, windowsHide: true, maxBuffer: 12 * 1024 * 1024 }
    );
const h264 = [
    '-an',
    '-c:v',
    'libx264',
    '-threads',
    '5',
    '-preset',
    'fast',
    '-crf',
    '14',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
];
const [small, large] = base.commands,
    first = small.frame,
    second = large.frame;
const names = ['急救', '龙血'];
const windows = base.commands.map(({ frame }) => [frame - 12, frame + 58]);
const beats = [
    ['急救起效', first + 8],
    ['暖光汇入', first + 17],
    ['回稳', first + 44],
    ['龙血起效', second + 8],
    ['暖光汇入', second + 17],
    ['回稳', second + 44],
];
const entries = base.commands.map(({ frame, before, after, heal }, i) => ({
    frame,
    label: names[i] + '　' + before + ' → ' + after,
    heal,
}));
const width = 1440,
    columns = 476,
    ht = 230;
const headings = ids.map((k) => '<h2><b>' + k + '</b>' + cfg.modes[k].name + '</h2>').join('');
const css =
    '*{margin:0;box-sizing:border-box}body{font:22px/1.3 "Microsoft YaHei",sans-serif;background:#0b1624;color:#f3ead8}label,h1,h2{font-family:"Source Han Serif SC",SimSun,serif;font-weight:600}h2{text-align:center;letter-spacing:3px;font-size:28px}b{font:normal 26px Georgia;letter-spacing:3px;color:#e3bf83;padding-right:18px}span{font-size:21px;color:#acbfd0}';
function imageFor(id, num) {
    const data = ff(
        '-i',
        id + '-hud.mkv',
        '-vf',
        "select='eq(n," + num + ")'",
        '-frames:v',
        '1',
        '-f',
        'image2pipe',
        '-c:v',
        'png',
        'pipe:1'
    );
    return '<img src="data:image/png;base64,' + data.toString('base64') + '">';
}
async function captions() {
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await b.newPage({ viewport: { width, height: 1190 } });
        const plate = async (n, body, height, styles) => {
            await p.setContent(
                '<style>' +
                    css +
                    'main{width:' +
                    width +
                    'px;height:' +
                    height +
                    'px;display:grid;align-items:center}' +
                    styles +
                    '</style><main>' +
                    body +
                    '</main>'
            );
            await p.evaluate(() => document.fonts.ready);
            await p.locator('main').screenshot({ path: file(n + '.png') });
        };
        await plate(
            'head',
            headings,
            74,
            'main{grid-template-columns:repeat(3,1fr);gap:6px;border-bottom:1px solid #755d3e}'
        );
        const row =
            'main{grid-template-columns:1fr auto;border-top:1px solid #354455;padding:0 28px;}label{font-size:25px}';
        await plate(
            'baseline',
            '<label><b>00</b>现行版　/　完整战场</label><span>实机原速　·　战士</span>',
            62,
            row
        );
        for (const [i, item] of entries.entries())
            await plate(
                'step-' + i,
                '<label>' + item.label + '</label><span>同帧局部　·　半速</span>',
                64,
                row
            );
        const cells = [];
        for (const [name, at, label] of [
            ['急救', first + 8, '43 → 46'],
            ['龙血', second + 8, '46 → 56'],
            ['龙血', second + 17, '余光'],
        ]) {
            cells.push('<aside><label>' + name + '</label><span>' + label + '</span></aside>');
            for (const id of ids) cells.push(imageFor(id, at));
        }
        await p.setContent(
            '<style>' +
                css +
                'body{padding:30px 38px 24px}header,footer{display:flex;align-items:center;justify-content:space-between}header{padding-bottom:23px;border-bottom:1px solid #6e583d}h1{font-size:30px}header b{padding-right:28px}main{display:grid;grid-template-columns:138px repeat(3,minmax(0,1fr));align-items:center;gap:10px}h2{padding:16px 0 8px}main img{display:block;width:100%}aside{padding-left:10px}aside label{font-size:27px}aside span{display:block;padding-top:9px}footer{margin-top:20px}footer span{font-size:18px}</style><header><h1><b>THE END</b>生命回复　/　实机对照</h1><span>战士　·　同一回合</span></header><main><div></div>' +
                headings +
                cells.join('') +
                '</main><footer><span>同一时刻的生命条局部</span><span>每秒 60 帧</span></footer>'
        );
        await p.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
        const end = await p.locator('footer').boundingBox();
        await p.screenshot({
            path: file('moments.jpg'),
            type: 'jpeg',
            quality: 96,
            clip: { x: 0, y: 0, width, height: Math.ceil(end.y + end.height + 22) },
        });
    } finally {
        await b.close();
    }
}
function make() {
    const plate = (n) => ['-loop', '1', '-framerate', String(fps), '-i', n + '.png'];
    const bar = ids
        .map(
            (id, i) =>
                '[' +
                i +
                ':v]fps=' +
                fps +
                ':start_time=0:round=near,scale=' +
                columns +
                ':' +
                ht +
                ':flags=lanczos,setsar=1,format=yuv420p[b' +
                i +
                ']'
        )
        .join(';');
    const combine =
        bar +
        ';[b0][b1][b2]xstack=inputs=3:layout=0_0|482_0|964_0:fill=0x0b1624[body];[3:v]format=yuv420p,setsar=1[top];[top][body]vstack=inputs=2:shortest=1[v]';
    ff(
        ...ids.flatMap((id) => ['-i', id + '-hud.mkv']),
        ...plate('head'),
        '-filter_complex',
        combine,
        '-map',
        '[v]',
        '-r',
        String(fps),
        '-frames:v',
        String(frames),
        ...h264,
        'grid.mp4'
    );
    ff(
        '-i',
        'grid.mp4',
        '-i',
        'base.mp4',
        ...plate('baseline'),
        '-filter_complex',
        '[1:v]scale=1440:900:flags=lanczos,setsar=1[n];[2:v]format=yuv420p,setsar=1[t];[0:v][t][n]vstack=inputs=3:shortest=1[v]',
        '-map',
        '[v]',
        '-frames:v',
        String(frames),
        ...h264,
        'compare.mp4'
    );
    const cuts = windows.map(([a, b]) => 'between(n,' + a + ',' + b + ')').join('+');
    ff(
        '-i',
        'grid.mp4',
        '-vf',
        "select='" + cuts + "',setpts=4*N/(" + fps + '*TB),fps=' + fps,
        ...h264,
        'details.mp4'
    );
    const tracks = windows
        .map(
            ([a, b], i) =>
                '[g' +
                i +
                ']trim=start_frame=' +
                a +
                ':end_frame=' +
                (b + 1) +
                ',setpts=PTS-STARTPTS[v' +
                i +
                '];[' +
                (i + 1) +
                ':v]trim=end_frame=' +
                (b - a + 1) +
                ',format=yuv420p,setsar=1[s' +
                i +
                '];[v' +
                i +
                '][s' +
                i +
                ']vstack=inputs=2:shortest=1[c' +
                i +
                ']'
        )
        .join(';');
    const gif =
        '[0:v]split=2[g0][g1];' +
        tracks +
        ';[c0][c1]concat=n=2:a=0:v=1,setpts=2*N/(' +
        fps +
        '*TB),fps=30,scale=1140:-2:flags=lanczos,split[p][q];[p]palettegen=stats_mode=full:reserve_transparent=0[pal];[q][pal]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle[out]';
    ff(
        '-i',
        'grid.mp4',
        ...plate('step-0'),
        ...plate('step-1'),
        '-filter_complex',
        gif,
        '-map',
        '[out]',
        '-loop',
        '0',
        'preview.gif'
    );
    for (const [id, offset] of [
        ['base', 16],
        ['A', 11],
        ['B', 16],
        ['C', 8],
        ['grid', 10],
    ])
        ff(
            '-i',
            id + '.mp4',
            '-vf',
            "select='eq(n," + (second + offset) + ")',scale=1440:-2:flags=lanczos",
            '-frames:v',
            '1',
            '-q:v',
            '1',
            id + '.jpg'
        );
    fs.writeFileSync(
        file('timing.json'),
        JSON.stringify({ fps, frames, entries, beats, windows }, null, 2)
    );
}
captions()
    .then(make)
    .catch((e) => {
        console.error(e);
        process.exitCode = 1;
    });
