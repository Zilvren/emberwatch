'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createLoader } = require('../tools/load-ts.cjs');
const { PadEdges, webSample, padBindings, panVector, spatialIndex } = createLoader()(
    path.resolve(__dirname, '../assets/game/presentation/platform/PadActions.ts')
);
const sample = (buttons = 0, x = 0, y = 0) => ({ buttons, x, y, panX: 0, panY: 0 });
const step = (state, value, enabled = true) => state.read(value, 1 / 60, enabled);

test('standard controller positions are unique, with UI up positive on both sticks', () => {
    const positions = Object.values(padBindings);
    assert.equal(new Set(positions).size, positions.length);
    const { buttons, y, panY } = webSample({ buttons: [{ pressed: true }], axes: [0, -1, 0, 0.8] });
    assert.equal(y, 1);
    assert.equal(panY, -0.8);
    assert.equal(buttons, 1);
    for (const [name, index] of Object.entries(padBindings)) {
        const device = new PadEdges();
        step(device, sample());
        assert.equal(step(device, sample(1 << index)), name);
    }
});

test('connect and resume require neutral, discrete buttons never repeat or fire through a busy phase', () => {
    const pad = new PadEdges();
    const confirm = sample(1);
    assert.equal(step(pad, confirm), undefined);
    step(pad, sample());
    assert.equal(step(pad, confirm), 'confirm');
    for (let i = 0; i < 120; i++) assert.equal(step(pad, confirm), undefined);
    step(pad, sample());
    assert.equal(step(pad, confirm, false), undefined);
    assert.equal(step(pad, confirm), undefined);
    step(pad, sample());
    assert.equal(step(pad, sample(3)), 'back');
    assert.equal(step(pad, confirm), undefined);
});

test('radial dead zones, diagonal stability, direction repeat and reversal', () => {
    const pad = new PadEdges();
    step(pad, sample());
    assert.equal(step(pad, sample(0, 0.31, 0.31)), undefined);
    assert.equal(step(pad, sample(0, 0.6, 0.58)), 'right');
    assert.equal(step(pad, sample(0, 0.57, 0.61)), undefined);
    assert.equal(step(pad, sample(0, 0.41, 0)), undefined);
    assert.equal(step(pad, sample(0, -0.8, 0)), 'left');
    const held = Array.from({ length: 60 }, () => step(pad, sample(0, -0.8, 0)));
    assert.ok(held.indexOf('left') >= 20);
    assert.equal(held.filter(Boolean).length, 6);
    assert.equal(panVector(0.15, 0.2), null);
    const pan = panVector(1, 1);
    assert.ok(Math.abs(Math.hypot(pan.x, pan.y) - 1) < 1e-5);
});

test('focus follows screen direction, prefers aligned rows, and stops at edges', () => {
    const points = [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 25, y: 50 },
        { x: 100, y: -30 },
    ];
    assert.equal(spatialIndex(points, 0, 'right'), 1);
    assert.equal(spatialIndex(points, 0, 'up'), 2);
    assert.equal(spatialIndex(points, 0, 'left'), 0);
    assert.equal(spatialIndex(points, 3, 'up'), 1);
});
