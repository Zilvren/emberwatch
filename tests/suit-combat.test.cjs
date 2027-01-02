const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('../tools/load-ts.cjs');
const load = createLoader();
const { SUITS, SUIT_CARDS, SUIT_POOL, SUIT_STARTER, suitCard, upgradedKind } = load(
    'assets/game/core/content/SuitCards.ts'
);
const { SuitCombat } = load('assets/game/core/systems/SuitCombat.ts');
const { validateSuitState } = load('assets/game/core/state/SuitState.ts');
const { Random } = load('assets/game/core/Random.ts');

const kind = (name) => 'suit_' + name.replace('+', '_plus');
const player = (name, hp = 5000) => ({
    enemy: name,
    hp,
    maxHp: hp,
    attack: 8,
    strongAttack: 12,
    intent: 'attack',
    boosted: false,
});

function game(
    names,
    {
        face = '♠',
        lit = [face],
        draw = [],
        discard = [],
        powers = [],
        pot = 0,
        stamina = 3,
        enemies = 1,
        ports = {},
        seed = 9137,
        hp = 5000,
    } = {}
) {
    let serial = 0;
    const card = (name) => ({ id: 'card-' + ++serial, kind: kind(name), temporary: false });
    const b = {
        ...player('leader', hp),
        companions: Array.from({ length: enemies - 1 }, (_, i) => player('other-' + i, hp)),
        turn: 1,
        hand: names.map(card),
        draw: draw.map(card),
        discard: discard.map(card),
        block: 0,
        stamina,
        maxStamina: stamina,
        weapon: null,
        equippedTurn: 0,
    };
    const events = [],
        random = new Random(seed);
    const bind = (battle) =>
        new SuitCombat(battle, random, {
            nextId: (prefix) => prefix + '-' + ++serial,
            emit: (event) => events.push(event),
            ...ports,
        });
    const api = bind(b);
    const s = b.suit;
    Object.assign(s, { face, lit: [...lit], powers: powers.map(kind), pot });
    const find = (name) => b.hand.find((c) => c.kind === kind(name));
    const play = (name, target) => {
        const c = find(name);
        assert.ok(c, name + ' in hand');
        const result = api.play(c.id, target);
        assert.ok(result.ok, name + ' · ' + result.message);
    };
    const preview = (name, slot) => api.preview(find(name), slot);
    const choose = (id) => {
        assert.ok(
            s.choice?.options.some((o) => o.id === id),
            id + ' in ' + JSON.stringify(s.choice)
        );
        assert.equal(api.choose(id).ok, true);
    };
    const next = () => {
        api.endTurn();
        api.finishEnemyTurn();
        b.turn++;
        b.stamina = b.maxStamina;
        b.block = 0;
        api.startTurn();
    };
    return { b, s, api, events, random, card, find, preview, play, choose, next, bind };
}

function forceRoll(g, face, stream = 'roll') {
    const chosen = SUITS.indexOf(face);
    for (let seed = 1; seed < 0xffffffff; seed += 9973) {
        if (new Random(seed).int(0, 3) === chosen) {
            g.s.rng[stream] = seed;
            return;
        }
    }
    throw Error('No seed for ' + face);
}
function assertMoney(g, pot, stake = 0) {
    assert.equal(g.s.pot, pot);
    assert.equal(g.s.ticket?.entries.reduce((sum, e) => sum + e.amount, 0) ?? 0, stake);
    assert.ok(validateSuitState(structuredClone(g.s)));
}

test('catalog keeps 74 reward slots, 35 suitless rewards and exactly 12 physical starter cards', () => {
    assert.equal(SUIT_CARDS.length, 156);
    assert.equal(new Set(SUIT_CARDS.map((card) => card.id)).size, 156);
    assert.equal(SUIT_POOL.length, 74);
    const starter = Object.entries(SUIT_STARTER).flatMap(([id, count]) =>
        Array(count).fill(suitCard(id))
    );
    assert.equal(starter.length, 12);
    assert.deepEqual(
        ['B1', 'B2', 'B3', 'B4'].map((code) => starter.filter((c) => c.code === code).length),
        [5, 5, 1, 1]
    );
    assert.equal(starter.filter((c) => c.suit === null).length, 10);
    const neutralCodes = '01 02 03 06 07 10 11 14 15 19 20 23 24 27 29 32 33 34 35 39 41 44 46 47 53 55 59 60 61 63 65 67 69 73 74'.split(' ');
    assert.deepEqual(SUIT_POOL.map(suitCard).filter((c) => c.suit === null).map((c) => c.code), neutralCodes);
    const distribution = [[2, 4, 3], [2, 5, 1], [3, 6, 3], [3, 4, 3]];
    for (const [index, color] of SUITS.entries()) {
        assert.equal(starter.filter((c) => c.suit === color).length, color === '♠' || color === '♣' ? 1 : 0);
        const rows = SUIT_POOL.map(suitCard).filter((c) => c.suit === color);
        assert.deepEqual(
            ['common', 'rare', 'scarce'].map(
                (rank) => rows.filter((c) => c.rarity === rank).length
            ),
            distribution[index]
        );
    }
    for (const id of [...SUIT_POOL, ...Object.keys(SUIT_STARTER)]) {
        const card = suitCard(id),
            plus = suitCard(upgradedKind(id));
        assert.equal(plus.code, card.code);
        assert.equal(plus.suit, card.suit);
        assert.equal(plus.name, card.name + '+');
        assert.equal(upgradedKind(plus.id), undefined);
        assert.ok(!SUIT_POOL.includes(plus.id) && !/[{}]/.test(card.text + plus.text));
    }
});

test('uncolored starters do not consume on-suit engines or count matches until dyed', () => {
    const g = game(['b1', 'b2+', '04', '56'], {
        face: '♥',
        powers: ['13', '31', '49', '50', '68', '70'],
        stamina: 5,
    });
    g.s.turn.credit = 2;
    assert.equal(g.preview('04').damage, 8);
    for (const name of ['b1', 'b2+']) {
        const p = g.preview(name);
        assert.equal(p.suit, null);
        assert.equal(p.original, null);
        assert.equal(p.onSuit, false);
        assert.equal(p.onSuitEffect, undefined);
        assert.equal(p.cost, 1);
        assert.equal(p.copies, 0);
        g.play(name);
    }
    assert.equal(g.b.hp, 4994);
    assert.equal(g.b.block, 8);
    assert.equal(g.s.turn.credit, 2);
    assert.equal(g.s.turn.usedGambit, 0);
    assert.equal(g.s.turn.usedMirror, 0);
    assert.deepEqual(g.s.turn.colors, []);
    assert.equal(g.s.history.length, 0);

    const h = game(['56', 'b1', 'b2', '04'], {
        face: '♥',
        powers: ['31', '49', '50'],
        stamina: 4,
    });
    h.play('56');
    assert.equal(h.preview('04').damage, 10);
    h.s.turn.credit = 2;
    for (const name of ['b1', 'b2']) {
        const p = h.preview(name);
        assert.equal(p.suit, '♥');
        assert.equal(p.original, null);
        assert.equal(p.onSuit, true);
        assert.equal(p.cost, 0);
        h.play(name);
    }
    assert.equal(h.s.onSuitPlays, 3);
    assert.equal(h.b.block, 14);
    assert.equal(h.b.hp, 4985);
    assert.deepEqual(h.s.turn.colors, ['♥']);
    assert.equal(h.s.history.length, 1);
    assert.ok(validateSuitState(structuredClone(h.s)));
    h.api.endTurn();
    assert.deepEqual(h.s.turn.dye, {});
});

test('suitless wagering and general cards keep their own effects without natural copies or wheel triggers', () => {
    const g = game(['59+', '41+', '19'], {
        face: '♥',
        lit: SUITS,
        stamina: 5,
        powers: ['49', '70+'],
        draw: ['b1', 'b1', 'b2'],
    });
    g.s.turn.wheels = [kind('54+')];
    g.s.turn.credit = 3;
    for (const name of ['59+', '41+', '19']) {
        const p = g.preview(name);
        assert.equal(p.suit, null);
        assert.equal(p.onSuit, false);
        assert.equal(p.copies, 0);
        assert.equal(p.cost, 1);
    }
    g.play('59+');
    assert.equal(g.s.choice, undefined);
    assertMoney(g, 2);
    assert.equal(g.api.wager().ok, true);
    g.choose('colors:♣');
    g.play('41+');
    g.play('19');
    assertMoney(g, 0, 2);
    assert.equal(g.b.block, 16);
    assert.equal(g.s.turn.credit, 3);
    assert.equal(g.s.rounds, 0);
    assert.equal(g.s.turn.usedMirror, 0);
    assert.deepEqual(g.s.turn.colors, []);
});

test('every base and upgraded kind supports a pure preview, payment and a complete serializable resolution', () => {
    for (const card of SUIT_CARDS) {
        const name = card.id.slice('suit_'.length);
        const g = game([name, 'b1', 'b1', 'b2', 'b3'], {
            draw: ['04', '19', '41', '56', 'b1', 'b1', 'b1'],
            face: card.suit ?? '♠',
            enemies: 2,
            stamina: 5,
            pot: 10,
        });
        const before = JSON.stringify(g.b),
            seed = g.random.state;
        const data = g.preview(name);
        assert.equal(data.cost, card.cost, card.id);
        assert.equal(JSON.stringify(g.b), before, card.id);
        assert.equal(g.random.state, seed, card.id);
        g.play(name);
        let prompts = 0;
        while (g.s.choice) {
            assert.ok(++prompts < 15, card.id);
            assert.ok(validateSuitState(structuredClone(g.s)), card.id + ' pending');
            g.choose(g.s.choice.options[0].id);
        }
        assert.ok(validateSuitState(g.s), card.id);
        assert.equal(g.s.turn.played, 1, card.id);
        assert.equal(
            g.events.filter((e) => e.type === 'card-play-start' && e.cardId === 'card-1').length,
            1
        );
        assert.ok(g.b.hand.length <= 10);
        assert.deepEqual(g.s.stack, []);
    }
});

test('compass draws one printed match, then the standard hand and camp bonus, with a missing-suit fallback', () => {
    const deck = Object.entries(SUIT_STARTER).flatMap(([id, n]) => Array(n).fill(id.slice(5)));
    for (const cards of [deck, Array(12).fill('b1')]) {
        const g = game([], { draw: cards, lit: [] });
        g.api.startTurn(1, true);
        assert.equal(g.b.hand.length, 7);
        const match = cards.some((name) => suitCard(kind(name)).suit === g.s.face);
        if (match) assert.equal(suitCard(g.b.hand[0].kind).suit, g.s.face);
        else assert.equal(g.b.hand[0].kind, kind(cards.includes('b4') ? 'b4' : cards[0]));
        assert.deepEqual(
            g.events.filter((e) => e.type === 'draw-cards').map((e) => [e.drawn, e.normal]),
            [
                [1, true],
                [6, true],
            ]
        );
        const skill = g.b.hand.find((c) => suitCard(c.kind).type === 'skill');
        if (skill) {
            assert.equal(g.api.cost(skill), 0);
            assert.equal(g.api.play(skill.id).ok, true);
            assert.equal(g.s.turn.freeSkill, false);
        }
        g.next();
        assert.equal(g.b.hand.length, 5);
        assert.equal(g.s.turn.freeSkill, false);
    }
});

test('natural rolls may repeat; four lights remain until the next roll and never start active-only engines', () => {
    const gains = [];
    const g = game([], {
        draw: Array(35).fill('b1'),
        lit: [],
        powers: ['13', '30', '48', '49', '52'],
        ports: { onStaminaGained: (n) => gains.push(n) },
    });
    forceRoll(g, '♠');
    g.api.startTurn();
    forceRoll(g, '♠');
    g.next();
    assert.deepEqual(g.s.lit, ['♠']);
    assert.equal(g.s.rounds, 0);
    for (const face of ['♦', '♣', '♥']) {
        forceRoll(g, face);
        g.next();
    }
    assert.equal(g.s.lit.length, 4);
    assert.equal(g.s.rounds, 0);
    forceRoll(g, '♥');
    g.next();
    assert.deepEqual(g.s.lit, ['♥']);
    assert.equal(g.s.rounds, 1);
    assert.equal(g.s.turn.rounds, 1);
    assert.equal(g.s.turn.credit, 0);
    assert.equal(g.b.block, 0);
    assert.equal(g.b.hp, 4995);
    assert.equal(g.b.stamina, 5);
    assert.equal(g.b.hand.length, 7);
    assertMoney(g, 0);
    assert.deepEqual(gains, []);
});

test('05 needs an earlier different on-suit card, but is allowed to be off-suit itself', () => {
    for (const [code, base, bonus] of [['05', 14, 20], ['05+', 18, 26]]) {
        const g = game(['19', '21', code, '22'], { face: '♦', stamina: 6 });
        g.play('19');
        assert.equal(g.preview(code).damage, base);
        g.play('21');
        const preview = g.preview(code);
        assert.equal(preview.onSuit, false);
        assert.equal(preview.onSuitEffect, true);
        assert.equal(preview.damage, bonus);
        g.play(code);
        assert.equal(g.b.hp, 5000 - bonus);
        assert.deepEqual(g.s.turn.colors, ['♦']);
        assert.equal(g.s.history.length, 0);
        const h = game(['b3', code, '22'], { face: '♠', stamina: 5 });
        h.play('b3');
        assert.equal(h.preview(code).damage, base);
        assert.equal(h.preview('22').block, 12);
        h.s.turn.dye[h.find(code).id] = '♥';
        assert.equal(h.preview(code).damage, bonus);
        const k = game(['21', code], { face: '♥', stamina: 4 });
        k.play('21');
        assert.equal(k.preview(code).damage, base);
    }
});

test('19, 21 and 22 keep distinct triggers and upgrade only their base guard', () => {
    for (const suffix of ['', '+']) {
        const names = ['19', '21', '22'].map(code => code + suffix);
        for (const [face, earlier, repainted, expected] of [
            ['♠', [], false, [8,6,4]],
            ['♦', [], false, [8,10,4]],
            ['♠', ['♠'], false, [8,6,12]],
            ['♠', ['♠'], true, [8,10,4]],
            ['♦', ['♠','♦'], false, [8,10,12]],
        ]) {
            const g = game(names, { face });
            g.s.turn.colors = [...earlier];
            g.s.turn.lastColor = earlier.at(-1);
            if (repainted) for (const c of g.b.hand) g.s.turn.dye[c.id] = face;
            for (const [index, name] of names.entries()) {
                const card = g.find(name);
                const view = g.preview(name);
                const points = expected[index] + (suffix ? 2 : 0);
                assert.equal(view.cost, 1);
                assert.equal(view.block, points);
                const copy = structuredClone(g.b);
                assert.ok(g.bind(copy).play(card.id).ok);
                assert.equal(copy.block, points);
            }
        }
    }
});

test('22 checks the earlier on-suit color against its effective suit, without making itself on suit', () => {
    for (const [name, base, total] of [['22', 4, 12], ['22+', 6, 14]]) {
        const g = game(['b3', name], { face: '♠', powers: ['70'], stamina: 4 });
        assert.equal(g.preview(name).block, base);
        assert.equal(g.preview(name).onSuitEffect, false);
        g.play('b3');
        const p = g.preview(name);
        assert.equal(p.onSuit, false);
        assert.equal(p.onSuitEffect, true);
        assert.equal(p.block, total);
        g.s.turn.credit = 1;
        g.s.turn.wheels = [kind('54')];
        g.play(name);
        assert.equal(g.b.block, total);
        assert.equal(g.b.stamina, 2);
        assert.equal(g.s.turn.credit, 1);
        assert.deepEqual(g.s.turn.colors, ['♠']);
        assert.deepEqual(g.s.lit, ['♠']);

        const h = game(['21', name], { face: '♦' });
        h.play('21');
        assert.equal(h.preview(name).onSuit, true);
        assert.equal(h.preview(name).onSuitEffect, false);
        assert.equal(h.preview(name).block, base);
        h.s.turn.dye[h.find(name).id] = '♥';
        assert.equal(h.preview(name).onSuit, false);
        assert.equal(h.preview(name).block, total);
        h.s.turn.dye[h.find(name).id] = '♦';
        assert.equal(h.preview(name).block, base);

        const j = game(['b3', name], { face: '♥' });
        j.play('b3');
        assert.equal(j.preview(name).block, base);
        assert.equal(j.preview(name).onSuitEffect, false);
    }
});

test('37 chooses an unlit suit and records the old effective suit for 05; invalid answers cannot change state', () => {
    const g = game(['37', '05'], { face: '♣' });
    g.play('37');
    assert.deepEqual(
        g.s.choice.options.map((o) => o.id),
        ['♠', '♦', '♥']
    );
    const before = JSON.stringify(g.b);
    assert.equal(g.api.choose('♣').ok, false);
    assert.equal(g.api.play(g.find('05').id).ok, false);
    assert.equal(JSON.stringify(g.b), before);
    g.choose('♠');
    assert.deepEqual(g.s.turn.colors, ['♣']);
    assert.equal(g.preview('05').damage, 20);
    g.play('05');
    assert.equal(g.b.hp, 5000 - 27);
    assert.equal(g.b.stamina, 0);
    assert.deepEqual(g.s.turn.colors, ['♣', '♠']);
});

test('56 counts itself when on suit, and 12 only counts earlier manual plays', () => {
    for (const [first, second, primary, other] of [
        ['04', '12', 23, 11],
        ['12', '04', 18, 8],
    ]) {
        const g = game(['56', '04', '12', 'b2', 'b1'], { face: '♥', enemies: 2 });
        g.play('56');
        assert.equal(g.preview('04').damage, 12);
        assert.equal(g.preview('12').damage, 8);
        g.play(first);
        assert.equal(g.preview(second).damage, second === '04' ? 10 : 11);
        g.play(second);
        assert.equal(g.b.weak, 1);
        assert.equal(g.b.hp, 5000 - primary);
        assert.equal(g.b.companions[0].hp, 5000 - other);
        assert.equal(g.s.onSuitPlays, 3);
        assert.equal(g.s.turn.onSuitPlays, 3);
        g.next();
        assert.equal(g.s.onSuitPlays, 3);
        assert.equal(g.s.turn.onSuitPlays, 0);
        assert.deepEqual(g.s.turn.dye, {});
    }
});

test('15 immediately spends the whole live balance for each print and respects the vault', () => {
    for (const [name, base, perChip] of [['15', 14, 1], ['15+', 16, 2]]) {
        for (const pot of [0, 1, 7, 8, 9, 16]) {
            const g = game([name], { pot, powers: ['33+'], enemies: 2 });
            const view = g.preview(name);
            const hit = base + perChip * pot;
            assert.equal(view.damage, hit);
            assert.equal(view.all, true);
            assert.equal(view.cost, 2);
            assert.equal(view.chipCost ?? 0, pot);
            g.play(name);
            assert.equal(g.s.choice, undefined);
            assert.equal(g.events.some(e => e.type === 'card-choice-opened'), false);
            assertMoney(g, 0);
            assert.equal(g.b.block, 2 * pot);
            assert.equal(g.b.hp, 5000 - hit);
            assert.equal(g.b.companions[0].hp, 5000 - hit);
        }
    }
});

test('23 spends at most six chips per play, and only that amount triggers the vault', () => {
    for (const [name, base] of [['23', 4], ['23+', 7]]) {
        for (const pot of [0, 1, 5, 6, 7, 40]) {
            for (const [powers, vault] of [[[], 0], [['33'], 1], [['33+'], 2]]) {
                const g = game([name], { pot, powers });
                const spent = Math.min(pot, 6);
                const expected = base + spent * (2 + vault);
                const view = g.preview(name);
                assert.equal(view.cost, 1);
                assert.equal(view.chipCost ?? 0, spent);
                assert.equal(view.block, expected);
                assertMoney(g, pot);
                g.play(name);
                assert.equal(g.s.choice, undefined);
                assert.equal(g.b.block, expected);
                assertMoney(g, pot - spent);
            }
        }
    }
});

test('a copied 23 applies its own cap to the remaining chips, leaving any surplus for a wager', () => {
    const g = game(['23'], { pot: 15, powers: ['33', '70'] });
    g.s.turn.dye[g.find('23').id] = '♠';
    g.play('23');
    assert.equal(g.b.block, 2 * (4 + 6 * 2 + 6));
    assertMoney(g, 3);
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠');
    assertMoney(g, 0, 3);
});

test('03 spends up to 8 chips and 73 only spends pairs up to 4, including in the preview and vault', () => {
    for (const name of ['03', '03+', '73', '73+']) {
        const shot = name.startsWith('03'), plus = name.endsWith('+');
        for (const pot of [0, 1, 2, 3, 4, 5, 7, 8, 9, 40]) {
            const g = game([name], { pot, powers: ['33+'], draw: Array(5).fill('b1') });
            const spent = shot ? Math.min(8, pot) : pot >= 4 ? 4 : pot >= 2 ? 2 : 0;
            const damage = shot ? (plus ? 9 : 6) + spent * 2 : 0;
            const draw = shot ? 0 : (plus ? 2 : 1) + spent / 2;
            const view = g.preview(name);
            assert.equal(view.cost, 1);
            assert.equal(view.chipCost ?? 0, spent);
            assert.equal(view.block, 2 * spent);
            assert.equal(view.damage, damage);
            assert.equal(view.draw, draw);
            assertMoney(g, pot);
            g.play(name);
            assert.equal(g.s.choice, undefined);
            assertMoney(g, pot - spent);
            assert.equal(g.b.block, 2 * spent);
            assert.equal(g.b.hp, 5000 - damage);
            assert.equal(g.b.hand.length, draw);
            assert.ok(g.b.discard.some(card => card.kind === kind(name)));
        }
    }
});

test('copied 73 redeems each group once and an all-in wager stakes exactly the remainder', () => {
    const g = game(['73'], { pot: 7, powers: ['33', '70'], draw: Array(7).fill('b1') });
    g.s.turn.dye[g.find('73').id] = '♠';
    g.play('73');
    assert.equal(g.b.hand.length, 3 + 2);
    assert.equal(g.b.block, 4 + 2);
    assertMoney(g, 1);
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠♦');
    assertMoney(g, 0, 1);
});

test('capped redemption never consumes the pending wager, and 23 can still redeem the rest', () => {
    const g = game(['03', '73', '23'], { pot: 12, powers: ['33'], draw: ['b1','b1','b1'] });
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠');
    assertMoney(g, 0, 12);
    g.s.pot = 15;
    g.play('03');
    assertMoney(g, 7, 12);
    g.play('73');
    assertMoney(g, 3, 12);
    g.play('23');
    assertMoney(g, 0, 12);
    assert.equal(g.b.block, 15 + 4 + 3 * 2);
});

test('01 and 59 grant their normal damage or block plus spendable chips, with no wager or bonus draw', () => {
    for (const name of ['01', '01+', '59', '59+']) {
        const d = suitCard(kind(name));
        const g = game([name], { pot: 5, draw: ['b2', 'b1', 'b1'] });
        g.play(name);
        assert.equal(g.b.hp, 5000 - d.damage);
        assert.equal(g.b.block, d.block);
        assert.equal(g.s.choice, undefined);
        assertMoney(g, 5 + d.chips);
        assert.equal(g.s.ticket, undefined);
        assert.equal(g.b.hand.length, 0);
        assert.equal(g.events.some(e => e.type === 'card-choice-opened'), false);
    }
});

test('clicking the balance is free, can be cancelled and commits exactly once for every single and pair', () => {
    const groups = ['♠','♦','♣','♥','♠♦','♠♣','♠♥','♦♣','♦♥','♣♥'];
    for (const colors of groups) {
        for (const face of SUITS) {
            const g = game(['b1'], { pot: 7, stamina: 0, powers: ['70'] });
            const before = structuredClone(g.b);
            assert.equal(g.api.wager().ok, true);
            assert.deepEqual(g.s.choice.options.map(o => o.id), [...groups.map(k => 'colors:' + k), 'cancel']);
            assert.ok(validateSuitState(g.s));
            assert.equal(g.api.wager().ok, false);
            assert.equal(g.api.choose('amount:1').ok, false);
            assert.equal(g.api.choose('colors:♥♠').ok, false);
            g.choose('cancel');
            assert.deepEqual(g.b, before);
            assert.equal(g.api.wager().ok, true);
            const payout = 7 * (colors.length === 1 ? 4 : 2);
            const option = g.s.choice.options.find(o => o.id === 'colors:' + colors);
            assert.equal(option.detail, '押中返还' + payout + '枚，没押中损失7枚');
            g.choose(option.id);
            assertMoney(g, 0, 7);
            assert.deepEqual(g.s.ticket.colors, Array.from(colors));
            assert.deepEqual(g.s.turn, before.suit.turn);
            assert.equal(g.b.stamina, 0);
            assert.deepEqual(g.b.hand, before.hand);
            assert.equal(g.s.history.length, 0);
            assert.equal(g.api.wager().ok, false);
            assert.equal(g.api.choose(option.id).ok, false);
            forceRoll(g, face);
            g.next();
            assertMoney(g, colors.includes(face) ? payout : 0);
            assert.equal(g.s.turn.loss, colors.includes(face) ? 0 : 7);
        }
    }
});

test('only a funded magician in a free action window can open the balance', () => {
    const g = game(['01']);
    assert.equal(g.api.wager().ok, false);
    g.s.pot = 5;
    g.b.pendingEnemy = 0;
    assert.equal(g.api.wager().ok, false);
    delete g.b.pendingEnemy;
    g.b.cardChoice = { mode: 'replace-weapon', ids: ['x'] };
    assert.equal(g.api.wager().ok, false);
    delete g.b.cardChoice;
    assert.equal(g.api.wager().ok, true);
    for (const change of [
        s => s.pot = 0,
        s => s.choice.options.reverse(),
        s => s.choice.options[0].id = 'skip',
        s => s.choice.options.pop(),
    ]) {
        const invalid = structuredClone(g.s);
        change(invalid);
        assert.equal(validateSuitState(invalid), false);
    }
    g.choose('cancel');
    assertMoney(g, 5);
});

test('53 starts a wager from zero, while 60, 69 and 74 still use the actual ticket', () => {
    for (const [name, cost] of [['53', 2], ['53+', 1]]) {
        for (const [colors, energy, profit] of [['♠', 2, 18], ['♠♦', 1, 6]]) {
            const upgraded = name === '53+';
            const g = game([name, '60', '46'], { powers: upgraded ? ['74', '69', '33'] : ['74', '33'], enemies: 2 });
            assert.equal(g.preview(name).cost, cost);
            g.play(name);
            assertMoney(g, 6);
            assert.equal(g.s.ticket, undefined);
            assert.equal(g.s.choice, undefined);
            assert.equal(g.b.stamina, 3 - cost);
            assert.equal(g.b.discard.length, 0);
            if (upgraded) g.play('60');
            assert.ok(g.api.wager().ok);
            g.choose('colors:' + colors);
            assertMoney(g, 0, 6);
            forceRoll(g, '♠');
            g.play('46');
            const expected = upgraded ? (colors === '♠' ? 60 : 24) : profit;
            assert.equal(g.s.lastWager.net, expected);
            assertMoney(g, 6 + expected);
            assert.deepEqual([g.b.hp, g.b.companions[0].hp], [5000 - expected, 5000 - expected]);
            assert.equal(g.b.stamina, energy);
            assert.equal(g.b.block, 6);
        }
    }
});

test('53 played after staking lets the player shield with the grant or follow the same bet', () => {
    for (const follow of [true, false]) {
        const g = game(['53', '23'], { pot: 4 });
        assert.ok(g.api.wager().ok);
        g.choose('colors:♠');
        g.play('53');
        assertMoney(g, 6, 4);
        if (follow) assert.ok(g.api.wager().ok);
        else g.play('23');
        assert.equal(g.b.block, follow ? 0 : 16);
        assertMoney(g, 0, follow ? 10 : 4);
        forceRoll(g, '♠');
        g.next();
        assertMoney(g, follow ? 40 : 16);
        assert.equal(g.b.hp, 5000 - (follow ? 30 : 12));
    }
});

test('53 hits for the final profit while only 60 increases the return, before or after staking', () => {
    for (const [name, bonus] of [['60', 50], ['60+', 75], ['53', 0], ['53+', 0]]) {
        for (const colors of ['♠', '♠♦']) for (const pot of [1, 4, 9]) for (const first of [true, false]) {
            const g = game([name], { pot, stamina: 4, enemies: 2, draw: ['b2'] });
            const grant = name.startsWith('53') ? 6 : 0;
            const principal = pot + (first ? grant : 0);
            const reserve = first ? 0 : grant;
            const play = () => {
                const before = g.s.pot;
                g.play(name);
                assert.equal(g.s.choice, undefined);
                assert.equal(g.s.pot, before + grant);
                assert.equal(g.b.stamina, 4 - suitCard(kind(name)).cost);
                assert.equal(!!g.find('b2'), name.startsWith('60'));
                assert.equal(g.b.discard.length, name.startsWith('53') ? 0 : 1);
            };
            const won = Math.floor(principal * (colors.length === 1 ? 4 : 2) * (100 + bonus) / 100);
            if (first) play();
            assert.equal(g.api.wager().ok,true);
            const pick = g.s.choice.options.find(o => o.id === 'colors:' + colors);
            if (first) assert.equal(pick.detail, '押中返还' + won + '枚，没押中损失' + principal + '枚');
            g.choose(pick.id);
            if (!first) play();
            assertMoney(g, reserve, principal);
            assert.deepEqual(g.s.ticket.colors, Array.from(colors));
            assert.equal(g.s.ticket.returnBonusPercent ?? 0, bonus);
            assert.deepEqual(g.s.ticket.profitHits, name.startsWith('53') ? [kind(name)] : undefined);
            assert.equal(g.s.preparedWager, undefined);
            forceRoll(g, '♠');
            g.next();
            assertMoney(g, won + reserve);
            assert.equal(g.s.lastWager.returned, won);
            const expectedHp = 5000 - (name.startsWith('53') ? won - principal : 0);
            assert.deepEqual([g.b.hp, g.b.companions[0].hp], [expectedHp, expectedHp]);
            assert.equal(g.s.preparedWager, undefined);
            assert.equal(g.api.wager().ok, true);
            g.choose('colors:♠');
            forceRoll(g, '♠');
            g.next();
            assertMoney(g, (won + reserve) * 4);
            assert.deepEqual([g.b.hp, g.b.companions[0].hp], [expectedHp, expectedHp]);
        }
    }
});

test('a dry roll and cancelled stake keep 53, then copied 60 and 69 increase its damage via real profit', () => {
    const g = game(['53', '60+', '59', '46'], {
        powers: ['69', '70'], stamina: 8, face: '♥', draw: ['b1', 'b2', 'b2'],
    });
    g.s.turn.dye[g.find('60+').id] = '♥';
    g.play('53');
    g.play('60+');
    assert.equal(g.s.preparedWager.returnBonusPercent, 150);
    assert.equal(g.b.hand.length, 4);
    assertMoney(g, 6);
    g.play('46');
    assert.equal(g.s.preparedWager.returnBonusPercent, 150);
    assert.deepEqual(g.s.preparedWager.profitHits, [kind('53')]);
    g.play('59');
    assert.equal(g.api.wager().ok, true);
    g.choose('cancel');
    assertMoney(g, 7);
    assert.equal(g.s.preparedWager.returnBonusPercent, 150);
    assert.deepEqual(g.s.preparedWager.profitHits, [kind('53')]);
    forceRoll(g, '♥');
    g.next();
    assert.equal(g.s.preparedWager.returnBonusPercent, 150);
    assert.deepEqual(g.s.preparedWager.profitHits, [kind('53')]);
    assert.ok(g.api.wager().ok);
    assert.equal(g.s.choice.options.find(o=>o.id==='colors:♠♦').detail, '押中返还63枚，没押中损失7枚');
    g.choose('colors:♠♦');
    forceRoll(g, '♠');
    g.next();
    assertMoney(g, 63);
    assert.equal(g.s.lastWager.net, 56);
    assert.equal(g.b.hp, 4944);
    assert.equal(g.s.preparedWager, undefined);
});

test('53 copies hit once each on the aggregate stake, without spending income or triggering 33', () => {
    const g = game(['53+', '59', '01', '46'], {
        face: '♥', lit: SUITS, pot: 2, stamina: 6, enemies: 2, powers: ['70', '48', '33+'],
    });
    g.s.turn.dye[g.find('53+').id] = '♥';
    g.play('53+');
    assertMoney(g, 14);
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠♦');
    g.play('59');
    assert.ok(g.api.wager().ok);
    assert.deepEqual(g.s.ticket.profitHits, [kind('53+'), kind('53+')]);
    g.play('01', 0);
    assertMoney(g, 2, 15);
    const before = g.b.block;
    g.b.companions[0].vulnerable = 1;
    g.b.companions[0].armor = 1;
    g.s.playerWeak = 1;
    g.events.length = 0;
    forceRoll(g, '♠');
    g.play('46');
    assert.equal(g.s.lastWager.net, 15);
    assertMoney(g, 2 + 30);
    assert.equal(g.b.block, before + suitCard(kind('46')).block);
    const hits = g.events.filter(e => e.type === 'damage-enemy' && e.sourceCardKind === kind('53+'));
    assert.deepEqual(hits.map(e => [e.enemySlot, e.amount]), [[0,15],[1,14],[0,15],[1,15]]);
    assert(hits.every(e => e.passive));
    assert.equal(g.s.preparedWager, undefined);
});

test('a loss or rescue refund consumes 53 but not the pursuit from 10', () => {
    for (const refund of [false, true]) {
        const g = game(['53', '39', '10', '46', '46'], { pot: 3, stamina: 8, enemies: 2 });
        g.play('53');
        g.play('39');
        g.play('10', 0);
        assert.ok(g.api.wager().ok);
        g.choose('colors:♠');
        forceRoll(g, '♦');
        forceRoll(g, refund ? '♠' : '♣', 'rescue');
        g.play('46');
        assert.equal(g.s.lastWager.outcome, refund ? 'refund' : 'loss');
        assertMoney(g, refund ? 9 : 0);
        assert.equal(g.s.preparedWager.profitHits, undefined);
        assert.equal(g.s.preparedWager.riders.length, 1);
        g.s.pot = 2;
        assert.ok(g.api.wager().ok);
        g.choose('colors:♠');
        forceRoll(g, '♠');
        g.play('46');
        assert.equal(g.b.companions[0].hp, 5000 - suitCard(kind('10')).boost);
        assert(!g.events.some(e => e.type === 'damage-enemy' && e.sourceCardKind === kind('53')));
    }
});

test('new income stays available until the player chooses to redeem or follow the existing bet', () => {
    for (const colors of ['♠', '♠♦']) {
        const g = game(['01', '59+', '01', '03'], { pot: 5, stamina: 6 });
        g.play('01');
        assertMoney(g, 7);
        assert.ok(g.api.wager().ok);
        g.choose('colors:' + colors);
        const id = g.s.ticket.id;
        g.play('59+');
        assertMoney(g, 2, 7);
        assert.ok(g.api.wager().ok);
        assert.equal(g.s.choice, undefined);
        assert.equal(g.s.ticket.id, id);
        assert.deepEqual(g.s.ticket.colors, Array.from(colors));
        assertMoney(g, 0, 9);
        g.play('01');
        assertMoney(g, 2, 9);
        g.play('03');
        assert.equal(g.s.choice, undefined);
        assertMoney(g, 0, 9);
        forceRoll(g, '♠');
        g.next();
        assertMoney(g, 9 * (colors.length === 1 ? 4 : 2));
    }
});

test('a follow-up stake gets the same bonus; round once on the whole ticket', () => {
    const g = game(['59', '60+', '46'], { pot: 1, draw: ['b1', 'b2', 'b1'] });
    g.play('60+');
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠♦');
    g.play('59');
    assertMoney(g, 1, 1);
    assert.ok(g.api.wager().ok);
    assert.equal(g.s.choice, undefined);
    assertMoney(g, 0, 2);
    forceRoll(g, '♠');
    g.play('46');
    assertMoney(g, 7);
    assert.equal(g.b.hand.length, 1);
    assert.equal(g.b.block, suitCard(kind('59')).block + suitCard(kind('46')).block);
});

test('59 starts from zero, 39 protects the funded ticket and 10 adds direct group damage on a true win', () => {
    const g = game(['59+', '39+', '10+', '46+'], {
        stamina: 4,
        enemies: 2,
        draw: ['b1', 'b1', 'b1', 'b2', 'b1'],
    });
    g.play('59+');
    assert.equal(g.s.pot, 2);
    assert.equal(g.b.block, 8);
    assert.ok(g.api.wager().ok);
    assert.equal(g.s.choice.options.length, 11);
    assert.equal(g.s.choice.amount, undefined);
    assert.equal(g.api.choose('amount:1').ok, false);
    g.choose('colors:♠♦');
    assertMoney(g, 0, 2);
    g.play('39+');
    assert.equal(g.s.ticket.rescues, 1);
    assert.equal(g.b.block, 14);
    g.play('10+', 0);
    assert.equal(g.b.hp, 4990);
    assert.equal(g.s.ticket.riders[0].damage, 12);
    forceRoll(g, '♠');
    g.play('46+');
    assertMoney(g, 4);
    assert.equal(g.s.lastWager.outcome, 'win');
    assert.equal(g.b.hp, 4978);
    assert.equal(g.b.companions[0].hp, 4988);
    assert.equal(g.events.filter((e) => e.type === 'draw-cards').reduce((n, e) => n + e.drawn, 0), 1);
    assert.equal(g.b.block, 14 + suitCard(kind('46+')).block);
});

test('39 draws and blocks outright, 10 prepares a hit and a restored rescue refunds only the original stake', () => {
    const blank = game(['39+', '10+'], { draw: ['b1', 'b2'] });
    assert.equal(blank.preview('39+').block, 6);
    assert.equal(blank.preview('39+').draw, 1);
    blank.play('39+');
    assert.deepEqual(blank.events.filter(e => e.type === 'draw-cards' || e.type === 'gain-block')
        .map(e => e.type), ['draw-cards', 'gain-block']);
    blank.play('10+');
    assertMoney(blank, 0);
    assert.equal(blank.b.block, 6);
    assert.deepEqual(blank.b.hand.map(c => c.kind), [kind('b1')]);
    assert.deepEqual(blank.b.draw.map(c => c.kind), [kind('b2')]);
    assert.equal(blank.s.preparedWager.rescues, 1);
    assert.equal(blank.s.preparedWager.riders[0].damage, 12);
    const g = game(['59+', '39+', '10+', '46+'], {
        stamina: 4,
        enemies: 2,
        draw: ['b1', 'b1', 'b1', 'b2', 'b1'],
    });
    g.play('59+');
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠♦');
    g.play('39+');
    g.play('10+');
    forceRoll(g, '♣');
    forceRoll(g, '♠', 'rescue');
    const state = JSON.parse(JSON.stringify(g.b)),
        copy = g.bind(state);
    g.events.length = 0;
    g.play('46+');
    assert.equal(g.s.choice, undefined);
    assert.deepEqual(g.events.filter(e=>e.type==='suit-rolled').map(e=>e.source), ['extra','rescue']);
    assert.ok(!g.events.some(e=>e.type==='card-choice-opened'));
    assert.equal(copy.play(state.hand.find(c=>c.kind===kind('46+')).id).ok, true);
    assert.deepEqual(JSON.parse(JSON.stringify(g.b)), JSON.parse(JSON.stringify(state)));
    assertMoney(g, 2);
    assert.equal(g.s.lastWager.outcome, 'refund');
    assert.equal(g.s.face, '♣');
    assert.equal(g.b.hp, 4990);
    assert.equal(g.b.companions[0].hp, 5000);
    assert.equal(copy.choose('rescue').ok, false);
});

test('automatic rescue rolls use the independent stream, stop on the first hit and never reopen input', () => {
    for (const [main, rolls, expected] of [
        ['♠', ['♥','♦','♣'], 'win'],
        ['♥', ['♠','♥','♦'], 'refund'],
        ['♥', ['♣','♠','♦'], 'refund'],
        ['♥', ['♣','♦','♥'], 'loss'],
    ]) {
        const g = game(['39', '39', '39', '46+'], {
            pot: 3, stamina: 4, face: '♦', lit: ['♦'], powers: ['27'],
            draw: Array(8).fill('b1'),
        });
        for (let i = 0; i < 3; i++) g.play('39');
        assert.ok(g.api.wager().ok);
        g.choose('colors:♠');
        forceRoll(g, main);
        const rng = new Random(g.s.rng.roll);
        rng.int(0,3);
        const actual = main === '♠' ? [] : rolls.slice(0, rolls.includes('♠') ? rolls.indexOf('♠') + 1 : 3);
        let seed = 1;
        for (; seed < 10000000; seed += 997) {
            const testRng = new Random(seed);
            if (rolls.every(face => SUITS[testRng.int(0,3)] === face)) break;
        }
        assert.ok(seed < 10000000);
        g.s.rng.rescue = seed;
        const stream = new Random(seed);
        actual.forEach(() => stream.int(0,3));
        g.events.length=0;
        g.play('46+');
        assert.equal(g.s.choice, undefined);
        assert.equal(g.s.lastWager.outcome,expected);
        assert.equal(g.s.lastWager.face,main);
        assert.equal(g.s.face,main);
        assert.deepEqual(g.s.lit,['♦',main]);
        assert.equal(g.s.rng.roll,rng.state);
        assert.equal(g.s.rng.rescue,stream.state);
        assert.equal(g.s.turn.loss,expected === 'loss' ? 3 : 0);
        assert.equal(g.b.block, suitCard(kind('46+')).block + 12);
        assert.equal(g.s.pendingLoss, expected === 'loss' ? 3 : 0);
        assert.deepEqual(g.s.insuranceProgress, expected === 'loss' ? [3] : undefined);
        assert.equal(g.b.hand.length, 3);
        assertMoney(g, expected === 'win' ? 12 : expected === 'refund' ? 3 : 0);
        assert.deepEqual(g.events.filter(e=>e.type==='suit-rolled').map(e=>[e.source,e.face]),
            [['extra',main],...actual.map(face=>['rescue',face])]);
        assert.ok(!g.events.some(e => e.type === 'card-choice-opened'));
        assert.equal(g.api.choose('lose').ok,false);
        assert.equal(g.api.choose('rescue').ok,false);
    }
});

test('only the next true win fires the 10 pursuit, while 39 and the bonus expire on a refund or loss', () => {
    for (const outcome of ['refund', 'loss']) {
        const g = game(['39','10','60','59','46','59','46','59','46'], { stamina: 12, enemies: 2 });
        g.play('39');
        assert.equal(g.b.block, 4);
        g.play('10',0);
        g.play('60');
        assertMoney(g, 0);
        g.play('59');
        assert.ok(g.api.wager().ok);
        g.choose('colors:♠');
        assert.equal(g.s.ticket.rescues, 1);
        assert.equal(g.s.ticket.riders.length, 1);
        assert.equal(g.s.ticket.returnBonusPercent, 50);
        forceRoll(g,'♥');
        forceRoll(g,outcome === 'refund' ? '♠' : '♦','rescue');
        g.play('46');
        assert.equal(g.s.choice, undefined);
        assert.equal(g.s.lastWager.outcome, outcome);
        assertMoney(g, outcome === 'refund' ? 1 : 0);
        assert.equal(g.s.preparedWager.riders.length, 1);
        assert.equal(g.s.preparedWager.rescues, 0);
        assert.equal(g.s.preparedWager.returnBonusPercent, undefined);
        assert.equal(g.b.hp, 4993);
        assert.equal(g.b.companions[0].hp, 5000);
        for (let i = 0; i < 2; i++) {
            g.play('59');
            const amount = g.s.pot;
            assert.ok(g.api.wager().ok);
            g.choose('colors:♠');
            forceRoll(g,'♠');
            g.play('46');
            assertMoney(g, amount * 4);
            assert.equal(g.b.hp, 4985);
            assert.equal(g.b.companions[0].hp, 4992);
            assert.equal(g.s.preparedWager, undefined);
        }
    }
});

test('a bonus keeps both suits and 11 counts only actual losses, with no cash-out trigger', () => {
    const g = game(['59', '60+', '46', '11'], {
        stamina: 8,
        pot: undefined,
        powers: ['27+', '33+'],
        draw: ['b1', 'b1'],
    });
    g.s.pot = 10;
    g.play('59');
    assert.ok(g.api.wager().ok);
    assert.equal(g.api.choose('amount:5').ok, false);
    g.choose('colors:♠♦');
    assertMoney(g, 0, 11);
    g.s.pot += 3;
    g.play('60+');
    assert.equal(g.s.choice, undefined);
    assertMoney(g, 3, 11);
    assert.ok(g.api.wager().ok);
    assertMoney(g, 0, 14);
    assert.deepEqual(g.s.ticket.entries.map(e => e.amount), [11, 3]);
    assert.deepEqual(g.s.ticket.colors, ['♠','♦']);
    forceRoll(g, '♥');
    g.play('46');
    assertMoney(g, 0);
    assert.equal(g.s.lastWager.net, -14);
    assert.equal(g.s.turn.loss, 14);
    const blocked = 5 + suitCard(kind('46')).block + 6;
    assert.equal(g.b.block, blocked);
    assert.equal(g.s.pendingLoss, 14);
    assert.deepEqual(g.s.insuranceProgress, [2]);
    g.s.pot = 2;
    assert.equal(g.preview('11').damage, 19);
    assert.equal(g.preview('11').chipCost, undefined);
    assert.equal(g.preview('11').lossCost, 14);
    assert.equal(g.preview('11').block, 0);
    g.play('11');
    assert.equal(g.s.choice, undefined);
    assertMoney(g, 2);
    assert.equal(g.s.turn.loss, 14);
    assert.equal(g.b.hp, 4981);
    assert.equal(g.b.block, blocked);
    assert.deepEqual(g.s.insuranceProgress, [2]);
});

test('20 spends loss in pairs up to sixteen, never cash, with both prints and without a vault trigger', () => {
    for (const [name, base] of [['20', 5], ['20+', 8]]) {
        for (const lost of [0, 1, 2, 3, 6, 8, 13, 15, 16, 17, 30]) {
            const g = game([name, '11'], { pot: 9, powers: ['33+'] });
            g.s.pendingLoss = lost;
            const bonus = Math.min(8, Math.floor(lost / 2)), spent = 2 * bonus;
            const p = g.preview(name);
            assert.equal(p.block, base + bonus);
            assert.equal(p.lossCost ?? 0, spent);
            assert.equal(p.chipCost, undefined);
            assert.equal(g.s.pendingLoss, lost);
            g.play(name);
            assert.equal(g.b.block, base + bonus);
            assert.equal(g.s.pendingLoss, lost - spent);
            assert.equal(g.preview('11').damage, 12 + Math.floor((lost - spent) / 2));
            assert.equal(g.s.turn.guardIncome, 0);
            assertMoney(g, 9);
        }
    }
});

test('27 pays for each four new losses without requiring a spending card or using up loss', () => {
    for (const [name, rate] of [['27', 1], ['27+', 2]]) {
        for (const lost of [1, 3, 4, 5, 8, 19, 40]) {
            const g = game([name, '46'], { pot: lost });
            g.s.pendingLoss = 7;
            assert.ok(g.api.wager().ok);
            g.choose('colors:♠');
            g.play(name);
            assert.equal(g.b.block, 0);
            assert.equal(g.preview('46').block, 6);
            forceRoll(g, '♥');
            g.play('46');
            const gain = Math.floor(lost / 4) * rate;
            assert.equal(g.b.block, 6 + gain);
            assert.deepEqual(g.events.filter(e => e.type === 'gain-block' && e.source === kind(name))
                .map(e => e.amount), gain ? [gain] : []);
            assert.deepEqual(g.s.insuranceProgress, [lost % 4]);
            assert.equal(g.s.pendingLoss, 7 + lost);
            assertMoney(g, 0);
        }
    }
});

test('27 tracks each deployment independently of 20 spending, 11 resetting and a later win or refund', () => {
    const g = game(['46','20','27+','46','11','46','39','46','46'], { powers: ['27'], stamina: 12 });
    function settle(amount, outcome = 'loss') {
        g.s.pot = amount;
        assert.ok(g.api.wager().ok);
        g.choose('colors:♠');
        forceRoll(g, outcome === 'win' ? '♠' : '♥');
        if (outcome === 'refund') forceRoll(g, '♠', 'rescue');
        g.play('46');
        assert.equal(g.s.lastWager.outcome, outcome);
    }
    settle(3);
    assert.deepEqual(g.s.insuranceProgress, [3]);
    assert.equal(g.preview('20').block, 6);
    g.play('20');
    assert.equal(g.b.block, 12);
    assert.equal(g.s.pendingLoss, 1);
    assert.deepEqual(g.s.insuranceProgress, [3]);
    g.play('27+');
    settle(6);
    assert.deepEqual(g.s.insuranceProgress, [1, 2]);
    assert.equal(g.b.block, 12 + 6 + 2 + 2);
    assert.equal(g.s.pendingLoss, 7);
    assert.equal(g.preview('11').lossCost, 6);
    assert.equal(g.preview('11').block, 0);
    g.play('11');
    assert.equal(g.b.block, 22);
    assert.equal(g.s.pendingLoss, 0);
    assert.deepEqual(g.s.insuranceProgress, [1, 2]);
    settle(8, 'win');
    g.play('39');
    settle(8, 'refund');
    assert.equal(g.b.block, 22 + 6 + 4 + 6);
    assert.equal(g.s.pendingLoss, 0);
    assert.deepEqual(g.s.insuranceProgress, [1, 2]);
    settle(2);
    assert.equal(g.b.block, 38 + 6 + 2);
    assert.equal(g.s.pendingLoss, 2);
    assert.deepEqual(g.s.insuranceProgress, [3, 0]);
    for (const invalid of [[4, 0], [-1], [1.5], [1, 1, 1], null])
        assert.equal(validateSuitState({ ...g.s, insuranceProgress: invalid }), false);
});

test('a mirrored 20 and automatic 20 grant the base block but cannot spend the same loss twice', () => {
    const g = game(['20'], { powers: ['27', '70'] });
    g.s.turn.dye[g.find('20').id] = '♠';
    g.s.pendingLoss = 22;
    g.play('20');
    assert.equal(g.b.block, 5 + 8 + 5);
    assert.equal(g.s.insuranceProgress, undefined);
    assert.equal(g.s.pendingLoss, 6);
    const h = game(['72+'], { draw: ['20'], powers: ['27'] });
    h.s.turn.dye[h.b.draw[0].id] = '♠';
    h.s.pendingLoss = 8;
    h.play('72+');
    assert.equal(h.b.block, 5);
    assert.equal(h.s.pendingLoss, 8);
});

test('11 counts complete pairs across tickets and clears the whole loss even when a chip is left over', () => {
    for (const [name, base] of [['11', 12], ['11+', 16]]) {
        for (const [lost, extra] of [[0, 0], [1, 0], [2, 1], [3, 1], [6, 3], [13, 6]]) {
            const g = game([name]);
            g.s.pendingLoss = lost;
            assert.equal(g.preview(name).damage, base + extra);
            assert.equal(g.s.pendingLoss, lost);
            g.play(name);
            assert.equal(g.b.hp, 5000 - base - extra);
            assert.equal(g.s.pendingLoss, 0);
        }
    }
});

test('both prints of 11 share a single loss bonus that only the first manual play consumes', () => {
    const g = game(['60', '46', '11', '11', '11+'], { stamina: 8, pot: 5, draw: ['b1', 'b2', '11+'] });
    g.play('60');
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠');
    forceRoll(g, '♥');
    g.play('46');
    assert.equal(g.preview('11').damage, 14);
    assert.equal(g.preview('11+').damage, 18);
    assert.equal(g.s.pendingLoss, 5);
    assert.equal(g.api.play(g.find('11').id, 9).ok, false);
    assert.equal(g.s.pendingLoss, 5);
    g.events.length = 0;
    g.play('11');
    assert.equal(g.s.pendingLoss, 0);
    assert.equal(g.preview('11').damage, 12);
    g.play('11');
    assert.equal(g.preview('11+').damage, 16);
    g.play('11+');
    assert.equal(g.b.hp, 5000 - 14 - 12 - 16);
    assert.equal(g.b.stamina, 0);
    assert.equal(g.s.turn.loss, 5);
    assert.equal(g.s.choice, undefined);
    assert.equal(g.events.some(e => e.type === 'card-choice-opened'), false);
    assertMoney(g, 0);
    g.next();
    assert.equal(g.s.turn.loss, 0);
    assert.equal(g.preview('11+').damage, 16);
});

test('natural losses pay insurance before drawing, and reprisal never pays it again', () => {
    const g = game(['59'], { pot: 2, draw: ['11', '11+'], powers: ['27+'] });
    g.s.turn.loss = 7;
    g.s.pendingLoss = 7;
    g.s.insuranceProgress = [3];
    g.play('59');
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠');
    forceRoll(g, '♥');
    g.next();
    assertMoney(g, 0);
    assert.equal(g.s.turn.loss, 3);
    assert.equal(g.s.pendingLoss, 10);
    assert.equal(g.b.block, 2);
    assert.deepEqual(g.s.insuranceProgress, [2]);
    assert.equal(g.preview('11').damage, 17);
    assert.equal(g.preview('11+').damage, 21);
    g.play('11+');
    assert.equal(g.b.hp, 5000 - 21);
    assert.equal(g.s.pendingLoss, 0);
    assert.equal(g.preview('11').damage, 12);
    assert.equal(g.b.block, 2);
    assert.deepEqual(g.s.insuranceProgress, [2]);
});

test('11 can wait through several turns after 53 and 46, and starts accumulating again after use', () => {
    const g = game(['53', '46'], { draw: Array(5).fill('b1').concat(['11', '46', '11+']), powers: ['27'] });
    g.play('53');
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠');
    forceRoll(g, '♦');
    g.play('46');
    assert.equal(g.b.stamina, 0);
    assert.equal(g.b.block, 7);
    assert.deepEqual(g.s.insuranceProgress, [2]);
    assert.equal(g.s.pendingLoss, 6);
    g.next();
    assert.equal(g.s.pendingLoss, 6);
    assert.equal(g.s.turn.loss, 0);
    assert.equal(g.b.block, 0);
    g.next();
    assert.equal(g.preview('11').damage, 15);
    g.play('11');
    assert.equal(g.s.pendingLoss, 0);
    assert.equal(g.b.block, 0);
    assert.deepEqual(g.s.insuranceProgress, [2]);
    g.s.pot = 3;
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠');
    forceRoll(g, '♦');
    g.play('46');
    assert.equal(g.s.pendingLoss, 3);
    assert.equal(g.b.block, 7);
    assert.deepEqual(g.s.insuranceProgress, [1]);
    assert.equal(g.preview('11+').damage, 17);
    assert.equal(game(['11']).preview('11').damage, 12);
});

test('11 adds actual losses only, and neither wins nor refunds change the total', () => {
    for (const [result, damage] of [['loss', 16], ['win', 14], ['refund', 14]]) {
        const g = game(['60', '46', '60', '46', '39', '11'], { stamina: 10 });
        for (const amount of [5, 3]) {
            g.s.pot = amount;
            g.play('60');
            assert.ok(g.api.wager().ok);
            g.choose('colors:♠');
            if (amount === 3 && result === 'refund') {
                g.play('39');
                forceRoll(g, '♠', 'rescue');
            }
            forceRoll(g, amount === 3 && result === 'win' ? '♠' : '♥');
            g.play('46');
            assert.equal(g.s.choice, undefined);
            assert.equal(g.preview('11').damage, amount === 5 ? 14 : damage);
        }
        assert.equal(g.s.lastWager.outcome, result);
        g.play('11');
        assert.equal(g.b.hp, 5000 - damage);
        assert.equal(g.s.pendingLoss, 0);
        assert.ok(validateSuitState(g.s));
    }
});

test('70 repeats income and powers without wagering or prompting for entry', () => {
    const g = game(['59+'], { face: '♥', powers: ['70+'], pot: 7 });
    g.s.turn.dye[g.find('59+').id] = '♥';
    g.play('59+');
    assert.equal(g.s.choice, undefined);
    assertMoney(g, 11);
    assert.equal(g.s.ticket, undefined);
    assert.equal(g.b.block, 16);
    const h = game(['67+', '37', '69+', '46'], {
        face: '♥',
        powers: ['70+'],
        stamina: 7,
        draw: ['b1'],
    });
    const balance = h.b.stamina;
    h.s.turn.dye[h.find('67+').id] = '♥';
    h.play('67+');
    assert.equal(h.s.choice, undefined);
    assert.equal(h.b.stamina, balance - 1);
    assert.equal(h.find('67+'), undefined);
    assert.equal(h.s.gamble, true);
    assert.equal(h.s.powers.filter((k) => suitCard(k).code === '67').length, 2);
    assert.deepEqual(h.s.lit, ['♥']);
    assert.deepEqual(h.s.turn.colors, ['♥']);
    assert.equal(h.preview('37').onSuit, false);
    h.play('37');
    h.choose('♣');
    assert.deepEqual(h.s.lit, ['♥', '♣']);
    forceRoll(h, '♦');
    h.next();
    assert.equal(h.s.pot, 8);
    assert.deepEqual(h.s.lit, ['♥', '♣', '♦']);
    assert.ok(validateSuitState(h.s));
});

test('74 gives chips once on entry and repays only the first winning ticket of each turn', () => {
    for (const [name, chips] of [['74', 2], ['74+', 4]]) {
        for (const [colors, energy, odds] of [['♠', 2, 4], ['♠♦', 1, 2]]) {
            const g = game([name, '46', '46'], { powers: ['33'] });
            const bet = () => {
                assert.ok(g.api.wager().ok);
                g.choose('colors:' + colors);
                forceRoll(g, '♠');
            };
            g.play(name);
            assert.equal(g.b.stamina, 2);
            assert.equal(g.s.gamble, true);
            assertMoney(g, chips);
            bet();
            g.play('46');
            assertMoney(g, chips * odds);
            assert.equal(g.b.stamina, 1 + energy);
            assert.equal(g.s.turn.wonWager, true);
            assert.equal(g.b.block, 6);
            bet();
            g.play('46');
            assertMoney(g, chips * odds * odds);
            assert.equal(g.b.stamina, energy);
            bet();
            g.next();
            assertMoney(g, chips * odds ** 3);
            assert.equal(g.b.stamina, 3 + energy);
            bet();
            g.play('46');
            assert.equal(g.b.stamina, 2 + energy);
        }
    }
});

test('loss, rescue and a roll without a wager leave 74 ready for a later hit', () => {
    for (const rescue of [true, false]) {
        const g = game(['74', '39', '46', '46', '01', '46'], { stamina: 8 });
        g.play('74');
        g.play('46');
        g.play('39');
        assert.ok(g.api.wager().ok);
        g.choose('colors:♠');
        forceRoll(g, '♥');
        forceRoll(g, rescue ? '♠' : '♥', 'rescue');
        g.play('46');
        assert.equal(g.s.lastWager.outcome, rescue ? 'refund' : 'loss');
        assert.ok(!g.s.turn.wonWager);
        assert.equal(g.b.stamina, 4);
        g.play('01');
        assert.ok(g.api.wager().ok);
        g.choose('colors:♠');
        forceRoll(g, '♠');
        g.play('46');
        assert.equal(g.b.stamina, 4);
        assertMoney(g, rescue ? 16 : 8);
    }
});

test('74 does not stake its entry chips or retroactively grant a later win', () => {
    const g = game(['46', '74+', '46'], { pot: 3, stamina: 5 });
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠');
    forceRoll(g, '♠');
    g.play('46');
    assert.equal(g.b.stamina, 4);
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠♦');
    g.play('74+');
    assertMoney(g, 4, 12);
    forceRoll(g, '♠');
    g.play('46');
    assert.equal(g.b.stamina, 2);
    assertMoney(g, 28);
});

test('a copied 74 gives chips per instance and each instance responds to the same first win', () => {
    const g = game(['74', '46', '46'], { powers: ['70'] });
    g.s.turn.dye[g.find('74').id] = '♠';
    g.play('74');
    assertMoney(g, 4);
    for (const expected of [5, 4]) {
        assert.ok(g.api.wager().ok);
        g.choose('colors:♠');
        forceRoll(g, '♠');
        g.play('46');
        assert.equal(g.b.stamina, expected);
    }
    assert.equal(validateSuitState({ ...g.s, turn: { ...g.s.turn, wonWager: 1 } }), false);
});

test('67 and 69 preserve the entire die turn including extra suits, credit and queued wheels', () => {
    for (const power of ['67','69']) {
        const g = game([power, '37','43','b1'], {face:'♣', lit:['♣','♥'], stamina:8, pot:5});
        Object.assign(g.s.turn, {credit:2, colors:['♥'], lastColor:'♥', extra:['♦'],
            wheels:[kind('54')], attackCopies:1});
        g.s.nextExtra = 1;
        g.s.turn.dye[g.find('b1').id] = '♦';
        const before = ['37','43','b1'].map(k=>g.preview(k));
        const original = structuredClone(g.s);
        g.play(power);
        assert.equal(g.s.choice, undefined);
        assert.equal(g.s.gamble,true);
        for(const key of ['lit','face','rounds','nextExtra','rng','pot'])
            assert.deepEqual(g.s[key],original[key],key);
        for(const key of ['credit','colors','lastColor','extra','wheels','attackCopies','dye'])
            assert.deepEqual(g.s.turn[key],original.turn[key],key);
        assert.deepEqual(['37','43','b1'].map(k=>g.preview(k)),before);
        assert.equal(g.preview('b1').onSuit,true);
        assert.ok(validateSuitState(g.s));
        g.play('43');
        // Two advances fill the last slots. The preserved 54 then advances once more.
        assert.deepEqual(g.s.lit,[g.s.face]);
        assert.equal(g.s.rounds,1);
    }
});

test('an early roll can pay the existing ticket, complete a wheel and trigger 69 on the same face', () => {
    const g=game(['59','69','46'],{lit:SUITS,stamina:10,draw:Array(8).fill('b1')});
    g.play('59');
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠');
    const ticket=structuredClone(g.s.ticket);
    g.play('69');
    assert.deepEqual(g.s.ticket,ticket);
    assert.deepEqual(g.s.lit,SUITS);
    forceRoll(g,'♠');
    const energy=g.b.stamina, cost=g.preview('46').cost;
    const beforeRoll = g.b.block;
    assert.equal(beforeRoll, suitCard(kind('59')).block);
    g.play('46');
    assertMoney(g,7);
    assert.equal(g.s.rounds,1);
    assert.deepEqual(g.s.lit,['♠']);
    assert.equal(g.b.stamina,energy-cost+1);
    assert.equal(g.b.hand.length, 1); // Only the full wheel draws a card.
    assert.equal(g.b.block, beforeRoll + suitCard(kind('46')).block);
});

test('wager powers allow rewind, dyeing, extra trumps and advancement after 71', () => {
    const g=game(['67','28','71','43'],{face:'♦',lit:['♠','♦'],stamina:10,
        powers:['66'],draw:Array(8).fill('b1')});
    g.play('67');
    g.play('28');
    g.choose('♠');
    assert.equal(g.s.face,'♠');
    assert.deepEqual(g.s.lit,['♠','♦']);
    g.play('71');
    assert.equal(g.s.turn.locked,false);
    assert.equal(g.preview('43').onSuit,true);
    assert.equal(g.api.blocked(g.find('43')), '');
    g.s.nextExtra=1;
    forceRoll(g,'♥');
    g.next();
    g.choose('♦');
    assert.deepEqual(g.s.turn.extra,['♦']);
    assert.equal(g.s.turn.locked,false);
    assert.equal(Object.keys(g.s.turn.dye).length,2);
    assert.deepEqual(g.s.lit,['♠','♦','♥']);
    assertMoney(g,4);
});

test('18 replays both prints of 03 against the live balance, applying the cap again', () => {
    for (const [name, base] of [['03', 6], ['03+', 9]]) {
        const g = game([name, '18+'], { stamina: 5, pot: 6, powers: ['33+'] });
        g.s.turn.dye[g.find(name).id] = '♠';
        assert.equal(g.preview(name).damage, base + 12);
        g.play(name);
        assert.equal(g.s.choice, undefined);
        assertMoney(g, 0);
        assert.equal(g.b.hp, 5000 - (base + 12));
        assert.equal(g.b.block, 12);
        g.s.pot = 9;
        g.play('18+');
        assert.equal(g.s.choice, undefined);
        assertMoney(g, 1);
        assert.equal(g.b.hp, 5000 - (base + 12) - (base + 16));
        assert.equal(g.b.block, 28);
        assert.equal(g.s.history.length, 1);
    }
});

test('both prints of 54 advance on the first on-suit play without a prior full wheel or a bonus draw', () => {
    for (const name of ['54', '54+']) {
        const g = game([name, 'b3', 'b1', 'b1', 'b1'], {
            stamina: 7, face: '♠', draw: ['b2', 'b2', 'b2', 'b2'],
        });
        const before = g.b.stamina;
        g.play(name);
        assert.equal(g.b.stamina, before - (name === '54' ? 1 : 0));
        assert.deepEqual(g.s.lit, ['♠']);
        assert.equal(g.s.rounds, 0);
        g.play('b3');
        assert.equal(g.s.lit.length, 2);
        assert.equal(g.s.rounds, 0);
        g.play('b1');
        assert.equal(g.s.lit.length, 2);
        g.s.lit = SUITS.slice();
        g.s.turn.dye[g.find('b1').id] = g.s.face;
        const stamina = g.b.stamina;
        g.play('b1');
        assert.equal(g.s.rounds, 1);
        assert.equal(g.b.hand.length, 2);
        assert.equal(g.b.draw.length, 3);
        assert.equal(g.b.stamina, stamina);
        g.next();
        assert.deepEqual(g.s.turn.wheels, []);
    }
});

test('54 can spend the last stamina, its upgrade costs zero, and neither triggers itself or returns to the deck', () => {
    for (const [name, stamina] of [['54', 1], ['54+', 0]]) {
        const g = game([name, '42'], { face: '♣', stamina });
        const c = g.find(name);
        assert.equal(g.preview(name).cost, stamina);
        assert.equal(g.api.blocked(c), '');
        g.play(name);
        assert.equal(g.b.stamina, 0);
        assert.deepEqual(g.s.lit, ['♣']);
        assert.equal(g.b.discard.some(x => x.id === c.id), false);
        assert.ok(g.events.some(e => e.type === 'card-disposed' && e.cardId === c.id && e.destination === 'exhausted'));
        g.play('42');
        assert.equal(g.s.lit.length, 3);
        assert.equal(g.b.stamina, 0);
        g.next();
        assert.deepEqual(g.s.turn.wheels, []);
        assert.equal(g.find(name), undefined);
    }
});

test('54 is active immediately for the next on-suit card and 49 consumes only required credit', () => {
    const gains = [];
    const g = game(['54+', '43', 'b1'], {
        face: '♣',
        lit: ['♠', '♦', '♣'],
        powers: ['30', '48', '49', '52'],
        draw: Array(6).fill('b2'),
        ports: { onStaminaGained: (n) => gains.push(n) },
    });
    g.play('54+');
    assert.equal(g.s.lit.length, 3);
    g.play('43');
    assert.equal(g.s.rounds, 1);
    assert.equal(g.s.lit.length, 2);
    assert.equal(g.s.turn.credit, 3);
    assert.equal(g.b.stamina, 4);
    assert.deepEqual(gains, [1, 1]);
    assert.equal(g.b.block, 9);
    assert.equal(g.b.hand.length, 4);
    assertMoney(g, 0);
    g.s.turn.extra = ['♥'];
    g.s.turn.dye[g.find('b1').id] = '♥';
    assert.equal(g.preview('b1').cost, 0);
    g.play('b1');
    assert.equal(g.s.lit.length, 3);
    assert.equal(g.s.turn.credit, 3);
    assert.equal(g.b.block, 12);
    assert.equal(g.b.stamina, 4);
    assert.equal(g.b.hand.length, 3);
});

test('51 extinguishes lights without a forward event; a rewind preserves all the lights and credit', () => {
    const g = game(['28', '51'], {
        face: '♦',
        lit: SUITS,
        powers: ['30', '49', '52'],
        draw: Array(5).fill('b1'),
    });
    g.play('28');
    g.choose('♥');
    assert.equal(g.s.face, '♥');
    assert.equal(g.b.block, 8);
    assert.equal(g.s.turn.credit, 0);
    assert.deepEqual(g.s.lit, SUITS);
    g.play('51');
    assert.deepEqual(g.s.lit, ['♥']);
    assert.equal(g.b.stamina, 4);
    assert.equal(g.b.hand.length, 3);
    assert.equal(g.s.rounds, 0);
    assert.equal(g.s.turn.credit, 0);
    assert.equal(g.b.block, 8);
});

test('both prints of 71 allow full wheels, advancement and a same-turn shuffle without discounting new cards', () => {
    for (const [code, cost] of [['71', 2], ['71+', 1]]) {
        const g = game([code, 'b1', '43', '38', '09'], {
            face: '♥', lit: SUITS, powers: ['30', '49'],
        });
        const id = g.find('b1').id;
        g.play(code);
        assert.equal(g.b.stamina, 3 - cost);
        assert.equal(g.s.turn.locked, false);
        assert.equal(g.api.blocked(g.find('43')), '');
        assert.equal(g.preview('43').cost, 0);
        assert.equal(g.preview('09').hits, 2);
        assert.equal(g.preview('b1').cost, 0);
        assert.ok(g.events.some(e => e.type === 'card-disposed' && e.kind === kind(code) && e.destination === 'exhausted'));
        g.play('b1');
        g.play('38');
        assert.equal(g.find('b1').id, id);
        assert.equal(g.preview('b1').suit, '♥');
        assert.equal(g.preview('b1').cost, 0);
        assert.equal(g.s.rounds, 1);
        assert.equal(g.s.turn.credit, 1);
        assert.equal(g.b.block, 3);
        assert.equal(g.b.stamina, 4 - cost);
        g.play('43');
        assert.equal(g.s.lit.length, 3);
        assert.equal(g.s.turn.credit, 3);
        assert.equal(g.b.block, 9);
        const newcomer = g.card('b1');
        g.b.hand.push(newcomer);
        assert.equal(g.api.preview(newcomer).cost, 1);
        assert.equal(g.api.preview(newcomer).suit, null);
        g.next();
        assert.deepEqual(g.s.turn.discounts, {});
        assert.deepEqual(g.s.turn.dye, {});
        assert.equal(g.s.rounds, 1);
    }
});

test('54 advances after an on-suit 71, and 28 can return to the original dyed color', () => {
    for (const code of ['71', '71+']) {
        const g = game(['54+', code, '28', 'b1'], { face: '♥', powers: ['30'] });
        g.play('54+');
        g.play(code);
        assert.equal(g.s.lit.length, 2);
        assert.notEqual(g.s.face, '♥');
        assert.equal(g.b.block, 3);
        assert.equal(g.preview('b1').suit, '♥');
        assert.equal(g.preview('b1').onSuit, false);
        assert.equal(g.preview('b1').cost, 0);
        g.play('28');
        g.choose('♥');
        assert.equal(g.preview('b1').onSuit, true);
        g.play('b1');
        assert.equal(g.s.lit.length, 3);
        assert.equal(g.s.onSuitPlays, 2);
        assert.equal(g.b.block, 11);
    }
});

test('40 blocks and dyes only the cards it draws, with no choice even on suit', () => {
    for (const name of ['40', '40+']) for (const face of ['♣', '♠']) {
        const g = game([name, '58', 'b1'], { face, draw: ['21', 'b2'] });
        const def = suitCard(kind(name));
        const originalHand = g.b.hand.slice(1);
        assert.equal(g.preview(name).onSuitEffect, undefined);
        g.play(name);
        assert.equal(g.b.block, def.block);
        assert.equal(g.s.choice, undefined);
        assert.equal(g.b.draw.length, 1);
        assert.equal(g.preview('21').suit, face);
        assert.equal(g.preview('21').block, 10);
        assert.ok(originalHand.every(c => g.api.preview(c).suit === suitCard(c.kind).suit));
        assert.deepEqual(Object.keys(g.s.turn.dye), [g.find('21').id]);
        g.play('58');
        g.choose('♦');
        g.choose(g.find('21').id);
        assert.equal(g.preview('21').suit, '♦');
        assert.equal(g.preview('21').block, 6);
        assert.equal(g.s.onSuitPlays, face === '♣' ? 1 : 0);
    }
});

test('58 draws before the suit choice only when eligible and offers the new card as a dye target', () => {
    for (const [name, face, powers, count] of [
        ['58', '♦', [], 0], ['58', '♥', [], 1], ['58', '♠', ['68'], 1],
        ['58+', '♦', [], 1], ['58+', '♥', [], 1],
    ]) {
        const g = game([name, 'b1', '21', 'b3'], { face, powers, draw: ['b2', '04'] });
        const fresh = g.b.draw[0], trick = g.find(name);
        const view = g.preview(name);
        assert.equal(view.draw, count);
        assert.equal(view.onSuitEffect, name === '58+' ? undefined : !!count);
        assert.equal(view.cost, 0);
        g.play(name);
        assert.equal(g.b.hand.length, 3 + count);
        assert.equal(g.b.draw.length, 2 - count);
        assert.equal(g.s.stack.at(-1).draw, 0);
        g.choose('♣');
        assert.equal(g.s.choice.options.some(o => o.id === fresh.id), !!count);
        const selected = count ? fresh : g.find('b1');
        g.choose(selected.id);
        if (name === '58+') g.choose(g.find('b1').id);
        assert.equal(g.s.choice, undefined);
        assert.equal(g.s.turn.dye[selected.id], '♣');
        assert.equal(g.b.draw.length, 2 - count);
        assert.equal(g.b.discard.some(c => c.id === trick.id), false);
        assert.equal(g.b.stamina, 3);
    }
});

test('58+ can dye a newly drawn second neutral, leaving 45 itself untouched and affordable', () => {
    const g = game(['58+', '45', 'b1'], { face: '♠', stamina: 1, draw: ['b2', 'b1', 'b2', 'b1', 'b2'] });
    assert.equal(g.preview('45').cost, 2);
    g.play('58+');
    g.choose('♠');
    g.choose(g.find('b1').id);
    assert.equal(g.preview('45').cost, 2);
    g.choose(g.find('b2').id);
    assert.equal(g.preview('45').suit, '♣');
    assert.equal(g.preview('45').cost, 1);
    g.play('45');
    assert.equal(g.b.stamina, 0);
    assert.equal(g.b.hand.length, 6);
});

test('mirrored 58 performs one early draw per resolution, then 50 draws once after the final selection', () => {
    const g = game(['58', '21'], { face: '♥', powers: ['70', '50'], draw: ['b1', 'b2', '04', '41'] });
    for (const [index, name] of ['b1','b2'].entries()) {
        if (!index) g.play('58');
        assert.equal(g.b.draw.length, 3 - index);
        g.choose('♦');
        g.choose(g.find(name).id);
    }
    assert.equal(g.b.draw.length, 1);
    assert.equal(g.s.onSuitPlays, 1);
    assert.equal(g.preview('b1').suit, '♦');
    assert.equal(g.preview('b2').suit, '♦');
    assert.equal(g.preview('04').suit, '♠');
});

test('66 spends every available slot on neutral cards first and leaves mid-turn draws unchanged', () => {
    for (const [power, count] of [['66', 2], ['66+', 3]]) {
        for (let seed = 1; seed <= 12; seed++) {
            const g = game([], { seed, powers: [power], draw: ['45','b1','b2','b1','b2','b1','b2','b1','b2'] });
            forceRoll(g, '♠');
            g.next();
            assert.equal(g.preview('45').suit, '♣');
            assert.equal(g.preview('45').cost, 1);
            assert.equal(Object.keys(g.s.turn.dye).length, count);
            const ids = g.b.draw.map(c => c.id);
            g.play('45');
            assert.ok(ids.every(id => !g.s.turn.dye[id]));
        }
    }
});

test('66 fills the shortfall from other off-suit cards and stacked powers skip already matched cards', () => {
    for (const [powers, count] of [[['66'], 2], [['66+'], 3], [['66', '66+'], 4]]) {
        const g = game([], { powers, draw: ['b1', '04', '21', '45', '56'] });
        forceRoll(g, '♠');
        g.next();
        assert.equal(g.s.turn.dye[g.find('b1').id], '♠');
        assert.equal(g.s.turn.dye[g.find('04').id], undefined);
        assert.equal(Object.keys(g.s.turn.dye).length, count);
        const dyed = g.events.filter(e => e.type === 'card-dyed');
        assert.equal(dyed[0].cardId, g.find('b1').id);
        assert.equal(new Set(dyed.map(e => e.cardId)).size, count);
    }
});

test('native, recolored and granted on-suit cards earn the same rewards, once per manual play', () => {
    for (const mode of ['native', 'changed', 'granted', 'off']) {
        const powers = ['31', '50', ...(mode === 'granted' ? ['68'] : [])];
        const g = game(['21', '12', '16'], { face: mode === 'native' ? '♦' : '♥', powers, draw: ['b1'] });
        if (mode === 'changed' || mode === 'off')
            g.s.turn.dye[g.find('21').id] = mode === 'changed' ? '♥' : '♣';
        const on = mode !== 'off';
        assert.equal(g.preview('21').onSuitEffect, on);
        assert.equal(g.preview('21').block, on ? 10 : 6);
        g.play('21');
        assert.equal(g.b.block, on ? 13 : 6);
        assert.equal(g.b.hp, on ? 4997 : 5000);
        assert.equal(!!g.find('b1'), on);
        assert.equal(g.preview('12').damage, on ? 8 : 5);
        assert.equal(g.preview('16').hits, 3);
        assert.equal(g.s.turn.onSuitPlays, Number(on));
        assert.equal(g.s.onSuitPlays, Number(on));
        assert.ok(validateSuitState(structuredClone(g.s)));
    }
});

test('50 chases every manual match, but all deployed copies draw only on the first matched skill each turn', () => {
    const g = game(['b2', 'b1', '21', '21+'], {
        face: '♦', stamina: 5, powers: ['50', '50+'], draw: Array(16).fill('21'),
    });
    const draws = () => g.events.filter(e => e.type === 'draw-cards').reduce((n,e) => n + e.drawn, 0);
    g.s.turn.dye[g.find('b1').id] = '♦';
    g.play('b2');
    g.play('b1');
    assert.equal(g.b.hp, 5000 - 6 - 6);
    assert.equal(draws(), 0);
    assert.ok(!g.s.turn.playedOnSuitSkill);
    g.play('21');
    assert.equal(draws(), 2);
    assert.equal(g.s.turn.playedOnSuitSkill, true);
    g.play('21+');
    assert.equal(g.b.hp, 5000 - 6 - 18);
    assert.equal(draws(), 2);
    forceRoll(g, '♦');
    g.next();
    assert.ok(!g.s.turn.playedOnSuitSkill);
    g.events.length = 0;
    g.play('21');
    assert.equal(draws(), 2);
});

test('50 cannot claim an earlier skill after deployment and does not reward a copy twice', () => {
    const g = game(['21', '50+', '21+'], { face: '♦', draw: ['b1'] });
    g.play('21');
    g.play('50+');
    g.play('21+');
    assert.equal(g.b.hp, 4997);
    assert.equal(g.b.hand.length, 0);
    assert.equal(g.b.draw.length, 1);
    const h = game(['21'], { face: '♦', powers: ['50', '70'], draw: ['b1','b1'] });
    h.play('21');
    assert.equal(h.b.block, 20);
    assert.equal(h.b.hp, 4997);
    assert.equal(h.b.hand.length, 1);
    assert.ok(!validateSuitState({ ...h.s, turn: { ...h.s.turn, playedOnSuitSkill: 1 } }));
});

test('13 chases on both steps of 43 even off suit, plus full-wheel damage to each living enemy', () => {
    for (const name of ['13', '13+']) {
        const g = game([name, '43'], { face: '♦', lit: ['♠', '♦', '♥'], enemies: 2 });
        g.b.companions[0].hp = 40;
        assert.equal(g.preview(name).cost, name === '13' ? 2 : 1);
        g.play(name);
        assert.equal(g.preview('43').onSuit, false);
        g.play('43');
        assert.equal(g.b.hp, 4995);
        assert.equal(g.b.companions[0].hp, 29);
        assert.equal(g.s.turn.rounds, 1);
        assert.deepEqual(g.events.filter(e => e.sourceCardKind === kind(name))
            .map(e => [e.enemySlot, e.amount]), [[1, 3], [1, 3], [0, 5], [1, 5]]);
    }
});

test('13 ignores suit swaps and backtracking, re-targets after a kill and counts every real forward step', () => {
    const g = game(['b3', '21', '28', '43'], {
        face: '♠', lit: ['♠','♦'], stamina: 5, enemies: 2, powers: ['13'],
    });
    g.s.turn.extra = ['♦'];
    g.b.companions[0].hp = 3;
    g.play('b3', 0);
    g.play('21');
    g.play('28');
    g.choose('♦');
    assert.equal(g.b.companions[0].hp, 3);
    const before = g.b.hp;
    g.play('43');
    assert.equal(g.b.companions[0].hp, 0);
    assert.equal(g.b.hp, before - 3);
    assert.equal(g.s.rounds, 0);
});

test('13 triggers only the full-wheel bonus on an extra roll, and both advances from automatic 43', () => {
    const g = game(['46'], { lit: SUITS, powers: ['13+'] });
    g.play('46');
    assert.equal(g.s.rounds, 1);
    assert.equal(g.b.hp, 4995);
    const h = game(['72'], { stamina: 4, face: '♠', powers: ['13', '50'], draw: ['43'] });
    h.play('72');
    assert.equal(h.s.lit.length, 3);
    assert.equal(h.b.hp, 4994);
    assert.ok(!h.s.turn.playedOnSuitSkill);
});

test('68 grants an effective match without repainting a card; 26 locks next-turn defense before the die moves', () => {
    const g = game(['26', '04', 'b3', 'b4'], { powers: ['68'] });
    assert.equal(g.preview('26').onSuit, true);
    assert.equal(g.preview('26').suit, '♦');
    assert.equal(g.preview('26').nextBlock, 4);
    g.play('26');
    assert.equal(g.preview('b4').onSuit, false);
    g.play('b4');
    g.choose('♥');
    assert.equal(g.b.block, 6);
    g.next();
    assert.equal(g.b.block, 4);
    assert.equal(g.s.nextBlock, 0);
});

test('26 locks the actual other matches before they leave the hand, with both prints and both turns', () => {
    for (const [name, block, next] of [['26', 6, 2], ['26+', 8, 3]]) {
        const g = game([name, '21', 'b2', '04'], { face: '♦' });
        g.s.turn.extra = ['♠'];
        g.s.turn.dye[g.find('b2').id] = '♦';
        const view = g.preview(name);
        assert.deepEqual([view.cost, view.block, view.nextBlock], [1, block, next * 2]);
        g.play(name);
        assert.equal(g.b.block, block);
        assert.equal(g.b.stamina, 2);
        g.play('21');
        g.play('b2');
        assert.equal(g.s.nextBlock, next * 2);
        g.next();
        assert.equal(g.b.block, next * 2);
        assert.equal(g.s.nextBlock, 0);
    }
});

test('45 requires two other matching cards before payment and never refunds based on draws', () => {
    for (const [name, draw] of [['45', 4], ['45+', 5]]) {
        const gains = [];
        const g = game([name, '42', 'b2'], {
            face: '♣', stamina: 1, draw: Array(6).fill('b1'), ports: { onStaminaGained: n => gains.push(n) },
        });
        assert.equal(g.preview(name).cost, 2);
        assert.equal(g.api.play(g.find(name).id).ok, false);
        g.s.turn.dye[g.find('b2').id] = '♣';
        assert.equal(g.preview(name).cost, 1);
        assert.equal(g.api.cost(g.find(name)), 1);
        assert.equal(g.api.blocked(g.find(name)), '');
        g.play(name);
        assert.equal(g.b.hand.length, 2 + draw);
        assert.equal(g.b.stamina, 0);
        assert.equal(g.s.turn.paid, 1);
        assert.deepEqual(gains, []);
        const h = game([name], { draw: Array(6).fill('04'), stamina: 2 });
        assert.equal(h.preview(name).cost, 2);
        h.play(name);
        assert.equal(h.b.hand.length, draw);
        assert.equal(h.b.stamina, 0);
    }
});

test('45 recomputes after a play or die change, stacks discounts and does not count merely granted suits', () => {
    const g = game(['45', 'b3', '04', '21'], { powers: ['68'] });
    g.s.turn.extra = ['♦'];
    assert.equal(g.preview('45').cost, 1);
    g.play('b3');
    assert.equal(g.preview('45').cost, 2);
    g.s.face = '♦';
    assert.equal(g.preview('45').cost, 2);
    g.s.turn.dye[g.find('04').id] = '♦';
    assert.equal(g.preview('45').cost, 1);
    g.s.turn.credit = 2;
    assert.equal(g.preview('45').cost, 0);
    g.play('45');
    assert.equal(g.b.stamina, 2);
    assert.equal(g.s.turn.credit, 1);
    const h = game(['71', '45+', 'b1', 'b2'], { draw: Array(5).fill('04'), stamina: 2 });
    h.play('71');
    assert.equal(h.b.stamina, 0);
    assert.equal(h.preview('45+').cost, 0);
    h.play('45+');
    assert.equal(h.b.stamina, 0);
    assert.equal(h.b.hand.length, 7);
});

test('56, 45 and 26 fit three energy even when all four new cards are colorless', () => {
    const g = game(['56', '45', '26', 'b1', 'b2'], { draw: Array(4).fill('19') });
    g.play('56', 0);
    g.choose(g.find('b1').id);
    g.choose(g.find('b2').id);
    assert.equal(g.preview('45').cost, 1);
    g.play('45');
    assert.equal(g.b.stamina, 1);
    assert.equal(g.b.hand.length, 7);
    g.play('26');
    assert.deepEqual([g.b.stamina, g.b.block, g.s.nextBlock], [0, 6, 4]);
});

test('16 starts at three hits and uses only complete pairs of earlier manual plays', () => {
    for (const [name, damage] of [['16', 4], ['16+', 6]]) {
        for (const count of [0, 1, 2, 3, 4, 6, 8, 11, 12]) {
            const g = game([name]);
            g.s.onSuitPlays = count;
            const hits = 3 + Math.floor(count / 2);
            const view = g.preview(name);
            assert.deepEqual([view.cost, view.hits, view.totalDamage], [2, hits, damage * hits]);
            assert.equal(g.s.onSuitPlays, count);
            g.play(name);
            assert.equal(g.b.hp, 5000 - damage * hits);
            assert.equal(g.s.onSuitPlays, count + 1);
            assert.equal(g.s.history[0].battleOnSuitPlays, count);
        }
    }
});

test('16 keeps a lone earlier on-suit play through the next turn and pairs it with a recolored card', () => {
    const g = game(['b3'], { draw: ['b1', '16'] });
    g.play('b3');
    g.next();
    assert.equal(g.preview('16').hits, 3);
    g.s.turn.dye[g.find('b1').id] = g.s.face;
    g.play('b1');
    assert.equal(g.s.turn.onSuitPlays, 1);
    assert.equal(g.s.onSuitPlays, 2);
    assert.equal(g.preview('16').hits, 4);
});

test('17 keeps battle rounds for hits but only discounts rounds completed this turn', () => {
    for (const [name, damage] of [['17', 6], ['17+', 9]]) {
        for (const [rounds, current] of [[0, 0], [1, 1], [2, 0], [2, 1], [2, 2], [3, 3], [5, 4]]) {
            const g = game([name]);
            g.s.rounds = rounds;
            g.s.turn.rounds = current;
            const view = g.preview(name), cost = Math.max(0, 3 - current);
            assert.deepEqual([view.cost, view.hits, view.totalDamage], [cost, 3 + rounds, damage * (3 + rounds)]);
            g.play(name);
            assert.equal(g.b.hp, 5000 - damage * (3 + rounds));
            assert.equal(g.b.stamina, 3 - cost);
        }
    }
});

test('70 and 64 extra resolutions stack without counting the same on-suit 16 more than once', () => {
    const g = game(['16'], { face: '♥', powers: ['70', '31', '50'] });
    g.s.turn.attackCopies = 1;
    g.s.turn.dye[g.find('16').id] = '♥';
    g.s.onSuitPlays = 3;
    assert.equal(g.preview('16').copies, 2);
    assert.equal(g.preview('16').totalDamage, 16);
    g.play('16');
    assert.equal(g.b.hp, 5000 - 48 - 3);
    assert.equal(g.b.block, 3);
    assert.equal(g.b.stamina, 1);
    assert.equal(g.s.history.length, 1);
    assert.equal(g.s.onSuitPlays, 4);
    assert.equal(g.s.turn.played, 1);
    assert.equal(g.events.filter((e) => e.type === 'damage-enemy' && e.copied).length, 8);
    assert.equal(g.b.discard.length, 1);
});

test('18 keeps historical hand and hit counts, respects current armor, then redirects to a living target', () => {
    const g = game(['04', '16', '18'], { stamina: 6, enemies: 2 });
    g.s.onSuitPlays = 2;
    g.play('04', 1);
    g.play('16', 1);
    assert.equal(g.b.companions[0].hp, 5000 - 10 - 4 * 4);
    g.s.onSuitPlays = 10;
    g.b.hp = 4;
    g.b.armor = 6;
    g.play('18', 0);
    assert.equal(g.b.hp, 0);
    assert.equal(g.b.armor, 0);
    assert.equal(g.b.companions[0].hp, 5000 - 10 - 2 * 4 * 4);
    assert.equal(g.s.history.length, 2);
    assert.equal(g.s.turn.played, 3);
    assert.equal(g.events.filter((e) => e.type === 'enemy-defeated').length, 1);
});

test('09 previews and lands the second hit only when its advance can complete a wheel', () => {
    for (const [name, damage] of [['09', 7], ['09+', 10]]) {
        for (const [lit, locked, ready] of [
            [['♥', '♠', '♣'], false, false],
            [['♦', '♣', '♠', '♥'], false, true],
            [SUITS, true, false],
        ]) {
            const g = game([name], { face: '♥', lit, stamina: 1, draw: ['b2'], hp: 37 });
            g.s.turn.locked = locked;
            const p = g.preview(name);
            assert.equal(p.onSuit, false);
            assert.equal(p.onSuitEffect, ready);
            assert.equal(p.hits, ready ? 2 : 1);
            assert.equal(p.totalDamage, damage * p.hits);
            g.play(name);
            const hits = g.events.filter(e => e.type === 'damage-enemy');
            assert.deepEqual(hits.map(e => e.amount), ready ? [damage, damage] : [damage]);
            assert.equal(g.b.hp, 37 - p.totalDamage);
            assert.equal(g.s.rounds, ready ? 1 : 0);
            assert.equal(g.s.lit.length, ready ? 1 : lit.length);
            assert.equal(g.b.stamina, ready ? 1 : 0);
            assert.equal(g.b.hand.length, ready ? 1 : 0);
        }
    }
});

test('copied 09 checks the current lights anew; a historical directed move replays without a prompt', () => {
    const g = game(['09', 'b4', '18'], { lit: SUITS, stamina: 6 });
    g.s.turn.attackCopies = 1;
    g.play('09');
    assert.equal(g.b.hp, 4979);
    assert.equal(g.s.rounds, 1);
    g.s.turn.extra = ['♣'];
    g.play('b4');
    g.choose(g.s.choice.options[0].id);
    assert.equal(g.s.lit.length, 2);
    g.play('18');
    assert.equal(g.s.choice, undefined);
    assert.equal(g.s.lit.length, 3);
    assert.equal(g.b.hp, 4979 - 4 - 7 - 4);
});

test('Joker branches precede payment, allow cancellation, choose the attack target and preserve recorded N', () => {
    const hooks = [];
    const g = game(['35', '18'], {
        stamina: 5,
        face: '♦',
        enemies: 2,
        ports: {
            beforePlay: (c, type) =>
                hooks.push(['before', type, g.b.hand.some((h) => h.id === c.id)]),
            afterPlay: (c, type) =>
                hooks.push(['after', type, g.b.hand.some((h) => h.id === c.id)]),
        },
    });
    g.s.turn.dye[g.find('35').id] = '♦';
    g.s.turn.played = 2;
    g.play('35');
    g.choose('attack');
    assert.equal(g.b.stamina, 5);
    assert.equal(g.b.hand.length, 2);
    g.choose('cancel');
    assert.deepEqual(hooks, []);
    g.play('35');
    g.choose('attack');
    g.choose('enemy-1');
    assert.equal(g.b.companions[0].hp, 4980);
    assert.equal(g.b.stamina, 3);
    assert.deepEqual(hooks, [
        ['before', 'attack', true],
        ['after', 'attack', false],
    ]);
    g.s.turn.played = 12;
    g.play('18', 0);
    assert.equal(g.b.hp, 4980);
    assert.equal(g.s.history.length, 1);
});

test('Joker guard is a skill, can use the free opening skill, and preserves the next attack copy', () => {
    const g = game(['35', 'b1', 'b2', 'b1', 'b2'], {
        face: '♥',
        stamina: 1,
        powers: ['31', '50'],
        draw: ['04'],
    });
    g.s.turn.freeSkill = true;
    g.s.turn.dye[g.find('35').id] = '♥';
    g.s.turn.attackCopies = 1;
    assert.equal(g.preview('35').block, 18);
    g.play('35');
    assert.deepEqual(
        g.s.choice.options.map((o) => o.id),
        ['skill', 'cancel']
    );
    g.choose('skill');
    assert.equal(g.b.block, 21);
    assert.equal(g.b.stamina, 1);
    assert.equal(g.b.hand.length, 5);
    assert.equal(g.b.hp, 4997);
    assert.equal(g.s.turn.attackCopies, 1);
    assert.equal(g.s.turn.freeSkill, false);
    assert.equal(g.s.history.length, 0);
});

test('72 reserves every color, resumes an automatic Joker after JSON reload and can run a second real 72', () => {
    const g = game(['72'], {
        stamina: 4,
        face: '♠',
        powers: ['13', '31', '50'],
        draw: ['04', '35', '41', '72'],
        discard: ['04', '21', '48', '62'],
    });
    g.s.turn.dye[g.b.draw[1].id] = '♦';
    g.s.turn.dye[g.b.draw[2].id] = '♣';
    g.s.turn.played = 2;
    g.s.turn.attackCopies = 1;
    g.play('72');
    assert.equal(g.b.draw.length, 0);
    assert.equal(g.s.turn.played, 2);
    assert.deepEqual(
        g.s.choice.options.map((o) => o.id),
        ['attack', 'skill']
    );
    assert.match(g.s.choice.options[0].label, /20伤害/);
    const saved = JSON.parse(JSON.stringify(g.b)),
        checkpoint = g.random.state;
    assert.ok(validateSuitState(saved.suit));
    g.choose('attack');
    const starts = g.events.filter((e) => e.type === 'card-play-start');
    const seedAfter = g.random.state;
    g.random.state = checkpoint;
    const restored = g.bind(saved);
    assert.equal(restored.choose('attack').ok, true);
    assert.equal(g.random.state, seedAfter);
    assert.equal(JSON.stringify(saved), JSON.stringify(g.b));
    assert.equal(g.s.turn.played, 3);
    assert.equal(g.s.turn.attackCopies, 1);
    assert.equal(g.s.onSuitPlays, 0);
    assert.equal(g.s.history.length, 0);
    assert.deepEqual(g.s.turn.colors, SUITS);
    assert.equal(g.s.rounds, 0);
    assert.equal(g.s.choice, undefined);
    assert.equal(starts.filter((e) => e.kind === 'suit_72').length, 2);
    assert.ok(starts.slice(1).every((e) => e.cost === 0));
    assert.ok(!g.events.some((e) => e.type === 'damage-enemy' && e.sourceCardKind === 'suit_13'));
    assert.ok(!g.s.turn.playedOnSuitSkill);
});

test('72 skips colorless starters and rewards but reserves a temporarily dyed entity in its effective suit', () => {
    const g = game(['72'], {
        face: '♠',
        stamina: 4,
        draw: ['b1', 'b2', '04', '21', '48', '19', '41', '35'],
    });
    const [neutral, dyed] = g.b.draw;
    g.s.turn.dye[dyed.id] = '♥';
    g.play('72');
    const played = g.events.filter((e) => e.type === 'card-play-start');
    assert.ok(!played.some((e) => e.cardId === neutral.id));
    assert.ok(!played.some((e) => ['suit_19', 'suit_41', 'suit_35'].includes(e.kind)));
    assert.ok(played.some((e) => e.cardId === dyed.id && e.cost === 0));
    assert.deepEqual(g.s.turn.colors, SUITS);
    assert.equal(g.s.turn.played, 1);
    assert.equal(g.s.history.length, 0);
    assert.ok(validateSuitState(structuredClone(g.s)));
});

test('36 always blocks, consumes the card and checks lit faces, not the turn play history', () => {
    for (const [name, block] of [['36',8],['36+',12]]) {
        for (const lit of [['♦'], ['♦','♣'], ['♦','♣','♥'], ['♦','♣','♥','♥'], [...SUITS]]) {
            const full = new Set(lit).size === 4;
            const g = game([name], {face: full ? '♠' : '♦', lit});
            if (!full) g.s.turn.colors = [...SUITS];
            const printed = suitCard(kind(name));
            assert.equal(printed.cost,1);
            assert.equal(printed.exhaust,true);
            assert.equal(printed.text, '获得'+block+'点格挡。\n四花齐亮时，抵挡下一次扣血。\n消耗');
            const preview = g.preview(name);
            assert.equal(preview.block,block);
            assert.equal(preview.onSuitEffect,full);
            assert.equal(preview.onSuit,!full);
            g.play(name);
            assert.equal(g.b.block,block);
            assert.equal(g.s.preventHits,full ? 1 : 0);
            assert.equal(g.s.nextExtra,0);
            assert.equal(g.b.stamina,2);
            assert.equal(g.b.discard.length,0);
            assert.deepEqual(g.s.lit,lit);
            assert.equal(g.s.rounds,0);
        }
    }
});
test('36 no longer grants a next-turn choice or consumes a full wheel', () => {
    const g = game(['36'], {lit:[...SUITS], draw:['b1','b2','b1','b2','b1']});
    g.s.turn.colors = ['♠','♦','♥'];
    g.play('36');
    assert.equal(g.s.preventHits,1);
    assert.equal(g.s.nextExtra,0);
    g.next();
    assert.equal(g.s.preventHits,0);
    assert.equal(g.s.rounds,1);
    assert.equal(g.s.lit.length,1);
    assert.deepEqual(g.s.turn.extra,[]);
    assert.ok(!g.s.choice);
});
test('an extra suit earned in an older save is honoured once, after all turn-start 66 dyes', () => {
    const g = game(['36'], { powers: ['66'], draw: ['b1', 'b1', 'b1', 'b1', '04'] });
    g.s.preventHits = 1;
    g.s.nextExtra = 1;
    g.api.endTurn();
    assert.equal(g.s.preventHits, 1);
    g.b.turn++;
    g.b.stamina = 3;
    g.api.startTurn();
    assert.equal(g.s.preventHits, 0);
    assert.equal(Object.keys(g.s.turn.dye).length, 2);
    assert.ok(g.s.choice.options.every((o) => o.id !== g.s.face));
    const option = g.s.choice.options[0].id;
    g.choose(option);
    assert.deepEqual(g.s.turn.extra, [option]);
    assert.equal(g.s.nextExtra,0);
});

test('turn-start draw never pulls a card past ten, and temporary copies expire in every pile', () => {
    const g = game(['45+', ...Array(8).fill('04')], { draw: Array(7).fill('b1') });
    const waiting = g.b.draw[2].id;
    g.play('45+');
    assert.equal(g.b.hand.length, 10);
    assert.equal(g.b.draw[0].id, waiting);
    assert.equal(g.b.stamina, 2);
    g.b.hand[0].temporary = g.b.draw[0].temporary = g.b.discard[0].temporary = true;
    g.api.endTurn();
    assert.equal(g.b.hand.length, 0);
    assert.equal(g.events.at(-1).vanished, 3);
    assert.ok([...g.b.draw, ...g.b.discard].every((c) => !c.temporary));
});

test('per-hit weak / vulnerable rounding, armor and first-hit modifier are reflected in displayed damage', () => {
    let reduced = false;
    const g = game(['16+'], {
        ports: {
            adjustDamage: (n) => (reduced ? n : n - 2),
            emit: (event) => {
                if (event.type === 'damage-enemy') reduced = true;
            },
        },
    });
    g.s.playerWeak = 1;
    g.b.vulnerable = 1;
    g.b.armor = 5;
    const p = g.preview('16+');
    assert.deepEqual([p.hits, p.damage, p.nextDamage, p.totalDamage], [3, 4, 6, 16]);
    g.play('16+');
    assert.equal(g.b.hp, 4989);
    assert.equal(g.b.armor, 0);
});

test('the legacy extra-club loop runs out of cards once 48 stops drawing on successive wheels', () => {
    for (let lit = 1; lit <= 4; lit++) {
        const g = game(['42', '42', '42', '41+'], { powers: ['48'], lit: SUITS.slice(0, lit) });
        g.s.turn.extra = ['♣'];
        while (g.b.hand.length && g.s.turn.played < 500) g.play(g.find('42') ? '42' : '41+');
        assert.equal(g.b.hand.length, 0);
        assert.ok(g.s.rounds >= 2);
        assert.ok(g.b.stamina > 0);
        assertMoney(g, 0);
        assert.ok(validateSuitState(g.s));
    }
});

test('a saved multi-selection can be restored between dyes; invalid slots and malformed states fail closed', () => {
    const g = game(['56', '04', '21', 'b1', 'b1']);
    assert.equal(g.api.play(g.find('56').id, 1).ok, false);
    assert.equal(g.b.stamina, 3);
    g.play('56');
    g.choose(g.find('04').id);
    const saved = JSON.parse(JSON.stringify(g.b));
    assert.ok(validateSuitState(saved.suit));
    const id = g.find('21').id;
    assert.ok(!saved.suit.choice.options.some((o) => o.id === g.find('04').id));
    g.choose(id);
    assert.equal(g.bind(saved).choose(id).ok, true);
    assert.equal(JSON.stringify(g.b), JSON.stringify(saved));
    for (const patch of [
        { face: '?' },
        { lit: ['♠', '♠'] },
        { lit: [] },
        { turn: null },
        { rounds: -1 },
        { powers: ['suit_05'] },
        { history: [null] },
        { stack: [{ step: 'unrecognized' }] },
        { choice: { title: 'x', options: [] } },
    ]) {
        assert.equal(validateSuitState({ ...g.s, ...patch }), false);
    }
});

test('automatic Joker ignores manual monster modifiers and its target choices report the selected hit', () => {
    for (const auto of [false, true]) {
        const g = game([auto ? '72' : '35'], {
            draw: auto ? ['35'] : [],
            stamina: 4,
            enemies: 2,
            ports: { adjustDamage: (n) => n - 2, adjustBlock: (n) => n - 1 },
        });
        g.b.companions[0].vulnerable = 1;
        g.b.companions[0].armor = 2;
        if (auto) g.s.turn.dye[g.b.draw[0].id] = '♦';
        g.play(auto ? '72' : '35');
        assert.match(g.s.choice.options[0].label, auto ? /10\/15伤害/ : /8\/12伤害/);
        assert.match(g.s.choice.options[1].label, auto ? /6格挡/ : /5格挡/);
        g.choose('attack');
        assert.match(g.s.choice.options[1].detail, auto ? /15 伤害 · 护甲 2/ : /12 伤害 · 护甲 2/);
        g.choose('enemy-1');
        assert.equal(g.b.companions[0].hp, 5000 - (auto ? 15 : 12) + 2);
    }
});

test('08 reads real lamps, 21 rewards a real repaint, and 06 applies vulnerability between hits', () => {
    for (const [lit, all, expected] of [
        [['♠', '♦'], false, 18],
        [['♠', '♦', '♣'], true, 22],
        [SUITS, true, 22],
    ]) {
        const g = game(['08+'], { lit, enemies: 2 });
        assert.equal(g.preview('08+').all, all);
        assert.equal(g.preview('08+').damage, expected);
        g.play('08+');
        assert.equal(g.b.hp, 5000 - expected);
        assert.equal(g.b.companions[0].hp, all ? 5000 - expected : 5000);
    }
    const g = game(['21+', '06'], { face: '♣', stamina: 4 });
    g.s.turn.dye[g.find('21+').id] = '♣';
    assert.equal(g.preview('21+').block, 12);
    g.play('21+');
    g.play('06');
    assert.equal(g.b.block, 12);
    assert.equal(g.b.hp, 4988);
    assert.equal(g.b.vulnerable, 1);
});

test('38+ draws before choice, and 54 grants only the standard draw on a completed wheel', () => {
    const g = game(['38+'], { face: '♣', lit: SUITS, draw: ['b1', 'b1', 'b1'] });
    g.play('38+');
    assert.equal(g.b.hand.length, 2);
    assert.ok(g.s.choice);
    assert.equal(g.s.rounds, 0);
    g.choose('♦');
    assert.equal(g.s.rounds, 1);
    assert.equal(g.b.hand.length, 3);
    const h = game(['b1', 'b1'], { face: '♣', lit: SUITS, draw: ['b2', 'b2', 'b1'] });
    h.s.turn.wheels = [kind('54+'), kind('54+')];
    h.s.turn.extra = ['♥'];
    h.s.turn.dye[h.b.hand[0].id] = '♣';
    h.s.turn.dye[h.b.hand[1].id] = '♥';
    h.play('b1');
    assert.equal(h.s.rounds, 1);
    assert.equal(h.b.hand.length, 2);
    h.play('b1');
    assert.ok(h.s.rounds >= 1);
});

test('44 retains concrete entities with ordinary dye/discount expiration, and 47 debt repays only base stamina', () => {
    const g = game(['44', 'b1', 'b1'], { face: '♣', draw: Array(8).fill('b1') });
    const keep = g.find('b1');
    g.s.turn.dye[keep.id] = '♣';
    g.s.turn.discounts[keep.id] = 1;
    g.play('44');
    g.choose(keep.id);
    g.next();
    assert.ok(g.b.hand.some((c) => c.id === keep.id));
    assert.equal(g.api.preview(keep).suit, null);
    assert.equal(g.api.preview(keep).cost, 1);
    assert.equal(g.b.hand.length, 6);
    const h = game(['47'], { face: '♣', lit: SUITS, powers: ['70'], draw: Array(12).fill('b1') });
    h.s.turn.dye[h.find('47').id] = '♣';
    h.play('47');
    assert.equal(h.b.stamina, 7);
    assert.equal(h.s.debt, 4);
    h.s.encoreEnergy = 1;
    h.s.encoreDraw = 1;
    h.next();
    assert.equal(h.s.debt, 1);
    assert.equal(h.b.stamina, 2);
    assert.equal(h.b.hand.length, 7);
    h.next();
    assert.equal(h.s.debt, 0);
    assert.equal(h.b.stamina, 2);
});

test('61 consumes real weak once across copies, while 20 no longer schedules chip income', () => {
    const g = game(['61+'], { face: '♥', powers: ['70+'] });
    g.s.turn.dye[g.find('61+').id] = '♥';
    g.b.weak = 3;
    g.play('61+');
    g.choose('yes');
    assert.equal(g.b.weak, 0);
    assert.equal(g.b.hp, 5000 - 8 - 15 - 8);
    const h = game(['20+', '29'], { stamina: 3 });
    h.play('20+');
    h.play('29');
    assert.equal(h.s.turn.reduction, 2);
    h.api.endTurn();
    h.s.turn.enemyAttacked = true;
    h.api.finishEnemyTurn();
    assertMoney(h, 0);
    h.s.turn.guardIncome = 4; // a promise saved before the redesign
    h.api.finishEnemyTurn();
    assertMoney(h, 4);
    h.api.finishEnemyTurn();
    assertMoney(h, 4);
    const j = game(['20+']);
    j.play('20+');
    j.api.endTurn();
    j.s.turn.enemyAttacked = true;
    j.s.turn.enemyLoss = 1;
    j.api.finishEnemyTurn();
    assertMoney(j, 0);
});

test('48 grants no chips and drawing on the first full wheel is independent of a wager', () => {
    for (const name of ['48', '48+']) {
        const power = suitCard(kind(name));
        const g = game(['46'], { lit: SUITS, powers: [name], pot: 3, draw: Array(6).fill('b2') });
        assert.ok(g.api.wager().ok);
        g.choose('colors:♠');
        forceRoll(g, '♦');
        g.play('46');
        assert.equal(g.s.lastWager.principal, 3);
        assert.equal(g.s.lastWager.outcome, 'loss');
        assert.equal(g.s.turn.loss, 3);
        assertMoney(g, 0);
        assert.equal(power.draw, 1);
        assert.equal(g.b.hand.length, 2);
    }
});

test('48 only discounts deployment on upgrade and pays each installed copy on the first full wheel', () => {
    for (const [name, cost] of [['48', 1], ['48+', 0]]) {
        const g = game([name, '46', '46'], { draw: Array(18).fill('b1'), lit: SUITS, pot: 7 });
        assert.equal(g.preview(name).cost, cost);
        g.play(name);
        assert.equal(g.b.stamina, 3 - cost);
        g.play('46');
        assert.equal(g.b.hand.length, 3);
        assertMoney(g, 7);
        g.s.lit = SUITS.slice();
        g.play('46');
        assert.equal(g.s.turn.rounds, 2);
        assert.equal(g.b.hand.length, 3);
        assertMoney(g, 7);
        g.s.lit = SUITS.slice();
        g.next();
        assert.equal(g.s.turn.rounds, 1);
        assert.equal(g.b.hand.length, 5 + 1 + 1);
        assertMoney(g, 7);
    }
    const copies = game(['46', '46'], { lit: SUITS, powers: ['48','48+'], draw: Array(8).fill('b1') });
    copies.play('46');
    assert.equal(copies.b.hand.length, 1 + 1 + 2);
    copies.s.lit = SUITS.slice();
    copies.play('46');
    assert.equal(copies.b.hand.length, 4);
    assertMoney(copies, 0);
});

test('48 never retroactively rewards a later wheel or a wager, and 52 still pays on every wheel', () => {
    const g = game(['46','48+','46'], { lit: SUITS, powers: ['52'], pot: 3, draw: Array(10).fill('b2') });
    g.play('46');
    assert.equal(g.b.hand.length, 3);
    g.play('48+');
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠');
    assert.equal(g.b.hand.length, 2);
    forceRoll(g, '♦');
    g.s.lit = SUITS.slice();
    g.play('46');
    assert.equal(g.s.turn.rounds, 2);
    assert.equal(g.b.hand.length, 2);
    assert.equal(g.b.stamina, 3 - 2 + 2 * 2);
    assertMoney(g, 0);
});

test('a natural first wheel consumes the 48 trigger even when the next wheel comes from a card', () => {
    const g = game([], { lit: SUITS, powers: ['48+'], draw: ['46', ...Array(12).fill('b2')] });
    g.next();
    assert.equal(g.b.hand.length, 7);
    g.s.lit = SUITS.slice();
    g.play('46');
    assert.equal(g.s.turn.rounds, 2);
    assert.equal(g.b.hand.length, 7);
    assertMoney(g, 0);
});

test('a full hand cannot defer the 48 bonus until another wheel', () => {
    const g = game(['46','46',...Array(8).fill('b2')], {
        lit: SUITS, powers: ['48+'], draw: ['19','19','19','19'],
    });
    g.play('46');
    assert.equal(g.b.hand.length, 10);
    assert.equal(g.b.draw.length, 3);
    g.play('b2');
    g.s.lit = SUITS.slice();
    g.play('46');
    assert.equal(g.b.hand.length, 9);
    assert.equal(g.b.draw.length, 2);
    assertMoney(g, 0);
});

test('49, 50 and 54 share no free draw loop: 54 can take the first skill draw and its own move is excluded', () => {
    const g = game(['54+', '40', '04', '21', '62'], {
        powers: ['49','50'], face: '♣', draw: Array(12).fill('b2'),
    });
    g.play('54+');
    assert.equal(g.s.turn.credit, 0);
    assert.deepEqual(g.s.lit, ['♣']);
    assert.equal(g.b.hand.length, 5);
    assert.equal(g.s.turn.playedOnSuitSkill, true);
    for (let i = 0; i < 4; i++) {
        const card = g.b.hand.find(c => suitCard(c.kind).suit === g.s.face);
        assert.ok(card);
        assert.equal(g.api.cost(card), i === 0 ? 1 : 0);
        assert.ok(g.api.play(card.id, 0).ok);
    }
    assert.equal(g.s.turn.onSuitPlays, 5);
    assert.equal(g.s.turn.rounds, 1);
    assert.equal(g.b.stamina, 3);
    assert.equal(g.s.turn.credit, 1);
    // One draw from 50, one from 40 and one from the completed wheel.
    assert.equal(g.b.hand.length, 3);
    assert.equal(g.events.filter(e => e.sourceCardKind === kind('50') && e.type === 'damage-enemy').length, 5);
});

test('46 resolves a funded ticket after 71 and still grants no forward-only credit', () => {
    const g = game(['46+', '54+'], {
        face: '♣',
        lit: SUITS,
        powers: ['30', '49'],
        draw: Array(5).fill('b1'),
    });
    g.play('54+');
    forceRoll(g, '♣');
    g.play('46+');
    assert.equal(g.s.rounds, 1);
    assert.equal(g.s.turn.credit, 0);
    assert.equal(g.b.block, suitCard(kind('46+')).block);
    const h = game(['59', '39', '10', '71+', '46+'], {
        pot: 0,
        stamina: 6,
        face: '♣',
        draw: Array(8).fill('b1'),
    });
    h.play('59');
    assert.ok(h.api.wager().ok);
    h.choose('colors:♠');
    h.play('39');
    h.play('10');
    h.play('71+');
    assert.equal(h.s.ticket.rescues, 1);
    assert.equal(h.preview('46+').cost, 0);
    assert.equal(h.preview('46+').draw, 0);
    forceRoll(h, '♠');
    const before = h.b.hand.length;
    h.play('46+');
    assert.equal(h.b.hand.length, before - 1);
    assert.equal(h.s.face, '♠');
    assert.equal(h.s.ticket, undefined);
    assertMoney(h, 4);
    assert.equal(h.s.lastWager.outcome, 'win');
    assert.equal(h.b.hp, 4985);
});

test('72 resolves 23, 53 and 67 automatically without cash-out choices, betting or paid play records', () => {
    const g = game(['72+'], { face: '♠', pot: 2, draw: ['01', '23', '53', '67'] });
    g.b.draw.forEach((card, i) => { g.s.turn.dye[card.id] = SUITS[i]; });
    g.play('72+');
    assert.equal(g.s.choice, undefined);
    assert.equal(g.events.some(e => e.type === 'card-choice-opened'), false);
    assertMoney(g, 6);
    assert.equal(g.b.block, 12);
    assert.equal(g.s.gamble, true);
    assert.equal(g.s.preparedWager.returnBonusPercent, undefined);
    assert.deepEqual(g.s.preparedWager.profitHits, [kind('53')]);
    assert.equal(g.s.turn.played, 1);
    assert.equal(g.s.history.length, 0);
    assert.ok(!g.b.discard.some(c => c.kind === kind('53')));
    assert.ok(g.s.powers.includes(kind('67')));
    assert.deepEqual(g.s.turn.colors, SUITS);
});

test('historical 01 grants chips without changing an open dual ticket and 11 only claims losses on manual play', () => {
    const g = game(['01', '46', '59', '18+'], { face: '♠', stamina: 7, draw: ['b1'] });
    g.s.turn.dye[g.find('01').id] = '♠';
    g.play('01');
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠');
    forceRoll(g, '♦');
    g.play('46');
    g.play('59');
    assert.ok(g.api.wager().ok);
    g.choose('colors:♠♦');
    g.play('18+');
    assert.equal(g.s.choice, undefined);
    assert.deepEqual(g.s.ticket.colors, ['♠', '♦']);
    assertMoney(g, 2, 1);
    const h = game(['11', '18+'], { face: '♠', stamina: 6, powers: ['70'], pot: 5 });
    h.s.turn.dye[h.find('11').id] = '♠';
    h.s.pendingLoss = 4;
    h.play('11');
    assert.equal(h.s.choice, undefined);
    assertMoney(h, 5);
    assert.equal(h.s.pendingLoss, 0);
    assert.equal(h.b.hp, 5000 - 14 - 12);
    h.s.pendingLoss = 6;
    h.play('18+');
    assert.equal(h.b.hp, 5000 - 14 - 12 - 12);
    assert.equal(h.s.pendingLoss, 6);
    assertMoney(h, 5);
});

test('automatic 11 from 72 neither uses nor clears the manual loss bonus', () => {
    const g = game(['72+', '11+'], { draw: ['11'], stamina: 5 });
    g.s.pendingLoss = 8;
    g.s.turn.dye[g.b.draw[0].id] = '♠';
    g.play('72+');
    assert.equal(g.b.hp, 5000 - 12);
    assert.equal(g.s.pendingLoss, 8);
    g.play('11+');
    assert.equal(g.b.hp, 5000 - 12 - 20);
    assert.equal(g.s.pendingLoss, 0);
});

test('72 plays a reserved 43 after 71 and records its automatic on-suit color', () => {
    const g = game(['71+', '72+'], { face: '♥', stamina: 4, draw: ['b3', '19', '43', '55'] });
    g.play('71+');
    g.play('72+');
    assert.equal(g.s.turn.locked, false);
    assert.equal(g.s.rounds, 0);
    assert.equal(g.s.lit.length, 3);
    assert.ok(g.b.discard.some(c => c.kind === kind('43')));
    assert.ok(g.s.turn.colors.includes('♣'));
    assert.ok(g.events.some(e => e.type === 'card-play-start' && e.kind === kind('43')));
});
