const {test} = require('node:test');
const assert = require('node:assert/strict');
const {pending, seed, from} = require('../tools/qa/magician-choices-fixture.cjs');
const {dyeChanges, dyeFrame, dyePalette, drawDye} = from('presentation/effects/CardDyeMotion');
const {dyePaper, paperWidth, paperHeight} = from('presentation/effects/DyePaper');
const {FourSuitSaves} = from('infrastructure/FourSuitSaves');
const {SurvivalGame} = from('core/SurvivalGame');
const config = require('../assets/config/presentation/motion.json').dye;
const inks = require('../assets/config/presentation/theme.json').layers.CardDye;
const changed = g => [...dyeChanges(g.lastCombatEvents).values()];

test('only the effective suit of a particular hand instance can trigger a stroke', () => {
    for (const [name, previous, suit] of [['dye','♠','♥'],['return','♥','♠'],['same','♠','♠']]) {
        const g = pending(name);
        assert.deepEqual(changed(g), []);
        const id = g.battle.hand[2].id;
        assert(g.resolveCombatChoice(id).ok);
        assert.deepEqual(changed(g), previous === suit ? [] : [{type:'card-dyed', cardId:id, previous, suit}]);
        assert.equal(g.battle.suit.turn.dye[id], name === 'dye' ? '♥' : undefined);
    }
    for (const name of ['back', 'retain']) {
        const g = pending(name);
        assert(g.resolveCombatChoice(g.battle.suit.choice.options[0].id).ok);
        assert.deepEqual(changed(g), []);
    }
});

test('two identical cards can be dyed independently across a save without replaying the previous stroke', () => {
    const g = pending('double'), first = g.battle.hand[3].id, second = g.battle.hand[1].id;
    assert(g.resolveCombatChoice(first).ok);
    assert.deepEqual(changed(g), [{type:'card-dyed', cardId:first, previous:null, suit:'♥'}]);
    const db = new Map(seed(g));
    const store = new FourSuitSaves({getItem:k=>db.get(k)??null, setItem:(k,v)=>db.set(k,v)});
    const saved = store.load().state;
    assert(!JSON.stringify(saved).includes('card-dyed'));
    const restored = SurvivalGame.fromState(saved);
    assert.deepEqual(changed(restored), []);
    assert.equal(restored.battle.suit.turn.dye[first], '♥');
    assert(restored.resolveCombatChoice(second).ok);
    assert.deepEqual(changed(restored), [{type:'card-dyed',cardId:second,previous:null,suit:'♥'}]);
});

test('draw and whole-hand effects report only the changed cards and need no target choice', () => {
    for (const name of ['flow', 'allInk']) {
        const g = pending(name);
        const b = g.battle, old = b.hand.slice(1).map(c=>c.id);
        assert(g.play(b.hand[0].id,0).ok);
        const changes = changed(g);
        assert.equal(changes.length, name === 'flow' ? 1 : old.length);
        const ids = new Set(changes.map(c=>c.cardId));
        assert.deepEqual(ids,new Set(name === 'flow' ? [b.hand.at(-1).id] : old));
        assert(changes.every(c => c.suit === b.suit.face && c.previous !== c.suit));
        assert.equal(b.suit.choice, undefined);
    }
    const ink = pending('drawn');
    assert.deepEqual(changed(ink).map(c=>c.cardId), [ink.battle.hand.at(-1).id]);
});

test('one command uses the first visible die and final suit, cancelling a net-zero change', () => {
    const dye = (previous,suit) => ({type:'card-dyed', cardId:'shared',previous,suit});
    const hit = [dye(null,'♥'),dye('♥','♣')];
    assert.deepEqual([...dyeChanges(hit).values()], [dye(null,'♣')]);
    assert.equal(dyeChanges([dye('♠','♦'),dye('♦','♠')]).size,0);
});

test('paper and geometry are deterministic and finite, and only landing switches the stamp', () => {
    const paper = dyePaper();
    assert.equal(paper.length, paperWidth*paperHeight*4);
    assert.deepEqual(paper,dyePaper());
    assert.equal(paper[2],0);
    assert(dyeFrame(config.travel,config).wet>.96);
    assert.equal(dyeFrame(config.pulse-1e-5,config).stamped,false);
    assert.equal(dyeFrame(config.pulse,config).stamped,true);
    assert.equal(dyeFrame(1,config).wet,0);
    assert.equal(dyeFrame(1,config).scaleY,1);
    for(const suit of ['♠','♦','♣','♥']) {
        const colors=dyePalette(inks,suit);
        assert.equal(colors.length,6);
        assert(colors.every(c=>/^#[0-9a-f]{6}$/i.test(c)));
    }
    let count=0;
    const sample=(...values)=>{count++;assert(values.every(Number.isFinite))};
    const pen={begin:sample,moveTo:sample,lineTo:sample,ellipse:sample,fill(){}};
    for(let i=0;i<=80;i++)drawDye(dyeFrame(i/80,config),config,pen,pen);
    assert(count>0);
});
