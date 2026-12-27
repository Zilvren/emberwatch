const { test } = require('node:test');
const assert = require('node:assert/strict');
const { restCheckpoint, beforeRift } = require('./fixtures/rest-site.cjs');
const { enterOfferedBattle } = require('./fixtures/offered-battle.cjs');
const ok = result => assert.ok(result.ok, result.message);

test('legacy healing, crafting and packing persist through campfire departure and later rift settlement', () => {
    const checkpoint = restCheckpoint();
    let session = checkpoint.resume();
    const command = (type, fields) => session.execute({ type, ...fields });
    assert.equal(command('extract-at-rest').ok, false);
    ok(command('enter-node', { id: checkpoint.node }));
    assert.equal(session.view.health, 5);
    ok(command('rest'));
    assert.equal(session.view.health, 7);
    session = checkpoint.resume();
    ok(command('open-recipes'));
    const makeSpear = { recipeId: 'knife_and_long_wood_stick' };
    ok(command('synthesize', makeSpear)); ok(command('synthesize', makeSpear));
    assert.equal(command('synthesize', makeSpear).ok, false);
    ok(command('undo-synthesis'));
    ok(command('close-recipes'));
    assert.equal(session.view.cards.filter(c => c.kind === 'rough_spear' && c.found).length, 1);
    const rope = session.view.cards.find(c => c.kind === 'salvage_rope');
    ok(command('discard-card', { id: rope.id }));
    assert.equal(session.view.cards.filter(c => c.zone === 'overflow').length, 2);
    ok(command('rest')); ok(command('rest')); ok(command('rest'));
    assert.equal(session.view.phase, 'rest');
    assert.equal(session.view.health, 13);
    session.game.health = 49;
    ok(command('rest'));
    assert.equal(session.view.health, 50);
    const packed = session.game.exportState();
    assert.equal(command('extract-at-rest').ok, false);
    assert.equal(command('choose-map-exit', {destination:'camp'}).ok, false);
    assert.deepEqual(session.game.exportState(), packed);
    ok(command('finish-rest'));
    session = checkpoint.resume();
    assert.equal(session.view.phase, 'map');
    assert.equal(session.view.day, packed.day);
    assert.deepEqual(session.view.cards, packed.cards);
    const approach = beforeRift(session.game.exportState());
    session = checkpoint.withState(approach.state).resume();
    ok(command('enter-node', {id:approach.rift}));
    ok(command('choose-map-exit', {destination:'camp'}));
    const returned = session.game.exportState();
    assert.equal(returned.phase, 'shelter');
    assert.equal(returned.day, checkpoint.before.day + 1);
    assert.deepEqual(returned.storedSupplies, { salvage_rope: 10 });
    assert.equal(returned.supplies, checkpoint.before.supplies);
    assert.equal(returned.settlement.returnedCards, 8);
    assert.deepEqual(returned.settlement.lostOverflow, []);
    assert.deepEqual(returned.cards, []);
    assert.equal(returned.expeditionMap, null);
    assert.deepEqual(returned.mapClears, checkpoint.before.mapClears);
    assert.deepEqual(returned.taskRewards, checkpoint.before.taskRewards);
    assert.equal(command('extract-at-rest').ok, false);
    session = checkpoint.resume();
    assert.deepEqual(session.game.exportState(), returned);
    ok(command('start', { tier: 'emergency' }));
    assert.equal(session.view.day, returned.day);
    assert.ok(session.view.cards.every(c => !c.found));
    assert.deepEqual(session.view.storedSupplies, returned.storedSupplies);
});

test('only supplies in the safe box reach the warehouse on defeat, exactly once across reload and retry', () => {
    const checkpoint = restCheckpoint();
    let session = checkpoint.resume();
    const move = (card, to) => session.execute({ type: 'move-supply', id: card.id, to });
    const bag = session.view.carriedCards.filter(card => card.zone === 'base');
    const box = session.view.carriedCards.filter(card => card.zone === 'overflow');
    // This checkpoint uses the old overflow zone and both compartments are full for another rope.
    assert.equal(move(bag[0], 'overflow').ok, false);
    assert.equal(move(box[0], 'base').ok, false);
    assert.equal(move(session.view.usableCards[0], 'overflow').ok, false);
    assert.deepEqual(session.game.exportState(), checkpoint.before);
    ok(session.execute({ type: 'enter-node', id: checkpoint.node }));
    ok(session.execute({ type: 'discard-card', id: bag[0].id }));
    ok(move(box[0], 'base'));
    ok(move(bag[1], 'overflow'));
    const packed = session.game.exportState();
    assert.equal(move(bag[1], 'overflow').ok, false);
    assert.deepEqual(session.game.exportState(), packed);
    session = checkpoint.resume();
    assert.deepEqual(session.game.exportState(), packed);
    ok(session.execute({ type: 'finish-rest' }));
    enterOfferedBattle(session);
    while (session.view.phase === 'battle') ok(session.execute({ type: 'end-turn' }));
    const defeat = session.game.exportState();
    assert.equal(defeat.phase, 'failure');
    assert.equal(defeat.day, checkpoint.before.day + 1);
    assert.deepEqual(defeat.storedSupplies, { salvage_rope: 4 });
    assert.match(defeat.failureReason, /安全箱带回 2 张物资卡/);
    assert.deepEqual(defeat.cards, []);
    assert.deepEqual(defeat.mapClears, checkpoint.before.mapClears);
    assert.deepEqual(defeat.taskRewards, checkpoint.before.taskRewards);
    session = checkpoint.resume();
    assert.deepEqual(session.game.exportState(), defeat);
    ok(session.execute({ type: 'retry' }));
    assert.equal(session.execute({ type: 'retry' }).ok, false);
    assert.deepEqual(checkpoint.resume().view.storedSupplies, defeat.storedSupplies);
    ok(session.execute({ type: 'redeem-supply', kind: 'salvage_rope' }));
    assert.deepEqual(checkpoint.resume().view.storedSupplies, { salvage_rope: 3 });
    ok(session.execute({ type: 'new-game' }));
    assert.equal(checkpoint.resume().view.storedSupplies, undefined);
});

test('an unused fire permits continuing without resting but never direct extraction', () => {
    const checkpoint = restCheckpoint({ cargo: false });
    const session = checkpoint.resume();
    ok(session.execute({ type: 'enter-node', id: checkpoint.node }));
    assert.equal(session.execute({ type: 'extract-at-rest' }).ok, false);
    assert.equal(checkpoint.resume().view.phase, 'rest');
    ok(session.execute({ type: 'finish-rest' }));
    const restored = checkpoint.resume().view;
    assert.equal(restored.health, 5);
    assert.deepEqual(restored.storedSupplies, { salvage_rope: 2 });
    assert.equal(restored.phase, 'map');
    assert.ok(restored.visited.includes(checkpoint.node));
    assert.equal(restored.day, 1);
});

test('rest packing persists exact cells and empty gaps, and swaps occupied cells across two full compartments', () => {
    const checkpoint = restCheckpoint();
    let session = checkpoint.resume();
    const place = (id, to, slot) => session.execute({ type: 'place-supply', id, to, slot });
    const [a, b, c] = session.view.supplySlots.base;
    const [boxed, otherBoxed] = session.view.supplySlots.overflow;
    assert.equal(place(a.id, 'base', 29).ok, false);
    ok(session.execute({ type: 'enter-node', id: checkpoint.node }));
    ok(place(a.id, 'base', 29));
    assert.equal(session.view.supplySlots.base[0], undefined);
    ok(place(a.id, 'base', 1));
    assert.equal(session.view.supplySlots.base[29].id, b.id);
    ok(place(a.id, 'overflow', 0));
    assert.equal(session.view.supplySlots.base[1].id, boxed.id);
    assert.equal(session.view.supplySlots.overflow[0].id, a.id);
    const packed = session.game.exportState();
    for (const [id, zone, slot] of [[c.id,'overflow',9], [otherBoxed.id,'base',0],
        [a.id,'overflow',0], [a.id,'base',30], [a.id,'overflow',-1], [a.id,'broken',0],
        [session.view.usableCards[0].id,'base',0]]) assert.equal(place(id, zone, slot).ok, false);
    assert.deepEqual(session.game.exportState(), packed);
    session = checkpoint.resume();
    assert.deepEqual(session.game.exportState(), packed);
    ok(session.execute({ type: 'discard-card', id: boxed.id }));
    assert.equal(session.view.supplySlots.base[1], undefined);
    assert.equal(session.view.supplySlots.base[29].id, b.id);
    ok(session.execute({ type: 'sort-supplies', order: 'original' }));
    assert.equal(session.view.supplySlots.base[0].id, b.id);
    assert.equal(session.view.supplySlots.overflow[0].id, a.id);
});

test('swapping unlike weights checks both resulting compartments before moving either card', () => {
    const fixture = restCheckpoint(), s = fixture.resume();
    ok(s.execute({ type: 'enter-node', id: fixture.node }));
    const bag = s.game.supplySlots.base[0], box = s.game.supplySlots.overflow[0];
    // A weight of seven at pickup would exceed the 10-point box after exchanging with a four.
    bag.packedWeight = 7;
    s.game.supplySlots.base[1].packedWeight = 2;
    const before = s.game.exportState();
    for (const [card, zone] of [[bag, 'overflow'], [box, 'base']]) {
        assert.equal(s.execute({ type: 'place-supply', id: card.id, to: zone, slot: 0 }).ok, false);
        assert.deepEqual(s.game.exportState(), before);
    }
});
