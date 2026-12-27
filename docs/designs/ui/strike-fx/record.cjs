// Usage: node docs/designs/ui/strike-fx/record.cjs strike lizard double
// The engine runs at 60 Hz and provides every frame, including the UI and the live captions.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright');
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process'),
    crypto = require('node:crypto');
const serve = require('./serve.cjs'),
    study = require('./study.json');
const { strike } = require('../../../../assets/config/presentation/motion.json');
const { strikeSize } = require('../../../../tools/load-ts.cjs').createGameLoader()(
    path.resolve(__dirname, '../../../../assets/game/presentation/effects/StrikeMotion.ts')
);
const footage = __dirname;
fs.mkdirSync(footage, { recursive: true });
const file = (x) => path.join(footage, x);
const ff = (...args) =>
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        ['-y', '-nostdin', '-hide_banner', '-v', 'error', ...args],
        { cwd: footage, windowsHide: true }
    );
function hash(s) {
    return crypto.createHash('sha256').update(s).digest('hex');
}
async function render({ width, height, fps, frames, action }) {
    if (window.impactError) throw Error(window.impactError);
    const handle = window.impactCheck,
        g = __survivalGame,
        canvas = cc.game.canvas;
    const out = new OffscreenCanvas(width, height),
        ctx = out.getContext('2d', { alpha: false });
    ctx.imageSmoothingQuality = 'high';
    const stamps = [],
        chunks = [],
        marks = [];
    const config = {
        codec: 'avc1.640033',
        width,
        height,
        framerate: fps,
        bitrate: width > 1600 ? 25000000 : 16000000,
        latencyMode: 'realtime',
        avc: { format: 'annexb' },
    };
    if (!(await VideoEncoder.isConfigSupported(config)).supported)
        throw Error('Chrome H.264 encoding unavailable');
    let failure;
    const encoder = new VideoEncoder({
        output: (chunk) => {
            const data = new Uint8Array(chunk.byteLength);
            chunk.copyTo(data);
            chunks.push(data);
            stamps.push(chunk.timestamp);
        },
        error: (e) => {
            failure = e;
        },
    });
    encoder.configure(config);
    cc.game.pause();
    try {
        const tick = () => cc.director.tick(1 / fps);
        for (let i = 0; i < 16; i++) tick();
        const initial = JSON.stringify(g.exportState()),
            start = handle.sample();
        for (let n = 0; n < frames; n++) {
            while (encoder.encodeQueueSize > 4 && !failure)
                await new Promise((resolve) => setTimeout(resolve, 4));
            if (failure) throw failure;
            handle.frame(n);
            if (n === action && !handle.fire()) throw Error('Not ready to launch');
            tick();
            marks.push(handle.sample());
            ctx.drawImage(canvas, 0, 0, width, height);
            const frame = new VideoFrame(out, {
                timestamp: Math.round((n * 1e6) / fps),
                duration: Math.round(1e6 / fps),
            });
            encoder.encode(frame, { keyFrame: n % fps === 0 });
            frame.close();
        }
        await encoder.flush();
        if (failure) throw failure;
        const data = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.onerror = reject;
            reader.readAsDataURL(new Blob(chunks));
        });
        return {
            data,
            initial,
            final: JSON.stringify(g.exportState()),
            start,
            end: handle.sample(),
            contacts: handle.contacts,
            marks,
            stamps,
            canvas: [canvas.width, canvas.height],
        };
    } finally {
        encoder.close();
        cc.game.resume();
    }
}

function fixedFrame({ fx, paths, turn, extra, ...native }) {
    return native;
}
function verify(shot) {
    const { scene, mode, profile, contacts, start, end, marks } = shot,
        s = study.scenes[scene];
    assert.deepEqual(start.hp, s.start);
    assert.deepEqual(end.hp, s.end);
    assert.equal(end.phase, 'battle');
    assert.equal(end.busy, false);
    assert.equal(start.fx, 0);
    assert.equal(end.fx, 0);
    assert.equal(contacts.length, s.series ? 6 : s.repeat ? 2 : 1);
    assert(contacts.every((h) => h.loss === 6 && h.slot === s.slot && h.kind === study.card));
    const paths = contacts.map((c) => marks[c.n].paths[0]);
    assert(paths.every(Boolean));
    for (let i = 1; i < paths.length; i++) {
        const [x, y, a] = paths[i],
            prev = paths[i - 1];
        assert(Math.hypot(x - prev[0], y - prev[1]) > 1, 'repeated position');
        assert(Math.abs(Math.sin(((a - prev[2]) * Math.PI) / 180)) > 0.1, 'repeated axis');
    }
    if (s.series) assert.equal(end.turn, 2);
    for (const hit of contacts) {
        assert.equal(marks[hit.n].meters[hit.slot + 1][0], hit.hp);
        assert.equal(marks[hit.n].fx, 1);
        const [x, y] = marks[hit.n].paths[0];
        hit.radius = strikeSize(...hit.body, strike) * strike.centerRadius;
        hit.distance = Math.hypot(x - hit.center[0], y - hit.center[1]);
        assert(hit.distance <= hit.radius + 0.002, 'blade center outside target disk');
    }
    assert.equal(
        marks.findIndex((x) => x.fx > 0),
        contacts[0].n
    );
    assert.equal(marks.length, profile.frames);
}
async function take(b, url, scene, mode) {
    const p = await b.newPage({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        reducedMotion: 'no-preference',
    });
    const profile = {
            width: 2160,
            height: 1350,
            fps: study.fps,
            frames: study.scenes[scene].frames,
            action: 22,
        },
        errors = [];
    const id = scene + '-' + mode;
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    p.setDefaultTimeout(61000);
    try {
        await p.goto(url + 'play.html?capture=1&scene=' + scene + '&v=' + mode);
        await p.waitForFunction(() => window.impactError || window.impactCheck);
        await p.waitForTimeout(500);
        const r = await p.evaluate(render, profile);
        assert.deepEqual(errors, []);
        assert.equal(r.stamps.length, profile.frames);
        assert(r.stamps.every((t, i) => t === Math.round((i * 1e6) / profile.fps)));
        const shot = {
            profile,
            scene,
            mode,
            before: hash(r.initial),
            after: hash(r.final),
            errors,
            contacts: r.contacts,
            start: r.start,
            end: r.end,
            marks: r.marks,
        };
        verify(shot);
        fs.writeFileSync(file(id + '.json'), JSON.stringify(shot));
        execFileSync(
            process.env.FFMPEG_PATH || 'ffmpeg',
            [
                '-nostdin',
                '-y',
                '-v',
                'error',
                '-r',
                '60',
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
            { input: Buffer.from(r.data, 'base64'), windowsHide: true }
        );
        ff(
            '-i',
            id + '.mp4',
            '-vf',
            "select='eq(n," + (r.contacts[0].n + 3) + ")',scale=1440:900",
            '-frames:v',
            '1',
            '-q:v',
            '1',
            id + '.jpg'
        );
        console.log(
            id,
            shot.contacts.map((e) => e.n),
            shot.end.hp,
            'effect frames',
            r.marks.filter((z) => z.fx > 0).length
        );
        return shot;
    } finally {
        await p.close();
    }
}
async function main() {
    const list = process.argv.slice(2);
    if (!list.length) list.push(...Object.keys(study.scenes));
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] }),
        s = await serve();
    try {
        for (const scene of list) {
            const shot = await take(b, s.url, scene, 'live');
            const saved = file(scene + '-01B.json');
            if (fs.existsSync(saved) && !study.scenes[scene].series) {
                const base = JSON.parse(fs.readFileSync(saved, 'utf8'));
                assert.deepEqual(
                    shot.marks.map(fixedFrame),
                    base.marks.map(fixedFrame),
                    'non-FX state mismatch'
                );
                assert.deepEqual(
                    shot.marks.map((m) => m.fx),
                    base.marks.map((m) => m.fx),
                    'blade lifetime mismatch'
                );
            }
            console.log(
                'verified live strokes',
                scene,
                shot.contacts.map((h) => shot.marks[h.n].paths[0])
            );
        }
    } finally {
        await b.close();
        s.server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
