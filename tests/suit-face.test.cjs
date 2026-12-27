const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('../tools/load-ts.cjs');
const load = createLoader();
const core = (file) => load('assets/game/core/' + file + '.ts');
const face = (file) => load('assets/game/presentation/cards/' + file + '.ts');
const { SUIT_CARDS, suitCard } = core('content/SuitCards');
const { Random } = core('Random');
const { SuitCombat } = core('systems/SuitCombat');
const { cardViewModel } = face('CardViewModel');
const { suitMarkLayout, suitReading } = face('SuitFace');
const { suitHandContext } = face('SuitCardContext');
const { battlePileEntries } = face('BattlePileModel');

const definitions = Object.fromEntries(SUIT_CARDS.map((c) => [c.id, c]));
function card(kind, index = 0, temporary = false) {
    return { id: kind + '-' + index, kind: 'suit_' + kind, temporary };
}
function table(entries, companions = []) {
    const battle = {
        enemy: 'first',
        hp: 90,
        maxHp: 90,
        turn: 1,
        intent: 'attack',
        attack: 8,
        hand: entries,
        draw: [],
        discard: [],
        companions,
        stamina: 3,
        block: 0,
    };
    const combat = new SuitCombat(battle, new Random(9), { nextId: () => 'copy', emit() {} });
    const view = {
        battle,
        content: { cards: definitions },
        suitPreview: (c, slot) => combat.preview(c, slot),
    };
    const s = battle.suit;
    s.face = '♥';
    s.lit = ['♥'];
    const model = (c, slot) =>
        cardViewModel(definitions[c.kind], definitions, '体力', {
            suit: suitHandContext(view, c, slot),
        });
    return { battle, s, view, model, combat };
}
const width = (value) =>
    Array.from(value).reduce(
        (sum, c) =>
            sum +
            (/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(c) ? 1 : c === ' ' ? 0.3 : 0.58),
        0
    );

test('all 152 printed faces use the matching curtain, keep full text and fit compact copy budgets', () => {
    for (const definition of SUIT_CARDS) {
        const d = suitCard(definition.id),
            model = cardViewModel(definition);
        assert.equal(model.title, d.name);
        assert.equal(model.displayTitle, d.name);
        assert.equal(model.cost, String(d.cost));
        assert.equal(model.rarity, d.rarity === 'basic' ? undefined : d.rarity);
        assert.equal(
            model.frameType,
            d.type === 'attack' ? 'attack' : d.type === 'power' ? 'weapon' : 'skill'
        );
        assert.equal(model.suitMark.current, d.suit);
        assert.equal(model.suitMark.original, d.suit);
        assert.equal(model.conditionState, 'none');
        assert.ok(width(model.effect) <= 11 && model.effect.length > 0, d.id + ' ' + model.effect);
        assert.ok(width(model.description) <= 12.5, d.id + ' ' + model.description);
        assert.ok(model.fullDescription.includes(d.text), d.id);
        assert.ok(model.tooltips.length > 0 && model.tooltips.length <= 4);
        assert.equal(model.tooltips[0].kind, 'detail');
        assert.ok(model.tooltips[0].body.includes(d.text));
        assert.ok(suitReading(d.id, '背包').includes(d.text));
        assert.doesNotMatch(JSON.stringify(model), /undefined|NaN|丢弃此牌/);
    }
    assert.equal(suitReading('knife', '背包'), undefined);
});

test('basic attack and defense gain a suit badge from dye without lighting an absent on-suit effect', () => {
    const attack = card('b1'),
        defense = card('b2_plus');
    const g = table([attack, defense]);
    for (const c of [attack, defense]) {
        const neutral = g.model(c);
        assert.equal(neutral.conditionState, 'none');
        assert.equal(neutral.suitMark.original, null);
        assert.equal(neutral.suitMark.current, null);
        assert.ok(suitMarkLayout(neutral.suitMark).every((m) => !m.text));
        assert.doesNotMatch(neutral.fullDescription, /未当令|null/);
        g.s.turn.dye[c.id] = '♥';
        const dyed = g.model(c);
        assert.equal(dyed.suitMark.current, '♥');
        assert.equal(dyed.conditionState, 'none');
        assert.equal(suitMarkLayout(dyed.suitMark)[0].text, '→♥');
        assert.match(dyed.tooltips[0].status, /无色 → ♥ 已染色/);
    }
});

test('only a card’s own active on-suit branch lights its condition gem', () => {
    const attack = card('05'),
        shield = card('22'),
        starter = card('b3'),
        advance = card('42'),
        wheel = card('17');
    const g = table([attack, shield, starter, advance, wheel]);
    g.s.face = '♠';
    g.s.lit = ['♠'];
    g.s.turn.extra = ['♦', '♣'];
    assert.equal(g.model(attack).suitMark.onSuit, true);
    assert.equal(g.model(attack).conditionState, 'unmet');
    assert.equal(g.model(shield).conditionState, 'unmet');
    assert.equal(g.model(starter).conditionState, 'ready');
    assert.equal(g.model(wheel).suitMark.onSuit, true);
    assert.equal(g.model(wheel).conditionState, 'none');
    g.s.turn.colors = ['♥'];
    assert.equal(g.model(attack).conditionState, 'ready');
    assert.equal(g.model(shield).conditionState, 'ready');
    assert.equal(g.model(advance).conditionState, 'ready');
    g.s.turn.locked = true;
    assert.equal(g.model(advance).suitMark.onSuit, true);
    assert.equal(g.model(advance).conditionState, 'unmet');
});

test('live card identity controls dye, temporary discount and enemy marks separately for identical kinds', () => {
    const clean = card('21', 1),
        changed = card('21', 2, true);
    const g = table([clean, changed]);
    g.battle.encounter = { kind: 's12', wrapped: changed.id };
    g.s.turn.dye[changed.id] = '♥';
    g.s.turn.discounts[changed.id] = 1;
    const a = g.model(clean),
        b = g.model(changed);
    assert.equal(a.cost, '1');
    assert.equal(a.suitMark.hint, '');
    assert.equal(a.conditionState, 'none');
    assert.equal(b.cost, '0');
    assert.equal(b.conditionState, 'none');
    assert.equal(b.effect, '获得 11 格挡');
    assert.deepEqual(b.suitMark, {
        original: '♦',
        current: '♥',
        onSuit: true,
        hint: '缠尾',
        temporary: true,
    });
    assert.match(b.tooltips[0].body, /缠尾/);
    assert.match(b.tooltips[0].status, /♦ → ♥ 已染色/);
    assert.ok(b.tooltips.some((t) => t.title === '染色'));
    assert.ok(b.tooltips.some((t) => t.title === '临时牌'));
    const layout = suitMarkLayout(b.suitMark);
    assert.deepEqual(
        layout.map((item) => item.text),
        ['♦→♥', '当令 · 临时', '缠尾']
    );
    for (const mark of layout) {
        assert.ok(mark.left >= 70 && mark.left + mark.width <= 210);
        assert.ok(mark.top >= 14 && mark.top + mark.height <= 84);
    }
    assert.ok(layout[0].left + layout[0].width < layout[1].left);
    assert.ok(layout[0].top + layout[0].height < layout[2].top);
    assert.ok(layout[2].font >= 17);
});

test('only the aimed card uses its target, while an untargeted area card keeps neutral damage', () => {
    const a = card('61'),
        b = card('12'),
        c = card('63');
    const g = table(
        [a, b, c],
        [{ hp: 80, enemy: 'second', intent: 'attack', hits: 3, vulnerable: 1, weak: 2 }]
    );
    const saved = JSON.stringify(g.battle);
    assert.equal(g.model(a, 0).effect, '造成 6 点伤害');
    assert.equal(g.model(a, 1).effect, '21 伤害 · 3 段');
    assert.match(g.model(a, 1).description, /虚弱/);
    assert.equal(g.model(c, 0).description, '获得 4 格挡');
    assert.equal(g.model(c, 1).description, '获得 4 格挡');
    assert.equal(g.model(b).effect, '全体 5 伤害');
    assert.doesNotMatch(g.model(b).tooltips[0].body, /敌人 [12] ·/);
    assert.equal(JSON.stringify(g.battle), saved);
});

test('a hand has no implicit victim, even with one enemy or a defeated first slot', () => {
    for (const companions of [[], [{ hp: 30, enemy: 'second', intent: 'attack', weak: 2 }]]) {
        const strike = card('b1'), second = card('b1',1), pay = card('61'), breakCard = card('06');
        const g = table([strike,second,pay,breakCard],companions);
        g.battle.vulnerable = 1;
        g.battle.weak = 2;
        assert.equal(g.model(strike).effect, '造成 6 点伤害');
        assert.equal(g.model(pay).effect, '造成 6 点伤害');
        assert.equal(g.model(strike,0).effect, '造成 9 点伤害');
        assert.equal(g.model(second).effect, '造成 6 点伤害');
        assert.equal(g.model(strike).effect, '造成 6 点伤害');
        assert.deepEqual([g.combat.preview(breakCard,null).damage,g.combat.preview(breakCard,null).nextDamage],[6,6]);
        if (companions.length) {
            assert.equal(g.model(strike,1).effect, '造成 6 点伤害');
            g.battle.hp = 0;
            companions[0].vulnerable = 1;
            assert.equal(g.model(strike,0).effect, '造成 6 点伤害');
            assert.equal(g.model(strike,1).effect, '造成 9 点伤害');
        }
        g.s.playerWeak = 1;
        assert.equal(g.model(strike).effect,'造成 4 点伤害');
    }
});

test('hand updates after dye and subsequent play use the locked count for each preview', () => {
    const start = card('56'),
        open = card('04'),
        finish = card('12');
    const g = table([start, open, finish, card('b2'), card('b1')]);
    // Even before dye, the native heart on 56 already contributes +2.
    assert.equal(g.model(open).effect, '造成 8 点伤害');
    assert.equal(g.combat.play(start.id).ok, true);
    assert.equal(g.model(open).effect, '造成 12 点伤害');
    assert.equal(g.model(finish).effect, '全体 5 伤害');
    assert.equal(g.combat.play(open.id).ok, true);
    assert.equal(g.model(finish).effect, '全体 8 伤害');
});

test('piles preserve print suit, temporary status and per-entity changes without exposing draw order', () => {
    const g = table([]);
    const cards = Array.from({ length: 5 }, (_, i) => card('21', i, i === 4));
    g.battle.draw = cards.slice();
    g.s.turn.dye[cards[0].id] = '♥';
    g.s.turn.discounts[cards[1].id] = 1;
    const entries = battlePileEntries(g.view, 'draw-pile');
    assert.equal(entries.length, 4);
    assert.equal(
        entries.reduce((sum, e) => sum + e.count, 0),
        5
    );
    g.battle.draw.reverse();
    assert.deepEqual(battlePileEntries(g.view, 'draw-pile'), entries);
    const models = entries.map((e) =>
        cardViewModel(definitions[e.kind], definitions, '体力', { suit: e.suit })
    );
    assert.equal(models.filter((m) => m.cost === '0').length, 1);
    assert.equal(models.filter((m) => m.temporary).length, 1);
    assert.equal(models.filter((m) => m.suitMark.current === '♥').length, 1);
    assert.ok(models.every((m) => m.conditionState === 'none'));
    g.battle.discard = g.battle.draw;
    g.battle.draw = [];
    assert.equal(battlePileEntries(g.view, 'discard-pile')[0].suit.current, '♥');
});

test('the docked fan keeps status marks clear of the next tilted card, including the 10-card narrow layout', () => {
    const { battleWindowLayout } = load('assets/game/presentation/ui/BattleWindowLayout.ts');
    const { battleHandSlots } = face('CardMotionCurves');
    const fan = require('../assets/config/presentation/motion.json').cards;
    const metrics = { width: 174, height: 258, titleDrop: 50, titleHeight: 24 };
    const { width: w, height: h } = metrics;
    for (const [x, y] of [
        [390, 844],
        [1024, 768],
        [1160, 900],
        [1440, 900],
        [1600, 900],
    ]) {
        const layout = battleWindowLayout(x, y);
        const handWidth = layout.handWidth / layout.handScale;
        for (let n = 2; n <= 10; n++) {
            const slots = battleHandSlots(n, handWidth, metrics, fan);
            for (let i = 0; i < n - 1; i++) {
                const a = slots[i],
                    b = slots[i + 1];
                const room = 112 * (1 + a.textWidthRatio);
                const angle = (a.angle * Math.PI) / 180,
                    other = (b.angle * Math.PI) / 180;
                for (const original of ['♣', '♥']) {
                    const mark = {
                        current: '♣',
                        original,
                        onSuit: true,
                        temporary: true,
                        hint: '地刺 4 · 恶签 +1费',
                    };
                    for (const item of suitMarkLayout(mark, room)) {
                        // The right bottom corner is nearest the next card in this clockwise fan.
                        const px = ((item.left + item.width) / 224 - 0.5) * w;
                        const py = (0.5 - (item.top + item.height) / 340) * h;
                        const dx = px * Math.cos(angle) - py * Math.sin(angle) + (a.x - b.x) / a.scale;
                        const dy = px * Math.sin(angle) + py * Math.cos(angle) + (a.y - b.y) / a.scale;
                        assert.ok(dx * Math.cos(other) + dy * Math.sin(other) < -w / 2 - 2);
                        assert.ok(item.top + item.height < 204, 'clear of the title divider');
                        assert.ok(item.left >= 70 || item.top > 80, 'clear of the cost flame');
                    }
                }
            }
        }
    }
});

test('all card previews stay readable with two different targets, four possible faces and temporary changes', () => {
    const personal = new Set('B3 05 22 28 37 38 40 42 43 56 57 58 64'.split(' '));
    for (const d of SUIT_CARDS) {
        const subject = card(d.id.slice(5), 0, true);
        const hand = [subject, ...Array.from({ length: 8 }, (_, index) => card('b1', index + 1))];
        const g = table(hand, [
            { enemy: 'other', hp: 80, intent: 'attack', hits: 2, vulnerable: 2 },
        ]);
        Object.assign(g.s, { lit: ['♠', '♦', '♣', '♥'], rounds: 4, dyed: 12, pot: 10 });
        Object.assign(g.s.turn, {
            played: 13,
            rounds: 2,
            dyed: 11,
            colors: ['♣', '♥', '♦'],
            lastColor: '♣',
            credit: 4,
            attackCopies: 1,
            freeSkill: true,
        });
        for (const color of g.s.lit) {
            g.s.face = color;
            g.s.turn.dye[subject.id] = color;
            for (const slot of [0, 1]) {
                const m = g.model(subject, slot);
                assert.ok(m.tooltips[0].body.includes(d.text), d.id);
                assert.equal(m.suitMark.current, color);
                assert.equal(m.conditionState, personal.has(suitCard(d.id).code) ? 'ready' : 'none', d.id);
                assert.doesNotMatch(
                    [m.fullDescription, m.effect, m.description].join(' '),
                    /NaN|undefined|[{}]/
                );
                assert.ok(width(m.effect) <= 11 && width(m.description) <= 12.5, d.id);
            }
        }
    }
});
