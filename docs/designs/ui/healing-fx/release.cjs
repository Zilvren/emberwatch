// The inputs are direct crops from the Cocos framebuffer. Add captions outside the HUD only.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const cfg = require('./study.json'),
    sample = require('./live.json');
const file = (n) => path.join(__dirname, n);
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-nostdin', '-hide_banner', '-v', 'error', '-y', '-filter_complex_threads', '4', ...args],
        { cwd: __dirname, windowsHide: true }
    );
const encode = [
    '-an',
    '-c:v',
    'libx264',
    '-crf',
    '14',
    '-preset',
    'fast',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
];
const cuts = sample.commands
    .map(({ frame }) => 'between(n,' + (frame - 12) + ',' + (frame + 51) + ')')
    .join('+');
const hud = 'fps=' + cfg.fps + ",select='" + cuts + "',crop=430:148:2:14";
ff(
    '-i',
    'live-hud.mkv',
    '-filter_complex',
    '[0:v]' +
        hud +
        ',setpts=2*N/(' +
        cfg.fps +
        '*TB),fps=30,scale=620:-2:flags=lanczos,split[s][t];[s]palettegen=stats_mode=full:reserve_transparent=0[pal];[t][pal]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle[v]',
    '-map',
    '[v]',
    '-loop',
    '0',
    'live.gif'
);
ff(
    '-i',
    'live-hud.mkv',
    '-vf',
    hud + ',setpts=4*N/(' + cfg.fps + '*TB),fps=' + cfg.fps + ',scale=860:296:flags=lanczos',
    ...encode,
    'live-slow.mp4'
);
async function compare() {
    const ids = ['A', 'live', 'C'];
    if (!ids.every((id) => fs.existsSync(file(id + '-hud.mkv')))) return;
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await b.newPage({ viewport: { width: 1320, height: 74 } });
        await p.setContent(
            '<style>*{margin:0;box-sizing:border-box}body{background:#0b1624;color:#f5ead4;font:600 24px Cambria,SimSun,serif;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;height:74px;align-items:center;text-align:center;border-bottom:1px solid #735e40}b{color:#e6c18d;font:26px Cambria;letter-spacing:1px;margin-right:15px}small{padding-left:14px;color:#afc3d5;font:20px Cambria}</style><div><b>A</b>血色回流</div><div><b>A + C</b>轻脉动<small>+19%</small></div><div><b>C</b>原脉动<small>+57%</small></div>'
        );
        await p.screenshot({ path: file('release-header.png') });
    } finally {
        await b.close();
    }
    const hudRows = ids
        .map(
            (_, i) =>
                '[' +
                i +
                ':v]fps=' +
                cfg.fps +
                ':start_time=0:round=near,setsar=1,format=yuv420p[u' +
                i +
                ']'
        )
        .join(';');
    const mux =
        hudRows +
        ';[u0][u1][u2]xstack=inputs=3:layout=0_0|442_0|884_0:fill=0x0b1624[row];[3:v]setsar=1,format=yuv420p[top];[top][row]vstack=inputs=2:shortest=1[v]';
    ff(
        ...ids.flatMap((id) => ['-i', id + '-hud.mkv']),
        '-loop',
        '1',
        '-framerate',
        String(cfg.fps),
        '-i',
        'release-header.png',
        '-filter_complex',
        mux,
        '-map',
        '[v]',
        '-frames:v',
        String(cfg.frames),
        ...encode,
        'release-compare.mp4'
    );
    ff(
        '-i',
        'release-compare.mp4',
        '-vf',
        "select='eq(n," + (sample.commands[1].frame + 7) + ")'",
        '-frames:v',
        '1',
        'release-compare.png'
    );
}
compare().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
