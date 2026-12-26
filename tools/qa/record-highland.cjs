// Record native frames with the same scene clock at each sample, without game inputs or audio.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

async function record(page, output, slug) {
    const fps = 30,
        frames = 360;
    const capture = await page.evaluate(
        async ({ fps, frames }) => {
            const director = cc.director.getScene().getComponentInChildren('GameDirector');
            const active = () => director.renderer.breeze.current.scene;
            const scene = active();
            const config = {
                codec: 'avc1.640032',
                width: 1440,
                height: 900,
                framerate: fps,
                bitrate: 14000000,
                latencyMode: 'realtime',
                avc: { format: 'annexb' },
            };
            if (!(await VideoEncoder.isConfigSupported(config)).supported)
                throw Error('H.264 unavailable');
            const canvas = new OffscreenCanvas(config.width, config.height);
            const ctx = canvas.getContext('2d', { alpha: false });
            const bytes = [];
            let failed;
            const writer = new VideoEncoder({
                output: (chunk) => {
                    const data = new Uint8Array(chunk.byteLength);
                    chunk.copyTo(data);
                    bytes.push(data);
                },
                error: (e) => (failed = e),
            });
            writer.configure(config);
            const intervals = [];
            const min = scene.branches.map(() => Infinity),
                max = scene.branches.map(() => -Infinity);
            cc.game.pause();
            const start = scene.elapsed;
            try {
                for (let i = 0; i < frames; i++) {
                    if (failed) throw failed;
                    if (writer.encodeQueueSize > 8) await writer.flush();
                    cc.director.tick(1 / fps);
                    if (scene !== active()) throw Error('Wind restarted during capture');
                    if (i % fps === 0) intervals.push(scene.elapsed - start);
                    for (let j = 0; j < min.length; j++) {
                        const a = scene.branches[j].node.angle;
                        min[j] = Math.min(min[j], a);
                        max[j] = Math.max(max[j], a);
                    }
                    ctx.drawImage(cc.game.canvas, 0, 0, config.width, config.height);
                    const frame = new VideoFrame(canvas, {
                        timestamp: Math.round((i * 1000000) / fps),
                    });
                    writer.encode(frame, { keyFrame: i % (2 * fps) === 0 });
                    frame.close();
                }
                await writer.flush();
                if (failed) throw failed;
                const data = await new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result.split(',')[1]);
                    reader.readAsDataURL(new Blob(bytes));
                });
                return {
                    data,
                    frames: bytes.length,
                    elapsed: scene.elapsed - start,
                    intervals,
                    swing: min.map((a, i) => +(max[i] - a).toFixed(3)),
                };
            } finally {
                if (writer.state !== 'closed') writer.close();
                cc.game.resume();
            }
        },
        { fps, frames }
    );
    const { data, ...stats } = capture;
    assert.equal(stats.frames, frames);
    assert.ok(Math.abs(stats.elapsed - frames / fps) < 0.01, JSON.stringify(stats.intervals));
    assert.ok(stats.swing.every((a) => a > 0.3));
    const target = path.join(output, slug + '.mp4');
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        [
            '-hide_banner',
            '-v',
            'error',
            '-y',
            '-r',
            String(fps),
            '-f',
            'h264',
            '-i',
            'pipe:0',
            '-an',
            '-c:v',
            'copy',
            '-movflags',
            '+faststart',
            target,
        ],
        { windowsHide: true, input: Buffer.from(data, 'base64') }
    );
    return { ...stats, fps, bytes: fs.statSync(target).size };
}
function reel(output) {
    // Each shot has a keyframe every two seconds. Keep the first six without re-encoding.
    const clips = ['field', 'pass', 'north', 'beach', 'steps', 'summit'];
    const lines = clips.map((id) => "file '" + id + ".mp4'\noutpoint 6\nduration 6");
    const list = path.join(output, 'clips.ffconcat');
    fs.writeFileSync(list, ['ffconcat version 1.0', ...lines, ''].join('\n'));
    execFileSync(
        process.env.FFMPEG_PATH || 'ffmpeg',
        [
            '-hide_banner',
            '-v',
            'error',
            '-y',
            '-f',
            'concat',
            '-i',
            list,
            '-c:v',
            'copy',
            '-movflags',
            '+faststart',
            '-an',
            path.join(output, '星辉高台-六处战场.mp4'),
        ],
        { windowsHide: true }
    );
}
module.exports = { record, reel };
