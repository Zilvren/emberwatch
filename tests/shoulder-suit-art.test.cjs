const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const Module = require('node:module');
const { createLoader, ts } = require('../tools/load-ts.cjs');
const { PNG } = require('../tools/spine/bestiary-assets.cjs');
const root = resolve(__dirname, '..');
const cards = createLoader()(resolve(root, 'assets/game/core/content/SuitCards.ts'));
const table = require('../assets/config/gameplay/four-suit-cards.json');

// Exercise the native loader and the actual shared frame slicer, with delayed
// resource callbacks. Files and metadata are read from the same resource paths.
function fixture() {
    const pending = [];
    const engine = {
        Rect: class {
            constructor(x, y, width, height) {
                Object.assign(this, { x, y, width, height });
            }
        },
        Size: class {},
        Vec2: class {},
        SpriteFrame: class {
            reset(info) {
                Object.assign(this, info);
            }
        },
        resources: { load: (path, type, done) => pending.push({ path, done }) },
    };
    function compile(name, requires) {
        const file = resolve(root, 'assets/game/presentation/cards', name + '.ts');
        const mod = new Module(file, module);
        mod.require = (request) => {
            if (request === 'cc') return engine;
            if (request.endsWith('.json')) return { default: require(resolve(file, '..', request)) };
            assert.ok(requires[request], request);
            return requires[request];
        };
        mod._compile(
            ts.transpileModule(readFileSync(file, 'utf8'), {
                compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
            }).outputText,
            file
        );
        return mod.exports;
    }
    const api = compile('SuitArt', {
        '../../core/content/SuitCards': cards,
        './SuitFace': createLoader()(resolve(root, 'assets/game/presentation/cards/SuitFace.ts')),
        './CardFaceAssets': compile('CardFaceAssets', {}),
    });
    function deliver({ path, done }) {
        assert.match(path, /^art\/suit-paintings\/[a-z]+\/spriteFrame$/);
        const file = resolve(root, 'assets/resources', path.replace(/\/spriteFrame$/, '.png'));
        const meta = JSON.parse(readFileSync(file + '.meta', 'utf8')).subMetas.f9941;
        const { width, height, trimType } = meta.userData;
        assert.equal(meta.name, 'spriteFrame');
        assert.equal(trimType, 'none');
        done(null, { addRef() {}, originalSize: { width, height }, texture: file });
    }
    return { ...api, pending, deliver };
}

test('the native divider uses the engraved question mark, four suits and their illuminated variants',async()=>{
    const {prepareSuitDividers,suitDivider,pending} = fixture();
    const ready = prepareSuitDividers();
    assert.equal(pending.length,1);
    const spec = require('../assets/config/catalogs/card-atlases.json').divider;
    assert.equal(pending[0].path,spec.resource+'/spriteFrame');
    pending[0].done(null,{addRef(){},originalSize:{width:1024,height:1024},texture:spec.resource});
    await ready;
    for (const [i,suit] of [null,'♠','♦','♣','♥',undefined].entries()) {
        for(const lit of [false,true]) {
            const index = i===5 ? 10 : i+(lit?5:0);
            const {x,y,width,height}=suitDivider(suit,lit).rect;
            assert.deepEqual([x,y,width,height],[8+(index%2)*440,8+Math.floor(index/2)*112,424,96]);
        }
    }
    const rail = suitDivider(undefined, false, 'standard');
    assert.equal(suitDivider('♠', true, 'standard'), rail);
    assert.notEqual(rail, suitDivider(undefined, false, 'supply'));
    assert.deepEqual([rail.rect.x, rail.rect.y], [448, 568]);
    const { width, data } = PNG.sync.read(readFileSync(resolve(root, 'assets/resources', spec.resource + '.png')));
    const ink = (x, y) => data[4 * ((rail.rect.y + y) * width + rail.rect.x + x) + 3];
    assert.ok(ink(212, 55) > 0, 'the raised copper rail is present');
    assert.equal(ink(212, 72), 0, 'no central diamond under the relic');
});

test('painted scenes cover every printed variant, and never leak onto other decks', async () => {
    const atlas = require('../assets/config/catalogs/card-atlases.json').paintings;
    const { prepareSuitArt, suitIllustration, pending, deliver } = fixture();
    const loading = [prepareSuitArt(), prepareSuitArt()];
    assert.equal(pending.length, atlas.sheets.length);
    assert.equal(suitIllustration('suit_01'), null);
    pending.splice(0).reverse().forEach(deliver);
    await Promise.all(loading);
    const byCode = new Map();
    const tileKeys = new Set();
    for (const definition of cards.SUIT_CARDS) {
        const { id, code } = cards.suitCard(definition.id);
        const art = suitIllustration(id);
        assert.ok(art, id);
        if (byCode.has(code)) assert.equal(art, byCode.get(code), id + ' must share its original');
        byCode.set(code, art);
        const { x, y, width, height } = art.rect;
        assert.equal(width, height);
        assert.ok(width >= 400);
        assert.equal(art.packable, false);
        tileKeys.add([art.texture, x, y].join(':'));
    }
    assert.deepEqual([...byCode.keys()].sort(), table.map((x) => x.code).sort());
    assert.equal(tileKeys.size, table.length);
    assert.equal(suitIllustration('suit_75'), null);
    assert.equal(suitIllustration('supply'), null);
    await prepareSuitArt();
    assert.equal(pending.length, 0);

    const sheets = new Set([...byCode.values()].map((art) => art.texture));
    assert.equal(sheets.size, atlas.sheets.length);
    for (const path of sheets) {
        const { width, height, data } = PNG.sync.read(readFileSync(path));
        const rows = atlas.sheets.find(sheet => path.endsWith(sheet.name + '.png')).grid;
        assert.equal(width, height);
        const frames = [...byCode.values()].filter((art) => art.texture === path);
        assert.equal(frames.length, rows * rows);
        const step = width / rows;
        // Locate the real painted seams by their peak pixel discontinuity.
        for (let k = 1; k < rows; k++) {
            const expected = step * k;
            for (const vertical of [true, false]) {
                let peak = 0,
                    seam;
                for (let line = expected - 15; line <= expected + 15; line++) {
                    let diff = 0;
                    for (let along = 0; along < width; along++) {
                        const p = 4 * (vertical ? along * width + line : line * width + along);
                        const q = p - 4 * (vertical ? 1 : width);
                        for (let c = 0; c < 3; c++) diff += Math.abs(data[p + c] - data[q + c]);
                    }
                    if (diff > peak) [peak, seam] = [diff, line];
                }
                for (const { rect } of frames) {
                    const start = vertical ? rect.x : rect.y;
                    assert.ok(
                        start >= seam + 2 || start + rect.width <= seam - 2,
                        path + ' seam ' + seam
                    );
                }
            }
        }
    }
});

test('a failed sheet can retry without refetching finished paintings', async () => {
    const { prepareSuitArt, suitIllustration, pending, deliver } = fixture();
    const load = prepareSuitArt();
    const rejected = pending.shift();
    rejected.done(new Error('fixture unavailable'));
    pending.splice(0).forEach(deliver);
    await assert.rejects(load, /fixture unavailable/);
    const retry = prepareSuitArt();
    assert.deepEqual(
        pending.map((item) => item.path),
        [rejected.path]
    );
    deliver(pending[0]);
    await retry;
    assert.ok(suitIllustration('suit_b1_plus'));
});
