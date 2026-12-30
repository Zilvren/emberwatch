// All images come from the live game canvas. Browser lettering sits outside the crops.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    { execFileSync } = require('node:child_process');
const { chromium } = require('playwright'),
    assert = require('node:assert/strict');
const study = require('./study.json'),
    { fps } = study,
    ids = ['A', 'B', 'C'];
const dir = __dirname,
    file = (n) => path.join(dir, n),
    base = require('./base.json');
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-nostdin', '-hide_banner', '-v', 'error', '-y', '-filter_complex_threads', '4', ...args],
        { cwd: dir, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }
    );
const encode = [
    '-an',
    '-c:v',
    'libx264',
    '-threads',
    '5',
    '-crf',
    '14',
    '-preset',
    'fast',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
];
const [gain, stack, hit, expired, again, last, broken] = base.events.map((e) => e.frame);
const beats = [
    ['首次获得', gain + 6, gain - 10],
    ['叠加', stack + 5, stack - 10],
    ['挡住一击', hit + 2, hit - 12],
    ['再次获得', again + 5, again - 10],
    ['承受连击', last + 2, last - 12],
    ['格挡耗尽', broken + 5, broken - 10],
];
const windows = [
    [gain - 10, stack - 11],
    [stack - 10, stack + 37],
    [hit - 14, expired + 21],
    [last - 17, broken + 27],
];
const labels = ['首次获得　0 → 5', '叠加格挡　5 → 10', '挡住一击　10 → 5', '第二回合　5 → 2 → 0'];
const width = 1380,
    col = 456,
    gap = 6,
    height = 386,
    head = 74;
const bodyCSS =
    '*{box-sizing:border-box;margin:0}body{font:22px/1.5 "Microsoft Yahei",sans-serif;background:#0b1420;color:#f6edde}b,h1,h2{font-family:"Source Han Serif SC",SimSun,serif;font-weight:bold}em{font:normal 26px Cambria,Georgia,serif;letter-spacing:2.5px;color:#dabb86}h2{text-align:center;font-size:29px;letter-spacing:3px}h2 em{margin-right:20px}';
const headings = ids
    .map((id) => '<h2><em>' + id + '</em>' + study.modes[id].name + '</h2>')
    .join('');
function frame(source, n, filter) {
    return ff(
        '-i',
        source + '-hud.mkv',
        '-vf',
        "select='eq(n," + n + ")'," + filter,
        '-frames:v',
        '1',
        '-c:v',
        'png',
        '-f',
        'image2pipe',
        'pipe:1'
    ).toString('base64');
}
async function labelsAndStill() {
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await b.newPage({ viewport: { width, height: 1400 } });
        const strip = async (name, h, html, style) => {
            await p.setContent(
                '<style>' +
                    bodyCSS +
                    'main{width:' +
                    width +
                    'px;height:' +
                    h +
                    'px;display:grid;align-items:center}' +
                    style +
                    '</style><main>' +
                    html +
                    '</main>'
            );
            await p.evaluate(() => document.fonts.ready);
            await p.locator('main').screenshot({ path: file(name + '.png') });
        };
        await strip(
            'plates',
            head,
            headings,
            'main{grid-template-columns:repeat(3,1fr);gap:' +
                gap +
                'px;border-bottom:1px solid #745f43}'
        );
        for (const [i, text] of labels.entries())
            await strip(
                'step-' + i,
                70,
                '<b>' + text + '</b><span>实机局部　·　半速</span>',
                'main{grid-template-columns:1fr auto;padding:0 28px;border-top:1px solid #39485a}b{font-size:26px}span{font-size:23px;color:#b0c3d8}'
            );
        await strip(
            'native-title',
            60,
            '<b>现行版　/　完整战场</b><span>原速　·　同一场战斗</span>',
            'main{grid-template-columns:1fr auto;padding:0 22px;border-top:1px solid #374656}b{font-size:24px}span{font-size:20px;color:#b0c3d8}'
        );
        const cells = [];
        for (const [label, phase, n] of [
            ['首次获得', '前段', gain + 5],
            ['首次获得', '中段', gain + 10],
            ['叠加格挡', '5 → 10', stack + 4],
        ]) {
            cells.push('<div><b>' + label + '</b><span>' + phase + '</span></div>');
            for (const id of ids)
                cells.push(
                    '<img src="data:image/png;base64,' +
                        frame(id, n, 'scale=360:306:flags=lanczos') +
                        '">'
                );
        }
        await p.setContent(
            '<style>' +
                bodyCSS +
                'body{padding:28px 36px}header,footer{display:flex;justify-content:space-between;align-items:center}header{padding-bottom:20px;border-bottom:1px solid #806745}header h1{font-size:30px}header em{margin-right:30px}main{display:grid;grid-template-columns:1fr repeat(3,360px);gap:8px;align-items:center}main h2{margin:14px 0 8px}main div{padding-left:12px}b{font-size:26px}div span{display:block;margin-top:7px}span,footer{color:#adbdce}footer{font-size:19px;margin-top:23px}</style><header><h1><em>THE END</em>防御　/　格挡特效</h1><span>同一面盾　·　同帧对照</span></header><main><div></div>' +
                headings +
                cells.join('') +
                '</main><footer><span>实际战斗局部　/　原盾与读数沿用游戏资源</span><span>每秒 60 帧</span></footer>'
        );
        const bottom = await p.locator('footer').boundingBox();
        await p.screenshot({
            path: file('moments.jpg'),
            quality: 96,
            type: 'jpeg',
            clip: { x: 0, y: 0, width, height: Math.ceil(bottom.y + bottom.height + 26) },
        });
    } finally {
        await b.close();
    }
}

function compose() {
    const size = base.canvas;
    assert.deepEqual(size, [study.width, study.height]);
    const filter =
        ids
            .map(
                (id, i) =>
                    '[' +
                    i +
                    ':v]fps=' +
                    fps +
                    ':start_time=0:round=near,scale=' +
                    col +
                    ':' +
                    height +
                    ':flags=lanczos,setsar=1,format=yuv420p[u' +
                    i +
                    ']'
            )
            .join(';') +
        ';[u0][u1][u2]xstack=inputs=3:layout=0_0|462_0|924_0:fill=0x0b1420[row];[3:v]setsar=1,format=yuv420p[head];[head][row]vstack=inputs=2:shortest=1[grid]';
    ff(
        ...ids.flatMap((id) => ['-i', id + '-hud.mkv']),
        '-loop',
        '1',
        '-framerate',
        String(fps),
        '-i',
        'plates.png',
        '-filter_complex',
        filter,
        '-map',
        '[grid]',
        '-r',
        String(fps),
        '-frames:v',
        String(study.frames),
        ...encode,
        'grid.mp4'
    );
    ff(
        '-i',
        'grid.mp4',
        '-i',
        'base.mp4',
        '-loop',
        '1',
        '-framerate',
        String(fps),
        '-i',
        'native-title.png',
        '-filter_complex',
        '[1:v]scale=1380:862:flags=lanczos,setsar=1[v];[2:v]format=yuv420p,setsar=1[t];[0:v][t][v]vstack=inputs=3:shortest=1[full]',
        '-map',
        '[full]',
        '-frames:v',
        String(study.frames),
        ...encode,
        'compare.mp4'
    );
    const cuts = windows.map(([a, b]) => 'between(n,' + a + ',' + b + ')').join('+');
    ff(
        '-i',
        'grid.mp4',
        '-vf',
        "select='" + cuts + "',setpts=4*N/(" + fps + '*TB),fps=' + fps,
        ...encode,
        'details.mp4'
    );
    let filterGif = '[0:v]split=4[a0][a1][a2][a3];';
    for (let i = 0; i < windows.length; i++) {
        const [from, to] = windows[i];
        filterGif +=
            '[a' +
            i +
            ']trim=start_frame=' +
            from +
            ':end_frame=' +
            (to + 1) +
            ',setpts=PTS-STARTPTS[z' +
            i +
            '];[' +
            (i + 1) +
            ':v]trim=end_frame=' +
            (to - from + 1) +
            ',format=yuv420p,setsar=1[b' +
            i +
            '];[z' +
            i +
            '][b' +
            i +
            ']vstack=inputs=2:shortest=1[c' +
            i +
            '];';
    }
    filterGif +=
        '[c0][c1][c2][c3]concat=n=4:v=1:a=0,setpts=2*N/(' +
        fps +
        '*TB),fps=30,scale=888:-2:flags=lanczos,split[p][q];[p]palettegen=stats_mode=full:reserve_transparent=0[pal];[q][pal]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle[out]';
    ff(
        '-i',
        'grid.mp4',
        ...windows.flatMap((_, i) => [
            '-loop',
            '1',
            '-framerate',
            String(fps),
            '-i',
            'step-' + i + '.png',
        ]),
        '-filter_complex',
        filterGif,
        '-map',
        '[out]',
        '-loop',
        '0',
        'preview.gif'
    );
    for (const [id, n] of [
        ['base', gain + 6],
        ['A', gain + 4],
        ['B', gain + 5],
        ['C', gain + 12],
        ['grid', gain + 6],
    ]) {
        ff(
            '-i',
            id + '.mp4',
            '-vf',
            "select='eq(n," + n + ")',scale=" + (id === 'grid' ? 1380 : 1440) + ':-2:flags=lanczos',
            '-frames:v',
            '1',
            '-q:v',
            '1',
            id + '.jpg'
        );
    }
    fs.writeFileSync(
        file('timing.json'),
        JSON.stringify(
            {
                fps,
                frames: study.frames,
                beats,
                windows,
                gain,
                stack,
                hit,
                expired,
                again,
                last,
                broken,
            },
            null,
            2
        )
    );
}
labelsAndStill()
    .then(compose)
    .catch((e) => {
        console.error(e);
        process.exitCode = 1;
    });
