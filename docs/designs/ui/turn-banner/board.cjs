if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict'),
    { execFileSync } = require('node:child_process'),
    { chromium } = require('playwright');
const cfg = require('./study.json'),
    ids = Object.keys(cfg.options);
const file = (name) => path.join(__dirname, name);
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-y', '-v', 'error', '-nostdin', '-filter_complex_threads', '3', ...args],
        { cwd: __dirname, windowsHide: true }
    );
function verify() {
    const samples = ids.map((id) => require('./' + id + '.json')),
        base = samples[0];
    const frames = (r) => r.marks.map(({ banner, ...rest }) => rest);
    const enemy = base.events.find((e) => e.event === 'enemy').frame,
        player = base.events.find((e) => e.event === 'player').frame;
    const act = base.marks.find((m) => m.badges[0][0] === 'windup').frame;
    const lastHit = base.marks.find((m) => m.badges[1][0] === 'contact').frame;
    const lastDraw = base.marks.findLast((m) => m.draws > 0).frame;
    assert(
        player > lastHit &&
            base.marks[player].button &&
            !base.marks[player].busy &&
            base.marks[player].draws
    );
    for (const r of samples) {
        assert.equal(r.marks.length, cfg.frames);
        assert.equal(r.start, base.start);
        assert.equal(r.end, base.end);
        assert.deepEqual(r.events, base.events);
        assert.deepEqual(frames(r), frames(base));
        if (r === base) {
            assert(r.marks.every((m) => !m.banner));
            continue;
        }
        assert(r.marks[enemy + 14].banner[1] === 255);
        assert.equal(r.marks[player + 14].banner[4], '第 ' + base.marks[player].turn + ' 回合');
        assert(r.marks.slice(act, player).every((m) => m.banner[1] === 0));
        assert(r.marks.slice(lastDraw + 1).every((m) => m.banner[1] === 0));
        assert.deepEqual(
            r.marks.map((m) => m.banner),
            samples[1].marks.map((m) => m.banner)
        );
    }
    const timing = {
        fps: cfg.fps,
        frames: cfg.frames,
        start: base.start,
        end: base.end,
        events: base.events,
        enemy,
        act,
        lastHit,
        player,
        lastDraw,
        moments: [
            ['敌方提示', enemy + 15],
            ['交锋', lastHit],
            ['玩家提示', player + 16],
            ['抽牌完成', lastDraw + 1],
        ],
    };
    fs.writeFileSync(file('timing.json'), JSON.stringify(timing, null, 2));
    console.log('All four versions match the original for every frame', timing);
    return timing;
}
async function main() {
    const t = verify(),
        [x, y, w, h] = cfg.crop;
    const b = await chromium.launch({ channel: 'chrome' });
    try {
        const p = await b.newPage({ viewport: { width: 2 * w + 4, height: 52 } });
        for (const row of [0, 1]) {
            await p.setContent(
                `<style>*{margin:0;box-sizing:border-box}body{height:52px;background:#0a1422;display:flex;font:600 23px SimSun;color:#f5ead6;gap:4px}div{flex:1;border-bottom:1px solid #917653;display:flex;align-items:center;padding:0 22px;gap:16px}b{font:600 25px Cambria;color:#edcb91}span{font:16px "Microsoft YaHei";margin-left:auto;color:#acc1d5}</style>` +
                    ids
                        .slice(row * 2, row * 2 + 2)
                        .map(
                            (k) =>
                                '<div><b>' +
                                (k === 'base' ? '00' : k) +
                                '</b>' +
                                cfg.options[k].name +
                                '<span>' +
                                cfg.options[k].note +
                                '</span></div>'
                        )
                        .join('')
            );
            await p.screenshot({ path: file('header-' + row + '.png') });
        }
    } finally {
        await b.close();
    }
    const inputs = ids.flatMap((k) => ['-i', k + '.mp4']);
    for (const i of [0, 1])
        inputs.push('-loop', '1', '-framerate', String(cfg.fps), '-i', 'header-' + i + '.png');
    const f =
        ids
            .map(
                (k, i) =>
                    '[' +
                    i +
                    ':v]crop=' +
                    [w, h, x, y].join(':') +
                    (i % 2 ? '' : ',pad=iw+4:ih:0:0:0x0a1422') +
                    '[p' +
                    i +
                    '];'
            )
            .join('') +
        '[p0][p1]hstack[top];[p2][p3]hstack[bottom];[4:v][top][5:v][bottom]vstack=inputs=4:shortest=1,format=yuv420p[out]';
    ff(
        ...inputs,
        '-filter_complex',
        f,
        '-map',
        '[out]',
        '-frames:v',
        String(cfg.frames),
        '-an',
        '-c:v',
        'libx264',
        '-crf',
        '13',
        '-preset',
        'fast',
        '-threads',
        '5',
        '-movflags',
        '+faststart',
        'comparison.mp4'
    );
    const still = (n, name) =>
        ff(
            '-i',
            'comparison.mp4',
            '-vf',
            'select=eq(n\\,' + n + ')',
            '-frames:v',
            '1',
            '-q:v',
            '2',
            name + '.jpg'
        );
    still(t.player + 16, 'board');
    still(t.enemy + 15, 'enemy');
    ff(
        '-i',
        'comparison.mp4',
        '-vf',
        'fps=18,scale=920:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
        '-loop',
        '0',
        'comparison.gif'
    );
    ff(
        '-i',
        'B.mp4',
        '-vf',
        'select=eq(n\\,' + (t.player + 16) + ')',
        '-frames:v',
        '1',
        '-q:v',
        '2',
        'full.jpg'
    );
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
