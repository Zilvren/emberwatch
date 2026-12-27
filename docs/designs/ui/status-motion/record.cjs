// Usage: node docs/designs/ui/status-motion/record.cjs enemy hero combo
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
    if (window.trialFailed) throw Error(window.trialFailed);
    const handle = window.motionCheck,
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
            if (n === action && !handle.run()) throw Error('Not ready to launch');
            tick();
            const { state, step, slots } = handle.read();
            marks.push({ n, state, step, slots });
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
            plays: handle.plays,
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
    const def = study.scenes[scene],
        profile = {
            width: 2160,
            height: 1350,
            frames: def.frames,
            fps: study.fps,
            action: def.commands[0],
        },
        id = scene + '-' + version;
    const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        reducedMotion: 'no-preference',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    page.setDefaultTimeout(75000);
    try {
        await page.goto(url + 'play.html?capture=1&scene=' + scene + '&v=' + version);
        await page.waitForFunction(() => window.trialFailed || window.motionCheck);
        await page.waitForTimeout(420);
        const r = await page.evaluate(render, profile);
        assert.deepEqual(errors, []);
        assert.equal(r.stamps.length, def.frames);
        assert(r.stamps.every((at, i) => at === Math.round((i * 1e6) / profile.fps)));
        assert.equal(r.end.step, def.commands.length);
        assert(r.end.done);
        assert(!r.end.busy);
        assert.equal(r.end.slots.exiting, 0);
        assert(
            r.end.slots.states.every(
                (x) =>
                    x.alpha === 255 &&
                    x.parts === 0 &&
                    Math.abs(x.scale - 1.01) < 0.001 &&
                    x.digit === 1 &&
                    x.tilt === 0
            )
        );
        const events = r.end.events;
        const tags = (e) => e.map((v) => v.type + ' ' + v.owner + ' ' + v.icon);
        if (scene === 'enemy') {
            assert.equal(
                events.filter((e) => e.type === 'gain' && e.icon === 'vulnerable').length,
                1
            );
            assert.deepEqual(
                events.filter((e) => e.type === 'move').map((e) => e.icon),
                ['vulnerable', 'vulnerable']
            );
            assert.deepEqual(
                events.filter((e) => e.type === 'stack').map((e) => [e.from, e.to]),
                [[2, 4]]
            );
            assert.equal(events.filter((e) => e.type === 'leave' && e.icon === 'weak').length, 2);
            assert.equal(r.end.state.left.v, 3);
            assert.equal(r.end.state.left.hp, 20);
            assert.equal(r.end.state.right.hp, 30);
            assert.equal(r.end.state.hp, 61);
        } else if (scene === 'hero') {
            assert.deepEqual(tags(events), [
                'gain -1 strength',
                'stack -1 strength',
                'use -1 strength',
            ]);
            assert.equal(r.end.state.strength, 2);
            assert.equal(r.end.state.left.hp, 21);
        } else if (scene === 'combo') {
            assert.deepEqual(tags(events), [
                'gain 0 vulnerable',
                'use 0 vulnerable',
                'leave 0 vulnerable',
            ]);
            assert(events[1].frame > events[0].frame);
            assert.equal(r.end.state.left.hp, 17);
        }
        const ledger = {
            scene,
            version,
            profile,
            errors,
            before: hash(r.initial),
            after: hash(r.final),
            start: r.start,
            end: r.end,
            plays: r.plays,
            marks: r.marks,
        };
        fs.writeFileSync(file(id + '.json'), JSON.stringify(ledger));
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
                file(id + '.mp4'),
            ],
            { input: Buffer.from(r.data, 'base64'), windowsHide: true }
        );
        console.log(
            'captured',
            id,
            r.stamps.length,
            ledger.before.slice(0, 7),
            ledger.after.slice(0, 7),
            events.map((e) => e.type[0] + e.frame).join('/')
        );
        return ledger;
    } finally {
        await page.close();
    }
}
async function main() {
    const list = process.argv.slice(2);
    if (!list.length) list.push('enemy', 'hero', 'combo');
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    const s = await serve();
    try {
        for (const scene of list) {
            const release = await take(b, s.url, scene, 'live');
            for (const frame of release.marks) {
                for (const item of frame.slots.states) {
                    assert(
                        item.ready && item.shown === String(item.amount),
                        'mismatched number or missing art'
                    );
                    if (item.parts) assert.equal(item.icon, 'vulnerable');
                    if (item.tilt) assert.equal(item.icon, 'weak');
                }
            }
            const old = file(scene + '-B.json');
            if (fs.existsSync(old)) {
                const baseline = JSON.parse(fs.readFileSync(old, 'utf8'));
                assert.deepEqual(release.plays, baseline.plays);
                assert.deepEqual(
                    release.marks.map((m) => m.state),
                    baseline.marks.map((m) => m.state)
                );
                console.log('unchanged game state', scene, release.marks.length);
            }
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
