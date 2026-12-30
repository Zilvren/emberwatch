const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createLoader();
const { bannerFrame, bannerDuration, bannerFacets } = load(
    path.resolve(__dirname, '../assets/game/presentation/effects/TurnBannerMotion.ts')
);
const { turnBanner: s } = require('../assets/config/presentation/motion.json');
test('turn separators contain only thin strokes, including during expansion', () => {
    assert.deepEqual(bannerFacets(0), []);
    for (const length of [1, s.reach / 2, s.reach]) {
        const strokes = bannerFacets(length);
        assert.ok(strokes.length > 0);
        for (const { points } of strokes) {
            const ys = points.map(([, y]) => y);
            assert.ok(Math.max(...ys) - Math.min(...ys) <= 2.1);
            assert.ok(points.every(([x]) => x >= 0 && x <= length));
        }
    }
});
for (const side of ['enemy', 'player']) {
    test('turn title fades in and returns to zero at different frame rates: ' + side, () => {
        const duration = bannerDuration(side, s);
        for (const fps of [24, 30, 60, 90, 144]) {
            let max = 0;
            for (let i = 0; i <= Math.ceil(duration * fps); i++) {
                const f = bannerFrame(side, i / fps, 4, s);
                assert(f.opacity >= 0 && f.opacity <= 1);
                assert.equal(f.half, f.pitch * 1.5);
                assert(f.length <= s.reach && f.length >= 0);
                max = Math.max(max, f.opacity);
            }
            assert.equal(max, 1);
            assert.equal(bannerFrame(side, 0, 4, s).opacity, 0);
            assert.equal(bannerFrame(side, duration + 0.001, 4, s).opacity, 0);
        }
    });
}
test('changing the caption length keeps the lines outside the type', () => {
    for (const count of [1, 2, 3, 4, 6]) {
        const f = bannerFrame('player', s.playerIn + s.playerHold / 2, count, s);
        assert.equal(f.inset - f.half, s.gap + s.fontSize / 2);
        assert(
            bannerFacets(f.length).every((shape) =>
                shape.points.every(([x, y]) => x >= 0 && Number.isFinite(y))
            )
        );
    }
});
