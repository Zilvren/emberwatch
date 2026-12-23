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
            s.choice?.options.some((o) => o.id === id) ||
                (s.choice?.amount &&
                    /^amount:\d+$/.test(id) &&
                    Number(id.slice(7)) <= s.choice.amount.max),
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

test('catalog keeps 72 reward slots, 33 approved suitless rewards and exactly 12 physical starter cards', () => {
    assert.equal(SUIT_CARDS.length, 152);
    assert.equal(new Set(SUIT_CARDS.map((card) => card.id)).size, 152);
    assert.equal(SUIT_POOL.length, 72);
    const starter = Object.entries(SUIT_STARTER).flatMap(([id, count]) =>
        Array(count).fill(suitCard(id))
    );
    assert.equal(starter.length, 12);
    assert.deepEqual(
        ['B1', 'B2', 'B3', 'B4'].map((code) => starter.filter((c) => c.code === code).length),
        [5, 5, 1, 1]
    );
    assert.equal(starter.filter((c) => c.suit === null).length, 10);
    const neutralCodes = '01 02 03 06 07 10 11 14 15 19 20 23 24 27 29 32 33 34 35 39 41 44 46 47 53 55 59 60 61 63 65 67 69'.split(' ');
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
        assert.equal(p.dyed, false);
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
        assert.equal(p.dyed, true);
        assert.equal(p.cost, 0);
        h.play(name);
    }
    assert.equal(h.s.dyed, 2);
    assert.equal(h.b.block, 11);
    assert.equal(h.b.hp, 4988);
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
    g.s.turn.activeRound = true;
    g.s.turn.credit = 3;
    for (const name of ['59+', '41+', '19']) {
        const p = g.preview(name);
        assert.equal(p.suit, null);
        assert.equal(p.onSuit, false);
        assert.equal(p.copies, 0);
        assert.equal(p.cost, 1);
    }
    g.play('59+');
    g.choose('amount:0');
    g.play('41+');
    g.play('19');
    assertMoney(g, 2);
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
        assert.equal(suitCard(g.b.hand[0].kind).suit, match ? g.s.face : null);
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
    assert.equal(g.s.turn.activeRound, false);
    assert.equal(g.s.turn.credit, 0);
    assert.equal(g.b.block, 0);
    assert.equal(g.b.hp, 4995);
    assert.equal(g.b.stamina, 5);
    assert.equal(g.b.hand.length, 7);
    assert.deepEqual(gains, []);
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

test('dye order matters: 56→04→12 deals 20/8 and the reverse finish deals 15/5', () => {
    for (const [first, second, primary, other] of [
        ['04', '12', 20, 8],
        ['12', '04', 15, 5],
    ]) {
        const g = game(['56', '04', '12', 'b2', 'b1'], { face: '♥', enemies: 2 });
        g.play('56');
        assert.equal(g.preview('04').damage, 12);
        assert.equal(g.preview('12').damage, 5);
        g.play(first);
        assert.equal(g.preview(second).damage, second === '04' ? 10 : 8);
        g.play(second);
        assert.equal(g.b.weak, 1);
        assert.equal(g.b.hp, 5000 - primary);
        assert.equal(g.b.companions[0].hp, 5000 - other);
        assert.equal(g.s.dyed, 2);
        assert.equal(g.s.turn.dyed, 2);
        g.next();
        assert.equal(g.s.dyed, 2);
        assert.equal(g.s.turn.dyed, 0);
        assert.deepEqual(g.s.turn.dye, {});
    }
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
    assert.equal(g.s.choice.amount.max, 2);
    g.choose('amount:2');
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
    assert.equal(
        g.events.filter((e) => e.type === 'draw-cards').reduce((n, e) => n + e.drawn, 0),
        4
    );
});

test('39 and 10 without an open ticket give their independent effects; a saved rescue refunds only本金', () => {
    const blank = game(['39+', '10+'], { draw: ['b1', 'b2'] });
    blank.play('39+');
    blank.play('10+');
    assertMoney(blank, 0);
    assert.equal(blank.b.block, 0);
    const g = game(['59+', '39+', '10+', '46+'], {
        stamina: 4,
        enemies: 2,
        draw: ['b1', 'b1', 'b1', 'b2', 'b1'],
    });
    g.play('59+');
    g.choose('amount:2');
    g.choose('colors:♠♦');
    g.play('39+');
    g.play('10+');
    forceRoll(g, '♣');
    forceRoll(g, '♠', 'rescue');
    g.play('46+');
    assert.ok(g.s.choice);
    const state = JSON.parse(JSON.stringify(g.b)),
        copy = g.bind(state);
    g.choose('rescue');
    assert.equal(copy.choose('rescue').ok, true);
    assert.deepEqual(JSON.parse(JSON.stringify(g.b)), JSON.parse(JSON.stringify(state)));
    assertMoney(g, 2);
    assert.equal(g.s.lastWager.outcome, 'refund');
    assert.equal(g.s.face, '♣');
    assert.equal(g.b.hp, 4990);
    assert.equal(g.b.companions[0].hp, 5000);
    assert.equal(copy.choose('rescue').ok, false);
});

test('same-ticket color narrowing reprices all 59 contributions and actual losses/兑现 are consumed once', () => {
    const g = game(['59', '60+', '46', '11'], {
        stamina: 8,
        pot: undefined,
        powers: ['27+', '33+'],
        draw: ['b1', 'b1'],
    });
    g.s.pot = 10;
    g.play('59');
    assert.equal(g.api.choose('amount:5').ok, true);
    g.choose('colors:♠♦');
    g.play('60+');
    assert.match(g.s.choice.title, /收窄/);
    g.choose('colors:♠');
    assertMoney(g, 2, 9);
    assert.deepEqual(g.s.ticket.colors, ['♠']);
    forceRoll(g, '♥');
    g.play('46');
    assertMoney(g, 2);
    assert.equal(g.s.lastWager.net, -9);
    assert.equal(g.s.turn.loss, 9);
    assert.equal(g.b.block, 23);
    assert.equal(g.preview('11').counterDamage, 25);
    g.play('11');
    g.choose('clear');
    assertMoney(g, 0);
    assert.equal(g.s.turn.loss, 0);
    assert.equal(g.b.hp, 4975);
    assert.equal(g.b.block, 27);
});

test('70 repeats real income and paid stakes without storing extra本金; the mode pivot confirms once', () => {
    const g = game(['59+'], { face: '♥', powers: ['70+'] });
    g.s.turn.dye[g.find('59+').id] = '♥';
    g.play('59+');
    g.choose('amount:2');
    g.choose('colors:♠♦');
    assertMoney(g, 0, 4);
    assert.equal(g.s.ticket.entries.length, 2);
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
    h.choose('cancel');
    assert.equal(h.b.stamina, balance);
    assert.ok(h.find('67+'));
    h.play('67+');
    h.choose('enter');
    assert.equal(h.s.gamble, true);
    assert.equal(h.s.powers.filter((k) => suitCard(k).code === '67').length, 2);
    assert.deepEqual(h.s.lit, []);
    assert.equal(h.preview('37').onSuit, false);
    h.play('37');
    assert.deepEqual(h.s.lit, []);
    h.next();
    assert.equal(h.s.pot, 8);
    assert.deepEqual(h.s.lit, []);
    assert.ok(validateSuitState(h.s));
});

test('18 replays chosen amounts against the live pot rather than duplicating historical resources', () => {
    const g = game(['03', '18+'], { stamina: 5, pot: 6, powers: ['33+'] });
    g.s.turn.dye[g.find('03').id] = '♠';
    g.play('03');
    g.choose('amount:5');
    assertMoney(g, 1);
    assert.equal(g.b.hp, 4984);
    assert.equal(g.b.block, 10);
    g.play('18+');
    assertMoney(g, 0);
    assert.equal(g.b.hp, 4976);
    assert.equal(g.b.block, 12);
    assert.equal(g.s.history.length, 1);
});

test('43 settles its steps individually; 54 starts after the triggering play and 49 consumes only required credit', () => {
    const gains = [];
    const g = game(['54+', '43', 'b1'], {
        face: '♣',
        lit: ['♠', '♦', '♣'],
        powers: ['30', '48', '49', '52'],
        draw: Array(6).fill('b2'),
        ports: { onStaminaGained: (n) => gains.push(n) },
    });
    g.play('54+');
    g.play('43');
    assert.equal(g.s.rounds, 1);
    assert.equal(g.s.lit.length, 1);
    assert.equal(g.s.turn.activeRound, true);
    assert.equal(g.s.turn.credit, 2);
    assert.equal(g.b.stamina, 3);
    assert.deepEqual(gains, [1, 1]);
    assert.equal(g.b.block, 6);
    assert.equal(g.b.hand.length, 4);
    g.s.turn.extra = ['♥'];
    g.s.turn.dye[g.find('b1').id] = '♥';
    assert.equal(g.preview('b1').cost, 0);
    g.play('b1');
    assert.equal(g.s.lit.length, 2);
    assert.equal(g.s.turn.credit, 2);
    assert.equal(g.b.block, 9);
    assert.equal(g.b.stamina, 3);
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

test('71 locks advancement and discounts only existing entities, even after a same-turn shuffle', () => {
    const g = game(['71+', 'b1', '43', '38', '09'], {
        face: '♥',
        lit: SUITS,
        powers: ['30', '49'],
    });
    g.s.turn.activeRound = true;
    g.s.turn.wheels = [kind('54'), kind('54')];
    g.play('71+');
    assert.match(g.api.blocked(g.find('43')), /固定/);
    assert.equal(g.preview('09').hits, 1);
    assert.equal(g.preview('b1').cost, 0);
    const id = g.find('b1').id;
    g.play('b1');
    g.play('38');
    assert.equal(g.find('b1').id, id);
    assert.equal(g.preview('b1').dyed, true);
    assert.equal(g.preview('b1').cost, 0);
    assert.equal(g.s.rounds, 0);
    assert.equal(g.s.turn.credit, 0);
    assert.equal(g.b.block, 0);
    assert.equal(g.b.stamina, 2);
    const newcomer = g.card('b1');
    g.b.hand.push(newcomer);
    assert.equal(g.api.preview(newcomer).cost, 1);
    assert.equal(g.api.preview(newcomer).dyed, false);
    g.next();
    assert.equal(g.s.turn.locked, false);
    assert.deepEqual(g.s.turn.discounts, {});
    assert.equal(g.s.rounds, 1);
});

test('40 excludes the newly drawn cards from its old-hand selection, and 58 can restore an original suit', () => {
    const g = game(['40', '58', 'b1', '21'], { face: '♣', draw: ['b2', 'b1'] });
    g.play('40');
    assert.equal(g.s.choice.options.length, 3);
    assert.ok(!g.s.choice.options.some((o) => o.id === g.find('b2').id));
    g.choose(g.find('21').id);
    assert.equal(g.preview('21').block, 11);
    assert.equal(g.preview('b2').suit, '♣');
    g.play('58');
    g.choose('♦');
    g.choose(g.find('21').id);
    assert.equal(g.preview('21').dyed, false);
    assert.equal(g.preview('21').block, 5);
    assert.equal(g.s.dyed, 0);
});

test('68 grants an effective match without repainting a card; 26 locks next-turn defense before the die moves', () => {
    const g = game(['26', '04', 'b3', 'b4'], { powers: ['68'] });
    assert.equal(g.preview('26').onSuit, true);
    assert.equal(g.preview('26').dyed, false);
    assert.equal(g.preview('26').nextBlock, 4);
    g.play('26');
    assert.equal(g.preview('b4').onSuit, false);
    g.play('b4');
    g.choose('♥');
    assert.equal(g.b.block, 10);
    g.next();
    assert.equal(g.b.block, 4);
    assert.equal(g.s.nextBlock, 0);
});

test('70 and 64 extra resolutions stack without counting the same dyed 16 more than once', () => {
    const g = game(['16'], { face: '♥', powers: ['70', '31', '50'] });
    g.s.turn.attackCopies = 1;
    g.s.turn.dye[g.find('16').id] = '♥';
    g.s.dyed = 2;
    assert.equal(g.preview('16').copies, 2);
    assert.equal(g.preview('16').totalDamage, 16);
    g.play('16');
    assert.equal(g.b.hp, 5000 - 48 - 3);
    assert.equal(g.b.block, 3);
    assert.equal(g.b.stamina, 1);
    assert.equal(g.s.history.length, 1);
    assert.equal(g.s.dyed, 3);
    assert.equal(g.s.turn.played, 1);
    assert.equal(g.events.filter((e) => e.type === 'damage-enemy' && e.copied).length, 8);
    assert.equal(g.b.discard.length, 1);
});

test('18 keeps historical hand and hit counts, respects current armor, then redirects to a living target', () => {
    const g = game(['04', '16', '18'], { stamina: 6, enemies: 2 });
    g.s.dyed = 2;
    g.play('04', 1);
    g.play('16', 1);
    assert.equal(g.b.companions[0].hp, 4974);
    g.s.dyed = 10;
    g.b.hp = 4;
    g.b.armor = 6;
    g.play('18', 0);
    assert.equal(g.b.hp, 0);
    assert.equal(g.b.armor, 0);
    assert.equal(g.b.companions[0].hp, 4958);
    assert.equal(g.s.history.length, 2);
    assert.equal(g.s.turn.played, 3);
    assert.equal(g.events.filter((e) => e.type === 'enemy-defeated').length, 1);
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
    assert.equal(g.s.dyed, 0);
    assert.equal(g.s.history.length, 0);
    assert.deepEqual(g.s.turn.colors, SUITS);
    assert.equal(g.s.rounds, 0);
    assert.equal(g.s.choice, undefined);
    assert.equal(starts.filter((e) => e.kind === 'suit_72').length, 2);
    assert.ok(starts.slice(1).every((e) => e.cost === 0));
    assert.ok(g.events.some((e) => e.type === 'damage-enemy' && e.sourceCardKind === 'suit_13'));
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

test('36 arms prevention and the next extra suit, after all turn-start 66 dyes have completed', () => {
    const g = game(['36'], { powers: ['66'], draw: ['b1', 'b1', 'b1', 'b1', '04'] });
    g.s.turn.colors = ['♠', '♦', '♣'];
    g.s.turn.lastColor = '♣';
    g.play('36');
    assert.equal(g.s.preventHits, 1);
    assert.equal(g.s.nextExtra, 1);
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
    assert.deepEqual([p.hits, p.damage, p.nextDamage, p.totalDamage], [2, 4, 6, 10]);
    g.play('16+');
    assert.equal(g.b.hp, 4995);
    assert.equal(g.b.armor, 0);
});

test('36 extra clubs + three 42 + 41+ + 48 sustain 500 manual plays for every starting light count', () => {
    for (let lit = 1; lit <= 4; lit++) {
        const g = game(['42', '42', '42', '41+'], { powers: ['48'], lit: SUITS.slice(0, lit) });
        g.s.turn.extra = ['♣'];
        for (let i = 0; i < 500; i++) g.play(g.find('42') ? '42' : '41+');
        assert.equal(g.s.turn.played, 500);
        assert.ok(g.s.rounds >= 99);
        assert.ok(g.b.stamina >= 3);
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
    const g = game(['21+', '06'], { stamina: 4 });
    g.s.turn.dye[g.find('21+').id] = '♣';
    assert.equal(g.preview('21+').block, 15);
    g.play('21+');
    g.play('06');
    assert.equal(g.b.block, 15);
    assert.equal(g.b.hp, 4988);
    assert.equal(g.b.vulnerable, 1);
});

test('38+ draws two cards before choice; 54 extra draw comes only from its own completed wheel', () => {
    const g = game(['38+'], { face: '♣', lit: SUITS, draw: ['b1', 'b1', 'b1'] });
    g.play('38+');
    assert.equal(g.b.hand.length, 2);
    assert.ok(g.s.choice);
    assert.equal(g.s.rounds, 0);
    g.choose('♦');
    assert.equal(g.s.rounds, 1);
    assert.equal(g.b.hand.length, 3);
    const h = game(['b1', 'b1'], { face: '♣', lit: SUITS, draw: ['b2', 'b2', 'b1'] });
    h.s.turn.activeRound = true;
    h.s.turn.wheels = [kind('54+'), kind('54+')];
    h.s.turn.extra = ['♥'];
    h.s.turn.dye[h.b.hand[0].id] = '♣';
    h.s.turn.dye[h.b.hand[1].id] = '♥';
    h.play('b1');
    assert.equal(h.s.rounds, 1);
    assert.equal(h.b.hand.length, 3);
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
    assert.equal(g.api.preview(keep).dyed, false);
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

test('61 consumes real weak once across copies, while 20 gets income only for fully protected enemy action', () => {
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

test('46 can ignite a full wheel but cannot grant the forward-only credit; 71 postpones a funded ticket', () => {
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
    assert.equal(g.s.turn.activeRound, true);
    assert.equal(g.s.turn.credit, 0);
    assert.equal(g.b.block, 0);
    const h = game(['59', '39', '10', '71+', '46+'], {
        pot: 0,
        stamina: 6,
        face: '♣',
        draw: Array(8).fill('b1'),
    });
    h.play('59');
    h.choose('amount:1');
    h.choose('colors:♠');
    h.play('39');
    h.play('10');
    h.play('71+');
    const roll = h.s.rng.roll;
    h.play('46+');
    assert.equal(h.s.rng.roll, roll);
    assertMoney(h, 0, 1);
    assert.equal(h.s.ticket.rescues, 1);
    forceRoll(h, '♠');
    h.next();
    assertMoney(h, 4);
    assert.equal(h.s.lastWager.outcome, 'win');
    assert.equal(h.b.hp, 4985);
});

test('72 may refuse an unfitting all-in or entry and never invent an active play record', () => {
    const g = game(['72+'], { face: '♠', draw: ['01', '23', '53', '67'] });
    g.b.draw.forEach((card, i) => { g.s.turn.dye[card.id] = SUITS[i]; });
    g.play('72+');
    g.choose('amount:0');
    g.choose('amount:0');
    g.choose('cancel');
    g.choose('cancel');
    assertMoney(g, 2);
    assert.equal(g.s.gamble, false);
    assert.equal(g.s.turn.played, 1);
    assert.equal(g.s.history.length, 0);
    assert.ok(g.b.discard.some((c) => c.kind === kind('53')));
    assert.ok(g.b.discard.some((c) => c.kind === kind('67')));
    assert.deepEqual(g.s.turn.colors, ['♠', '♦']);
});

test('historical 01 cannot silently narrow a different dual ticket, and copied 11 never reuses paid chips or losses', () => {
    const g = game(['01', '46', '59', '18+'], { face: '♠', stamina: 7, draw: ['b1'] });
    g.s.turn.dye[g.find('01').id] = '♠';
    g.play('01');
    g.choose('amount:2');
    g.choose('colors:♠');
    forceRoll(g, '♦');
    g.play('46');
    g.play('59');
    g.choose('amount:1');
    g.choose('colors:♠♦');
    g.play('18+');
    assertMoney(g, 2, 1);
    assert.deepEqual(g.s.ticket.colors, ['♠', '♦']);
    const h = game(['11', '18+'], { face: '♠', stamina: 6, powers: ['70'], pot: 5 });
    h.s.turn.dye[h.find('11').id] = '♠';
    h.s.turn.loss = 4;
    h.play('11');
    h.choose('clear');
    assertMoney(h, 0);
    assert.equal(h.s.turn.loss, 0);
    assert.equal(h.b.hp, 4962);
    h.play('18+');
    assert.equal(h.b.hp, 4950);
    assertMoney(h, 0);
});

test('72 skips the reserved 43 when 71 has fixed the die rather than recording an illegal automatic play', () => {
    const g=game(['71+','72+'],{face:'♥',stamina:4,draw:['b3','19','43','55']});
    g.play('71+');g.play('72+');
    assert.equal(g.s.turn.locked,true);assert.equal(g.s.rounds,0);
    assert.ok(g.b.discard.some(c=>c.kind===kind('43')));
    assert.ok(!g.s.turn.colors.includes('♣'));
    assert.ok(!g.events.some(e=>e.type==='card-play-start'&&e.kind===kind('43')));
});
