const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const load = require('../tools/load-ts.cjs').createLoader();
const { RESOLUTION_KEY, RESOLUTION_ROWS, isResolution, resolutionSize, framebufferSize, readResolution, saveResolution } =
    load(resolve(__dirname, '../assets/game/presentation/platform/DisplayResolution.ts'));

test('display choices are distinct and agree with their aspect ratio headings and pixel sizes', () => {
    const ids = RESOLUTION_ROWS.flat();
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.includes('1440x900') && ids.includes('1920x1080'));
    assert.equal(resolutionSize('auto'), null);
    for (const row of RESOLUTION_ROWS) {
        row.forEach((id, i) => {
            assert.ok(isResolution(id));
            const { width, height } = resolutionSize(id);
            assert.equal(width + 'x' + height, id);
            assert.equal(width * (i ? 10 : 9), height * 16);
        });
    }
});

test('all desktop display modes share bounded double sampling, with a device-limit fallback', () => {
    const screen = { width: 1920, height: 1080 };
    assert.deepEqual(framebufferSize('1920x1080', screen, true), { width: 3840, height: 2160 });
    assert.deepEqual(framebufferSize('1920x1200', screen, true), { width: 3840, height: 2400 });
    assert.deepEqual(framebufferSize('auto', screen, true), { width: 3840, height: 2160 });
    assert.deepEqual(framebufferSize('1920x1080', screen, false), screen);
    assert.deepEqual(framebufferSize('1920x1080', screen, true, 2048), { width: 2048, height: 1152 });
    assert.deepEqual(framebufferSize('1280x720', screen, true), { width: 2560, height: 1440 });
    assert.deepEqual(framebufferSize('1280x800', screen, true), { width: 2560, height: 1600 });
    assert.deepEqual(framebufferSize('1440x900', screen, true), { width: 2880, height: 1800 });
    assert.deepEqual(framebufferSize('1600x900', screen, true), { width: 3200, height: 1800 });
    assert.deepEqual(framebufferSize('1680x1050', screen, true), { width: 3360, height: 2100 });
    assert.deepEqual(framebufferSize('2560x1440', screen, true), { width: 3840, height: 2160 });
    assert.deepEqual(framebufferSize('2560x1600', screen, true), { width: 3840, height: 2400 });
    assert.deepEqual(framebufferSize('3840x2160', screen, true), { width: 3840, height: 2160 });
    assert.deepEqual(framebufferSize('auto', { width: 1600, height: 1000 }, true), { width: 3200, height: 2000 });
    assert.deepEqual(framebufferSize('auto', { width: 844, height: 390 }, false), { width: 844, height: 390 });
});

test('preferences round-trip separately from progress, invalid and unavailable storage use automatic', () => {
    const values = new Map([['campaign', 'unchanged']]);
    const storage = { getItem: key => values.get(key) ?? null, setItem: (k, v) => values.set(k, v) };
    assert.equal(readResolution(storage), 'auto');
    for (const id of [...RESOLUTION_ROWS.flat(), 'auto']) {
        assert.ok(saveResolution(storage, id));
        assert.equal(readResolution(storage), id);
        assert.equal(values.get(RESOLUTION_KEY), id);
        assert.equal(values.get('campaign'), 'unchanged');
        assert.equal(values.size, 2);
    }
    for (const value of ['100000x100000', '1920x1080px', '1280x0', 'toString', '', null]) {
        values.set(RESOLUTION_KEY, value);
        assert.equal(readResolution(storage), 'auto');
    }
    const blocked = () => { throw new Error('blocked'); };
    assert.equal(readResolution({ getItem: blocked }), 'auto');
    assert.equal(saveResolution({ setItem: blocked }, '1280x800'), false);
});
