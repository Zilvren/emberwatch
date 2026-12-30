if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    assert = require('node:assert/strict');
const { createHash } = require('node:crypto'),
    { execFileSync } = require('node:child_process');
const { chromium } = require('playwright'),
    serve = require('./serve.cjs'),
    { study, file } = require('./edition.cjs');

async function record({ fps, width, height, frames, detail, driver = 'intentRun' }) {
    if (window.intentError) throw Error(intentError);
    const run = window[driver],
        g = window.__survivalGame;
    const screen = cc.game.canvas,
        surface = new OffscreenCanvas(width, height);
    const dc = surface.getContext('2d', { alpha: false });
    dc.imageSmoothingQuality = 'high';
    const cuts = [],
        close = detail ? document.createElement('canvas') : null;
    if (close) {
        close.width = detail.width;
        close.height = detail.height;
    }
    const chunks = [],
        times = [],
        marks = [];
    let failure;
    const writer = new VideoEncoder({
        output(c) {
            const a = new Uint8Array(c.byteLength);
            c.copyTo(a);
            chunks.push(a);
            times.push(c.timestamp);
        },
        error(e) {
            failure = e;
        },
    });
    writer.configure({
        codec: 'avc1.64002a',
        width,
        height,
        framerate: fps,
        bitrate: 15500000,
        latencyMode: 'realtime',
        avc: { format: 'annexb' },
    });
    cc.game.pause();
    try {
        const tick = () => cc.director.tick(1 / fps);
        for (let f = -14; f < 0; f++) tick();
        const start = g.exportState();
        for (let i = 0; i < frames; i++) {
            while (writer.encodeQueueSize > 5 && !failure)
                await new Promise((r) => setTimeout(r, 2));
            if (failure) throw failure;
            run.advance(i);
            tick();
            marks.push(run.sample());
            dc.drawImage(screen, 0, 0, width, height);
            if (close && i >= detail.first && i < detail.first + detail.frames) {
                close.getContext('2d').drawImage(screen, -detail.x, -detail.y);
                cuts.push(close.toDataURL('image/png').split(',')[1]);
            }
            const frame = new VideoFrame(surface, {
                timestamp: Math.round((i * 1e6) / fps),
                duration: Math.round(1e6 / fps),
            });
            writer.encode(frame, { keyFrame: i % fps === 0 });
            frame.close();
        }
        await writer.flush();
        if (failure) throw failure;
        const movie = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = reject;
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.readAsDataURL(new Blob(chunks));
        });
        return {
            movie,
            cuts,
            times,
            marks,
            events: run.events,
            start,
            end: g.exportState(),
            size: [screen.width, screen.height],
        };
    } finally {
        writer.close();
        cc.game.resume();
    }
}
async function take(browser, url, key) {
    const p = await browser.newPage({
        viewport: { width: study.width, height: study.height },
        reducedMotion: 'no-preference',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
    });
    try {
        await p.goto(url + 'play.html?capture=1&mode=' + key);
        await p.waitForFunction(() => window.intentRun || window.intentError, null, {
            timeout: 50000,
        });
        await p.waitForTimeout(280);
        const { movie, cuts, marks, events, size, times, start, end } = await p.evaluate(
            record,
            study
        );
        const hash = (data) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
        const info = { key, size, events, start: hash(start), end: hash(end), errors, marks };
        fs.writeFileSync(file(key + '.json'), JSON.stringify(info));
        if (study.detail) {
            assert.deepEqual(size, [study.width * 2, study.height * 2]);
            assert.equal(cuts.length, study.detail.frames);
            fs.mkdirSync(file('detail'), { recursive: true });
            cuts.forEach((data, i) =>
                fs.writeFileSync(
                    file('detail/' + key + '-' + i + '.png'),
                    Buffer.from(data, 'base64')
                )
            );
        }
        console.log(
            key,
            size,
            events.map((e) => e.event + e.slot + '@' + e.frame).join(' '),
            marks.at(-1).life,
            errors
        );
        assert.deepEqual(errors, []);
        assert.equal(times.length, study.frames);
        assert(times.every((t, i) => t === Math.round((i * 1e6) / study.fps)));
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
                file(key + '.mp4'),
            ],
            { input: Buffer.from(movie, 'base64'), windowsHide: true }
        );
    } finally {
        await p.close();
    }
}
async function main() {
    const { server, url } = await serve();
    const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
    try {
        const ids = process.argv.slice(2);
        for (const key of ids.length ? ids : Object.keys(study.options)) await take(b, url, key);
    } finally {
        await b.close();
        server.close();
    }
}
module.exports = { record };
if (require.main === module) main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
