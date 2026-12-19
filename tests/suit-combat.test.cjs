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
    Object.assign(s, { face, lit: [...lit], powers: powers.map(kind) });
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
        b.turn++;
        b.stamina = b.maxStamina;
        b.block = 0;
        api.startTurn();
    };
    return { b, s, api, events, random, card, find, preview, play, choose, next, bind };
}

test('catalog keeps 72 reward slots, 6/8/4 per suit, and exactly 12 physical starter cards', () => {
    assert.equal(SUIT_CARDS.length, 164);
    assert.equal(new Set(SUIT_CARDS.map((card) => card.id)).size, 164);
    assert.equal(SUIT_POOL.length, 72);
    const starter = Object.entries(SUIT_STARTER).flatMap(([id, count]) =>
        Array(count).fill(suitCard(id))
    );
    assert.equal(starter.length, 12);
    assert.deepEqual(
        ['B1', 'B2', 'B3', 'B4'].map((code) => starter.filter((c) => c.code === code).length),
        [5, 5, 1, 1]
    );
    for (const color of SUITS) {
        assert.equal(starter.filter((c) => c.suit === color).length, 3);
        const rows = SUIT_POOL.map(suitCard).filter((c) => c.suit === color);
        assert.deepEqual(
            ['common', 'rare', 'scarce'].map(
                (rank) => rows.filter((c) => c.rarity === rank).length
            ),
            [6, 8, 4]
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

test('every base and upgraded kind supports a pure preview, payment and a complete serializable resolution', () => {
    for (const card of SUIT_CARDS) {
        const name = card.id.slice('suit_'.length);
        const g = game([name, 'b1_h', 'b1_c', 'b2_s', 'b3'], {
            draw: ['04', '19', '41', '56', 'b1_d', 'b1_s', 'b1_c'],
            face: suitCard(card.id).suit,
            enemies: 2,
            stamina: 5,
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
    for (const cards of [deck, Array(12).fill('b1_s')]) {
        const g = game([], { draw: cards, lit: [] });
        g.api.startTurn(1, true);
        assert.equal(g.b.hand.length, 7);
        if (cards === deck) assert.equal(suitCard(g.b.hand[0].kind).suit, g.s.face);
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

test('natural roll keeps light four, settles on turn five, and never starts active-only engines', () => {
    const gains = [];
    const g = game([], {
        draw: Array(18).fill('b1_h'),
        lit: [],
        powers: ['13', '30', '48', '49', '52'],
        ports: { onStaminaGained: (n) => gains.push(n) },
    });
    g.api.startTurn();
    for (let turn = 2; turn <= 4; turn++) g.next();
    assert.equal(g.s.lit.length, 4);
    assert.equal(g.s.rounds, 0);
    g.next();
    assert.deepEqual(g.s.lit, [g.s.face]);
    assert.equal(g.s.rounds, 1);
    assert.equal(g.s.turn.rounds, 1);
    assert.equal(g.s.turn.activeRound, false);
    assert.equal(g.s.turn.credit, 0);
    assert.equal(g.b.block, 0);
    assert.equal(g.b.hp, 4995);
    assert.equal(g.b.stamina, 5);
    assert.equal(g.b.hand.length, 7);
    assert.deepEqual(gains, []);
    for (let turn = 6; turn <= 9; turn++) g.next();
    assert.equal(g.s.rounds, 2);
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
        const g = game(['56', '04', '12', 'b2_d', 'b1_c'], { face: '♥', enemies: 2 });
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

test('pair name ignores print suit, dye and upgrade; 2/3/4 copies count as 1/1/2 pairs', () => {
    const g = game(['15', 'b1_h', 'b1_s+', 'b1_c', 'b1_d']);
    g.s.turn.dye[g.find('b1_c').id] = '♥';
    assert.equal(g.preview('15').pairs, 2);
    g.b.hand.pop();
    assert.equal(g.preview('15').pairs, 1);
    g.b.hand.pop();
    assert.equal(g.preview('15').pairs, 1);
    g.b.hand.pop();
    assert.equal(g.preview('15').pairs, 0);
});

test('描摹→满堂彩 preserves two pairs for 6 block/22 area damage, upgraded 8/28', () => {
    for (const plus of ['', '+']) {
        const g = game(['20' + plus, '15' + plus, 'b1_s+', 'b2_d', 'b2_h'], { enemies: 2 });
        g.play('20' + plus);
        const strike = g.find('b1_s+');
        g.choose(strike.id);
        assert.equal(g.b.hand.filter((c) => c.temporary && c.kind === strike.kind).length, 1);
        assert.equal(g.preview('15' + plus).pairs, 2);
        g.play('15' + plus);
        assert.equal(g.b.block, plus ? 8 : 6);
        assert.equal(g.b.hp, 5000 - (plus ? 28 : 22));
        assert.equal(g.b.companions[0].hp, g.b.hp);
        assert.equal(g.b.stamina, 0);
        assert.ok(!g.b.discard.some((c) => c.kind.startsWith('suit_15')));
        g.api.endTurn();
        assert.ok(!g.b.discard.some((c) => c.temporary));
    }
});

test('同谋 checks the remaining hand before effects, and 对上暗号 refunds only actual matches drawn', () => {
    const g = game(['b1_s', 'b1_h'], { powers: ['14', '27'] });
    g.play('b1_s');
    g.play('b1_h');
    assert.equal(g.b.hp, 5000 - 2 * 6 - 2);
    assert.equal(g.b.block, 1);
    assert.equal(g.s.paired, 1);
    const a = game(['46', 'b2_d', 'b2_h+'], { draw: ['b2_s+', '04', 'b2_c'] });
    a.s.turn.dye[a.find('b2_d').id] = '♣';
    a.play('46');
    assert.ok(a.s.choice.options.some((o) => o.label.includes('♦→♣')));
    assert.ok(a.s.choice.options.some((o) => o.label.includes('♥') && o.label.endsWith('+')));
    a.choose(a.find('b2_d').id);
    assert.equal(a.b.stamina, 3);
    assert.equal(a.b.hand.length, 5);
    const alone = game(['46'], { draw: ['b2_d', 'b2_h', 'b2_h'] });
    alone.play('46');
    assert.equal(alone.b.hand.length, 3);
    assert.equal(alone.b.stamina, 1);
});

test('43 settles its steps individually; 54 starts after the triggering play and 49 consumes only required credit', () => {
    const gains = [];
    const g = game(['54+', '43', 'b1_h'], {
        face: '♣',
        lit: ['♠', '♦', '♣'],
        powers: ['30', '48', '49', '52'],
        draw: Array(6).fill('b2_s'),
        ports: { onStaminaGained: (n) => gains.push(n) },
    });
    g.play('54+');
    g.play('43');
    assert.equal(g.s.rounds, 1);
    assert.equal(g.s.lit.length, 1);
    assert.equal(g.s.turn.activeRound, true);
    assert.equal(g.s.turn.credit, 2);
    assert.equal(g.b.stamina, 4);
    assert.deepEqual(gains, [1, 1]);
    assert.equal(g.b.block, 6);
    assert.equal(g.b.hand.length, 4);
    g.s.turn.extra = ['♥'];
    assert.equal(g.preview('b1_h').cost, 0);
    g.play('b1_h');
    assert.equal(g.s.lit.length, 2);
    assert.equal(g.s.turn.credit, 2);
    assert.equal(g.b.block, 9);
    assert.equal(g.b.stamina, 4);
    assert.equal(g.b.hand.length, 4);
});

test('51 extinguishes lights without a forward event; a rewind preserves all the lights and credit', () => {
    const g = game(['28', '51'], {
        face: '♦',
        lit: SUITS,
        powers: ['30', '49', '52'],
        draw: Array(5).fill('b1_h'),
    });
    g.play('28');
    g.choose('♥');
    assert.equal(g.s.face, '♥');
    assert.equal(g.b.block, 8);
    assert.equal(g.s.turn.turned, true);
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
    const g = game(['71+', 'b1_s', '43', '38', '09'], {
        face: '♥',
        lit: SUITS,
        powers: ['30', '49'],
    });
    g.s.turn.activeRound = true;
    g.s.turn.wheels = 2;
    g.play('71+');
    assert.match(g.api.blocked(g.find('43')), /固定/);
    assert.equal(g.preview('09').hits, 1);
    assert.equal(g.preview('b1_s').cost, 0);
    const id = g.find('b1_s').id;
    g.play('b1_s');
    g.play('38');
    assert.equal(g.find('b1_s').id, id);
    assert.equal(g.preview('b1_s').dyed, true);
    assert.equal(g.preview('b1_s').cost, 0);
    assert.equal(g.s.rounds, 0);
    assert.equal(g.s.turn.credit, 0);
    assert.equal(g.b.block, 0);
    assert.equal(g.b.stamina, 2);
    g.b.hand.push(g.card('b1_d'));
    assert.equal(g.preview('b1_d').cost, 1);
    assert.equal(g.preview('b1_d').dyed, false);
    g.next();
    assert.equal(g.s.turn.locked, false);
    assert.deepEqual(g.s.turn.discounts, {});
    assert.equal(g.s.rounds, 1);
});

test('40 excludes the newly drawn cards from its old-hand selection, and 58 can restore an original suit', () => {
    const g = game(['40', '58', 'b1_h', '21'], { face: '♣', draw: ['b2_s', 'b1_d'] });
    g.play('40');
    assert.equal(g.s.choice.options.length, 3);
    assert.ok(!g.s.choice.options.some((o) => o.id === g.find('b2_s').id));
    g.choose(g.find('21').id);
    assert.equal(g.preview('21').block, 9);
    assert.equal(g.preview('b2_s').suit, '♣');
    g.play('58');
    g.choose('♦');
    g.choose(g.find('21').id);
    assert.equal(g.preview('21').dyed, false);
    assert.equal(g.preview('21').block, 5);
    assert.equal(g.s.dyed, 0);
});

test('68 grants an effective match without repainting a card; 26 locks next-turn defense before the die moves', () => {
    const g = game(['26', 'b1_s', 'b2_s', 'b4'], { powers: ['68'] });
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
    const g = game(['35', 'b1_d', 'b2_d', 'b1_c', 'b2_c'], {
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
        discard: ['b1_s', 'b2_d', 'b1_c', 'b2_h'],
    });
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

test('36 arms prevention and the next extra suit, after all turn-start 66 dyes have completed', () => {
    const g = game(['36'], { powers: ['66'], draw: ['b1_s', 'b1_d', 'b1_c', 'b1_h', '04'] });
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
    const g = game(['45+', ...Array(8).fill('b1_s')], { draw: Array(7).fill('b1_d') });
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
    const g = game(['56', '04', '21', 'b1_s', 'b1_d']);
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
        g.play(auto ? '72' : '35');
        assert.match(g.s.choice.options[0].label, auto ? /10\/15伤害/ : /8\/12伤害/);
        assert.match(g.s.choice.options[1].label, auto ? /6格挡/ : /5格挡/);
        g.choose('attack');
        assert.match(g.s.choice.options[1].detail, auto ? /15 伤害 · 护甲 2/ : /12 伤害 · 护甲 2/);
        g.choose('enemy-1');
        assert.equal(g.b.companions[0].hp, 5000 - (auto ? 15 : 12) + 2);
    }
});
