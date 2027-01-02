const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const source = (file) => load(path.join(__dirname, '../assets/game', file + '.ts'));
const {
    JourneySlots,
    FourSuitSaves,
    FOUR_SUIT_SAVE_KEY: key,
} = source('infrastructure/FourSuitSaves');
const { GameSession } = source('application/GameSession');
function memory() {
    const data = new Map();
    const storage = {
        getItem: (k) => data.get(k) ?? null,
        setItem: (k, v) => data.set(k, v),
        removeItem: (k) => data.delete(k),
    };
    return { storage, data, slots: new JourneySlots(storage) };
}

test('title lists existing v6 in place, without starting, writing, or retiring anything', () => {
    const { storage, data, slots } = memory();
    const old = new GameSession(41, new FourSuitSaves(storage));
    assert.ok(old.execute({ type: 'start', tier: 'standard', profession: 'warrior' }).ok);
    data.set('the-end.run.v1', 'legacy');
    const before = new Map(data);
    const [first, b, c] = slots.list();
    assert.equal(first.progress.profession, 'warrior');
    assert.equal(first.progress.phase, 'map');
    assert.ok(first.progress.savedAt);
    assert.equal(b.progress, null);
    assert.equal(c.progress, null);
    assert.deepEqual(data, before);
    assert.throws(() => slots.open(1, 'create'));
    assert.equal(data.get(key), before.get(key));
    assert.deepEqual(slots.open(1, 'continue').game.exportState(), old.game.exportState());
});

test('three independent camps, autosave on a command, explicit replacement only in chosen slot', () => {
    const { storage, slots } = memory();
    const originals = slots.list().map(({ id }) => slots.open(id, 'create'));
    const first = storage.getItem(key);
    assert.ok(first);
    assert.ok(originals[1].execute({ type: 'start', tier: 'standard', profession: 'warrior' }).ok);
    const reload = new JourneySlots(storage);
    assert.deepEqual(
        reload.list().map((s) => s.progress.phase),
        ['shelter', 'map', 'shelter']
    );
    assert.deepEqual(
        reload.open(2, 'continue').game.exportState(),
        originals[1].game.exportState()
    );
    assert.equal(reload.open(2, 'replace').view.phase, 'shelter');
    assert.equal(storage.getItem(key), first);
    assert.deepEqual(
        reload.open(3, 'continue').game.exportState(),
        originals[2].game.exportState()
    );
});

test('damaged primary uses only its own verified backup, future data is never overwritten', () => {
    const { slots, data } = memory();
    slots.list();
    const session = slots.open(1, 'create');
    assert.ok(session.execute({ type: 'start', tier: 'standard' }).ok);
    const backup = data.get(key + '.backup');
    assert.ok(session.checkpoint());
    assert.equal(data.get(key + '.backup'), backup);
    const good = data.get(key);
    data.set(key, 'broken');
    assert.equal(slots.list()[0].progress.recovered, true);
    assert.equal(slots.open(1, 'continue').view.phase, 'shelter');
    assert.equal(data.get(key), 'broken');
    const future = JSON.stringify({ ...JSON.parse(good), version: 123 });
    data.set(key, future);
    const [first] = slots.list();
    assert.equal(first.progress, null);
    assert.match(first.warning, /版本/);
    for (const a of ['create', 'continue', 'replace']) assert.throws(() => slots.open(1, a));
    assert.equal(data.get(key), future);
    assert.equal(slots.open(2, 'create').view.phase, 'shelter');
});

test('stale slot picker, stale running game and failed write verification protect newer progress', () => {
    const { slots, storage, data } = memory();
    slots.list();
    const a = slots.open(1, 'create');
    const b = new JourneySlots(storage);
    b.list();
    const c = b.open(1, 'continue');
    assert.ok(a.execute({ type: 'start', tier: 'standard' }).ok);
    const latest = data.get(key);
    assert.throws(() => b.open(1, 'replace'), /更新/);
    assert.equal(c.checkpoint(), false);
    assert.equal(data.get(key), latest);
    storage.setItem = () => {};
    assert.throws(() => slots.open(2, 'create'), /读回/);
    assert.equal(slots.list()[1].progress, null);
    storage.setItem = () => {
        throw Error('quota');
    };
    assert.equal(a.checkpoint(), false);
    assert.match(a.saveWarning, /quota/);
    assert.equal(data.get(key), latest);
});
