// The video is the actual Web Desktop framebuffer, stepped without a wall-clock overlay.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const assert = require('node:assert/strict'),
    fs = require('node:fs'),
    path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const serve = require('./serve.cjs');
const file = (name) => path.join(__dirname, name);
const plans = ['00', 'A', 'B', 'C'];
const profile = { width: 2160, height: 1350, fps: 60, frames: 168, action: 42 };
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
async function capture(browser, url, mode) {
    const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
    });
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 180));
    });
    try {
        if (mode === 'official') {
            await page.goto(url + 'strike.html');
            await page.waitForFunction(() => window.trialDealt || window.trialError);
            await page.evaluate(() => {
                if (window.trialError) throw Error(window.trialError);
                if (window.beatTrial || window.vitalBeat) throw Error('Unexpected preview overlay');
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                const meter = d.renderer.combatMeter(0);
                const source = meter.state,
                    game = __survivalGame;
                let issued = false,
                    previous = source.hp,
                    at = 0,
                    contact = -1;
                const lines = [];
                // Only observe native nodes. The production hit clock, labels and strips are untouched.
                window.beatTrial = {
                    launch() {
                        issued = true;
                        d.playCard('trial-break', 0);
                        return game.battle.hp < source.hp;
                    },
                    read() {
                        const state = meter.state,
                            bar = meter.progress.paintedFill,
                            anim = meter.motion;
                        const steps = issued
                            ? game.lastCombatEvents
                                  .filter((e) => e.type === 'damage-enemy')
                                  .map((e, i, a) => ({
                                      from: i ? a[i - 1].remainingHp : source.hp,
                                      to: e.remainingHp,
                                      blocked: e.armorBlocked ?? 0,
                                  }))
                            : [];
                        const trail = Math.max(0, (anim.edge / anim.width) * state.max - state.hp);
                        if (state.hp !== previous) {
                            if (contact < 0) contact = at;
                            lines.push({ event: 'hit', hp: state.hp, frame: at });
                            previous = state.hp;
                        }
                        const done =
                            issued &&
                            contact >= 0 &&
                            state.hp === game.battle.hp &&
                            trail < 0.0001 &&
                            !Number.isFinite(anim.age);
                        const stage = !issued
                            ? 'ready'
                            : done
                              ? 'done'
                              : contact < 0
                                ? 'committed'
                                : 'impact';
                        const p = meter.root.worldPosition;
                        at++;
                        return {
                            key: 'official',
                            stage,
                            visible: +meter.current.string,
                            armor: state.defense.amount,
                            remaining: game.battle.hp,
                            statuses: state.effects.map((e) => e.icon),
                            bar: bar.fillRange,
                            trail,
                            meter: [p.x, 900 - p.y],
                            done,
                            steps,
                            lines,
                        };
                    },
                };
            });
        } else {
            await page.goto(url + 'play.html?capture=1&v=' + mode);
            await page.waitForFunction(() => window.beatTrial || window.beatError);
        }
        await page.waitForTimeout(530);
        const result = await page.evaluate(async (cfg) => {
            if (window.beatError) throw Error(beatError);
            const { width, height, fps, frames, action } = cfg;
            const canvas = cc.game.canvas;
            const target = new OffscreenCanvas(width, height),
                ctx = target.getContext('2d', { alpha: false });
            ctx.imageSmoothingQuality = 'high';
            const config = {
                codec: 'avc1.640033',
                width,
                height,
                framerate: fps,
                bitrate: 24000000,
                latencyMode: 'realtime',
                avc: { format: 'annexb' },
            };
            if (!(await VideoEncoder.isConfigSupported(config)).supported)
                throw Error('H.264 is unavailable.');
            const bytes = [],
                stamps = [],
                readings = [];
            let failed = null;
            const encoder = new VideoEncoder({
                output: (chunk) => {
                    const data = new Uint8Array(chunk.byteLength);
                    chunk.copyTo(data);
                    bytes.push(data);
                    stamps.push(chunk.timestamp);
                },
                error: (e) => (failed = e),
            });
            encoder.configure(config);
            cc.game.pause();
            try {
                const tick = () => cc.director.tick(1 / fps);
                for (let n = 0; n < 15; n++) tick();
                const initial = beatTrial.read(),
                    before = JSON.stringify(__survivalGame.exportState());
                for (let n = 0; n < frames; n++) {
                    while (encoder.encodeQueueSize > 3 && !failed)
                        await new Promise((r) => setTimeout(r, 4));
                    if (failed) throw failed;
                    if (n === action && !beatTrial.launch()) throw Error('Unable to play 破局');
                    tick();
                    const view = beatTrial.read();
                    const { visible, armor, trail, bar, stage, meter, statuses } = view;
                    readings.push({
                        n,
                        stage,
                        hp: visible,
                        armor,
                        trail,
                        bar,
                        x: meter[0],
                        y: meter[1],
                        vulnerable: statuses.includes('vulnerable'),
                    });
                    ctx.drawImage(canvas, 0, 0, width, height);
                    const frame = new VideoFrame(target, {
                        timestamp: Math.round((n * 1000000) / fps),
                        duration: Math.round(1000000 / fps),
                    });
                    encoder.encode(frame, { keyFrame: n % fps === 0 });
                    frame.close();
                }
                await encoder.flush();
                if (failed) throw failed;
                const final = beatTrial.read(),
                    after = JSON.stringify(__survivalGame.exportState());
                const data = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result.split(',')[1]);
                    reader.onerror = reject;
                    reader.readAsDataURL(new Blob(bytes));
                });
                return {
                    initial,
                    final,
                    readings,
                    stamps,
                    before,
                    after,
                    data,
                    canvas: [canvas.width, canvas.height],
                };
            } finally {
                if (encoder.state !== 'closed') encoder.close();
                cc.game.resume();
            }
        }, profile);
        const { initial, final, readings, stamps, before, after, data, canvas } = result;
        assert.deepEqual(errors, []);
        assert.equal(stamps.length, profile.frames);
        assert.ok(stamps.every((t, n) => t === Math.round((n * 1e6) / profile.fps)));
        assert.equal(initial.key, mode);
        assert.equal(initial.visible, 17);
        assert.equal(initial.armor, 2);
        assert.equal(final.visible, 7);
        assert.equal(final.remaining, 7);
        assert.ok(final.done);
        assert.equal(final.armor, 0);
        assert.equal(final.trail, 0);
        assert.deepEqual(
            final.steps.map((h) => [h.from, h.to, h.blocked]),
            [
                [17, 13, 2],
                [13, 7, 0],
            ]
        );
        assert(
            readings.every((q) => Number.isFinite(q.trail) && Math.abs(q.bar - q.hp / 29) < 0.0001)
        );
        const contact = readings.find((r) => r.stage === 'impact').n;
        const first = readings.find((r) => r.hp !== 17).n;
        const second = readings.find((r) => r.hp === 7).n;
        const end = readings.find((r) => r.stage === 'done').n;
        if (mode === '00') {
            assert(first === profile.action && second < contact);
        } else {
            assert(first === contact && second > first);
            assert(
                readings.filter((f) => f.n < first).every((f) => f.armor === 2 && !f.vulnerable)
            );
            assert(
                readings.filter((f) => f.n >= first).every((f) => f.armor === 0 && f.vulnerable)
            );
            assert.deepEqual(
                final.lines.filter((l) => l.event === 'hit').map((l) => l.hp),
                [13, 7]
            );
            const linger = readings[second + 9].trail;
            if (mode === 'A') assert.equal(linger, 0);
            else assert(linger > 6);
            if (mode === 'C' || mode === 'official')
                assert(readings.some((q) => Math.abs(q.y - initial.meter[1]) > 1));
            else assert(readings.every((q) => q.y === initial.meter[1]));
        }
        assert(final.meter.every((value, i) => Math.abs(value - initial.meter[i]) < 1e-6), 'meter did not return to the anchor');
        const ledger = {
            mode,
            canvas,
            frames: stamps.length,
            contact,
            first,
            second,
            end,
            final: final.lines,
            readings,
            errors,
        };
        fs.writeFileSync(file('timeline-' + mode + '.json'), JSON.stringify(ledger));
        execFileSync(
            ffmpeg,
            [
                '-y',
                '-nostdin',
                '-v',
                'error',
                '-r',
                String(profile.fps),
                '-f',
                'h264',
                '-i',
                'pipe:0',
                '-an',
                '-c:v',
                'copy',
                '-movflags',
                '+faststart',
                file(mode + '.mp4'),
            ],
            { input: Buffer.from(data, 'base64'), windowsHide: true }
        );
        console.log(
            mode,
            'frames',
            stamps.length,
            'first, second, settled',
            first,
            second,
            end,
            'output',
            fs.statSync(file(mode + '.mp4')).size
        );
        return { mode, before, after, contact, first, second, end };
    } catch (e) {
        console.error(mode, errors);
        throw e;
    } finally {
        await page.close();
    }
}
async function main() {
    const { server, url } = await serve(0, !process.argv.includes('official'));
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const data = [];
        const all = process.argv.length > 2 ? process.argv.slice(2) : plans;
        for (const v of all) data.push(await capture(browser, url, v));
        for (const run of data) {
            assert.equal(run.before, data[0].before);
            assert.equal(run.after, data[0].after);
            assert.equal(run.contact, data[0].contact);
        }
        if (all.length === 4)
            fs.writeFileSync(
                file('validation.json'),
                JSON.stringify(
                    {
                        profile,
                        identicalStart: true,
                        identicalGameResult: true,
                        steps: data.map(({ before, after, ...rest }) => rest),
                    },
                    null,
                    2
                )
            );
    } finally {
        await browser.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
