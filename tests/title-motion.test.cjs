const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { title } = require('../assets/config/presentation/motion.json');
const { TitleMotion, DESK_WIDTH, DESK_HEIGHT, dustOrigins } =
    require('../tools/load-ts.cjs').createLoader()(
        path.resolve(__dirname, '../assets/game/presentation/effects/TitleMotion.ts')
    );

test('window clocks advance independently of dust and allow either effect to stop', () => {
    const scene = new TitleMotion({ ...title, mistSpeed: 8, twinkleRate: 1.5, drift: 0 });
    for (let i = 0; i < 120; i++) scene.advance(1 / 60);
    assert.ok(Math.abs(scene.night[0] - 16) < 1e-8);
    assert.ok(Math.abs(scene.night[2] - 3) < 1e-8);
    assert.equal(scene.night[1], title.mistStrength);
    assert.equal(scene.night[3], title.twinkleStrength);
    const still = new TitleMotion({ ...title, mistSpeed: 0, twinkleRate: 0 });
    still.advance(0.05);
    assert.deepEqual(still.night, [0, 0, 0, 0]);
});

test('every moving light starts on a painted mark and stays in its own beam', () => {
    const samples = require('../assets/config/catalogs/title-dust.json');
    assert.deepEqual(require('../tools/measure-title-dust.cjs').measure(), samples);
    const scene = new TitleMotion({
        ...title,
        drift: 1,
        moonlight: 1,
        crystalLight: 1,
    });
    const [crystal, moon] = scene.lights;
    assert.equal(scene.lights.length, 2);
    assert.equal(scene.dust.length, samples.motes.length);
    assert.equal(new Set(samples.motes.map((p) => p.x + ',' + p.y)).size, scene.dust.length);
    scene.dust.forEach((p, i) => {
        assert.equal(p.x, ((samples.motes[i].x + 0.5) * DESK_WIDTH) / samples.width);
        assert.equal(p.y, ((samples.motes[i].y + 0.5) * DESK_HEIGHT) / samples.height);
    });
    const before = scene.lights.map((p) => ({ ...p }));
    for (let i = 0; i < 60; i++) scene.advance(1 / 60);
    scene.dust.forEach((p, i) => {
        const anchor = dustOrigins[i];
        const distance = (Math.hypot(p.x - anchor.x, p.y - anchor.y) * samples.width) / DESK_WIDTH;
        const limit = anchor.wall ? title.wallTravel : title.sillTravel;
        assert.ok(limit ? distance > 0 && distance <= limit : distance === 0);
    });
    assert.ok(crystal.alpha > before[0].alpha && moon.alpha > before[1].alpha);
    assert.equal(scene.x, 0);
    assert.equal(scene.y, 0);
    const off = new TitleMotion({
        ...title,
        wallTravel: 0,
        sillTravel: 0,
        moonlight: 0,
        crystalLight: 0,
    });
    off.advance(1 / 30);
    assert.ok(off.dust.every((p, i) => p.x === dustOrigins[i].x && p.y === dustOrigins[i].y));
    assert.deepEqual(
        off.lights.map((l) => l.alpha),
        [0, 0]
    );
});

test('title parallax is frame-rate independent, bounded and returns to center', () => {
    const at = (fps) => {
        const scene = new TitleMotion({ ...title, parallaxX: 40, parallaxY: 24, follow: 4.8 });
        scene.point(-1, 2);
        for (let i = 0; i < fps; i++) scene.advance(1 / fps);
        assert.ok(scene.x > 19 && scene.y < -11);
        assert.ok(Math.abs(scene.x) < (DESK_WIDTH * (scene.overscan - 1)) / 2);
        assert.ok(Math.abs(scene.y) < (DESK_HEIGHT * (scene.overscan - 1)) / 2);
        const x = scene.x;
        scene.point();
        scene.advance(1 / fps);
        assert.ok(scene.x < x && scene.x > 0);
        scene.center();
        assert.equal(scene.x, 0);
        assert.equal(scene.y, 0);
        return x;
    };
    assert.ok(Math.abs(at(30) - at(144)) < 1e-8);
});
