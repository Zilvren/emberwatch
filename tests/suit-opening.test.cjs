const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('../tools/load-ts.cjs').createLoader();
const { matchesDie, openingCompassChoices } = load('assets/game/core/queries/SuitQueries.ts');
const { suitCard, SUIT_STARTER } = load('assets/game/core/content/SuitCards.ts');

const card = (code, id = code) => Object.freeze({ id, kind: 'suit_' + code, temporary: false });
const view = (face, dye = {}) => ({ face, turn: { dye, extra: ['♣'] }, powers: ['suit_68'] });

test('opening compass offers the actual matching cards before the fallback, leaving the pile intact', () => {
    const original = Object.keys(SUIT_STARTER).map(kind => card(kind.slice(5)));
    const pile = Object.freeze([...original, card('b3_plus')]);
    const choices = face => openingCompassChoices(view(face), pile);
    for (const suit of ['♠', '♣'])
        assert.deepEqual(choices(suit), pile.filter(c => suitCard(c.kind).suit === suit));
    const dial = pile.find(c => suitCard(c.kind).code === 'B4');
    for (const face of ['♦', '♥']) assert.deepEqual(choices(face), [dial]);
    const custom = card('custom');
    assert.deepEqual(openingCompassChoices(view('♥'), [...pile, custom], {
        cardInfo: kind => kind === custom.kind ? { suit: '♥' } : undefined,
    }), [custom]);
});

test('opening compass recognises upgraded B4, uses pile order, and never creates removed cards', () => {
    const top = card('b1'), plus = card('b4_plus'), plain = card('b4');
    const choices = pile => openingCompassChoices(view('♥'), Object.freeze(pile));
    assert.equal(choices([top, plus, plain])[0], plus);
    assert.equal(choices([top, plain, plus])[0], plain);
    assert.deepEqual(choices([top, card('b2')]), [top]);
    assert.deepEqual(choices([]), []);
});

test('the die match reads the current suit independently of dye origin or extra on-suit effects', () => {
    const natural = card('21'), changed = card('b1'), other = card('b4'), blank = card('b2');
    const s = view('♦', { [changed.id]: '♦' });
    assert.equal(matchesDie(s, natural), true);
    assert.equal(matchesDie(s, changed), true);
    assert.equal(matchesDie(s, other), false);
    assert.equal(matchesDie(s, blank), false);
    assert.deepEqual(openingCompassChoices(s, [blank, natural, other, changed]), [natural, changed]);
    assert.equal(matchesDie(view('♠', s.turn.dye), changed), false);
});
