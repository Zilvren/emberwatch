const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createEditorServer } = require('../tools/card-editor-server.cjs');
const { names, validateSuitData, inspect } = require('../tools/check-suit-content.cjs');
const { previewBundle } = require('../tools/card-editor/preview.cjs');
const source = path.resolve(__dirname, '../assets/config/gameplay');

test('the workshop checks card identity, all four distributions and progression data as one set', () => {
    assert.deepEqual(inspect().failures, []);
    const data = Object.fromEntries(
        names.map((key) => [
            key,
            JSON.parse(fs.readFileSync(path.join(source, key + '.json'), 'utf8')),
        ])
    );
    const copy = structuredClone(data);
    copy['four-suit-cards'][0].cost = -1;
    assert.ok(validateSuitData(copy).length > 0);
    const invalidReprisal = structuredClone(data);
    invalidReprisal['four-suit-cards'].find(row => row.code === '11').lostChipsPerDamage = [2, 0];
    assert.ok(validateSuitData(invalidReprisal).some(reason => reason.includes('每点增伤')));
    for (const [key, value] of [['matchThreshold', 0], ['matchThreshold', [2, 0]], ['matchDiscount', [0, 1]]]) {
        const invalid = structuredClone(data);
        invalid['four-suit-cards'].find(c => c.code === '45')[key] = value;
        assert.ok(validateSuitData(invalid).some(reason => reason.includes('同色手牌门槛')));
    }
    for (const threshold of [0, [2, 0], [0, 2], undefined]) {
        const invalid = structuredClone(data);
        invalid['four-suit-cards'].find(row => row.code === '16').onSuitPlaysPerHit = threshold;
        assert.ok(validateSuitData(invalid).some(reason => reason.includes('所需的主动当令牌')));
    }
    for (const [code, key, value] of [['20', 'lossLimit', 15], ['20', 'lossStep', 0], ['27', 'lossStep', [4, 0]]]) {
        const invalid = structuredClone(data);
        invalid['four-suit-cards'].find(row => row.code === code)[key] = value;
        assert.ok(validateSuitData(invalid).some(reason => reason.includes('亏损筹码')));
    }
    for (const [code, key, value] of [['03', 'cashLimit', 0], ['23', 'cashLimit', [6, 0]], ['73', 'chipsPerDraw', [2, 0]], ['73', 'cashLimit', 1]]) {
        const invalid = structuredClone(data);
        invalid['four-suit-cards'].find(row => row.code === code)[key] = value;
        assert.ok(validateSuitData(invalid).some(reason => reason.includes(code) && reason.includes('兑现上限')));
    }
    data['suit-expedition'].rareOffer = [0.5, 0.2];
    assert.ok(validateSuitData(data).includes('rareOffer'));
});

test('the four-suit API shares full validation and backup history with the unified workshop', async (t) => {
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'the-end-suit-numeric-'));
    const backupDirectory = path.join(work, 'backups');
    for (const key of names)
        fs.copyFileSync(path.join(source, key + '.json'), path.join(work, key + '.json'));
    const app = createEditorServer({ suitDirectory: work, backupDirectory });
    t.after(async () => {
        await new Promise((resolve) => app.close(resolve));
        assert.equal(path.dirname(work), path.resolve(os.tmpdir()));
        assert.ok(path.basename(work).startsWith('the-end-suit-numeric-'));
        fs.rmSync(work, { recursive: true, force: true });
    });
    app.listen(0, '127.0.0.1');
    await once(app, 'listening');
    const base = 'http://127.0.0.1:' + app.address().port;
    const url = base + '/api/four-suit';
    const save = (data) =>
        fetch(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
    const before = await (await fetch(url)).json();
    assert.equal((await fetch(base + '/four-suit')).status, 200);
    assert.equal((await fetch(base + '/four-suit.js')).status, 200);
    const key = 'suit-expedition';
    const edit = structuredClone(before[key]);
    edit.catalog.startingHealth = 76;
    const cards = structuredClone(before['four-suit-cards']);
    cards.catalog[0].damage[0] = 7;
    const updated = await save({ [key]: edit, 'four-suit-cards': cards });
    assert.equal(updated.status, 200);
    const result = await updated.json();
    assert.equal(result[key].catalog.startingHealth, 76);
    assert.equal(result['four-suit-cards'].catalog[0].damage[0], 7);
    assert.equal(result['suit-enemies'].revision, before['suit-enemies'].revision);
    assert.equal((await save({ [key]: edit })).status, 409);
    result[key].catalog.startingHealth = 5;
    assert.equal((await save({ [key]: result[key] })).status, 422);
    result['four-suit-cards'].catalog[0].name = '';
    assert.equal((await save({ 'four-suit-cards': result['four-suit-cards'] })).status, 422);
    assert.equal((await save({ outside: { catalog: 1 } })).status, 400);
    assert.equal(fs.readdirSync(backupDirectory).length, 2);
    const history=await (await fetch(base+'/api/backups')).json();
    assert.deepEqual(history[0].names.sort(),['four-suit-cards','suit-expedition']);
    result['four-suit-cards'].catalog[0].name='起手打击';
    assert.equal((await save({'four-suit-cards':result['four-suit-cards']})).status,200);
    assert.equal((await (await fetch(base+'/api/workshop')).json())['four-suit-cards'].catalog[0].name,'起手打击');
    assert.equal(JSON.parse(fs.readFileSync(path.join(work, key + '.json'))).startingHealth, 76);
});

test('four-suit preview replaces only the requested four data modules in the build response', () => {
    const bundle = [...names, 'limits']
        .map(
            (k) =>
                'System.register("chunks:///_virtual/' +
                k +
                '.json.js",[],function(){return {execute:function(){}}});'
        )
        .join('\n');
    const demo = Object.fromEntries(names.map((k) => [k, { catalog: { example: 42 } }]));
    const result = previewBundle(bundle, demo, names);
    assert.equal((result.match(/example/g) || []).length, 4);
    assert.ok(result.includes(bundle.split('\n').at(-1)));
    assert.throws(() => previewBundle('', demo, names));
});
