// Build matching, frame-synchronous crops of the same target. No extra strokes or numbers.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright'),
    cfg = require('./study.json'),
    fs = require('node:fs'),
    path = require('node:path'),
    { execFileSync } = require('node:child_process');
const file = (name) => path.join(__dirname, name),
    ids = cfg.display.map((x) => 'x' + x),
    { fps, frames } = cfg;
const read = (name) => JSON.parse(fs.readFileSync(file(name + '.json'), 'utf8'));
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
    '-preset',
    'fast',
    '-crf',
    '14',
    '-threads',
    '5',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
];
const samples = [...cfg.samples.map((n) => 'x' + n), 'fist', 'all', 'dyed'];
const recordings = Object.fromEntries(
    samples.map((id) => {
        const r = read(id);
        return [
            id,
            {
                ...r.details,
                bars: r.marks[0].bars,
                final: r.marks.at(-1).bars,
                beats: r.blades.map((c) => c.frame),
                peak: r.peak,
                amounts: r.contacts.map((c) => c.loss),
            },
        ];
    })
);
function crop(id) {
    const bar = recordings[id].bar;
    return 'crop=784:960:' + Math.round(bar - 187) * 2 + ':316';
}
async function header() {
    const b = await chromium.launch({ channel: 'chrome' }),
        p = await b.newPage({ viewport: { width: 1284, height: 76 } });
    try {
        await p.setContent(
            '<style>*{margin:0;box-sizing:border-box}body{color:#f9eddc;background:#0b1521;display:grid;height:76px;border-bottom:1px solid #886f4b;grid-template-columns:repeat(3,1fr);gap:6px}div{display:flex;align-items:center;gap:15px;font:bold 24px SimSun;padding:0 23px}span{margin-left:auto;font:21px Cambria;color:#bacde3}b{color:#f0ca8d;font:31px Cambria}</style>' +
                ids
                    .map((k) => {
                        const s = recordings[k];
                        return (
                            '<div><b>' +
                            s.count +
                            ' 段</b>' +
                            s.name +
                            '<span>' +
                            s.bars[0] +
                            ' → ' +
                            s.final[0] +
                            '</span></div>'
                        );
                    })
                    .join('')
        );
        await p.screenshot({ path: file('heading.png') });
    } finally {
        await b.close();
    }
}
async function main() {
    await header();
    const rows = ids
        .map(
            (k, i) =>
                '[' +
                i +
                ':v]' +
                crop(k) +
                ',scale=424:520:flags=lanczos,format=yuv420p,setsar=1[c' +
                i +
                ']'
        )
        .join(';');
    const join =
        rows +
        ';[c0][c1][c2]xstack=inputs=3:layout=0_0|430_0|860_0:fill=0x0b1521[row];[3:v]trim=end_frame=' +
        frames +
        ',format=yuv420p,setsar=1[head];[head][row]vstack=inputs=2:shortest=1[v]';
    ff(
        ...ids.flatMap((k) => ['-i', k + '.mp4']),
        '-loop',
        '1',
        '-framerate',
        String(fps),
        '-i',
        'heading.png',
        '-filter_complex',
        join,
        '-map',
        '[v]',
        '-frames:v',
        String(frames),
        ...codec,
        'grid.mp4'
    );
    const first = recordings[ids[0]].beats[0],
        last = Math.max(...ids.map((k) => recordings[k].beats.at(-1)));
    const cut = 'trim=start_frame=' + (first - 7) + ':end_frame=' + (last + 31);
    ff(
        '-i',
        'grid.mp4',
        '-vf',
        cut + ',setpts=4*N/(' + fps + '*TB),fps=' + fps,
        ...codec,
        'slow.mp4'
    );
    const gif =
        '[0:v]' +
        cut +
        ',setpts=2*N/(' +
        fps +
        '*TB),fps=30,scale=786:-2:flags=lanczos,split[p][q];[p]palettegen=stats_mode=full:reserve_transparent=0[pal];[q][pal]paletteuse=dither=none:diff_mode=rectangle[v]';
    ff('-i', 'grid.mp4', '-filter_complex', gif, '-map', '[v]', '-loop', '0', 'series.gif');
    const full = [...ids, 'x12', 'fist', 'all'];
    ff(
        ...full.flatMap((k) => ['-i', k + '.mp4']),
        '-filter_complex',
        full.map((_, i) => '[' + i + ':v]').join('') +
            'concat=n=' +
            full.length +
            ':a=0:v=1,fps=' +
            fps +
            ',scale=1440:900:flags=lanczos[v]',
        '-map',
        '[v]',
        ...codec,
        'compare.mp4'
    );
    for (const k of ['grid', ...samples]) {
        const n = k === 'grid' ? last + 1 : recordings[k].beats.at(-1) + 1;
        ff(
            '-i',
            k + '.mp4',
            '-vf',
            "select='eq(n," + n + ")',scale=" + (k === 'grid' ? 1284 : 1440) + ':-2:flags=lanczos',
            '-frames:v',
            '1',
            '-q:v',
            '1',
            k + '.jpg'
        );
    }
    const beats = recordings.x8.beats.map((n, i) => n + (i < 6 ? 1 : 2));
    ff(
        '-i',
        'x8.mp4',
        '-vf',
        "select='" +
            beats.map((n) => 'eq(n,' + n + ')').join('+') +
            "'," +
            crop('x8') +
            ',scale=332:406:flags=lanczos,tile=4x2:padding=4:color=0x0b1521',
        '-frames:v',
        '1',
        '-q:v',
        '1',
        'moments.jpg'
    );
    fs.writeFileSync(file('timing.json'), JSON.stringify({ fps, frames, recordings }, null, 2));
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
