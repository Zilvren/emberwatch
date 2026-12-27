// Assemble two synchronized review films. Game pixels come only from the captured runs.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { motion } = require('./motion.js');
const out = __dirname;
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
function ff(args) {
    return execFileSync(ffmpeg, ['-hide_banner', '-v', 'error', '-y', '-nostdin', ...args], {
        cwd: out,
        windowsHide: true,
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
    });
}
const film = JSON.parse(fs.readFileSync(path.join(out, 'validation.json'), 'utf8'));
const { fps, frames } = film.profile;
const start = 30,
    duration = 96,
    slowFrames = duration * 4,
    total = frames + slowFrames;
const variants = Object.entries(motion.labels);
const tone = 'Georgia, "Source Han Serif SC", SimSun, serif';
const panels = [
    {
        id: 'compare',
        w: 824,
        h: 648,
        x: 874,
        y: 326,
        pad: 32,
        space: 24,
        caption: 66,
        heading: 88,
        bottom: 30,
        font: 27,
    },
    {
        id: 'detail',
        w: 450,
        h: 168,
        x: 1184,
        y: 786,
        pad: 22,
        space: 20,
        caption: 51,
        heading: 64,
        bottom: 22,
        font: 20,
    },
];
async function layout(p, d, slow) {
    const { w, h, pad, space, caption, heading, bottom, font } = d;
    const W = pad * 2 + w * 2 + space,
        H = heading + (h + caption) * 2 + bottom;
    const blocks = variants
        .map(([key, label]) => '<article><b>' + key + '</b><span>' + label + '</span></article>')
        .join('');
    const html =
        '<meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#111a26;color:#eee6d6;font:' +
        font +
        'px ' +
        tone +
        ';padding:0 ' +
        pad +
        'px}header{height:' +
        heading +
        'px;display:flex;align-items:center;gap:1.4em;border-bottom:1px solid #4d4e4e}header b{font:normal .93em Georgia;letter-spacing:.16em;color:#eac992}header span{letter-spacing:.06em}header small{color:#bbd2df;margin-left:auto;font:normal .94em ' +
        tone +
        '}main{display:grid;grid-template-columns:' +
        w +
        'px ' +
        w +
        'px;column-gap:' +
        space +
        'px}article{height:' +
        (caption + h) +
        'px;display:flex;align-items:baseline;gap:1em;line-height:' +
        caption +
        'px}article b{color:#e2bc83;font-family:Georgia;font-weight:400;font-size:1.09em}</style><header><b>THE END</b><span>破局　·　两次命中</span><small>' +
        (slow ? '¼ ×　慢放' : '1 ×　原速') +
        '</small></header><main>' +
        blocks +
        '</main>';
    await p.setViewportSize({ width: W, height: H });
    await p.setContent(html);
    await p.evaluate(() => document.fonts.ready);
    const name = d.id + (slow ? '-slow' : '-normal') + '.png';
    await p.screenshot({ path: path.join(out, name) });
    return name;
}
function assemble(d, plates, encoder) {
    const { id, w, h, x, y, pad, space, caption, heading } = d;
    const input = variants.flatMap(([key]) => ['-i', key + '.mp4']);
    for (const name of plates) input.push('-loop', '1', '-framerate', String(fps), '-i', name);
    const chains = [
        '[4:v]trim=end_frame=' + frames + ',setpts=PTS-STARTPTS,format=yuv420p[plate1]',
        '[5:v]trim=end_frame=' + slowFrames + ',setpts=PTS-STARTPTS,format=yuv420p[plate2]',
        '[plate1][plate2]concat=n=2:v=1:a=0,fps=' + fps + '[board0]',
    ];
    for (let i = 0; i < 4; i++) {
        const atX = pad + (i % 2) * (w + space),
            atY = heading + caption + Math.floor(i / 2) * (h + caption);
        chains.push(
            '[' +
                i +
                ':v]crop=' +
                w +
                ':' +
                h +
                ':' +
                x +
                ':' +
                y +
                ',setsar=1,settb=1/' +
                fps +
                ',setpts=N,split[n' +
                i +
                '][s' +
                i +
                ']',
            '[s' +
                i +
                ']trim=start_frame=' +
                start +
                ':end_frame=' +
                (start + duration + 1) +
                ',setpts=4*(PTS-STARTPTS),fps=' +
                fps +
                ',trim=end_frame=' +
                slowFrames +
                '[slow' +
                i +
                ']',
            '[n' + i + '][slow' + i + ']concat=n=2:v=1:a=0,fps=' + fps + '[clip' + i + ']',
            '[board' +
                i +
                '][clip' +
                i +
                ']overlay=x=' +
                atX +
                ':y=' +
                atY +
                ':shortest=1[board' +
                (i + 1) +
                ']'
        );
    }
    const codec =
        encoder === 'h264_nvenc'
            ? [
                  '-c:v',
                  'h264_nvenc',
                  '-preset',
                  'p5',
                  '-rc',
                  'vbr',
                  '-cq',
                  '21',
                  '-b:v',
                  id === 'detail' ? '2400k' : '8000k',
                  '-maxrate',
                  id === 'detail' ? '3500k' : '12M',
                  '-bufsize',
                  id === 'detail' ? '5M' : '18M',
                  '-g',
                  '120',
                  '-bf',
                  '3',
              ]
            : ['-c:v', 'libx264', '-preset', 'fast', '-crf', '15'];
    ff([
        ...input,
        '-filter_complex',
        chains.join(';'),
        '-map',
        '[board4]',
        '-an',
        '-r',
        String(fps),
        '-frames:v',
        String(total),
        ...codec,
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        id + '.mp4',
    ]);
    const frame = (n, name) =>
        ff(['-i', id + '.mp4', '-vf', "select='eq(n," + n + ")'", '-frames:v', '1', name + '.png']);
    frame(54, id === 'compare' ? 'poster' : 'overview');
    frame(72, id + '-second');
    frame(272, id + '-check');
    console.log(id, fs.statSync(path.join(out, id + '.mp4')).size);
}
async function main() {
    const encoders = ff(['-encoders']);
    const encoder =
        process.env.HUD_VIDEO_ENCODER || (encoders.includes('libx264 ') ? 'libx264' : 'h264_nvenc');
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await b.newPage();
        for (const d of panels) {
            const plates = [await layout(p, d, false), await layout(p, d, true)];
            assemble(d, plates, encoder);
        }
    } finally {
        await b.close();
    }
    ff([
        '-i',
        'detail.mp4',
        '-filter_complex',
        'fps=15,scale=800:-2:flags=lanczos,split[stats][raw];[stats]palettegen=stats_mode=full:max_colors=128[pal];[raw][pal]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
        '-an',
        '-loop',
        '0',
        'detail.gif',
    ]);
    console.log('inline preview', fs.statSync(path.join(out, 'detail.gif')).size);
}
main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
});
