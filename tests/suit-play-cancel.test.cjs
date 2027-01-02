const {test} = require('node:test');
const assert = require('node:assert/strict');
const {from, sample, seed, pending} = require('../tools/qa/magician-choices-fixture.cjs');
const {SurvivalGame} = from('core/SurvivalGame');
const {GameSession} = from('application/GameSession');
const {FourSuitSaves} = from('infrastructure/FourSuitSaves');
const {suitCard} = from('core/content/SuitCards');
const {MANUAL_WAGER} = from('core/state/SuitState');

function hand(code) {
    const g = sample('start');
    const b = g.battle, s = b.suit, card = b.hand[0];
    const owner = g.cards.find(c => c.id === card.id);
    owner.kind = card.kind = 'suit_' + code;
    s.face = code === '56' ? '♦' : suitCard(card.kind).suit ?? '♦';
    s.lit = [s.face];
    s.pot = 6;
    s.wagerSerial = 1;
    s.ticket = {id:1, colors:['♠','♥'], entries:[{kind:MANUAL_WAGER, amount:3}], riders:[], rescues:0};
    return g;
}
function samePlay(g, before) {
    const now = g.exportState();
    assert(now.revision > before.revision);
    assert.deepEqual({...now,revision:before.revision},before);
    assert.equal(g.canCancelSuitPlay, false);
    assert.deepEqual(g.lastCombatEvents,[]);
    assert(!g.cancelSuitPlay().ok);
    assert.deepEqual(g.exportState(),now);
}
for (const code of ['b4','37','38_plus','42_plus','56','58','58_plus']) {
    test('withdraw a pending '+code+' as a whole, then play a different card', () => {
        const g=hand(code), before=g.exportState(),id=g.battle.hand[0].id;
        assert(g.play(id,0).ok);
        assert(g.canCancelSuitPlay);
        if (code==='b4') {
            assert(g.battle.hp<before.battle.hp);
            assert(g.battle.stamina<before.battle.stamina);
        }
        if (code==='38_plus') assert(g.battle.draw.length < before.battle.draw.length);
        if (code==='56') assert(g.battle.weak>0);
        assert(!g.resolveCombatChoice('invalid').ok);
        assert(g.cancelSuitPlay().ok);
        samePlay(g,before);
        const guard=g.battle.hand.find(row=>row.kind==='suit_b2');
        assert(g.play(guard.id).ok);
        assert(g.battle.block>0);
        assert(!g.canCancelSuitPlay);
        assert(!g.exportState().pendingSuitPlay);
    });
}

test('reloading at the second dye target keeps the initial snapshot; cancelling persists the exact refund',()=>{
    const initial=hand('58_plus');
    const storage=new Map(seed(initial));
    const restore=()=>new GameSession(17,new FourSuitSaves({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}));
    const session=restore(), g=session.game,before=g.exportState();
    const send=cmd=>assert(session.execute(cmd).ok);
    send({type:'play-card',id:before.battle.hand[0].id});
    const drawn = before.battle.draw[0].id;
    assert.equal(g.battle.hand.at(-1).id, drawn);
    send({type:'resolve-combat-choice',id:'♦'});
    assert(session.view.canCancelSuitPlay);
    const target=g.battle.hand[1].id;
    send({type:'resolve-combat-choice',id:target});
    assert.equal(g.battle.suit.turn.dye[target],'♦');
    const resumed=restore();
    assert(resumed.view.canCancelSuitPlay);
    assert.ok(resumed.game.battle.suit.choice.options.some(o => o.id === drawn));
    const confirmed = SurvivalGame.fromState(resumed.game.exportState());
    assert.ok(confirmed.resolveCombatChoice(drawn).ok);
    assert.equal(confirmed.battle.suit.turn.dye[drawn] ?? suitCard(confirmed.battle.hand.at(-1).kind).suit, '♦');
    assert.equal(confirmed.battle.draw.length, before.battle.draw.length - 1);
    assert(resumed.execute({type:'cancel-suit-play'}).ok);
    samePlay(resumed.game,before);
    samePlay(restore().game,before);
});

test('cancelling a 58+ after a reshuffle restores the exact deck and repeats the same early draw', () => {
    const g = hand('58_plus'), b = g.battle;
    b.suit.face = '♠';
    b.suit.lit = ['♠'];
    b.discard.push(...b.draw.splice(0));
    const before = g.exportState(), id = b.hand[0].id;
    assert.ok(g.play(id).ok);
    const first = g.exportState();
    assert.equal(first.battle.hand.length, before.battle.hand.length);
    assert.ok(first.battle.draw.length);
    assert.ok(g.cancelSuitPlay().ok);
    samePlay(g, before);
    assert.ok(g.play(id).ok);
    const repeat = g.exportState();
    assert.deepEqual({ ...repeat, revision: first.revision }, first);
});

test('a reshuffle and draws replay identically after cancelling a forward choice',()=>{
    const g=hand('38_plus');
    const b=g.battle;
    b.discard.push(...b.draw.splice(0));
    const before=g.exportState(), id=b.hand[0].id;
    assert(g.play(id).ok);
    const first=g.exportState();
    assert.notDeepEqual(first.battle.suit.rng,before.battle.suit.rng);
    assert(g.cancelSuitPlay().ok);
    samePlay(g,before);
    assert(g.play(id).ok);
    const repeat=g.exportState();
    assert.deepEqual({...repeat,revision:first.revision},first);
    assert(g.resolveCombatChoice(g.battle.suit.choice.options[0].id).ok);
    assert(!g.canCancelSuitPlay);
    assert(!g.cancelSuitPlay().ok);
    assert(!g.exportState().pendingSuitPlay);
});

test('an optional back step, retain, manual wager or completed cast never rewinds a previous play',()=>{
    for (const mode of ['back','retain','allInk','drawn','free']){
        const g=pending(mode);
        if(mode==='allInk')assert(g.play(g.battle.hand[0].id,0).ok);
        if(mode==='free')assert(g.wager().ok);
        const before=g.exportState();
        assert(!g.cancelSuitPlay().ok);
        assert.deepEqual(g.exportState(),before);
        assert(!before.pendingSuitPlay);
    }
    const g=hand('b4');
    assert(g.play(g.battle.hand[0].id,0).ok);
    assert(g.resolveCombatChoice(g.battle.suit.choice.options[0].id).ok);
    assert(!g.cancelSuitPlay().ok);
    assert(!g.exportState().pendingSuitPlay);
});

test('only a matching checkpoint in the current battle is accepted, older saves still resolve',()=>{
    const g=pending('newColor');
    const source=g.exportState();
    for (const corrupt of [
        p=>p.battle.turn++,p=>p.cardId='card-999',p=>p.nextId=0,p=>p.health=0,
        p=>p.randomState=0,p=>p.battle.hand.push(p.battle.hand[0]),
        p=>p.battle.hand.splice(0,1),p=>p.cardId=p.battle.hand[2].id
    ]){
        const raw=structuredClone(source);
        corrupt(raw.pendingSuitPlay);
        assert.throws(()=>SurvivalGame.fromState(raw));
    }
    delete source.pendingSuitPlay;
    const old=SurvivalGame.fromState(source);
    assert(!old.canCancelSuitPlay);
    assert(old.resolveCombatChoice('♥').ok);
    assert(old.resolveCombatChoice(old.battle.hand[2].id).ok);
    assert(!old.battle.suit.choice);
});
