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
    if (window.seriesError) throw Error(seriesError);
    const run = window.seriesRun,
        game = window.__survivalGame;
    const canvas = cc.game.canvas,
        target = new OffscreenCanvas(width, height),
        ctx = target.getContext('2d', { alpha: false });
    ctx.imageSmoothingQuality = 'high';
    const chunks = [],
        times = [],
        marks = [];
    let failure;
    const codec = {
        codec: 'avc1.640034',
        width,
        height,
        bitrate: 45000000,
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
        const details = run.details();
        const start = JSON.stringify(game.exportState());
        for (let i = 0; i < frames; i++) {
            while (encoder.encodeQueueSize > 4 && !failure)
                await new Promise((r) => setTimeout(r, 3));
            if (failure) throw failure;
            run.advance(i);
            tick();
            marks.push(run.sample());
            ctx.drawImage(canvas, 0, 0, width, height);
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
            times,
            marks,
            contacts: run.contacts,
            details,
            blades: run.blades,
            start,
            end: JSON.stringify(game.exportState()),
            canvas: [canvas.width, canvas.height],
        };
    } finally {
        encoder.close();
        cc.game.resume();
    }
}
function verify(id, result, errors) {
    const { details, marks, contacts, blades, canvas, times } = result;
    const last = marks.at(-1),
        first = marks[0];
    const n = id === 'fist' ? 3 : id === 'all' ? 2 : id === 'dyed' ? 5 : Number(id.slice(1));
    const x = id === 'all' ? 1 : n;
    assert.deepEqual(errors, []);
    assert.deepEqual(canvas, [study.width, study.height]);
    assert.equal(times.length, study.frames);
    assert(times.every((v, i) => v === Math.round((i * 1e6) / study.fps)));
    assert.equal(details.count, x);
    assert.equal(blades.length, n);
    assert.equal(contacts.length, id === 'fist' ? 1 : n);
    assert.equal(first.live, 0);
    assert.equal(last.live + last.waiting, 0);
    assert(!last.busy && !last.floats.length);
    assert.deepEqual(last.hp, last.bars);
    if (id !== 'fist') {
        assert.deepEqual(
            blades.map((b) => [b.slot, b.frame]),
            contacts.map((h) => [h.slot, h.frame])
        );
    }
    if (id === 'all')
        assert.deepEqual(
            blades.map((b) => b.slot),
            [0, 1]
        );
    if (n >= 2 && id !== 'all') {
        assert.equal(blades.at(-1).part, 'heavy');
        assert.equal(blades.at(-2).part, 'opening');
    }
    for (const blade of blades) assert(blade.distance <= blade.radius + 0.001);
    for (const [slot, hp] of last.hp.entries())
        assert.equal(
            first.hp[slot] - hp,
            contacts.filter((h) => h.slot === slot).reduce((sum, h) => sum + h.loss, 0)
        );
    for (const hit of contacts) assert.equal(marks[hit.frame].bars[hit.slot], hit.hp);
    if (n >= 3) {
        for (const field of ['reach', 'retreat', 'lifetime'])
            assert.equal(
                new Set(blades.map((b) => b[field])).size,
                1,
                field + ' should be constant'
            );
        const spacing = blades.slice(1).map((b, i) => b.frame - blades[i].frame);
        assert(Math.max(...spacing) - Math.min(...spacing) <= 1, 'uneven series cadence');
        assert(blades.at(-1).width > blades[0].width);
    }
    const peak = Math.max(...marks.map((f) => f.live));
    assert(peak <= 2);
    const info = {
        id,
        details,
        start: digest(result.start),
        end: digest(result.end),
        canvas,
        errors,
        peak,
        contacts,
        blades,
        marks,
    };
    fs.writeFileSync(file(id + '.json'), JSON.stringify(info));
    return info;
}
async function take(b, url, id) {
    const p = await b.newPage({
            viewport: { width: 1440, height: 900 },
            reducedMotion: 'no-preference',
            deviceScaleFactor: 1,
        }),
        errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    try {
        const mode = id.startsWith('x') ? 'ramp' : id,
            count = mode === 'ramp' ? Number(id.slice(1)) : 5;
        await p.goto(url + 'play.html?capture=1&mode=' + mode + '&x=' + count);
        await p.waitForFunction(() => window.seriesError || window.seriesRun, null, {
            timeout: 60000,
        });
        await p.waitForTimeout(320);
        const r = await p.evaluate(capture, study);
        const info = verify(id, r, errors);
        execFileSync(
            process.env.FFMPEG_PATH || 'ffmpeg',
            [
                '-v',
                'error',
                '-y',
                '-nostdin',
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
            { input: Buffer.from(r.movie, 'base64'), windowsHide: true }
        );
        console.log(
            id,
            info.details.name,
            'cuts',
            info.blades.map((b) => b.frame).join(','),
            'peak',
            info.peak,
            'HP',
            info.marks.at(-1).hp
        );
    } catch (e) {
        console.error(id, errors);
        throw e;
    } finally {
        await p.close();
    }
}
(async () => {
    const list = process.argv.slice(2);
    if (!list.length) list.push(...study.samples.map((x) => 'x' + x), 'fist', 'all', 'dyed');
    const s = await serve(),
        b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const id of list) {
            if (!/^(x[1-9][0-9]?|fist|all|dyed)$/.test(id)) throw Error('Unknown sample');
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
