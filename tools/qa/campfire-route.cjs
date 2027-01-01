'use strict';
const openRewardOffer = require('./reward-offer.cjs');
const assert = require('node:assert/strict');
const { route } = require('../balance/four-suit.cjs');
const { findOpening } = require('./plateau-opening.cjs');

// In this generated sector a second fight, two gates and a relic lie between
// the fire and the rift. Run actual moves rather than teleporting out of rest.
const opening = findOpening(715);
function onward(map) {
    const start = map.sectors.find((s) => s.id === map.startSectorId);
    const rift = map.nodes.find(
        (n) =>
            n.role === 'rift' &&
            map.sectors.find((s) => s.id === n.sectorId).branchIndex === start.branchIndex
    );
    assert.ok(rift, 'Expected an extraction point on the other fork of this branch');
    return route(map, opening.fire, rift.id);
}

async function leaveViaRift({ page, ui, state, click, winFight, shot }) {
    const before = await state();
    assert.equal(before.phase, 'rest');
    assert.ok(!(await ui()).hits.some((h) => h.id === 'rest-extract'));
    const map = before.extractionMap.map;
    await click('rest-done');
    const returned = await state();
    assert.equal(returned.phase, 'map');
    assert.equal(returned.day, before.day);
    assert.equal(returned.extractionMap.currentNodeId, opening.fire);
    assert.ok(returned.extractionMap.clearedNodeIds.includes(opening.fire));
    assert.equal(returned.extractionMap.restAction, undefined);
    assert.deepEqual(returned.cards, before.cards);
    assert.deepEqual(returned.storedSupplies, before.storedSupplies);
    assert.deepEqual(returned.settlement, before.settlement);
    assert.ok(!(await ui()).hits.some((h) => h.id === 'map-extract-camp'));
    await shot('after-fire');
    let fights = 0;
    for (const { edge, next } of onward(map)) {
        const node = map.nodes.find((n) => n.id === next);
        await page.waitForFunction(() => !__emberUI.snapshot().routeMap?.cameraMoving);
        if (!(await state()).extractionMap.revealedSectors.includes(node.sectorId)) {
            await click('gate-preview-' + edge.id);
            await click('gate-breach-' + edge.id);
        }
        await click('enter-' + next);
        if ((await state()).phase === 'battle') {
            await winFight();
            fights++;
        }
        if ((await state()).rewards) {
            await openRewardOffer(page, click);
            await click('rewards-done');
            assert.equal((await state()).phase, 'rewards');
            await click('victory-continue');
        }
        if ((await state()).extractionMap.relicOffer) {
            await click('relic-select');
            await click('relic-claim');
        }
        assert.equal((await state()).phase, 'map');
        assert.equal((await state()).extractionMap.currentNodeId, next);
        assert.equal((await state()).day, before.day);
    }
    assert.ok(fights > 0);
    await shot('rift');
    await click('map-extract-camp');
    assert.equal((await state()).phase, 'shelter');
    assert.equal((await state()).day, before.day + 1);
}
module.exports = { ...opening, onward, leaveViaRift };
