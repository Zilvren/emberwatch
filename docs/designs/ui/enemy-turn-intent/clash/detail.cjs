// The 04A symbols here are captured directly from the game's 2x render target, before downsampling.
if (require.main === module)
    require('../../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright'),
    { execFileSync } = require('node:child_process'),
    path = require('node:path');
const { options, detail, fps } = require('./study.json'),
    ids = Object.keys(options);
const ff = (...args) =>
    execFileSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-v', 'error', '-y', '-nostdin', ...args], {
        cwd: __dirname,
        windowsHide: true,
    });
async function main() {
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await b.newPage({
            viewport: { width: ids.length * (detail.width + 2), height: 58 },
        });
        await p.setContent(
            `<style>*{margin:0;box-sizing:border-box}
 body{background:#0b1521;color:#faecd7;font:600 25px SimSun;display:flex;height:58px}
 b{font:600 25px Cambria;color:#ebc282}
 div{width:25%;display:flex;gap:16px;align-items:center;justify-content:center;border-bottom:1px solid #947a53}
 </style>` +
                ids
                    .map(
                        (id) =>
                            '<div><b>' +
                            (id === 'base' ? '00' : id) +
                            '</b>' +
                            options[id].name +
                            '</div>'
                    )
                    .join('')
        );
        await p.screenshot({ path: path.join(__dirname, 'sword-titles.png') });
    } finally {
        await b.close();
    }
    const inputs = ids.flatMap((k) => ['-framerate', String(fps), '-i', 'detail/' + k + '-%d.png']);
    const filter =
        ids.map((id, i) => '[' + i + ':v]pad=iw+2:ih:0:0:0x0b1521[a' + i + '];').join('') +
        '[a0][a1][a2][a3]hstack=inputs=4[reel];[4:v][reel]vstack=shortest=1,format=yuv420p[full]';
    ff(
        ...inputs,
        '-loop',
        '1',
        '-framerate',
        String(fps),
        '-i',
        'sword-titles.png',
        '-filter_complex',
        filter,
        '-map',
        '[full]',
        '-frames:v',
        String(detail.frames),
        '-an',
        '-crf',
        '11',
        '-c:v',
        'libx264',
        'close.mp4'
    );
    ff(
        '-i',
        'close.mp4',
        '-vf',
        'setpts=6*(PTS-STARTPTS),fps=10,split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
        '-loop',
        '0',
        'close.gif'
    );
    ff(
        '-stream_loop',
        '2',
        '-i',
        'close.mp4',
        '-vf',
        'setpts=4*(PTS-STARTPTS),fps=30',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '12',
        '-movflags',
        '+faststart',
        'close-slow.mp4'
    );
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
