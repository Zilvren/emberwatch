const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const { guardCue, guardFrame, guardPlates } = load(
    path.resolve(__dirname, '../assets/game/presentation/effects/GuardMotion.ts')
);
const { guard: c } = require('../assets/config/presentation/motion.json');
const palette = require('../assets/config/presentation/theme.json').layers.BattleControls;

test('Guard events distinguish first gain, stacking, absorption, expiry and restored values', () => {
    assert.equal(guardCue(0, 5, 0), 'gain');
    assert.equal(guardCue(5, 10, 0), 'stack');
    assert.equal(guardCue(10, 4, 6), 'absorb');
    for (const args of [
        [undefined, 5, 0],
        [5, 5, 0],
        [5, 0, 0],
        [5, 0, 5],
        [3, 2, 0],
        [0, 0, 0],
    ]) {
        assert.equal(guardCue(...args), undefined);
    }
});

test('The three parts meet exactly at the join. Stacking leaves the full shield intact.', () => {
    assert.equal(guardPlates.length, 3);
    const start = guardFrame('gain', 0, 5, c);
    assert.equal(start.pieces[0].x, -c.reach);
    assert.equal(start.pieces[1].x, c.reach);
    assert(start.pieces[2].y < 0);
    const near = guardFrame('gain', c.arrival - 0.0001, 5, c);
    assert(near.pieces.every((p) => Math.hypot(p.x, p.y) < 0.025));
    const joined = guardFrame('gain', c.arrival, 5, c);
    assert.equal(joined.pieces.length, 0);
    assert(joined.glints.length > 0);
    const stack = guardFrame('stack', c.arrival * 0.42, 10, c);
    assert.equal(stack.pieces.length, 0);
    assert(stack.glints.length > 0);
    assert(guardFrame('stack', c.arrival * 0.84, 10, c).digit <= 1.06);
});
test('Partial blocks compress then rebound. A depleted shield yields to the original break.', () => {
    const push = guardFrame('absorb', c.press * 0.23, 2, c);
    assert.equal(push.sy, 1 - c.compression);
    assert(push.sx < 1 && push.sx > push.sy);
    assert(guardFrame('absorb', c.press * 0.77, 2, c).sy > 1);
    assert.equal(guardFrame('absorb', 0, 0, c), undefined);
});
test('Motion is sampled by elapsed time and leaves no geometry after a long frame', () => {
    for (const kind of ['gain', 'stack', 'absorb']) {
        const limit = kind === 'absorb' ? c.press : c.duration;
        for (const age of [-0.1, limit, Infinity])
            assert.equal(guardFrame(kind, age, 5, c), undefined);
        for (const fps of [30, 60, 120]) {
            for (let i = 0; i / fps < limit; i++) {
                const pose = guardFrame(kind, i / fps, 10, c);
                assert(pose.sx > 0 && pose.sy > 0 && pose.digit > 0);
                if (kind !== 'gain') assert.equal(pose.pieces.length, 0);
                for (const { shape, alpha, tone } of pose.glints) {
                    assert(alpha >= 0 && alpha <= 1);
                    assert(palette[tone]);
                    assert(shape.length >= 3 && shape.flat().every(Number.isFinite));
                }
            }
        }
    }
});
