const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pending,seed,from}=require('../tools/qa/magician-choices-fixture.cjs');
const {suitPickerModel}=from('presentation/ui/SuitPickerModel');
const {handChoiceModel}=from('presentation/cards/HandChoiceModel');
const {FourSuitSaves}=from('infrastructure/FourSuitSaves');
const {SurvivalGame}=from('core/SurvivalGame');

test('the first step has four paper faces and the second step uses exact ids, even for duplicates and reloads',()=>{
    const base=pending('newColor');
    assert.equal(handChoiceModel(base.battle.suit),undefined);
    const paper=suitPickerModel(base.battle.suit);
    assert.equal(paper.mode,'dye');
    assert.deepEqual(paper.suits,['♠','♦','♣','♥']);
    assert.equal(paper.pick('♥'),'♥');
    assert.equal(paper.cancel,undefined);
    let g=pending('double');
    const first=g.battle.hand[1],second=g.battle.hand[3];
    assert.equal(first.kind,second.kind);
    const before=g.battle.hand.map(c=>c.id),stamina=g.battle.stamina;
    assert.equal(suitPickerModel(g.battle.suit),undefined);
    assert.equal(handChoiceModel(g.battle.suit).remaining,2);
    assert(g.resolveCombatChoice(second.id).ok);
    const db=new Map(seed(g));
    const slot=new FourSuitSaves({getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)});
    g=SurvivalGame.fromState(slot.load().state);
    const pick=handChoiceModel(g.battle.suit);
    assert.equal(pick.remaining,1);assert(!pick.allowed(second.id));assert(pick.allowed(first.id));
    assert(!g.resolveCombatChoice(second.id).ok);
    assert(g.resolveCombatChoice(first.id).ok);
    assert(!g.battle.suit.choice);
    assert.deepEqual(g.battle.hand.map(c=>c.id),before);
    assert.equal(g.battle.stamina,stamina);
    assert.deepEqual(g.battle.suit.turn.dye,{[first.id]:'♥',[second.id]:'♥'});
});

test('back is optional even with a single destination. No advance, light change or settlement',()=>{
    for (const answer of ['skip','♣']){
        const g=pending('backOne'),s=g.battle.suit;
        const ticket=structuredClone(s.ticket),lit=s.lit.slice(),block=g.battle.block;
        const pick=suitPickerModel(s);
        assert.equal(pick.cancel.id,'skip');assert.deepEqual(pick.suits,['♣']);
        assert(!pick.enabled('♦'));
        assert(g.resolveCombatChoice(answer).ok);
        assert.equal(s.face,answer==='skip'?'♦':'♣');assert.deepEqual(s.ticket,ticket);
        assert.deepEqual(s.lit,lit);assert.equal(g.battle.block,block);
    }
    const g=pending('back');
    const pick=suitPickerModel(g.battle.suit);
    assert.deepEqual(pick.suits,['♠','♥']);
    assert.deepEqual(pick.quotes(),[]);
    assert.equal(pick.pick('♥'),'♥');
    assert(g.resolveCombatChoice(pick.pick('♥')).ok);
    assert.equal(g.battle.suit.face,'♥');
    assert.equal(g.battle.suit.ticket.entries[0].amount,3);
    assert.equal(pending('backNone').battle.suit.choice,undefined);
});
test('retain and dye use live hand ids, including auto-selection, newly drawn cards and reverting a dye',()=>{
    const d=pending('drawn'),drawn=d.battle.hand.at(-1);
    assert.equal(d.battle.suit.choice,undefined);
    assert.equal(handChoiceModel(d.battle.suit),undefined);
    assert.deepEqual(d.battle.suit.turn.dye,{[drawn.id]:'♣'});
    const g=pending('retain'),card=g.battle.hand[3];
    assert.equal(handChoiceModel(g.battle.suit).mode,'retain');
    assert(g.resolveCombatChoice(card.id).ok);
    assert.deepEqual(g.battle.suit.turn.retained,[card.id]);
    const last=pending('last');
    assert.equal(last.battle.suit.choice,undefined);
    assert.deepEqual(last.battle.suit.turn.retained,[last.battle.hand[0].id]);
    const reset=pending('return'),id=reset.battle.hand[2].id;
    assert.equal(reset.battle.suit.turn.dye[id],'♥');
    assert(reset.resolveCombatChoice(id).ok);
    assert(!reset.battle.suit.turn.dye[id]);
});
test('other decisions stay on the generic path',()=>{
    for(const step of ['spend-weak','extra','play']){
        const state={stack:[{step}],choice:{title:'x',options:[{id:'a',kind:'suit_b1',label:'打击'}]}};
        assert(!suitPickerModel(state));assert(!handChoiceModel(state));
    }
});
