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
    if (window.guardError) throw Error(guardError);
    const run = window.guardRun,
        game = window.__survivalGame;
    const canvas = cc.game.canvas,
        target = new OffscreenCanvas(width, height),
        ctx = target.getContext('2d', { alpha: false });
    ctx.imageSmoothingQuality = 'high';
    const chunks = [],
        times = [],
        marks = [];
    // Keep the tiny HUD region lossless before the full-frame H.264 encode.
    const detail = new OffscreenCanvas(184, 156),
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
        const x = Math.max(0, Math.round(anchor[0] * zoom - 92)),
            y = Math.round(height - anchor[1] * zoom - 76);
        for (let i = 0; i < frames; i++) {
            while (encoder.encodeQueueSize > 4 && !failure)
                await new Promise((r) => setTimeout(r, 3));
            if (failure) throw failure;
            run.advance(i);
            tick();
            marks.push(run.sample());
            ctx.drawImage(canvas, 0, 0, width, height);
            if (run.mode !== 'base') {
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
            hits: run.hits,
            start,
            end: JSON.stringify(game.exportState()),
            canvas: [canvas.width, canvas.height],
        };
    } finally {
        encoder.close();
        cc.game.resume();
    }
}
// Derive current enemy hits from the loaded campaign rather than hardcoding historical balance.
function currentRun() {
    const load = require('../../../../tools/load-ts.cjs').createGameLoader();
    const { SurvivalGame } = load(
        path.resolve(__dirname, '../../../../assets/game/core/SurvivalGame.ts')
    );
    const game = new SurvivalGame(study.seed);
    assert(game.start('standard').ok);
    assert(game.startPreviewEncounter(study.enemy).ok);
    const contacts = [];
    for (const count of [2, 1]) {
        for (let i = 0; i < count; i++) {
            const card = game.battle.hand.find((c) => c.kind === study.card);
            assert(card && game.play(card.id).ok);
        }
        assert(game.endTurn().ok);
        for (const event of game.lastCombatEvents)
            if (event.type === 'enemy-attack')
                for (const h of event.strikes) contacts.push([h.block, h.absorbed, h.loss]);
    }
    return { contacts, hp: game.health };
}
function verify(id, r, errors) {
    assert.deepEqual(errors, []);
    assert.equal(r.times.length, study.frames);
    assert(r.times.every((t, i) => t === Math.round((i * 1e6) / study.fps)));
    assert.deepEqual(
        r.commands.map((c) => c.action),
        [study.card, study.card, 'end', study.card, 'end']
    );
    const current = id === 'live' ? currentRun() : null;
    if (current) {
        assert.deepEqual(
            r.events.slice(0, 2).map((e) => e.kind),
            ['gain', 'stack']
        );
        assert.equal(r.events.at(-1).kind, 'empty');
    } else {
        assert.deepEqual(
            r.events.map((e) => e.to),
            [5, 10, 5, 0, 5, 2, 0]
        );
    }
    assert.deepEqual(
        r.hits.map((h) => [h.guard, h.absorbed, h.loss]),
        current?.contacts ?? [
            [5, 5, 0],
            [2, 3, 0],
            [0, 2, 1],
        ]
    );
    const last = r.marks.at(-1);
    assert.equal(last.fx, null);
    assert(!last.shown && !last.busy && last.hp === (current?.hp ?? 63));
    assert.equal(
        r.marks.findIndex((f) => f.breakAge === 0),
        r.hits.at(-1).frame
    );
    assert(r.marks.every((f) => !f.shown || String(f.amount) === f.digit));
    assert(r.marks.every((f) => !f.labels.some(([s]) => s.includes('格挡') && s !== '完全格挡')));
    if (id === 'base') assert(r.marks.every((f) => !f.fx));
    else
        for (const kind of ['gain', 'stack', 'absorb'])
            assert(
                r.marks.some((f) => f.fx?.[0] === kind),
                kind
            );
    const report = {
        id,
        canvas: r.canvas,
        start: digest(r.start),
        end: digest(r.end),
        commands: r.commands,
        events: r.events,
        hits: r.hits,
        marks: r.marks,
        errors,
    };
    fs.writeFileSync(file(id + '.json'), JSON.stringify(report));
    if (id === 'live') return;
    if (id !== 'base') {
        const ref = file(id === 'official' ? 'B.json' : 'base.json');
        if (id === 'official' && !fs.existsSync(ref)) return;
        const base = JSON.parse(fs.readFileSync(ref));
        if (id === 'official')
            assert.deepEqual(
                r.marks.map((f) => f.fx),
                base.marks.map((f) => f.fx),
                'Native effect timing changed'
            );
        for (const key of ['canvas', 'start', 'end', 'commands', 'events', 'hits'])
            assert.deepEqual(report[key], base[key], id + ' mismatch ' + key);
        const native = ({ fx, ...data }) => data;
        for (let i = 0; i < study.frames; i++)
            assert.deepEqual(
                native(r.marks[i]),
                native(base.marks[i]),
                id + ' game changed at frame ' + i
            );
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
        await p.waitForFunction(() => window.guardRun || window.guardError, null, {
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
            r.canvas,
            r.times.length,
            'frames',
            r.marks.filter((f) => f.fx).length,
            'effect frames, remaining life',
            r.marks.at(-1).hp
        );
    } finally {
        await p.close();
    }
}
(async () => {
    const ids = process.argv.slice(2);
    if (!ids.length) ids.push(...Object.keys(study.modes));
    const native = ids.length === 1 && ['official', 'live'].includes(ids[0]);
    const s = await serve(0, native),
        b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        for (const id of ids) {
            assert(native || Object.hasOwn(study.modes, id));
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
