const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createLoader } = require('../tools/load-ts.cjs');
const file = path.resolve(__dirname, '../assets/config/gameplay/four-suit-cards.json');
const original = require('../assets/resources/data/cards.json');
const ok = (r) => assert.equal(r.ok, true, r.message);

function setup(change = () => {}) {
    const source = structuredClone(original),
        prints = structuredClone(require(file));
    change(source, prints);
    const load = createLoader(new Map([[file, prints]]));
    const use = (name) => load(path.resolve(__dirname, '../assets/game', name + '.ts'));
    const { createGameContent, installGameContent } = use('core/content/ContentRegistry');
    installGameContent(source, require('../assets/resources/data/enemies.json'));
    const content = createGameContent();
    const { SurvivalGame } = use('core/SurvivalGame');
    const { RunSaveCodec } = use('infrastructure/RunSaveCodec');
    const { cardViewModel } = use('presentation/cards/CardViewModel');
    const codec = new RunSaveCodec(content);
    const start = (profession) => {
        const g = new SurvivalGame(17);
        ok(g.start('standard', undefined, profession));
        return g;
    };
    const resume = (g) => {
        const state = g.exportState();
        const encoded = codec.encode(state, '2026-12-26');
        const copy = SurvivalGame.fromState(codec.decode(encoded));
        assert.deepEqual(copy.exportState(), state);
        return copy;
    };
    const view = (g, id, suit) =>
        cardViewModel(g.content.cards[id], g.content.cards, '体力', {
            profession: g.profession,
            suit,
        });
    return { prints, source, content, start, view, codec, resume, SurvivalGame };
}
function makeCard(source, profession, effect) {
    const card = structuredClone(source.cards.find((c) => c.id === 'lab_blood_erosion'));
    const id = 'custom_' + profession;
    Object.assign(card, { id, profession, cost: 1, name: '测试' + profession, effect });
    source.cards.push(card);
    source.labyrinth.warriorExtras[id] = 2;
    source.labyrinth.discoveryPool.push(id);
    return id;
}

test('an individual description size is cosmetic, print-specific and independent of other cards', () => {
    const original = setup();
    const edited = setup((catalog, prints) => {
        const row = id => catalog.cards.find(card => card.id === id);
        row('double_slash').ruleFontSize = 10.5;
        row('supply_cliff_rope').ruleFontSize = 11;
        Object.assign(prints.find(card => card.code === '54'), { ruleFontSize: 10.5, upRuleFontSize: 11.5 });
        prints.find(card => card.code === '59').ruleFontSize = 12;
    });
    for (const profession of ['magician', 'warrior']) {
        const game = original.start(profession);
        const encoded = original.codec.encode(game.exportState(), '2026-12-29');
        assert.equal(edited.codec.decode(encoded).profession, profession);
        const current = edited.start(profession);
        assert.equal(edited.view(current, 'double_slash').ruleFontSize, 10.5);
        assert.equal(edited.view(current, 'supply_cliff_rope').ruleFontSize, 11);
        if (profession === 'magician') {
            for (const [id, size] of [['54', 10.5], ['54_plus', 11.5], ['59', 12], ['59_plus', 12]])
                assert.equal(edited.view(current, 'suit_' + id).ruleFontSize, size);
            assert.equal(edited.view(current, 'suit_11').ruleFontSize, original.view(game, 'suit_11').ruleFontSize);
        }
    }
});
function pick(g, kind) {
    const b = g.battle;
    if (!b.hand.some((c) => c.kind === kind)) {
        const i = b.draw.findIndex((c) => c.kind === kind);
        assert.ok(i >= 0, kind);
        [b.draw[i], b.hand[0]] = [b.hand[0], b.draw[i]];
    }
    return b.hand.find((c) => c.kind === kind);
}

const symbols = [null, '♠', '♦', '♣', '♥'];
const customId = (i) => 'mage_print_' + i;
function customDeck(extra = () => {}) {
    return setup((source) => {
        for (const [i, suit] of symbols.entries()) {
            const id = customId(i);
            const base = source.cards.find((c) => c.id === 'lab_blood_erosion');
            source.cards.push({
                ...structuredClone(base),
                cost: 1,
                id,
                profession: 'magician',
                suit,
                name: '新牌' + i,
                effect: { type: 'damage', amount: 3 },
            });
            source.labyrinth.warriorExtras[id] = 1;
            source.labyrinth.discoveryPool.push(id);
        }
        extra(source);
    });
}
function fightWith(fixture, kinds, face = '♥') {
    const g = fixture.start('magician');
    g.cards = g.cards.slice(0, kinds.length).map((c, i) => ({ ...c, kind: kinds[i] }));
    ok(g.startPreviewEncounter('s02'));
    g.battle.suit.face = face;
    g.battle.suit.lit = [face];
    g.battle.stamina = 9;
    return g;
}

test('new magician suits do not change the released camp catalog or bypass its original card rules', () => {
    const saved = JSON.stringify(require('./fixtures/classic-v1-save.json'));
    const f = customDeck();
    assert.equal(f.codec.decode(saved).phase, 'shelter');
    const changed = customDeck(t=>t.cards.find(c=>c.id==='knife').cost++);
    assert.throws(()=>changed.codec.decode(saved),/配置已改变/);
});

test('saving a new suit keeps an earlier magician trip loadable and still detects changes to a card used on that trip',()=>{
    const old=setup(), newer=customDeck(), g=old.start('magician');
    ok(g.startPreviewEncounter('s02'));
    const state=g.exportState();
    assert.deepEqual(newer.codec.decode(old.codec.encode(state,'2026-12-26')),state);
    const active=newer.start('magician');
    const changed=customDeck(t=>t.cards.find(c=>c.id===customId(4)).suit='♠');
    assert.throws(()=>changed.codec.decode(newer.codec.encode(active.exportState(),'2026-12-26')),/配置已改变/);
});

test('all five magician suit choices survive storage, deck generation, matching and neutral card rendering', () => {
    const fixture = customDeck();
    const w = fixture.start('warrior'),
        m = fixture.start('magician');
    for (const [i, suit] of symbols.entries()) {
        const id = customId(i);
        assert.equal(m.content.cards[id].suit, suit);
        assert.equal(fixture.view(m, id).suitMark.original, suit);
        assert.equal(fixture.view(m, id).suitMark.current, suit);
        assert.ok(m.cards.some((c) => c.kind === id) && m.discoveryPool.includes(id));
        assert.ok(!w.cards.some((c) => c.kind === id) && !w.discoveryPool.includes(id));
        const g = fightWith(fixture, [id, 'suit_b2'], suit ?? '♠');
        const c = pick(g, id),
            p = g.suitPreview(c),
            s = g.battle.suit;
        assert.equal(p.suit, suit);
        assert.equal(p.onSuit, suit !== null);
        assert.equal(p.original, p.suit);
        s.turn.credit = 1;
        assert.equal(g.cardCost(id, c.id), suit === null ? 1 : 0);
        const hp = g.battle.hp;
        ok(g.play(c.id));
        assert.equal(g.battle.hp, hp - 3);
        assert.equal(s.turn.credit, suit === null ? 1 : 0);
        assert.deepEqual(s.turn.colors, suit ? [suit] : []);
        assert.deepEqual(
            s.history.map((h) => h.kind),
            suit ? [id] : []
        );
        fixture.resume(g);
    }
});

test('a magician workshop card keeps its authored rule after a conditional bonus and dye', () => {
    const id = customId(1);
    const f = customDeck(source => {
        Object.assign(source.cards.find(c => c.id === id).effect, { bonusWhen: 'after-attack', bonus: 5 });
    });
    const g = fightWith(f, [id, 'suit_b1']);
    const c = pick(g, id);
    const print = f.view(g, id);
    assert.equal(g.suitPreview(c, 0).totalDamage, 3);
    g.battle.attackedThisTurn = true;
    g.battle.suit.turn.dye[c.id] = '♥';
    const preview = g.suitPreview(c, 0);
    assert.equal(preview.totalDamage, 8);
    const hand = f.view(g, id, { preview });
    assert.equal(hand.effect, print.effect);
    assert.equal(hand.description, print.description);
    assert.equal(hand.suitMark.current, '♥');
    assert.equal(hand.suitMark.onSuit, true);
});

test('a custom suit is counted by matching cards, and dye changes only the instance until turn end', () => {
    const f = customDeck(),
        g = fightWith(f, ['suit_04', 'suit_71', customId(4), customId(1), customId(0)]);
    const preview = () => g.suitPreview(pick(g, 'suit_04')).damage;
    const before = preview();
    // The existing 71 and the custom heart each add two damage.
    assert.equal(before, 10);
    assert.equal(g.suitPreview(pick(g, customId(1))).onSuit, false);
    ok(g.play(pick(g, 'suit_71').id));
    assert.equal(preview(), 12);
    for (const i of [0, 1, 4]) {
        const id = customId(i),
            p = g.suitPreview(pick(g, id));
        const model = f.view(g, id, { preview: p });
        assert.equal(p.suit, '♥');
        assert.equal(model.suitMark.current, '♥');
        assert.equal(model.suitMark.original, symbols[i]);
        assert.equal(p.onSuit, true);
        assert.equal(g.content.cards[id].suit, symbols[i]);
    }
    const h = f.resume(g);
    ok(h.endTurn());
    for (const i of [0, 1, 4]) {
        const p = h.suitPreview(pick(h, customId(i)));
        assert.equal(p.suit, symbols[i]);
        assert.equal(p.original, p.suit);
    }
});

test('custom attacks participate in on-suit copies and saved history, without a second payment or disposal', () => {
    const f = customDeck(),
        g = fightWith(f, [customId(4), 'suit_18', 'suit_b2']);
    g.battle.suit.turn.attackCopies = 1;
    const hp = g.battle.hp,
        c = pick(g, customId(4));
    assert.equal(g.suitPreview(c).copies, 1);
    ok(g.play(c.id));
    assert.equal(g.battle.hp, hp - 6);
    assert.equal(g.battle.stamina, 8);
    assert.equal(g.battle.suit.history.length, 1);
    const h = f.resume(g);
    ok(h.play(pick(h, 'suit_18').id, 0));
    assert.equal(h.battle.hp, hp - 9);
    assert.equal(h.battle.discard.filter((x) => x.id === c.id).length, 1);
    f.resume(h);
});

test('four-color auto-play selects custom card instances by suit, leaves neutral cards and disposes once', () => {
    const f = customDeck(),
        g = fightWith(f, ['suit_72', ...symbols.map((_, i) => customId(i))]);
    const b = g.battle,
        n = pick(g, 'suit_72'),
        hp = b.hp;
    b.draw = b.hand.filter((c) => c !== n);
    b.hand = [n];
    ok(g.play(n.id));
    assert.equal(b.hp, hp - 12);
    assert.equal(b.stamina, 5);
    assert.deepEqual(
        b.draw.map((c) => c.kind),
        [customId(0)]
    );
    assert.equal(new Set(b.discard.map((c) => c.id)).size, 4);
    assert.deepEqual(b.suit.turn.colors, symbols.slice(1));
    assert.equal(b.suit.history.length, 0);
    f.resume(g);
});
test('both source formats follow explicit ownership in every deck, pool and printed upgrade', () => {
    const { start, view, resume, SurvivalGame } = setup((s, prints) => {
        prints.find((c) => c.code === 'B2').profession = 'warrior';
        prints.find((c) => c.code === '19').profession = 'warrior';
        prints.find((c) => c.code === '02').profession = 'shared';
        s.cards.find((c) => c.id === 'double_slash').profession = 'shared';
        s.cards.find((c) => c.id === 'supply_cliff_rope').profession = 'magician';
        s.cards.find((c) => c.id === 'regroup').profession = 'magician';
        s.labyrinth.warriorExtras.regroup = 1;
    });
    const m = start('magician'),
        w = start('warrior');
    for (const g of [m, w]) {
        const mage = g === m;
        assert.equal(
            g.cards.some((c) => c.kind === 'suit_b2'),
            !mage
        );
        assert.equal(
            g.cards.some((c) => c.kind === 'regroup'),
            mage
        );
        assert.equal(g.discoveryPool.includes('suit_19'), !mage);
        assert.equal(g.discoveryPool.includes('regroup'), mage);
        assert.equal(g.content.supplyPool.includes('supply_cliff_rope'), mage);
        assert.equal(view(g, 'supply_cliff_rope').template, 'supply');
        for (const id of ['suit_02', 'double_slash']) {
            assert.ok(g.discoveryPool.includes(id));
            assert.equal(g.discoveryPool.filter((k) => k === id).length, 1);
            assert.equal(view(g, id).template, mage ? 'die' : 'standard');
            assert.equal(!!view(g, id).suitMark, mage);
            assert.equal(m.content.cards[id], w.content.cards[id]);
        }
        assert.equal(
            g.content.catalog.cards.some((c) => c.id === 'suit_19_plus'),
            !mage
        );
        assert.equal(view(g, 'suit_02_plus').template, mage ? 'die' : 'standard');
        resume(g);
        const wrong = g.exportState();
        wrong.cards[0].kind = mage ? 'suit_19_plus' : 'regroup';
        assert.throws(() => SurvivalGame.fromState(wrong));
        const wrongReward = g.exportState();
        wrongReward.discoveryPool.push(mage ? 'suit_19' : 'regroup');
        assert.throws(() => SurvivalGame.fromState(wrongReward));
    }
});

test('new ordinary cards of every affiliation can be paid, drawn and resumed in their assigned decks', () => {
    const { start, resume, view } = setup((s) => {
        makeCard(s, 'magician', { type: 'damage', amount: 8 });
        makeCard(s, 'warrior', { type: 'damage', amount: 9 });
        makeCard(s, 'shared', { type: 'block', amount: 7 });
    });
    for (const profession of ['magician', 'warrior']) {
        const mage = profession === 'magician',
            own = 'custom_' + profession,
            other = mage ? 'custom_warrior' : 'custom_magician';
        let g = start(profession);
        assert.equal(g.cards.length, (mage ? 12 : 10) + 4);
        for (const id of [own, 'custom_shared']) {
            assert.equal(g.cards.filter((c) => c.kind === id).length, 2);
            assert.ok(g.discoveryPool.includes(id));
            assert.equal(view(g, id).template, mage ? 'die' : 'standard');
        }
        assert.ok(!g.cards.some((c) => c.kind === other) && !g.discoveryPool.includes(other));
        ok(g.startPreviewEncounter('s02'));
        g = resume(g);
        const hit = pick(g, own),
            hp = g.battle.hp;
        assert.equal(g.cardBlocked(hit), '');
        assert.equal(g.attackDamage(own), mage ? 8 : 9);
        ok(g.play(hit.id));
        assert.equal(hp - g.battle.hp, mage ? 8 : 9);
        ok(g.play(pick(g, 'custom_shared').id));
        assert.equal(g.battle.block, 7);
        assert.equal(g.battle.stamina, 1);
        assert.equal(!!g.battle.suit, mage);
        g = resume(g);
        ok(g.endTurn());
        assert.equal(resume(g).battle.turn, 2);
    }
});

test('a transferred neutral card keeps its own draw, area, status and retention effects without granting the die', () => {
    const { start, resume } = setup((s, prints) => {
        for (const c of prints.filter((c) => ['02', '41', '44', '55'].includes(c.code)))
            c.profession = 'shared';
    });
    for (const code of ['02', '41', '44', '55']) {
        let g = start('warrior');
        const kind = 'suit_' + code;
        g.cards[0].kind = kind;
        ok(g.startPreviewEncounter('s04', 's05'));
        const b = g.battle;
        assert.equal(b.suit, undefined);
        assert.deepEqual(g.startingRelics.map(r => r.id), ['arsenal_heart']);
        const card = pick(g, kind);
        const hp = b.hp,
            other = b.companions[0].hp,
            n = b.hand.length;
        ok(g.play(card.id, 0));
        if (code === '02') assert.deepEqual([hp - b.hp, other - b.companions[0].hp], [7, 7]);
        if (code === '41') assert.equal(b.hand.length, n + 1);
        if (code === '55') assert.equal(b.weak, 1);
        let kept;
        if (code === '44') {
            g = resume(g);
            kept = g.battle.cardEffects.choice.options.find((o) => o.id !== 'skip').id;
            ok(g.resolveCombatChoice(kept));
        }
        g = resume(g);
        ok(g.endTurn());
        assert.equal(g.battle.suit, undefined);
        if (kept) assert.ok(g.battle.hand.some((c) => c.id === kept));
        resume(g);
    }
});

test('a magician can equip a shared weapon, play its generated attack and use a numbered skill on the next turn', () => {
    const { start, resume, view } = setup((s) => {
        s.cards.find((c) => c.id === 'knife').profession = 'shared';
        s.labyrinth.warriorExtras.knife = 1;
    });
    let g = start('magician');
    ok(g.startPreviewEncounter('s02'));
    ok(g.play(pick(g, 'knife').id));
    g = resume(g);
    ok(g.endTurn());
    g = resume(g);
    const slash = g.battle.hand.find((c) => c.kind === 'slash');
    assert.ok(slash?.temporary);
    assert.equal(view(g, 'slash').template, 'die');
    ok(g.play(slash.id));
    ok(g.play(pick(g, 'suit_b2').id));
    assert.ok(g.battle.block >= 5);
    resume(g);
});

test('pre-ownership content and live saves retain default professions and cosmetic edits do not change rules', () => {
    const old = setup((s, prints) => {
        for (const c of [...s.cards, ...prints]) delete c.profession;
    });
    const live = setup((s, prints) => {
        prints[0].name = '测试打击';
        s.cards.find((c) => c.id === 'double_slash').name = '测试重击';
    });
    for (const p of ['warrior', 'magician']) {
        const g = old.start(p);
        ok(g.startPreviewEncounter('s02'));
        const raw = g.exportState();
        const loaded = live.codec.decode(old.codec.encode(raw, '2026-12-26'));
        assert.deepEqual(loaded, raw);
        assert.deepEqual(g.discoveryPool, live.start(p).discoveryPool);
    }
});
