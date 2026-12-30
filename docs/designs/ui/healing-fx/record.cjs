// Capture real Web Desktop frames. Each variant gets an isolated browser context and the same actions.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright'),
    { execFileSync } = require('node:child_process'),
    fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict'),
    { createHash } = require('node:crypto');
const serve = require('./serve.cjs'),
    study = require('./study.json');
const file = (name) => path.join(__dirname, name),
    digest = (data) => createHash('sha256').update(data).digest('hex');

async function capture({ fps, width, height, frames }) {
    if (window.healError) throw Error(healError);
    const run = window.healRun,
        game = window.__survivalGame;
    const canvas = cc.game.canvas,
        target = new OffscreenCanvas(width, height),
        ctx = target.getContext('2d', { alpha: false });
    ctx.imageSmoothingQuality = 'high';
    const chunks = [],
        times = [],
        marks = [];
    // Keep the tiny HUD region lossless before the full-frame H.264 encode.
    const detail = new OffscreenCanvas(436, 210),
        crop = detail.getContext('2d', { alpha: false });
    const samples = [];
    let failure;
    const codec = {
        codec: 'avc1.640034',
        width,
        height,
        bitrate: 31600000,
        framerate: fps,
        latencyMode: 'realtime',
        avc: { format: 'annexb' },
    };
    if (!(await VideoEncoder.isConfigSupported(codec)).supported)
        throw Error('Unsupported H.264 profile');
    const encoder = new VideoEncoder({
        output: (chunk) => {
            const bytes = new Uint8Array(chunk.byteLength);
            chunk.copyTo(bytes);
            chunks.push(bytes);
            times.push(chunk.timestamp);
        },
        error: (e) => {
            failure = e;
        },
    });
    encoder.configure(codec);
    cc.game.pause();
    try {
        const tick = () => cc.director.tick(1 / fps);
        for (let i = 0; i < 16; i++) tick();
        const start = JSON.stringify(game.exportState());
        const anchor = run.sample().anchor,
            zoom = width / 1440;
        const x = Math.round(anchor[0] * zoom - detail.width / 2),
            y = Math.round(height - anchor[1] * zoom - 87);
        for (let i = 0; i < frames; i++) {
            while (encoder.encodeQueueSize > 4 && !failure)
                await new Promise((r) => setTimeout(r, 3));
            if (failure) throw failure;
            run.advance(i);
            tick();
            marks.push(run.sample());
            ctx.drawImage(canvas, 0, 0, width, height);
            if (run.id !== 'base') {
                crop.drawImage(
                    target,
                    x,
                    y,
                    detail.width,
                    detail.height,
                    0,
                    0,
                    detail.width,
                    detail.height
                );
                samples.push(detail.convertToBlob({ type: 'image/png' }));
            }
            const frame = new VideoFrame(target, {
                timestamp: Math.round((i * 1e6) / fps),
                duration: Math.round(1e6 / fps),
            });
            encoder.encode(frame, { keyFrame: i % fps === 0 });
            frame.close();
        }
        await encoder.flush();
        if (failure) throw failure;
        const encode = (items) =>
            new Promise((resolve, reject) => {
                const r = new FileReader();
                r.onload = () => resolve(r.result.split(',')[1]);
                r.onerror = reject;
                r.readAsDataURL(new Blob(items));
            });
        return {
            movie: await encode(chunks),
            detail: samples.length ? await encode(await Promise.all(samples)) : null,
            times,
            marks,
            commands: run.commands,
            events: run.events,
            start,
            end: JSON.stringify(game.exportState()),
            canvas: [canvas.width, canvas.height],
        };
    } finally {
        encoder.close();
        cc.game.resume();
    }
}

function verify(id, r, errors) {
    assert.deepEqual(errors, []);
    const { fps, frames, first, gap } = study;
    assert.deepEqual(r.canvas, [study.width, study.height]);
    assert.equal(r.times.length, frames);
    assert(r.times.every((t, i) => t === Math.round((i * 1e6) / fps)));
    assert.deepEqual(
        r.commands.map((e) => e.frame),
        [first, first + gap]
    );
    assert.deepEqual(
        r.commands.map((e) => e.kind),
        study.cards
    );
    assert.deepEqual(
        r.commands.map((e) => [e.before, e.after, e.heal, e.energy]),
        [
            [43, 46, 3, 1],
            [46, 56, 10, 0],
        ]
    );
    if (id === 'live') assert.deepEqual(r.events, []);
    else
        assert.deepEqual(
            r.events.map((e) => e.text),
            ['+3 血量', '+10 血量']
        );
    const last = r.marks.at(-1);
    assert(last.hp === 56 && !last.busy && last.phase === 'battle');
    assert.equal(last.fx, null);
    assert.equal(last.scale, 1);
    assert.equal(last.range, 0.875);
    assert.equal(r.marks.length, frames);
    for (const f of r.marks) {
        assert.equal(f.hud, f.hp);
        assert.equal(f.amount, String(f.hp));
        assert(f.range <= f.hp / f.max + 0.001);
        if (f.fx && id !== 'live') assert(f.fx.from <= f.fx.edge && f.fx.edge <= f.fx.to);
    }
    const report = {
        id,
        canvas: r.canvas,
        start: digest(r.start),
        end: digest(r.end),
        commands: r.commands,
        events: r.events,
        marks: r.marks,
        errors,
    };
    fs.writeFileSync(file(id + '.json'), JSON.stringify(report));
    if (id === 'base') {
        assert(r.marks.some((f) => f.original.includes('HealBurst')));
        assert(r.marks.every((f) => f.fx === null));
        return;
    }
    assert(r.marks.every((f) => !f.original.length));
    if (id === 'live') {
        const { healing } = require('../../../../assets/config/presentation/motion.json');
        const high = Math.max(...r.marks.map((f) => f.fx?.sy ?? 1));
        assert(Math.abs(1 + healing.pulse - high) < 0.003, 'incorrect pulse height');
        if (fs.existsSync(file('A.json'))) {
            const a = JSON.parse(fs.readFileSync(file('A.json'), 'utf8'));
            for (const [n, m] of r.marks.entries()) {
                const expected = a.marks[n];
                assert.equal(expected.hp, m.hp);
                assert.equal(expected.amount, m.amount);
                assert.equal(expected.energy, m.energy);
                assert(
                    Math.abs(expected.scale - m.scale) < 0.002 &&
                        Math.abs(expected.range - m.range) < 0.002,
                    'lost A at ' + n
                );
            }
        }
    } else {
        const baseline = JSON.parse(fs.readFileSync(file('base.json'), 'utf8'));
        for (const k of ['start', 'end', 'commands', 'events', 'canvas'])
            assert.deepEqual(report[k], baseline[k], id + ' changed ' + k);
        const native = ({ range, original, fx, scale, ...row }) => row;
        for (const [i, f] of r.marks.entries())
            assert.deepEqual(
                native(f),
                native(baseline.marks[i]),
                id + ' changed gameplay or actor pose at frame ' + i
            );
    }
    for (const { frame } of r.commands) {
        const segment = r.marks.slice(frame, frame + gap);
        assert(segment[0].fx && !segment.at(-1).fx);
        assert(segment.every((f, i) => !i || f.range >= segment[i - 1].range));
    }
}
async function take(browser, url, id) {
    const p = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'no-preference',
        deviceScaleFactor: 1,
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    try {
        await p.goto(url + 'play.html?mode=' + id + '&capture=1');
        await p.waitForFunction(() => window.healRun || window.healError, null, {
            timeout: 55000,
        });
        await p.waitForTimeout(460);
        const r = await p.evaluate(capture, study);
        verify(id, r, errors);
        if (r.detail)
            execFileSync(
                process.env.FFMPEG_PATH || 'ffmpeg',
                [
                    '-y',
                    '-v',
                    'error',
                    '-framerate',
                    String(study.fps),
                    '-f',
                    'image2pipe',
                    '-c:v',
                    'png',
                    '-i',
                    'pipe:0',
                    '-an',
                    '-c:v',
                    'copy',
                    file(id + '-hud.mkv'),
                ],
                { windowsHide: true, input: Buffer.from(r.detail, 'base64') }
            );
        execFileSync(
            process.env.FFMPEG_PATH || 'ffmpeg',
            [
                '-y',
                '-v',
                'error',
                '-r',
                String(study.fps),
                '-f',
                'h264',
                '-i',
                'pipe:0',
                '-an',
                '-c:v',
                'copy',
                '-movflags',
                '+faststart',
                file(id + '.mp4'),
            ],
            { windowsHide: true, input: Buffer.from(r.movie, 'base64') }
        );

        console.log(
            id,
            r.times.length,
            'frames',
            r.marks.filter((f) => f.fx).length,
            'effect frames',
            r.commands.map((c) => c.heal),
            'healing',
            r.marks.at(-1).hp
        );
    } finally {
        await p.close();
    }
}
(async () => {
    const ids = process.argv.slice(2);
    if (!ids.length) ids.push(...Object.keys(study.modes));
    const live = ids.length === 1 && ids[0] === 'live';
    const s = await serve(0, live),
        b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const id of ids) {
            assert(live || Object.hasOwn(study.modes, id));
            await take(b, s.url, id);
        }
    } finally {
        await b.close();
        s.server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
