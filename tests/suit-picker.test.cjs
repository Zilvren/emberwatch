const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const load=require('../tools/load-ts.cjs').createGameLoader();
const from=relative=>load(path.resolve(__dirname,'../assets/game',relative+'.ts'));
const {GameSession}=from('application/GameSession');
const {SUITS}=from('core/content/CardTypes');
const {wagerQuote,wagerColors}= {...from('core/queries/SuitQueries'),...from('core/state/SuitState')};
const {suitPickerModel}=from('presentation/ui/SuitPickerModel');
const {suitSelectionFace}=from('presentation/cards/CardViewModel');
const {battleHandSlots}=from('presentation/cards/CardMotionCurves');
const {handExchange,exchangeDuration,arrivingPose,gatheredPose}=from('presentation/cards/HandExchange');
function start(){
    const g=new GameSession(17).game;
    assert(g.start('standard',undefined,'magician').ok);
    assert(g.startPreviewEncounter('e01').ok);
    g.battle.suit.pot=6;
    assert(g.wager().ok);
    return g;
}
test('all four singles and both orders of every pair preview the same legal command without charging early',()=>{
    const distinct=new Set();
    for(const first of SUITS)for(const second of [null,...SUITS.filter(s=>s!==first)]){
        const g=start(),s=g.battle.suit,view=suitPickerModel(s),before=structuredClone(g.exportState());
        assert.equal(view.submit(),undefined);
        view.pick(first);
        assert.equal(view.drawOrder().at(-1),first);
        if(second){
            view.pick(second);
            assert.deepEqual(view.drawOrder().slice(-2),[first,second]);
            for(const other of SUITS.filter(x=>x!==first&&x!==second)){
                assert(!view.enabled(other));
                view.pick(other);
            }
        }
        const colors=SUITS.filter(s=>s===first||s===second);
        assert.equal(view.submit(),'colors:'+colors.join(''));
        assert.deepEqual(g.exportState(),before);
        const gross=view.quotes()[0].returned;
        distinct.add(view.submit());
        assert(g.resolveCombatChoice(view.submit()).ok);
        assert.equal(s.pot,0);
        assert.equal(s.ticket.entries.length,1);
        assert.deepEqual(s.ticket.colors,colors);
        assert.equal(wagerQuote(s.ticket).gross,gross);
    }
    assert.equal(distinct.size,wagerColors().length);
});
test('the last selected suit covers its neighbour without shuffling the row, cancel restores balance',()=>{
    const g=start(),s=g.battle.suit,p=suitPickerModel(s);
    for(const suit of ['♦','♠','♠','♦'])p.pick(suit);
    assert.deepEqual(p.drawOrder(),SUITS);
    p.pick('♥');p.pick('♠');
    assert.equal(p.drawOrder().at(-1),'♠');
    assert.deepEqual(p.suits,SUITS);
    p.pick('♥');
    assert.equal(p.submit(),'colors:♠');
    assert(g.resolveCombatChoice(p.cancel.id).ok);
    assert.equal(s.pot,6);assert(!s.ticket);
});
test('percent effects change both picker quotes, including fractional odds and profit-only powers',()=>{
    for(const [bonus, single, dual] of [[50,6,3],[75,7,3.5],[100,8,4],[150,10,5]]) {
        const g=start(), s=g.battle.suit;
        assert(g.resolveCombatChoice('cancel').ok);
        s.pot=7;
        s.preparedWager={returnBonusPercent:bonus,riders:[],rescues:0};
        s.powers=['suit_69'];
        assert(g.wager().ok);
        const view=suitPickerModel(s);
        assert.deepEqual(view.quotes().map(q=>q.odds),[single,dual]);
        view.pick('♠');view.pick('♥');
        const expected=2*Math.floor(7*dual)-7;
        assert.equal(view.quotes()[0].returned,expected);
        assert.equal(s.choice.options.find(o=>o.id===view.submit()).detail,'押中返还'+expected+'枚，没押中损失7枚');
        assert(g.resolveCombatChoice(view.submit()).ok);
        assert.equal(wagerQuote(s.ticket).gross,Math.floor(7*dual));
    }
});

test('forward, back and dye retain separate semantics. A temporary suit is never a paid card',()=>{
    const state={lit:['♠'],stack:[{step:'move',direction:'forward'}],
        choice:{title:'test',options:SUITS.slice(1).map(id=>({id,label:id}))}};
    const forward=suitPickerModel(state);
    assert.deepEqual(forward.suits,SUITS.slice(1));
    assert.equal(forward.pick('♠'),undefined);
    assert.equal(forward.pick('♦'),'♦');
    assert.equal(forward.submit(),undefined);
    assert.deepEqual(forward.quotes(),[]);
    state.preparedWager={returnBonusPercent:100,rescues:1,riders:[]};
    state.stack[0].direction='back';
    state.choice.options.push({id:'skip',label:'不回拨'});
    const back=suitPickerModel(state);
    assert.equal(back.mode,'back');
    assert.equal(back.cancel.id,'skip');
    assert.equal(back.pick('♦'),'♦');
    assert.deepEqual(back.quotes(),[]);
    state.stack=[{step:'dye'}];
    state.choice.options=SUITS.map(id=>({id,label:id}));
    const dye=suitPickerModel(state);
    assert.equal(dye.mode,'dye');
    assert.equal(dye.pick('♠'),'♠');
    assert.deepEqual(dye.quotes(),[]);
    assert.deepEqual(state.preparedWager,{returnBonusPercent:100,rescues:1,riders:[]});
    state.stack[0].color='♥';
    assert.equal(suitPickerModel(state),undefined);
    for(const suit of SUITS){
        const face=suitSelectionFace(suit);
        assert.equal(face.template,'die');
        assert.equal(face.showCost,false);assert.equal(face.suitMark.current,suit);
        assert.equal(face.effect+face.description,'');
    }
});
test('cancel spreads the restored cards in one continuous pass without a late snap',()=>{
    for (const count of [2,3,4]) for (const width of [712,1120,1620]) {
        const seconds=exchangeDuration(count,true);
        const steps=24;
        for (const n of [1,6,10]) {
            const slots=battleHandSlots(n,width,{width:174,height:258});
            slots.forEach((slot,i)=>{
                const poses=Array.from({length:steps+1},(_,j)=>{
                    const exchange=handExchange(seconds*(j/steps),count,true,true);
                    return gatheredPose(slot,i,n,exchange.stacked,-464,.64);
                });
                const first=poses[0],last=poses[steps];
                for(const prop of ['x','y','angle','scale'])assert.equal(last[prop],slot[prop]);
                const travel=slot.x-first.x;
                if (Math.abs(travel)<1) return;
                for(let j=1;j<=steps;j++){
                    const fraction=(poses[j].x-poses[j-1].x)/travel;
                    assert(fraction>=-1e-8&&fraction<.08,'no reversal or compressed burst');
                }
            });
        }
    }
});
test('hand exchange finishes at the real resting fan in all widths and restores even one card',()=>{
    for(const count of [2,3,4]) for(const w of [712,1120,1620]){
        const slots=battleHandSlots(count,w,{width:174,height:258});
        const start=handExchange(0,count,false);
        const end=handExchange(exchangeDuration(count,false),count,false);
        const restored=handExchange(exchangeDuration(count,true),count,true);
        slots.forEach((slot,i)=>{
            assert.equal(start.card(i),0);assert.equal(end.card(i),1);assert.equal(restored.card(i),0);
            const actual=arrivingPose(slot,i,count,end.card(i));
            for(const key of ['x','y','angle','scale'])assert.equal(actual[key],slot[key]);
        });
        assert.equal(start.stacked,0);assert.equal(end.stacked,1);assert.equal(restored.stacked,0);
        for(const n of [1,6,10]){
            const cards=battleHandSlots(n,w,{width:174,height:258});
            cards.forEach((slot,i)=>{
                const restoredPose=gatheredPose(slot,i,n,restored.stacked,-460,.64);
                for(const key of ['x','y','angle','scale']) assert.equal(restoredPose[key],slot[key]);
            });
        }
    }
});
test('draft migration preserves user tuning and fills new picker controls',()=>{
    const {upgradeWording}=require('../tools/card-editor/auto-links.mjs');
    const source={'battle-hud':require('../assets/config/presentation/battle-hud.json'),texts:require('../assets/config/text/texts.json')};
    const draft=structuredClone(source);
    const settings=draft['battle-hud'].magician;
    delete settings.picker;delete settings.pickerStackTime;
    settings.pickerLift=22;settings.pickerSpacing=120;
    draft.texts.groups.SuitCombat.singleWager='选一种花色 · {0} 倍';
    upgradeWording(draft,source);
    assert.deepEqual(settings.picker,source['battle-hud'].magician.picker);
    assert.equal(settings.pickerStackTime,source['battle-hud'].magician.pickerStackTime);
    assert.equal(settings.pickerLift,22);assert(!('pickerSpacing' in settings));
    assert.equal(draft.texts.groups.SuitCombat.singleWager,source.texts.groups.SuitCombat.singleWager);
});
