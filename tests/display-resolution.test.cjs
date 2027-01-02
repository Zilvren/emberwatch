const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const load = require('../tools/load-ts.cjs').createLoader();
const { RESOLUTION_KEY, RESOLUTION_ROWS, isResolution, resolutionSize, framebufferSize, fittingResolution, readResolution, saveResolution } =
    load(resolve(__dirname, '../assets/game/presentation/platform/DisplayResolution.ts'));

test('display choices are distinct and agree with their aspect ratio headings and pixel sizes', () => {
    const ids = RESOLUTION_ROWS.flat();
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.includes('1440x900') && ids.includes('1920x1080'));
    assert.equal(ids.length, 10);
    assert.equal(isResolution('auto'), false);
    for (const row of RESOLUTION_ROWS) {
        row.forEach((id, i) => {
            assert.ok(isResolution(id));
            const { width, height } = resolutionSize(id);
            assert.equal(width + 'x' + height, id);
            assert.equal(width * (i ? 10 : 9), height * 16);
        });
    }
});

test('fixed presets use their own pixels regardless of the current display', () => {
    for (const id of RESOLUTION_ROWS.flat()) {
        const [width, height] = id.split('x').map(Number);
        assert.deepEqual(framebufferSize(id), { width, height });
    }
});

test('native work area only overrides a preset that cannot fit', () => {
    const limit = { width: 1904, height: 995 };
    assert.equal(fittingResolution('1280x800', limit), '1280x800');
    assert.equal(fittingResolution('1920x1080', limit), '1600x900');
    assert.equal(fittingResolution('1920x1080', { width: 1450, height: 900 }), '1440x900');
    assert.equal(fittingResolution('1920x1080', { width: 1200, height: 720 }), null);
});

test('the device limit can reduce the requested size proportionally but never increases it', () => {
    const screen = { width: 1920, height: 1080 };
    assert.deepEqual(framebufferSize('1920x1080', 2048), screen);
    assert.deepEqual(framebufferSize('3840x2160', 2048), { width: 2048, height: 1152 });
    assert.deepEqual(framebufferSize('2560x1600', 2048), { width: 2048, height: 1280 });
});

test('fixed preferences survive restart and legacy settings migrate without touching progress', () => {
    const values = new Map([['campaign', 'unchanged']]);
    const storage = { getItem: key => values.get(key) ?? null, setItem: (k, v) => values.set(k, v) };
    assert.equal(readResolution(storage), '1920x1080');
    for (const id of RESOLUTION_ROWS.flat()) {
        assert.ok(saveResolution(storage, id));
        assert.equal(readResolution(storage), id);
        assert.equal(values.get(RESOLUTION_KEY), id);
        assert.equal(values.get('campaign'), 'unchanged');
        assert.equal(values.size, 2);
    }
    for (const value of ['auto', '100000x100000', '1920x1080px', '1280x0', 'toString', '']) {
        values.set(RESOLUTION_KEY, value);
        assert.equal(readResolution(storage), '1920x1080');
        assert.equal(values.get(RESOLUTION_KEY), '1920x1080');
        assert.equal(values.get('campaign'), 'unchanged');
    }
    const blocked = () => { throw new Error('blocked'); };
    assert.equal(readResolution({ getItem: blocked, setItem: blocked }), '1920x1080');
    assert.equal(readResolution({ getItem: () => 'auto', setItem: blocked }), '1920x1080');
    assert.equal(saveResolution({ setItem: blocked }, '1280x800'), false);
});
