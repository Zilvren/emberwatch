// Usage: node docs/designs/ui/impact-numbers/record.cjs split fast single guard partial area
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
const footage = path.join(__dirname, 'current');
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
    if (window.studyError) throw Error(window.studyError);
    const handle = window.numberStudy,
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
            start = handle.read();
        for (let n = 0; n < frames; n++) {
            while (encoder.encodeQueueSize > 4 && !failure)
                await new Promise((resolve) => setTimeout(resolve, 4));
            if (failure) throw failure;
            if (n === action && !handle.fire()) throw Error('Not ready to launch');
            tick();
            const { shown, armor, health, hero, block, other, text } = handle.read();
            marks.push({ n, shown, armor, hero, health, block, other, text });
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
            end: handle.read(),
            log: handle.log,
            spawned: handle.spawned,
            marks,
            stamps,
            canvas: [canvas.width, canvas.height],
        };
    } finally {
        encoder.close();
        cc.game.resume();
    }
}
async function take(browser, url, scene, version) {
    const spec = study.scenes[scene],
        clip = scene + '-official',
        screen = scene === 'split' || scene === 'fast';
    const profile = {
        width: screen ? 2160 : 1440,
        height: screen ? 1350 : 900,
        fps: 60,
        action: 30,
        frames: !spec.key ? 177 : 126,
    };
    const p = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        reducedMotion: 'no-preference',
    });
    p.setDefaultTimeout(65000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    try {
        await p.goto(url + 'play.html?scene=' + scene + '&v=' + version + '&record=1');
        await p.waitForFunction(() => window.numberStudy || window.studyError);
        await p.waitForTimeout(580);
        const r = await p.evaluate(render, profile);
        assert.deepEqual(errors, []);
        assert.equal(r.stamps.length, profile.frames);
        assert(r.stamps.every((v, i) => v === Math.round((i * 1e6) / profile.fps)));
        const { start, end, log, marks, spawned } = r;
        assert(!spawned.includes('PressureImpact'));
        assert(!log.some((e) => e.caption.includes('破甲')));
        assert.equal(start.version, version);
        assert.equal(start.hp, spec.start);
        assert.equal(start.guard, spec.guard);
        assert.equal(end.hp, spec.end);
        assert.equal(end.shown, end.hp);
        assert.equal(end.active, false);
        assert.equal(end.text.length, 0);
        assert.deepEqual(
            log.filter((z) => z.hit?.loss > 0).map((z) => z.hit.loss),
            spec.loss
        );
        if (scene === 'split') {
            assert(Math.abs(marks.find((x) => x.shown === 13).n - profile.action - log[0].at) <= 1);
            assert(Math.abs(marks.find((x) => x.shown === 7).n - profile.action - log[1].at) <= 1);
        }
        if (scene === 'guard') {
            assert.equal(log.length, 1);
            assert.equal(log[0].caption, '完全格挡');
            assert.equal(start.health, end.health);
        }
        if (scene === 'partial') {
            assert.equal(start.health - end.health, 1);
            assert.equal(end.hero, end.health);
            assert.equal(end.block, 0);
        }
        if (scene === 'area') {
            assert.equal(end.other, start.other - 7);
            assert.equal(log[0].at, log[1].at);
        }
        assert(!spawned.includes('NumberStudy'));
        if (version === 'B') {
            for (const entry of log) assert(marks[profile.action + entry.at].text.length > 0);
            if (scene === 'fast' || scene === 'split') {
                assert(
                    marks.some((row) => row.text.some((z) => z.text === '−4' && z.opacity > 170))
                );
                assert(marks.some((row) => row.text.length === spec.loss.length));
            }
        }
        const ledger = {
            profile,
            scene,
            version,
            spawned,
            before: hash(r.initial),
            after: hash(r.final),
            start,
            end,
            log,
            canvas: r.canvas,
            marks,
        };
        fs.writeFileSync(file(clip + '.json'), JSON.stringify(ledger));
        execFileSync(
            process.env.FFMPEG_PATH || 'ffmpeg',
            [
                '-y',
                '-nostdin',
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
                file(clip + '.mp4'),
            ],
            { input: Buffer.from(r.data, 'base64'), windowsHide: true }
        );
        const n = profile.action + log.at(-1).at + 4;
        ff(
            '-i',
            clip + '.mp4',
            '-vf',
            "select='eq(n," + n + ")',scale=1440:900",
            '-frames:v',
            '1',
            '-q:v',
            '2',
            clip + '.jpg'
        );
        console.log(
            clip,
            'OK',
            log.map((z) => z.caption + '@' + z.at).join(' / '),
            ledger.before.slice(0, 7),
            ledger.after.slice(0, 7)
        );
        return ledger;
    } finally {
        await p.close();
    }
}

async function main() {
    const scenes = process.argv.slice(2);
    if (!scenes.length) scenes.push('split', 'fast');
    const server = await serve();
    const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const scene of scenes) {
            const release = await take(browser, server.url, scene, 'B');
            const approved = file(scene + '-B.json');
            if (fs.existsSync(approved)) {
                const first = JSON.parse(fs.readFileSync(approved, 'utf8'));
                assert.deepEqual(
                    first.log.map((e) => [e.at, e.caption]),
                    release.log.map((e) => [e.at, e.caption])
                );
                assert.deepEqual(
                    first.marks.map(({ text, other = null, ...state }) => ({ ...state, other })),
                    release.marks.map(({ text, other = null, ...state }) => ({ ...state, other }))
                );
                for (const frame of release.marks) {
                    const selected = first.marks[frame.n].text;
                    assert.equal(
                        frame.text.length,
                        selected.length,
                        scene + ' count at ' + frame.n
                    );
                    for (const [i, text] of frame.text.entries()) {
                        assert.equal(text.text, selected[i].text);
                        for (const key of ['x', 'y', 'scale', 'opacity'])
                            assert(
                                Math.abs(text[key] - selected[i][key]) < 0.001,
                                scene +
                                    ' ' +
                                    key +
                                    ' at ' +
                                    frame.n +
                                    ' got ' +
                                    text[key] +
                                    ' expected ' +
                                    selected[i][key]
                            );
                    }
                }
                console.log('matched selection', scene, release.marks.length, 'frames');
            }
        }
    } finally {
        await browser.close();
        server.server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
