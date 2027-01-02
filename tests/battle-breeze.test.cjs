const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('../tools/spine/bestiary-assets.cjs');
const { pack } = require('../tools/pack-lake-sprigs.cjs');
const {
    scenes,
    scavenge,
    sheets,
    width,
    height,
} = require('../assets/config/presentation/battle-breeze.json');
const { battlefields } = require('../assets/config/presentation/terrace.json');
const asset = (name) => path.resolve(__dirname, '../assets/resources', name);

test('forest wind preserves the measured battle branch motion across a gust', () => {
    const load = require('../tools/load-ts.cjs').createGameLoader();
    const { BranchWind } = load(path.resolve(__dirname, '../assets/game/presentation/effects/BranchWind.ts'));
    const wind = new BranchWind(scenes.surface);
    for (const [time, upper, lower] of [[0, .412, -.464], [1, .678, .957], [3.5, -.645, -.891]]) {
        wind.sample(time);
        assert.equal(+wind.swing(306, 218, 1).toFixed(3), upper);
        assert.equal(+wind.swing(324, 264, .2).toFixed(3), lower);
    }
    wind.sample(48 - 1 / 60);
    const before = wind.swing(306, 218, 1);
    wind.sample(48 + 1 / 60);
    assert.ok(Math.abs(before - wind.swing(306, 218, 1)) < .1);
});

test('only M3 surface paintings have a breeze and native sheets cover the artboard', () => {
    const paintings = [battlefields.default, ...battlefields.regions.map((r) => r.painting)];
    assert.deepEqual(Object.keys(scenes).sort(), paintings.sort());
    assert.equal(scenes.depths, undefined);
    for (const spec of Object.values(scenes)) {
        assert.ok(fs.existsSync(asset(spec.effect + '.effect')));
        for (const key of [
            'windSpeed',
            'mistSpeed',
            'gust',
            'light',
            'mist',
            'glint',
            'sway',
            'grass',
            'bladeOpacity',
        ]) {
            assert.ok(Number.isFinite(spec[key]) && spec[key] >= 0, key);
        }
        assert.ok(
            spec.gustPeriod >= spec.gustDuration && spec.gustDuration > 0 && spec.gustTravel > 0
        );
        if (spec.terrain) {
            assert.equal(typeof spec.terrain.shore, 'boolean');
            assert.ok(Number.isFinite(spec.terrain.water) && Number.isFinite(spec.terrain.clouds));
        }
        for (const key of [...spec.planes, ...spec.still, ...spec.foreground]) {
            const file = asset(key + '.png');
            const buf = fs.readFileSync(file);
            assert.ok(Math.abs(buf.readUInt32BE(16) - width) <= 1);
            assert.equal(buf.readUInt32BE(20), height);
            const meta = JSON.parse(fs.readFileSync(file + '.meta'));
            const data = meta.subMetas.f9941.userData;
            assert.equal(data.packable, false);
            assert.equal(data.trimType, 'none');
            assert.equal(data.width, buf.readUInt32BE(16));
            assert.equal(data.height, height);
        }
        for (const [type, count] of [
            ['stars', 2],
            ['beds', 6],
            ['fall', 7],
        ]) {
            assert.ok(
                spec[type].every((row) => row.length === count && row.every(Number.isFinite))
            );
        }
        for (const [, , , , , count] of spec.beds) assert.ok(count > 0 && Number.isInteger(count));
        for (const [, , span, , , , period] of spec.fall) assert.ok(span > 0 && period > span);
    }
});

test('the meadow moves flowers cut from its own 2K plate, without battle grass', () => {
    const battle = scenes['风过花坡'];
    assert.equal(scavenge.effect, battle.effect);
    assert.notEqual(scavenge.atlas, battle.atlas);
    assert.equal(scavenge.terrain.water, 0);
    assert.deepEqual(scavenge.branches, []);
    assert.deepEqual(scavenge.beds, []);
    assert.equal(scavenge.grass, 0);
    assert.deepEqual(scavenge.planes, ['art/scavenge/漫山遍野']);
    const png = fs.readFileSync(asset(scavenge.planes[0] + '.png'));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2560, 1440]);
    const { atlas, catalog } = require('../tools/pack-meadow-blooms.cjs').pack(png);
    assert.deepEqual(catalog, require('../assets/config/catalogs/meadow-blooms.json'));
    assert.ok(atlas.data.equals(PNG.sync.read(fs.readFileSync(asset(scavenge.atlas + '.png'))).data));
    // These painted blue, pink and white flowers must move, unlike the occluding bank.
    const coverage = (x, y) => atlas.data[((y - catalog.top) * atlas.width + x) * 4 + 3];
    for (const [x, y] of [[1177, 1320], [706, 855], [1049, 1127]]) assert.equal(coverage(x, y), 255);
    assert.equal(coverage(1775, 1140), 0);
    const load = require('../tools/load-ts.cjs').createGameLoader();
    const { bloomRig, BranchWind } = load(path.resolve(__dirname, '../assets/game/presentation/effects/BranchWind.ts'));
    const { cuts, branches } = bloomRig(catalog);
    const wind = new BranchWind(scavenge);
    wind.sample(1.8);
    const drift = [];
    for (const b of branches) {
        const [, , w, h, ox, oy] = cuts[b.tile];
        const [, , , , x, y] = catalog.clusters[b.tile];
        assert.equal(Math.round(b.x * catalog.width / width - ox), x);
        assert.equal(Math.round(b.y * catalog.height / height - oy), y);
        assert.ok(oy > h / 2 && ox < w / 2);
        const distance = Math.abs(Math.sin(wind.angle(b) * Math.PI / 180) * (oy - h / 2));
        assert.ok(distance < 13);
        if (y > 1100 || y < 650) drift.push({ y, distance });
    }
    const peak = near => Math.max(...drift.filter(d => (d.y > 1100) === near).map(d => d.distance));
    assert.ok(peak(false) > 0 && peak(true) > peak(false) * 2);
});

test('all animated sprites have visible pixels and clean gutters around their anchors', () => {
    for (const [name, spec] of Object.entries(scenes)) {
        const cuts = sheets[spec.atlas];
        assert.ok(cuts?.length, name);
        assert.equal(new Set(spec.branches.map((b) => b.label)).size, spec.branches.length);
        for (const b of spec.branches) {
            assert.ok(cuts[b.tile] && Number.isInteger(b.tile));
            assert.ok([b.angle, b.phase, b.response, b.span, b.x, b.y].every(Number.isFinite));
            assert.ok(b.span !== 0 && b.response > 0);
            if ('opacity' in b) assert.ok(b.opacity > 0 && b.opacity <= 1);
        }
    }
    for (const [name, cuts] of Object.entries(sheets)) {
        const image = PNG.sync.read(fs.readFileSync(asset(name + '.png')));
        assert.ok(cuts.every((row) => row.length === 6 && row.every(Number.isFinite)));
        for (const [x, y, w, h, px, py] of cuts) {
            assert.ok(x >= 0 && y >= 0 && x + w <= image.width && y + h <= image.height, name);
            assert.ok(px >= 0 && px < w && py >= 0 && py < h);
            let inside = 0,
                edge = 0;
            for (let j = 0; j < h; j++)
                for (let i = 0; i < w; i++) {
                    const a = image.data[((y + j) * image.width + x + i) * 4 + 3];
                    if (a > 128) inside++;
                    if (!i || !j || i === w - 1 || j === h - 1) edge = Math.max(edge, a);
                }
            assert.ok(inside > 150);
            assert.ok(edge < 8, name + ' edge alpha ' + edge + ' at ' + x + ',' + y);
        }
    }
});

test('local landscape masks are in painting space and only lakes have reflections', () => {
    for (const [name, spec] of Object.entries(scenes)) {
        const terrain = spec.terrain;
        if (!terrain?.sky) continue;
        assert.deepEqual(spec.planes, ['art/shoulder/' + name]);
        assert.ok(spec.branches.length > 0 && spec.beds.length > 0 && spec.windSpeed > 0);
        for (const region of [
            terrain.sky,
            terrain.valley,
            ...(terrain.water ? [terrain.sheen] : []),
        ]) {
            assert.ok(region.length === 4 && region.every(Number.isFinite));
            const [x, y, rx, ry] = region;
            assert.ok(x >= 0 && x < width && y >= 0 && y < height && rx > 0 && ry > 0);
        }
        assert.equal(!!terrain.pool, terrain.water > 0);
        if (terrain.pool) {
            const [left, top, right, bottom] = terrain.pool;
            const [x, y] = terrain.sheen;
            assert.ok(left < x && x < right && top < y && y < bottom);
            assert.ok(bottom < height / 2, name + ' water reaches the actors');
        }
    }
});

test('the lake atlas is reproducible from its source and the authored reed masks', () => {
    const { frames, bytes } = pack(),
        spec = scenes['reed-bank'];
    assert.deepEqual(frames, sheets[spec.atlas]);
    assert.ok(
        PNG.sync
            .read(bytes)
            .data.equals(PNG.sync.read(fs.readFileSync(asset(spec.atlas + '.png'))).data)
    );
});

// Test the production controller with deterministic out-of-order resource callbacks.
function windFixture() {
    const Module = require('node:module');
    const { ts } = require('../tools/load-ts.cjs');
    const pending = [],
        assets = [],
        errors = [],
        live = new Set();
    const engine = {
        resources: {
            load(key, type, done) {
                pending.push({ key, done });
            },
        },
        warn(message, error) {
            errors.push(error.message);
        },
    };
    let failAt = '';
    function check(step) {
        if (step === failAt) throw Error(step);
    }
    class WindScene {
        constructor(spec, shader, frames, layer, elapsed) {
            check('construct');
            assert.equal(
                frames.size,
                spec.planes.length + spec.still.length + spec.foreground.length + 1
            );
            this.elapsed = elapsed;
            live.add(this);
        }
        attach(host) {
            if (this.host && this.host !== host) this.host.enabled = true;
            this.host = host;
            host.enabled = false;
            check('attach');
        }
        draw(dt) {
            this.elapsed += dt;
            check('draw');
        }
        dispose() {
            live.delete(this);
            if (this.host) this.host.enabled = true;
        }
    }
    const filename = asset('../game/presentation/effects/BattleBreeze.ts');
    const mod = new Module(filename, module);
    mod.require = (request) => {
        if (request === 'cc') return engine;
        if (request === './WindScene') return { WindScene };
        if (request.endsWith('battle-breeze.json')) return { scenes };
        throw Error(request);
    };
    mod._compile(
        ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
            compilerOptions: {
                target: ts.ScriptTarget.ES2022,
                module: ts.ModuleKind.CommonJS,
                esModuleInterop: true,
            },
        }).outputText,
        filename
    );
    const breeze = new mod.exports.BattleBreeze();
    function deliver({ key, done }) {
        const item = {
            key,
            isValid: true,
            texture: { isValid: true },
            refs: 0,
            addRef() {
                this.refs++;
                return this;
            },
            decRef() {
                this.refs--;
                return this;
            },
        };
        assets.push(item);
        done(null, item);
    }
    return {
        breeze,
        pending,
        assets,
        live,
        errors,
        deliver,
        fail(step) {
            failAt = step;
        },
        async flush() {
            pending.splice(0).forEach(deliver);
            await new Promise((resolve) => setImmediate(resolve));
        },
        released() {
            assert.equal(live.size, 0);
            for (const a of assets) assert.equal(a.refs, 0, a.key);
        },
    };
}
const host = () => ({ enabled: true, isValid: true, node: { activeInHierarchy: true, layer: 1 } });

test('a scavenging backdrop uses a still frame when motion is reduced and releases on exit', async () => {
    const f = windFixture(), b = f.breeze, plate = host();
    b.bind(scavenge, plate);
    b.update(0.05, true);
    assert.equal(f.pending.length, 0);
    b.update(0.05, false);
    await f.flush();
    b.update(0.05, false);
    assert.equal(plate.enabled, false);
    assert.equal(f.live.size, 1);
    b.update(0.05, true);
    assert.equal(plate.enabled, true);
    b.clear();
    f.released();
});

test('reward handoff reuses time and resources, reduce suspends and the map releases', async () => {
    const f = windFixture(),
        b = f.breeze,
        room = host(),
        reward = host();
    b.bind('surface', room);
    b.update(0.05, true);
    assert.equal(f.pending.length, 0);
    b.update(0.05, false);
    await f.flush();
    b.update(0.05, false);
    assert.equal(f.live.size, 1);
    const [original] = f.live;
    b.bind('surface', reward);
    b.update(0.05, false);
    assert.equal(f.pending.length, 0);
    assert.equal(room.enabled, true);
    assert.equal(reward.enabled, false);
    assert.equal(original.elapsed, 0.1);
    assert.equal([...f.live][0], original);
    b.update(0.05, true);
    f.released();
    assert.equal(reward.enabled, true);
    b.update(0.01, false);
    await f.flush();
    b.update(0.01, false);
    assert.ok([...f.live][0].elapsed > original.elapsed);
    b.clear();
    b.update(0.1, false);
    assert.equal(reward.enabled, true);
    assert.equal(f.pending.length, 0);
    f.released();
});

test('an old room finishing late cannot replace new terrain or resurrect a disabled effect', async () => {
    const f = windFixture(),
        b = f.breeze,
        s = host();
    b.bind('surface', s);
    b.update(0.05, false);
    f.deliver(f.pending.shift());
    const stale = f.pending.splice(0);
    b.bind('reed-bank', s);
    f.released();
    b.update(0.05, false);
    assert.deepEqual(
        f.pending.map((x) => x.key),
        [
            scenes['reed-bank'].effect,
            ...[...scenes['reed-bank'].planes, scenes['reed-bank'].atlas].map(
                (k) => k + '/spriteFrame'
            ),
        ]
    );
    await f.flush();
    b.update(0.05, false);
    const [current] = f.live;
    stale.reverse().forEach(f.deliver);
    await f.flush();
    assert.equal(f.live.size, 1);
    assert.equal([...f.live][0], current);
    b.bind('slate-shelf', s);
    f.released();
    b.update(0.05, false);
    b.update(0.05, true);
    await f.flush();
    f.released();
    b.bind('depths', s);
    b.update(0.05, false);
    assert.equal(f.pending.length, 0);
    assert.equal(s.enabled, true);
    assert.deepEqual(f.errors, []);
});

test('failed loads and render failures leave the original enabled without a per-frame retry', async () => {
    for (const kind of ['effect', 'texture', 'construct', 'attach', 'draw']) {
        const f = windFixture(),
            b = f.breeze,
            s = host();
        f.fail(kind);
        b.bind('slate-shelf', s);
        b.update(0.05, false);
        if (kind === 'effect' || kind === 'texture')
            f.pending.splice(kind === 'effect' ? 0 : 1, 1)[0].done(Error(kind));
        await f.flush();
        b.update(0.05, false);
        b.bind('slate-shelf', s);
        b.update(0.05, false);
        assert.deepEqual(f.errors, [kind]);
        assert.equal(s.enabled, true);
        f.released();
        assert.equal(f.pending.length, 0);
        b.clear();
        f.fail('');
        b.bind('slate-shelf', s);
        b.update(0.05, false);
        await f.flush();
        b.update(0.05, false);
        assert.equal(s.enabled, false);
        b.clear();
        f.released();
    }
});

test('reward and combat coordinate spaces give identical crop and elevation', () => {
    const { battleWindowLayout, battlefieldCrop } = require('../tools/load-ts.cjs').createLoader()(
        asset('../game/presentation/ui/BattleWindowLayout.ts')
    );
    for (const [w, h] of [
        [1440, 900],
        [1920, 1080],
        [844, 390],
        [1024, 768],
        [720, 1280],
    ]) {
        const f = battleWindowLayout(w, h);
        const reward = w / h < 1.08 ? Math.min(w / 672, h / 1300) : Math.min(w / 1192, h / 880);
        const a = battlefieldCrop(f, 1672 / 941),
            b = battlefieldCrop(f, 1672 / 941, w / reward);
        for (const k of ['width', 'height', 'y'])
            assert.ok(Math.abs(a[k] * f.scale - b[k] * reward) < 0.0001);
    }
});
