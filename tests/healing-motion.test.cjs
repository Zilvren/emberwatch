const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const { HealingTrack, healingFrame } = load(
    path.resolve(__dirname, '../assets/game/presentation/effects/HealingMotion.ts')
);
const { healing } = require('../assets/config/presentation/motion.json');
const theme = require('../assets/config/presentation/theme.json').layers.BattleControls;
const width = require('../assets/config/presentation/battle-hud.json').vitals.barWidth;
const close = (a, b) => assert(Math.abs(a - b) < 1e-8, [a, b].join(' vs '));

test('Healing keeps the A range and number curve independent of the chosen pulse amplitude', () => {
    const from = 46 / 64,
        to = 56 / 64;
    for (const fps of [30, 60, 120]) {
        let prior = from,
            peak = 1;
        for (let i = 0; i / fps < healing.duration; i++) {
            const age = i / fps,
                f = healingFrame(from, to, width, age, healing);
            const plain = healingFrame(from, to, width, age, { ...healing, pulse: 0 });
            assert(f.range >= prior && f.range <= to);
            if (age >= healing.arrival) assert.equal(f.range, to);
            assert(f.height <= 1 + healing.pulse && f.height > 0);
            assert(f.digit >= 1 && f.digit <= 1 + healing.numberPop);
            assert.equal(plain.height, 1);
            assert.deepEqual({ ...f, height: 1 }, plain);
            for (const layer of f.layers) {
                assert(theme[layer.tone] && layer.alpha >= 0 && layer.alpha <= 1);
                for (const [x, y] of layer.points) {
                    assert(x >= (from - 0.5) * width - 1e-8 && x <= (f.range - 0.5) * width + 1e-8);
                    assert(Number.isFinite(y));
                }
            }
            prior = f.range;
            peak = Math.max(peak, f.height);
        }
        assert(peak >= 1 + 0.9 * healing.pulse);
        assert.equal(healingFrame(from, to, width, healing.duration, healing), undefined);
    }
});
test('A second heal takes over the moving edge and never overfills, even at the cap', () => {
    const track = new HealingTrack(healing);
    track.update(59, 64);
    track.update(62, 64);
    const first = track.step(healing.arrival * 0.4, width);
    assert(first.range > 59 / 64 && first.range < 62 / 64);
    track.update(64, 64);
    close(track.step(0, width).range, first.range);
    assert.equal(track.step(healing.arrival, width).range, 1);
    track.update(64, 64);
    assert.equal(track.step(Infinity, width), undefined);
    assert(!track.active);
    track.update(64, 64);
    assert.equal(track.step(0, width), undefined);
});
test('Ordinary refresh continues playback. Load, damage, defeat, max-HP changes and leaving combat cancel it', () => {
    for (const signal of ['restore', 'damage', 'defeat', 'maximum', 'reset']) {
        const track = new HealingTrack(healing);
        track.update(24, 64);
        assert(!track.active);
        track.update(34, 64);
        const live = track.step(0.07, width);
        track.update(34, 64);
        assert.deepEqual(track.step(0, width), live);
        if (signal === 'reset') {
            track.reset();
            track.update(46, 64);
        } else if (signal === 'restore') track.update(39, 64, true);
        else if (signal === 'damage') track.update(20, 64);
        else if (signal === 'defeat') track.update(0, 64);
        else track.update(39, 68);
        assert(!track.active);
        assert.equal(track.step(0, width), undefined);
    }
});
test('One-point gains, edited timings and delayed frames return to the correct HP', () => {
    const c = {
        ...healing,
        arrival: 0.14,
        duration: 0.31,
        pulse: 0.09,
        numberPop: 0,
        edgeWidth: 3.5,
    };
    const t = new HealingTrack(c);
    t.update(998, 999);
    t.update(999, 999);
    const f = t.step(0.134, width);
    assert.equal(f.digit, 1);
    assert.equal(f.lift, 0);
    for (const layer of f.layers)
        for (const [x] of layer.points)
            assert(x <= width / 2 && x >= width * (998 / 999 - 0.5) - 1e-9);
    assert.equal(t.step(1, width), undefined);
    assert.equal(t.target, 1);
    assert.equal(healingFrame(0.5, 0.5, width, 0.08, c), undefined);
});
