const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('../tools/load-ts.cjs').createLoader();
const { suitCard } = load('assets/game/core/content/SuitCards.ts');
const { snapshot, amounts } = load('assets/game/core/queries/SuitQueries.ts');
const { newSuitTurn, newSuitBattleState, validateSuitState } = load('assets/game/core/state/SuitState.ts');

// Fixed inputs for the card reader and save validator. No combat commands or random draws.
function read(code, face, temporary, extra = {}) {
    const card = { id: 'sample', kind: 'suit_' + code, temporary: false };
    const print = suitCard(card.kind);
    const turn = newSuitTurn();
    if (temporary) turn.dye[card.id] = temporary;
    const view = { suit: { face, powers: [], rounds: 0, onSuitPlays: 0, turn, ...extra }, hand: [card] };
    const shot = snapshot(view, card, print.type);
    return { print, shot, values: amounts(view, shot) };
}

test('21 checks on-suit at play time, including a granted suit and a face that has moved away', () => {
    for (const code of ['21','21_plus']) {
        const native = read(code, '♦');
        const changed = read(code, '♥', '♥');
        const granted = read(code, '♥', undefined, { powers: ['suit_68'] });
        const moved = read(code, '♠', '♥');
        assert.equal(native.values.block, native.print.block + native.print.boost);
        assert.equal(changed.values.block, native.values.block);
        assert.equal(granted.values.block, native.values.block);
        assert.equal(moved.values.block, native.print.block);
        assert.equal(moved.shot.onSuit, false);
        assert.equal('dyed' in changed.shot, false);
    }
});

test('12 and 16 read distinct earlier manual play counts independently of their own color and activation', () => {
    const counters = { onSuitPlays: 5, turn: { ...newSuitTurn(), played: 3, onSuitPlays: 2 } };
    for (const face of ['♥','♠']) for (const suffix of ['', '_plus']) {
        const volley = read('12' + suffix, face, undefined, counters);
        const finisher = read('16' + suffix, face, undefined, counters);
        assert.equal(volley.values.damage, volley.print.damage + 2 * volley.print.boost);
        assert.equal(finisher.values.hits, finisher.print.hits + 2);
    }
});

test('manual counters and earlier attack snapshots survive JSON and reject inconsistent values', () => {
    const state = newSuitBattleState();
    state.lit = [state.face];
    state.turn.played = 2;
    state.turn.onSuitPlays = 1;
    state.onSuitPlays = 3;
    state.history = [read('16', '♠', undefined, { onSuitPlays: 2 }).shot];
    const saved = JSON.parse(JSON.stringify(state));
    assert.ok(validateSuitState(saved));
    assert.ok(!validateSuitState({ ...saved, onSuitPlays: 0 }));
    assert.ok(!validateSuitState({ ...saved, turn: { ...saved.turn, onSuitPlays: 3 } }));
    assert.ok(!validateSuitState({ ...saved, onSuitPlays: -1 }));
    assert.ok(!validateSuitState({ ...saved, history: [{ ...saved.history[0], turnOnSuitPlays: 4 }] }));
});
