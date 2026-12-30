const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createLoader();
const { intentPose, intentGlints, intentReturn } = load(
    path.resolve(__dirname, '../assets/game/presentation/effects/IntentMotion.ts')
);
const { intent: settings } = require('../assets/config/presentation/motion.json');

test('the swords separate at the grip and do not cross or flash early on a long attack', () => {
    const rest = intentPose(0, null, settings);
    assert.ok(Math.abs(rest.x) < 1e-8 && Math.abs(rest.y) < 1e-8);
    const open = intentPose(settings.opening, null, settings);
    assert.equal(open.angle, settings.openAngle);
    for (const t of [settings.opening, settings.opening + settings.swing, 1, 5]) {
        const p = intentPose(t, null, settings);
        assert.ok(p.x > 26 * Math.sin((p.angle * Math.PI) / 180));
        assert.deepEqual(intentGlints(p), []);
        assert.equal(p.opacity, 1);
    }
});

test('the action impact triggers a single contact independent of how early the windup ended', () => {
    const hit = intentPose(0, 0, settings);
    assert.deepEqual(hit, intentPose(2, 0, settings));
    assert.equal(hit.angle, settings.impact);
    assert.equal(hit.light, 1);
    const shapes = intentGlints(hit);
    assert.equal(shapes.length, 2);
    for (const shape of shapes) {
        const mean = shape.reduce((a, p) => a + p[1] / 4, 0);
        assert.ok(Math.abs(mean - hit.contact) < 1e-8);
    }
    assert.equal(intentGlints(intentPose(0, settings.flashTime, settings)).length, 0);
    assert.deepEqual(intentGlints(intentPose(0, 0, { ...settings, flash: 0 })), []);
});

test('the amount and icon fade once, and recover monotonically at the start of the new turn', () => {
    for (const fps of [24, 30, 60, 120, 144]) {
        let opacity = 1,
            incoming = 0;
        for (let i = 0; i <= fps; i++) {
            const state = intentPose(0, i / fps, settings);
            const next = intentReturn(i / fps, settings);
            assert.ok(state.opacity <= opacity && next >= incoming);
            assert.ok(Object.values(state).every(Number.isFinite));
            opacity = state.opacity;
            incoming = next;
        }
        assert.equal(opacity, 0);
        assert.equal(incoming, 1);
    }
});
