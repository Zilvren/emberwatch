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
    if (window.doubleError) throw Error(doubleError);
    const run = window.doubleRun,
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
            cues: run.cues,
            start,
            end: JSON.stringify(game.exportState()),
            canvas: [canvas.width, canvas.height],
        };
    } finally {
        encoder.close();
        cc.game.resume();
    }
}

// Test the *geometry*, not just the number of live nodes. Two truncated tails need not cross.
function intersect([a, b]) {
    const vec = (s) => [Math.cos((s.angle * Math.PI) / 180), Math.sin((s.angle * Math.PI) / 180)];
    const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
    const u = vec(a),
        v = vec(b),
        delta = [b.x - a.x, b.y - a.y],
        det = cross(u, v);
    if (Math.abs(det) < 0.0001) return false;
    const internal = (p, t) => p.blade[0] < t && t < p.blade[1] && p.blade[2] > 1;
    return internal(a, cross(delta, v) / det) && internal(b, cross(delta, u) / det);
}
// The capture page only reads the release nodes. Re-sample their geometry offline for an
// intersection test that excludes invisible tails and disjoint segments.
function measureLive(marks) {
    const { strike, breakthrough } = require('../../../../assets/config/presentation/motion.json');
    const { drawBlade, bladeProfile } = require('../../../../tools/load-ts.cjs').createLoader()(
        path.resolve(
            __dirname,
            '../../../../assets/game/presentation/effects/BreakthroughMotion.ts'
        )
    );
    for (const f of marks) {
        for (const e of f.blades) {
            drawBlade(
                e.age,
                e.size,
                bladeProfile(strike, breakthrough, e.part),
                (key, opacity, front, rear, radius) => {
                    if (key === 'strikeIvory' && opacity > 0.008)
                        e.blade = [rear, front, radius * 2];
                },
                e.followAt ?? Infinity
            );
        }
        f.blades = f.blades.filter((e) => e.blade);
    }
    return { cuts: true, gap: breakthrough.gap };
}
function verify(scene, id, r, errors) {
    assert.deepEqual(errors, []);
    const { marks, contacts, cues, times } = r;
    assert.equal(times.length, study.frames);
    assert(times.every((t, i) => t === Math.round((i * 1e6) / study.fps)));
    assert.deepEqual(r.canvas, [study.width, study.height]);
    const slot = study.scenes[scene].slot,
        mode = id === 'live' ? measureLive(marks) : study.modes[id];
    assert.equal(contacts.length, 2);
    assert(
        contacts.every(
            (c, i) => c.slot === slot && c.index === i && c.kind === study.card && c.amount > 0
        )
    );
    assert.equal(contacts[0].uses.length, 0);
    assert(contacts[1].uses.includes('vulnerable'));
    assert.equal(marks[contacts[0].frame].icons.includes('vulnerable:1'), true);
    assert.deepEqual(cues, [{ frame: contacts[1].frame, icon: 'vulnerable' }]);
    assert.equal(marks[0].icons.includes('vulnerable:1'), false);
    const last = marks.at(-1);
    assert.equal(last.energy, marks[0].energy - 2);
    assert.equal(last.weakness, 1);
    assert.equal(last.hp, marks[0].hp - contacts[0].amount - contacts[1].amount);
    assert.equal(last.hud, last.hp);
    assert(last.phase === 'battle' && !last.busy && !last.blades.length && !last.floats.length);
    assert(marks.every((m) => !m.oldBlade && m.partner === last.partner));
    for (const [i, hit] of contacts.entries()) {
        assert.equal(marks[hit.frame].hud, hit.hp);
        assert.equal(marks[hit.frame].floats.length, i + 1);
        assert.equal(marks[hit.frame].floats[i][0], '−' + hit.amount);
        if (mode.cuts)
            assert.equal(
                marks.findIndex((m) => m.blades.some((s) => s.i === i)),
                hit.frame
            );
    }
    if (scene === 'shell') assert.equal(contacts[0].absorbed, 2);
    const live = marks.flatMap((m) => m.blades);
    if (id === 'base') assert(!live.length);
    else {
        assert(live.every((s) => Math.hypot(...s.offset) <= s.radius + 0.002));
        assert.notEqual(live[0].angle, live.at(-1).angle);
    }
    const peaks = [0, 1].map((index) =>
        Math.max(0, ...live.filter((s) => s.i === index).map((s) => s.blade[2]))
    );
    const overlap = marks.flatMap((m, n) =>
        m.blades.length === 2 && intersect(m.blades) ? [n] : []
    );
    if (id === 'A') assert(Math.abs(peaks[0] - peaks[1]) < 0.05);
    if (id === 'B') assert(peaks[1] > peaks[0] * 1.65);
    if (id === 'live') assert(peaks[1] > peaks[0] * 1.65, 'missing heavy finish');
    if (id === 'C' || id === 'live')
        assert(overlap.length >= 2 && overlap.length <= 6, 'crossing frames ' + overlap);
    else assert.equal(overlap.length, 0);
    const report = {
        scene,
        id,
        start: digest(r.start),
        end: digest(r.end),
        contacts,
        cues,
        peaks,
        overlap,
        marks,
        errors,
    };
    const output = file(scene + '-' + id + '.json');
    fs.writeFileSync(output, JSON.stringify(report));
    if (id === 'live' && !fs.existsSync(file(scene + '-base.json'))) return report;
    if (id !== 'base') {
        const base = JSON.parse(fs.readFileSync(file(scene + '-base.json'), 'utf8'));
        assert.equal(report.start, base.start);
        assert.equal(report.end, base.end);
        const fixed = ({ frame, ...c }) => c;
        assert.deepEqual(base.contacts.map(fixed), contacts.map(fixed));
        assert.equal(base.contacts[0].frame, contacts[0].frame);
        const intended = mode.gap
            ? Math.ceil(mode.gap * study.fps - 1e-6)
            : base.contacts[1].frame - base.contacts[0].frame;
        assert.equal(contacts[1].frame - contacts[0].frame, intended);
        const playState = ({ hp, armor, weakness, partner, turn, busy, energy, cards, phase }) => [
            hp,
            armor,
            weakness,
            partner,
            turn,
            busy,
            energy,
            cards,
            phase,
        ];
        assert.deepEqual(marks.map(playState), base.marks.map(playState));
        if (id === 'A')
            assert.deepEqual(
                marks.map(({ blades, ...m }) => m),
                base.marks.map(({ blades, ...m }) => m)
            );
        else {
            const ref = JSON.parse(fs.readFileSync(file(scene + '-A.json'), 'utf8'));
            const path = (r) =>
                r.contacts.map((h, i) => {
                    const { x, y, angle } = r.marks[h.frame].blades.find((s) => s.i === i);
                    return [x, y, angle];
                });
            assert.deepEqual(path(report), path(ref));
        }
    }
    return report;
}
async function take(browser, url, scene, id) {
    const p = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        reducedMotion: 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    try {
        await p.goto(url + 'play.html?mode=' + id + '&scene=' + scene + '&capture=1');
        await p.waitForFunction(() => window.doubleError || window.doubleRun, null, {
            timeout: 55000,
        });
        await p.waitForTimeout(330);
        const r = await p.evaluate(capture, study);
        const report = verify(scene, id, r, errors);
        execFileSync(
            process.env.FFMPEG_PATH || 'ffmpeg',
            [
                '-hide_banner',
                '-nostdin',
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
                file(scene + '-' + id + '.mp4'),
            ],
            { windowsHide: true, input: Buffer.from(r.movie, 'base64') }
        );
        console.log(
            scene,
            id,
            report.contacts.map((c) => c.frame),
            'peaks',
            report.peaks,
            'cross',
            report.overlap,
            'hp',
            r.marks.at(-1).hp
        );
    } finally {
        await p.close();
    }
}
(async () => {
    const scenes = process.argv.slice(2);
    const only = process.argv.includes('--live') ? 'live' : process.env.BREAKTHROUGH_MODE;
    if (only === 'live') scenes.splice(scenes.indexOf('--live'), 1);
    if (only) assert(only === 'live' || Object.hasOwn(study.modes, only));
    if (!scenes.length) scenes.push('forge', 'shell');
    const s = await serve(0, only === 'live'),
        b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const scene of scenes)
            for (const id of only ? [only] : Object.keys(study.modes))
                await take(b, s.url, scene, id);
    } finally {
        await b.close();
        s.server.close();
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
