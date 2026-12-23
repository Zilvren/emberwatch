const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const load = require('../tools/load-ts.cjs').createLoader();
const { RESOLUTION_KEY, RESOLUTION_ROWS, isResolution, resolutionSize, readResolution, saveResolution } =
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
