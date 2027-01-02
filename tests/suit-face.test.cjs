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
const { suitMarkLayout, suitReading, suitRuleLayout } = face('SuitFace');
const { suitHandContext } = face('SuitCardContext');
const { battlePileEntries } = face('BattlePileModel');

const { card: style } = require('../assets/config/presentation/theme.json');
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

function assertFits(m) {
    for (const [w, h] of [[174, 258], [224, 340]]) {
        const fit = suitRuleLayout(m.effect, m.description, w, h, style);
        const { effect, detail, exhaust } = fit;
        const lines = detail.text ? detail.text.split('\n') : [];
        const detailLines = lines.length;
        if (exhaust) lines.push(exhaust.text);
        const msg = m.id + ' ' + m.effect + ' / ' + m.description;
        assert.ok(effect.text && lines.length <= 3, msg);
        assert.equal(effect.text, m.effect, msg);
        assert.equal(lines.join(''), m.description.replace(/\n/g, ''), msg);
        assert.ok([effect.text, ...lines].every(line => width(line) * effect.font <= fit.width), msg);
        if (w === 174) {
            assert.ok(effect.font >= 11 && effect.font <= 14 - lines.length, msg + ' · ' + effect.font);
            assert.equal(effect.font * 2, Math.floor(effect.font * 2),msg);
        } else assert.equal(effect.font, 13, msg);
        // The label includes extra transparent padding for the serif glyphs.
        assert.ok(effect.center - effect.font / 2 > h * 0.77, msg);
        assert.equal(effect.font, detail.font, msg);
        assert.equal(effect.line, detail.line, msg);
        const last = exhaust?.center ?? (detailLines
            ? detail.center + (detailLines - 1) * detail.line / 2 : effect.center);
        assert.ok(Math.abs((last + effect.center) / 2 - 224.5 * h / 258) < 0.001, msg);
        assert.ok(Math.abs(last - effect.center - lines.length * effect.line) < 0.001, msg);
        assert.ok(effect.height >= effect.line && detail.height >= detail.line * detailLines, msg);
        if (detailLines) {
            assert.ok(effect.center + effect.line / 2 <= detail.center - detail.line * detailLines / 2 + 0.001, msg);
            assert.ok(detail.center + detail.height / 2 < h * 0.975, msg);
        }
        assert.equal(!!exhaust, suitCard(m.id).exhaust, msg);
        if (exhaust) {
            assert.equal(exhaust.text, '消耗');
            assert.equal(exhaust.font, effect.font);
            assert.ok(!detail.text.includes('消耗') && !effect.text.includes('消耗'));
            const bottom = detailLines ? detail.center + detail.line * detailLines / 2 : effect.center + effect.line / 2;
            assert.ok(bottom <= exhaust.center - exhaust.line / 2 + 0.001, msg);
            assert.ok(exhaust.center + exhaust.height / 2 < h * 0.975, msg);
        }
    }
}

test('compact hand: use the approved four ceilings, keep a uniform paragraph and reserve the last line for exhaust',()=>{
    for(const [id,expected] of [['b1',14],['b2',14],['63',13],['06',12],['34',11]]){
        const m=cardViewModel(definitions['suit_'+id]);
        const fit=suitRuleLayout(m.effect,m.description,174,258,style);
        assert.equal(fit.effect.font,expected,id);
        assert.equal(fit.detail.font,expected,id);
        if(id==='34')assert.equal(fit.exhaust.font,expected);
        assert.equal(suitRuleLayout(m.effect,m.description,224,340,style).effect.font,13);
    }
    const long=suitRuleLayout('获得6点格挡','下回合开始时，获得6点格挡。',174,258,style);
    assert.equal(long.effect.font,11);
    assert.equal(long.detail.font,11);
    assert.equal(suitRuleLayout('造成6点伤害','',174,258,{...style,suitHandStep:0}).effect.font,11);
    assert.equal(suitRuleLayout('造成6点伤害','',174,258,{...style,suitHandStep:.5}).effect.font,12.5);
});

test('per-card type ignores global steps, fits as a unit and never changes the keyword or the rules', () => {
    const { printSuitCard } = core('content/SuitCards');
    const { suitFace } = face('SuitFace');
    const entries = require('../assets/config/gameplay/four-suit-cards.json');
    const card = entries.find(c => c.code === '54');
    const long = suitFace(printSuitCard(entries.find(c => c.code === '13'), false));
    const fit = (m, size) => suitRuleLayout(m.effect, m.description, 174, 258,
        { ...style, suitHandSize: 8, suitHandStep: 0 }, true, size);
    for (const plus of [false, true]) {
        const draft = { ...card, ruleFontSize: 10.5, upRuleFontSize: 11.5 };
        const model = suitFace(printSuitCard(draft, plus));
        const box = fit(model, model.ruleFontSize);
        assert.equal(box.effect.font, plus ? 11.5 : 10.5);
        assert.equal(box.detail.font, box.effect.font);
        assert.equal(box.exhaust.font, box.effect.font);
        assert.equal(box.exhaust.text, '消耗');
        assert.equal(model.description, suitFace(printSuitCard(card, plus)).description);
    }
    const compact = fit(long, 15.5);
    assert.ok(compact.effect.font < 15.5);
    assert.equal(compact.effect.font, compact.detail.font);
    assert.equal(compact.detail.text, long.description);
    for (const value of [0, 8.25, 16, '11', null]) {
        assert.throws(() => printSuitCard({ ...card, ruleFontSize: value }, false), /字号/);
        assert.throws(() => printSuitCard({ ...card, upRuleFontSize: value }, true), /字号/);
    }
});

test('all printed faces fit the native card and put every rule on the face, leaving only mechanics on hover', () => {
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
        assertFits(model);
        const visible = [model.effect, model.description].join('').replace(/[。\s]/g, '');
        assert.equal(visible, d.text.replace(/[。\s]/g, ''), d.id);
        assert.ok(model.fullDescription.includes(d.text), d.id);
        assert.ok(model.tooltips.length <= 4);
        assert.ok(model.tooltips.every(t => t.kind === 'keyword' && t.title !== d.name && t.body && t.body !== d.text));
        assert.equal(new Set(model.tooltips.map(t => t.title)).size, model.tooltips.length);
        assert.deepEqual(model.tooltips.map(t => t.title), model.keywords, d.id);
        assert.ok(suitReading(d.id, '背包').includes(d.text));
        assert.doesNotMatch(JSON.stringify(model), /undefined|NaN|丢弃此牌/);
    }
    assert.equal(suitReading('knife', '背包'), undefined);
});

test('only the relevant terms are explained and a plain attack has no popup', () => {
    const print = code => cardViewModel(definitions['suit_' + code]);
    assert.deepEqual(print('b1').tooltips, []);
    assert.deepEqual(print('41').tooltips, []);
    assert.deepEqual(print('b3').keywords, ['当令']);
    assert.match(print('b3').tooltips[0].body, /花色.*骰面/);
    assert.deepEqual(print('06').keywords, ['易伤']);
    assert.match(print('06').tooltips[0].body, /攻击伤害增加50%/);
    assert.match(print('55').tooltips[0].body, /攻击.*减少25%/);
    for (const code of ['11', '11_plus']) {
        assert.equal(print(code).description, '每有2枚亏损筹码，\n伤害增加1点。\n打出后重置。');
        assert.ok(print(code).keywords.includes('亏损筹码'));
        assertFits(print(code));
        assert.doesNotMatch(print(code).description, /上次开奖|仅限|兑现|清池|首张|多打/);
    }
    for (const code of ['54', '54_plus']) {
        assert.deepEqual(print(code).keywords, ['当令', '骰子前进', '消耗']);
        assert.match(print(code).tooltips[1].body, /未点亮.*当令.*不会开奖[\s\S]*满轮.*体力.*抽1张牌/);
        assert.doesNotMatch(print(code).effect + print(code).description, /满轮|抽牌|若因此/);
    }
    for (const [suffix, kill, wheel] of [['', 4, 6], ['_plus', 6, 9]]) {
        const a = print('16' + suffix), b = print('17' + suffix);
        assert.equal(a.effect, '造成' + kill + '点伤害3次');
        assert.match(a.description, /本场战斗已主动打出的当令牌，\s*每2张让你额外攻击1次/);
        assert.equal(b.effect, '造成' + wheel + '点伤害3次');
        assert.match(b.description, /本场每满轮1次，额外攻击1次。/);
        assertFits(a);
        assertFits(b);
    }
    for (const [code, fee] of [['71', '2'], ['71_plus', '1']]) {
        const c = print(code);
        assert.equal(c.cost, fee);
        assert.equal(c.effect, '将所有手牌染成骰面花色，');
        assert.equal(c.description, '本回合每张少花1点体力。\n消耗');
        assert.deepEqual(c.keywords, ['染色', '消耗']);
        assert.doesNotMatch(c.fullDescription, /锁定|锁骰|固定骰面/);
        assertFits(c);
    }
});

test('45 shows its current price without rewriting the printed condition or counting itself', () => {
    const borrow = card('45'), a = card('42', 1), b = card('b1', 2);
    const g = table([borrow, a, b]);
    g.s.face = '♣';
    const normal = g.model(borrow);
    assert.equal(normal.cost, '2');
    g.s.turn.dye[b.id] = '♣';
    const discounted = g.model(borrow);
    assert.equal(discounted.cost, '1');
    assert.equal(discounted.description, normal.description);
    g.s.face = '♠';
    assert.equal(g.model(borrow).cost, '2');
});

test('both prints use on-suit rewards regardless of how a card obtained its suit', () => {
    for (const suffix of ['', '_plus']) {
        const print = code => cardViewModel(definitions['suit_' + code + suffix]);
        const rule = m => (m.effect + m.description).replace(/\s/g, '');
        for (const code of ['04', '26', '45']) {
            const m = print(code);
            assert.match(m.title, /^同色/);
            assert.match(rule(m), /与骰面同色/);
            assert.doesNotMatch(rule(m), /已染色|当令/);
            assert.match(m.tooltips.find(t => t.title === '同色').body, /原本同色.*染成同色都算/);
        }
        const wall = print('26'), borrow = print('45');
        assert.equal(wall.cost, '1');
        assert.equal(wall.effect, '获得' + (suffix ? 8 : 6) + '点格挡');
        assert.equal(borrow.cost, '2');
        assert.equal(borrow.effect, '抽' + (suffix ? 5 : 4) + '张牌');
        assert.match(rule(borrow), /若手中另有至少2张与骰面同色的牌，打出这张牌少花1点体力/);
        assert.doesNotMatch(rule(borrow), /抽完后|回复/);
        for (const code of ['12', '16', '31', '50']) {
            const m = print(code);
            assert.match(m.title, /^当令/);
            assert.match(rule(m), /主动打出.*当令牌/);
            assert.doesNotMatch(rule(m), /染色|原来|原本/);
            assert.ok(!m.keywords.includes('染色'));
            assert.match(m.tooltips.find(t => t.title === '当令').body, /其他花色当令.*花色不变/);
        }
        assert.match(rule(print('12')), /本回合已主动打出/);
        assert.match(rule(print('16')), /本场战斗已主动打出/);
        const beat = print('13'), pursuit = print('50');
        const flywheel = print('48');
        assert.equal(flywheel.cost, suffix ? '0' : '1');
        assert.equal(rule(flywheel), '每回合首次满轮时，额外抽1张牌。');
        assert.ok(flywheel.keywords.includes('满轮'));
        assert.doesNotMatch(flywheel.fullDescription, /筹码|押注/);
        assert.equal(beat.cost, suffix ? '1' : '2');
        assert.equal(pursuit.cost, beat.cost);
        assert.match(rule(beat), /骰子每前进一步.*生命最低的敌人受到3点伤害.*每次满轮时，所有敌人受到5点伤害/);
        assert.doesNotMatch(rule(beat), /上一张|不同花色/);
        assert.ok(beat.keywords.includes('骰子前进') && beat.keywords.includes('满轮'));
        assert.match(rule(pursuit), /生命最低的敌人受到3点伤害.*每回合首次主动打出当令技能牌时，抽1张牌/);
        assert.match(rule(print('21')), /当令：额外获得/);
        const trick = print('58');
        assert.equal(trick.cost, '0');
        assert.equal(trick.effect, suffix ? '抽1张牌' : '当令：先抽1张牌');
        assert.match(rule(trick), suffix ? /选择1种花色，将2张手牌染成该花色。消耗$/ : /选择1种花色，将1张手牌染成该花色。消耗$/);
        assert.match(rule(print('66')), /优先选择无花色牌/);
        for (const code of ['b3', '21', '28', '37', '38', '42', '43', '56', '57', '64']) {
            const m = print(code);
            assert.match(rule(m), /当令：/);
            assert.doesNotMatch(rule(m), /当令时|这张牌时当令/);
            assertFits(m);
        }
        assert.deepEqual(print('21').keywords, ['当令', '格挡']);
        for (const code of ['40', '56', '58', '66', '71']) {
            const tip = print(code).tooltips.find(t => t.title === '染色');
            assert.match(tip.body, /指定花色.*回合结束/);
        }
        for (const code of ['12', '16', '21', '31', '50', 'b1']) {
            const d = suitCard('suit_' + code + suffix);
            const { suitFace } = face('SuitFace');
            const changed = suitFace(d, { preview: { suit: '♥', onSuit: true, cost: d.cost } }, 'magician');
            assert.equal(changed.mark.current, '♥');
            assert.equal(changed.effect, print(code).effect);
            assert.equal(changed.description, print(code).description);
            assert.ok(!changed.keywords.includes('染色'));
            assert.doesNotMatch(changed.fullDescription, /已染色/);
        }
        assert.match(rule(print('54')), /每次主动打出当令牌/);
    }
});

test('both 53 prints describe net profit damage, keep exhaust last, and never advertise a payout bonus', () => {
    for (const code of ['53', '53_plus']) {
        const m = cardViewModel(definitions['suit_' + code]);
        assert.equal(m.cost, code === '53' ? '2' : '1');
        assert.equal(m.effect, '获得6枚筹码');
        assert.equal(m.description, '下次开奖若押中，每个敌人\n受到等同于净赚筹码数的伤害。\n消耗');
        assert.deepEqual(m.keywords, ['开奖', '净赚', '筹码', '消耗']);
        assert.match(m.tooltips.find(t => t.title === '净赚').body, /最终返还.*减去.*本金.*不扣筹码.*不算兑现/);
        assert.doesNotMatch(m.fullDescription, /返还加成|返还的筹码增加|翻倍/);
        assertFits(m);
    }
});

test('wager cards show their actual effects and only explain mechanics relevant to the new timing', () => {
    const { printSuitCard } = core('content/SuitCards');
    const { suitFace } = face('SuitFace');
    const pool = require('../assets/config/gameplay/four-suit-cards.json');
    for (const code of ['01', '53', '59', '60', '10', '39', '67', '69']) {
        for (const plus of [false, true]) {
            const card = printSuitCard(pool.find(row => row.code === code), plus);
            const entry = suitFace(card);
            assert.doesNotMatch(card.text, /进入赌局|已有赌单|已押注|改押|押上|押在/);
            assert.ok(!entry.keywords.includes('赌局'));
            if (code === '01' || code === '59') {
                assert.doesNotMatch(card.text, /押|赌|抽牌|抽\d+张/);
                assert.ok(card.text.includes('获得' + card.chips + '枚筹码'));
                assert.match(entry.tooltips.find(t => t.title === '筹码').body, /点击状态栏.*全部余额.*不消耗体力.*跟押/);
                if (code === '59') assert.equal(card.name, '下注' + (plus ? '+' : ''));
            }
            if (code === '60') {
                const percent = plus ? 75 : 50;
                assert.equal(card.returnBonusPercent, percent);
                assert.ok(card.text.includes('返还的筹码增加' + percent + '%'));
                assert.match(card.text, /下次开奖若押中/);
                assert.match(entry.tooltips.find(t => t.title === '返还加成').body, /单押和双押.*相加.*只退本金/);
                assert.equal(entry.effect, '抽1张牌');
            }
            if (code === '10') assert.match(card.text, /下次押中时.*所有敌人/);
            if (code === '39') {
                assert.equal(card.draw, 1);
                assert.equal(card.block, plus ? 6 : 4);
                assert.match(card.text, /下次开奖若没押中/);
                assert.match(card.text, /自动补掷1次/);
                assert.ok(entry.keywords.includes('补掷'));
                assert.match(entry.tooltips.find(t=>t.title==='补掷').body,/自动再掷/);
                assert.equal(entry.effect, '抽' + card.draw + '张牌，获得' + card.block + '点格挡');
            }
        }
    }
    const row = { ...pool.find(c => c.code === '60'), returnBonusPercent: [60, 85] };
    assert.match(suitFace(printSuitCard(row, true)).description, /增加85%/);
    const rescue = card('39');
    const g = table([rescue]);
    assert.equal(g.model(rescue).effect, '抽1张牌，获得4点格挡');
});

test('a three-digit optional total never replaces the printed weak-removal rule', () => {
    const c = card('61');
    const g = table([c], [{ hp: 400, enemy: 'second', intent: 'attack', weak: 20, vulnerable: 1 }]);
    const m = g.model(c, 1);
    assert.equal(g.combat.preview(c, 1).totalDamage, 129);
    assert.equal(m.effect, '造成6点伤害');
    assert.equal(m.description, cardViewModel(definitions[c.kind]).description);
    assertFits(m);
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
        assert.ok(!dyed.keywords.includes('染色'));
        assert.doesNotMatch(dyed.fullDescription, /已染色/);
    }
});

test('05 lights for an earlier on-suit card without granting itself an on-suit play', () => {
    const first = card('21'), attack = card('05'), shield = card('22');
    const g = table([first, attack, shield]);
    g.s.face = '♦';
    g.s.lit = ['♦'];
    assert.equal(g.model(attack).conditionState, 'unmet');
    assert.equal(g.combat.play(first.id).ok, true);
    const ready = g.model(attack);
    assert.equal(ready.conditionState, 'ready');
    assert.equal(ready.suitMark.onSuit, false);
    assert.equal(g.combat.preview(attack).damage, 20);
    assert.equal(ready.effect, '造成14点伤害');
    assert.equal(ready.description, cardViewModel(definitions[attack.kind]).description);
    assert.equal(g.model(shield).conditionState, 'unmet');
});

test('22 keeps base and bonus printed separately when an earlier color turns on its glow', () => {
    for (const [code, base, bonus] of [['22', 4, 8], ['22_plus', 6, 8]]) {
        const first = card('b3'), shield = card(code);
        const g = table([first, shield]);
        g.s.face = '♠';
        g.s.lit = ['♠'];
        const idle = g.model(shield);
        assert.equal(idle.conditionState, 'unmet');
        assert.equal(idle.effect, '获得' + base + '点格挡');
        assert.equal(idle.description, '若本回合打出过其他花色的\n当令牌，额外获得' + bonus + '点格挡。');
        assert.equal(g.combat.play(first.id).ok, true);
        const active = g.model(shield);
        assert.equal(active.suitMark.onSuit, false);
        assert.equal(active.conditionState, 'ready');
        assert.equal(active.effect, idle.effect);
        assert.equal(active.description, idle.description);
        assert.equal(g.combat.preview(shield).block, base + bonus);
        assertFits(active);
        g.s.turn.dye[shield.id] = '♠';
        assert.equal(g.model(shield).conditionState, 'unmet');
        assert.equal(g.model(shield).effect, idle.effect);
        assert.equal(g.model(shield).description, idle.description);
    }
});

test('09 lights on the fourth suit and goes dark when another copy starts a new wheel', () => {
    const cut = card('09'), plus = card('09_plus'), advance = card('b4');
    const g = table([cut, plus, advance]);
    g.s.face = '♠';
    g.s.lit = ['♠', '♦', '♣'];
    assert.equal(g.model(cut).suitMark.onSuit, true);
    assert.equal(g.model(cut).conditionState, 'unmet');
    assert.equal(g.combat.play(advance.id).ok, true);
    assert.equal(g.s.face, '♥');
    for (const c of [cut, plus]) {
        assert.equal(g.model(c).suitMark.onSuit, false);
        assert.equal(g.model(c).conditionState, 'ready');
    }
    assert.equal(g.combat.play(cut.id).ok, true);
    assert.equal(g.model(plus).conditionState, 'unmet');
    assert.equal(g.combat.preview(plus).hits, 1);
});

test('a single final exhaust line follows the actual flag, including legacy workshop templates', () => {
    const { printSuitCard } = core('content/SuitCards');
    const { suitFace } = face('SuitFace');
    const row = require('../assets/config/gameplay/four-suit-cards.json').find(c => c.code === '54');
    const draft = { ...row, text: '消耗。本回合，每打出1张当令牌，\n骰子随机前进1次。' };
    assert.equal(suitFace(printSuitCard(draft, false)).description, '骰子随机前进1次。\n消耗');
    assert.equal(suitFace(printSuitCard({ ...row, exhaust: false }, true)).description, '骰子随机前进1次。');
});

test('a card’s own suit condition controls the glow independently of its current suit', () => {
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
    assert.equal(a.conditionState, 'unmet');
    assert.equal(b.cost, '0');
    assert.equal(b.conditionState, 'ready');
    assert.equal(g.combat.preview(changed).block, 10);
    assert.equal(b.effect, '获得6点格挡');
    assert.equal(b.description, a.description);
    assert.deepEqual(b.suitMark, {
        original: '♦',
        current: '♥',
        onSuit: true,
        hint: '缠尾',
        temporary: true,
    });
    assert.match(b.fullDescription, /缠尾/);
    assert.doesNotMatch(b.fullDescription, /已染色/);
    assert.ok(!b.tooltips.some((t) => t.title === '染色'));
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

test('aimed values still account for the target without changing the magician’s printed text', () => {
    const a = card('61'),
        b = card('12'),
        c = card('63');
    const g = table(
        [a, b, c],
        [{ hp: 80, enemy: 'second', intent: 'attack', hits: 3, vulnerable: 1, weak: 2 }]
    );
    const saved = JSON.stringify(g.battle);
    assert.equal(g.model(a, 0).effect, '造成6点伤害');
    assert.equal(g.model(a, 1).effect, '造成6点伤害');
    assert.equal(g.model(a, 1).description, g.model(a, 0).description);
    assert.equal(g.combat.preview(a, 1).totalDamage, 21);
    assert.match(g.model(a, 1).description, /虚弱/);
    assert.equal(g.model(c, 0).description, '获得4点格挡。');
    assert.equal(g.model(c, 1).description, '获得4点格挡。');
    assert.equal(g.model(b).effect, '对所有敌人造成5点伤害');
    assert.doesNotMatch(g.model(b).tooltips[0].body, /敌人 [12] ·/);
    assert.equal(JSON.stringify(g.battle), saved);
});

test('a hand has no implicit victim, even with one enemy or a defeated first slot', () => {
    for (const companions of [[], [{ hp: 30, enemy: 'second', intent: 'attack', weak: 2 }]]) {
        const strike = card('b1'), second = card('b1',1), pay = card('61'), breakCard = card('06');
        const g = table([strike,second,pay,breakCard],companions);
        g.battle.vulnerable = 1;
        g.battle.weak = 2;
        assert.equal(g.model(strike).effect, '造成6点伤害');
        assert.equal(g.model(pay).effect, '造成6点伤害');
        assert.equal(suitHandContext(g.view, strike, 0).preview.damage, 9);
        assert.equal(g.model(strike,0).effect, '造成6点伤害');
        assert.equal(g.model(second).effect, '造成6点伤害');
        assert.equal(g.model(strike).effect, '造成6点伤害');
        assert.deepEqual([g.combat.preview(breakCard,null).damage,g.combat.preview(breakCard,null).nextDamage],[6,6]);
        if (companions.length) {
            assert.equal(g.model(strike,1).effect, '造成6点伤害');
            g.battle.hp = 0;
            companions[0].vulnerable = 1;
            assert.equal(g.model(strike,0).effect, '造成6点伤害');
            assert.equal(suitHandContext(g.view, strike, 1).preview.damage, 9);
            assert.equal(g.model(strike,1).effect, '造成6点伤害');
        }
        g.s.playerWeak = 1;
        assert.equal(suitHandContext(g.view, strike).preview.damage, 4);
        assert.equal(g.model(strike).effect,'造成6点伤害');
    }
});

test('dye, play counts and chip balance affect combat, never the hand’s rules', () => {
    const start = card('56'), open = card('04'), finish = card('12');
    const g = table([start, open, finish, card('b2'), card('b1')]);
    const original = [open, finish].map(c => g.model(c));
    assert.equal(g.combat.preview(open).damage, 8);
    assert.equal(g.combat.play(start.id).ok, true);
    assert.equal(g.combat.preview(open).damage, 12);
    assert.equal(g.model(open).effect, '造成6点伤害');
    assert.equal(g.model(open).description, original[0].description);
    assert.equal(g.combat.play(open.id).ok, true);
    assert.equal(g.combat.preview(finish).damage, 11);
    assert.equal(g.model(finish).effect, '对所有敌人造成5点伤害');
    assert.equal(g.model(finish).description, original[1].description);
    for (const code of ['03','23','15','15_plus','73','73_plus']) {
        const c = card(code);
        const hand = table([c]);
        const plain = hand.model(c);
        hand.s.powers = ['suit_33'];
        hand.s.pot = 4;
        assert.equal(hand.combat.preview(c).chipCost, 4);
        assert.equal(hand.model(c).effect, plain.effect);
        assert.equal(hand.model(c).description, plain.description);
    }
});

test('54 keeps its printed rule and gold exhaust line at one or zero stamina', () => {
    for (const [code, cost] of [['54', '1'], ['54_plus', '0']]) {
        const c = card(code);
        const g = table([c]);
        const m = g.model(c);
        assert.equal(m.cost, cost);
        assert.equal(m.effect, '本回合每次主动打出当令牌，');
        assert.equal(m.description, '骰子随机前进1次。\n消耗');
        assertFits(m);
    }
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

test('all rules stay identical to their prints across targets, dye, bonuses, costs and die lock', () => {
    const personal = new Set('B3 05 09 21 22 28 36 37 38 42 43 56 57 64'.split(' '));
    for (const d of SUIT_CARDS) {
        const printed = cardViewModel(d, definitions, '体力', { profession: 'magician' });
        const subject = card(d.id.slice(5), 0, true);
        const hand = [subject, ...Array.from({ length: 8 }, (_, index) => card('b1', index + 1))];
        const g = table(hand, [
            { enemy: 'other', hp: 80, intent: 'attack', hits: 2, vulnerable: 2 },
        ]);
        Object.assign(g.s, { lit: ['♠', '♦', '♣', '♥'], rounds: 4, onSuitPlays: 12, pot: 10, pendingLoss: 9 });
        Object.assign(g.s.turn, {
            paid: 2,
            loss: 5,
            played: 13,
            rounds: 2,
            onSuitPlays: 11,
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
                assert.equal(m.effect, printed.effect, d.id);
                assert.equal(m.description, printed.description, d.id);
                assert.equal(m.ruleFontSize, printed.ruleFontSize, d.id);
                g.s.turn.locked = true;
                const locked = g.model(subject, slot);
                assert.equal(locked.effect, printed.effect, d.id);
                assert.equal(locked.description, printed.description, d.id);
                g.s.turn.locked = false;
                assert.ok(m.fullDescription.includes(d.text), d.id);
                assert.ok(m.tooltips.every(t => t.kind === 'keyword'));
                assert.equal(m.suitMark.current, color);
                const conditional = personal.has(suitCard(d.id).code) || d.id === 'suit_58';
                assert.equal(m.conditionState, conditional ? 'ready' : 'none', d.id);
                assert.doesNotMatch(
                    [m.fullDescription, m.effect, m.description].join(' '),
                    /NaN|undefined|[{}]/
                );
                assertFits(m);
            }
        }
    }
});
