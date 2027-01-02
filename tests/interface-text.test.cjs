const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { interfaceTextScale: scale } = require('../tools/load-ts.cjs').createLoader()(
    path.resolve(__dirname, '../assets/game/presentation/platform/InterfaceTextScale.ts')
);
test('interface text density follows actual output while keeping the original layout size', () => {
    for (const [output, expected] of [
        [0.8, 1.6],
        [1.2, 2.4],
        [1.6, 3.2],
        [2.4, 4],
    ]) {
        assert.equal(scale(output, output, 1, 280, 46), expected);
    }
    assert.equal(scale(0.8, 1.6, 1, 275, 52), 3.2);
    assert.equal(scale(2.4, 0.8, 1, 275, 52), 2.4);
});
test('card and map labels are already supersampled and should not grow again', () => {
    for (const local of [0.5, 1 / 3]) assert.equal(scale(1.6, 1.6, local, 350, 42), 1.6);
});
test('oversized text, empty nodes and missing viewport information stay bounded', () => {
    for (const [width, height] of [
        [340, 60],
        [800, 70],
        [1024, 500],
        [250, 1600],
    ]) {
        const density = scale(1, 2.4, 1, width, height);
        assert.ok(width * density <= 2048 && height * density <= 2048);
        assert.ok(width * height * density * density <= 1024 * 1024 + 1);
    }
    assert.equal(scale(1.6, 2.4, 1, 1024, 900), 1.6);
    assert.equal(scale(1.6, 0, 1, 275, 52), 1.6);
    assert.equal(scale(1.6, 1.6, 1, 275, 0), 1.6);
});
