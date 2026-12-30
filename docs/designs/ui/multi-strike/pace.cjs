// Optional A/B recording of the cadence revision. Inputs are aligned by real card play frame.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright'),
    { execFileSync } = require('node:child_process');
const path = require('node:path'),
    fs = require('node:fs'),
    assert = require('node:assert/strict');
const { fps } = require('./study.json');
const at = (name) => path.join(__dirname, name);
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-hide_banner', '-v', 'error', '-y', '-nostdin', '-filter_complex_threads', '4', ...args],
        { cwd: __dirname, windowsHide: true }
    );
const codec = [
    '-an',
    '-c:v',
    'libx264',
    '-crf',
    '14',
    '-preset',
    'fast',
    '-threads',
    '4',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
];
(async () => {
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await b.newPage({ viewport: { width: 988, height: 72 } });
        for (const id of ['x3', 'x8']) {
            const [before, now] = ['before-speed/', ''].map((dir) =>
                JSON.parse(fs.readFileSync(at(dir + id + '.json'), 'utf8'))
            );
            assert.equal(before.start, now.start);
            assert.equal(before.end, now.end);
            const first = now.blades[0].frame;
            assert.equal(first, before.blades[0].frame);
            const end = before.blades.at(-1).frame + 29;
            const tags = [before, now].map((data, i) => {
                const span = data.blades.at(-1).frame - first;
                return (
                    '<div><b>' +
                    (i ? '调整后' : '调整前') +
                    '</b><span>' +
                    data.blades.length +
                    ' 段 · 首尾相隔 ' +
                    span +
                    ' 帧</span></div>'
                );
            });
            await p.setContent(
                '<style>*{box-sizing:border-box;margin:0}body{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:#0b1521;color:#f6ead7;height:72px;border-bottom:1px solid #736147}div{display:flex;align-items:center;justify-content:space-between;padding:0 21px;font:26px SimSun}span{font:20px Cambria,SimSun;color:#bdcde4}div:last-child b{color:#efc78f}</style>' +
                    tags.join('')
            );
            await p.screenshot({ path: at(id + '-pace-head.png') });
            const cuts = [0, 1]
                .map(
                    (i) =>
                        '[' +
                        i +
                        ':v]crop=784:960:1688:316,scale=492:602:flags=lanczos,setsar=1,format=yuv420p[v' +
                        i +
                        ']'
                )
                .join(';');
            const mux =
                cuts +
                ';[v0][v1]xstack=inputs=2:layout=0_0|496_0:fill=0x0b1521[g];[2:v]trim=end_frame=' +
                end +
                ',format=yuv420p,setsar=1[t];[t][g]vstack=inputs=2:shortest=1,trim=start_frame=' +
                (first - 10) +
                ':end_frame=' +
                end +
                ',setpts=4*N/(' +
                fps +
                '*TB),fps=' +
                fps +
                '[out]';
            ff(
                '-i',
                'before-speed/' + id + '.mp4',
                '-i',
                id + '.mp4',
                '-loop',
                '1',
                '-framerate',
                String(fps),
                '-i',
                id + '-pace-head.png',
                '-filter_complex',
                mux,
                '-map',
                '[out]',
                ...codec,
                id + '-pace.mp4'
            );
        }
        ff(
            '-i',
            'x3-pace.mp4',
            '-i',
            'x8-pace.mp4',
            '-filter_complex',
            '[0:v][1:v]concat=n=2:v=1:a=0,fps=' + fps + '[v]',
            '-map',
            '[v]',
            ...codec,
            'pace.mp4'
        );
    } finally {
        await b.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
