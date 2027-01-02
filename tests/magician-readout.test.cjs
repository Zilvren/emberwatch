const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const load=require('../tools/load-ts.cjs').createLoader();
const {magicianReadout,wagerBadges,lampOpacity,fullSetOpacity,tiles,openFaceOffset,fullGlowIndex,dieDock,landingOpacity,rollSettleAt,rollStillAt}=load(path.resolve(__dirname,'../assets/game/presentation/ui/MagicianReadoutModel.ts'));
const {battleWindowLayout}=load(path.resolve(__dirname,'../assets/game/presentation/ui/BattleWindowLayout.ts'));
const {battleVitals,statusPositions,lostWagerTile}=load(path.resolve(__dirname,'../assets/game/presentation/ui/BattleVitalModel.ts'));
const {magician}=require('../assets/config/presentation/battle-hud.json');
test('the closed die follows energy and the expanded strip clears the left edge',()=>{
    const prefab=require('node:fs').readFileSync(path.resolve(__dirname,'../assets/prefabs/screens/BattleScreen.prefab'),'utf8');
    const nodes=JSON.parse(prefab);
    const seal=nodes.find(n=>n._name==='StaminaSeal');
    const height=seal._components.map(c=>nodes[c.__id__]._contentSize).find(Boolean).height;
    for(const [w,h] of [[1440,900],[1920,1080],[844,390],[1024,768],[1920,1200]]){
        const f=battleWindowLayout(w,h);
        for(const spec of [magician,{...magician,dieSize:98,openSize:66,buttonOffset:70}]){
            const d=dieDock(f,height,spec);
            assert.equal(d.x,f.energyX);
            assert.ok(d.y-Math.max(d.closedSide,spec.openSize)*d.scale/2>f.actionY+height*f.energyScale/2);
            assert.ok(f.width/2+d.x+d.shift-d.openWidth*d.scale/2>=11.99);
            assert.ok(d.x+d.shift+d.openWidth*d.scale/2 < f.width/2);
        }
    }
});
test('the landing blend finishes during the last bounce and never changes during the hold',()=>{
    assert.equal(landingOpacity(0),0);
    assert.equal(landingOpacity(rollSettleAt),0);
    assert.equal(landingOpacity(rollStillAt),255);
    assert.equal(landingOpacity(1),255);
    assert.equal(landingOpacity(1.2),255);
    const samples=Array.from({length:21},(_,i)=>landingOpacity(rollSettleAt+(rollStillAt-rollSettleAt)*i/20));
    assert.ok(samples.every((v,i)=>!i||v>=samples[i-1]));
    assert.ok(Math.abs(samples[10]-127.5)<1);
    assert.ok(samples.at(-1)-samples.at(-2)<4);
    for(const fps of [24,30,40,60,120]){
        const ticks=magician.rollSeconds*fps;
        for(let i=Math.ceil(rollStillAt*ticks);i<=Math.ceil(ticks);i++)
            assert.equal(landingOpacity(i/ticks),255);
    }
});
function read(overrides={},profession='magician'){
    const suit={face:'♠',lit:['♠'],turn:{extra:[]},pot:0,gamble:false,...overrides};
    return magicianReadout({profession,battle:{suit}});
}
test('the magician needs all four distinct lamps, irrespective of extra suits or previous rounds',()=>{
    assert.equal(read({},'warrior'),null);
    assert.deepEqual(wagerBadges({profession:'magician',battle:{suit:{pot:0}}}),[]);
    const partial=read({lit:['♠','♦','♥'],rounds:2,turn:{extra:['♣']}});
    assert.equal(partial.full,false);
    assert.equal(partial.lights[2].tile,tiles.off+2);
    assert.equal(partial.lights[2].active,true);
    assert.equal(partial.lights[2].on,false);
    assert.equal(read({lit:['♠','♦','♥','♥']}).full,false);
    const lit=['♠','♦','♣','♥'];
    assert(read({lit}).full);
    assert.equal(read({lit,gamble:true}).full,true);
    assert.deepEqual(read({lit,gamble:true}).lights,read({lit}).lights);
    assert.equal(wagerBadges({profession:'magician',battle:{suit:{pot:0,gamble:true}}})[0].amount,0);
});
test('expanded faces use the approved midtone only after unfolding, preserving the original frames at rest',()=>{
    assert.equal(openFaceOffset(0),0);
    assert.equal(openFaceOffset(.16,2),0);
    assert.equal(openFaceOffset(.5,2),tiles.expanded);
    assert.equal(openFaceOffset(1,0),0);
    assert.equal(openFaceOffset(1,1),tiles.expanded);
    assert.equal(openFaceOffset(1,2)+tiles.glow+3,tiles.singleChip-1);
    assert.equal(tiles.singleChip+1,tiles.loss);
    assert.equal(tiles.loss+1,tiles.total);
    assert.equal(openFaceOffset(1),openFaceOffset(1,magician.openLight));
});
test('whole-die light follows the four faces and the current open-step exposure',()=>{
    for(let i=0;i<4;i++){
        assert.equal(fullGlowIndex(i,true,0,2),i);
        assert.equal(fullGlowIndex(i,false,0,2),i+4);
        assert.equal(fullGlowIndex(i,false,.5,2),i+8);
        assert.equal(fullGlowIndex(i,false,1,2),i+12);
        assert.equal(fullGlowIndex(i,false,1,1),i+8);
        assert.equal(fullGlowIndex(i,false,1,0),i+4);
    }
});
test('any unspent loss is visible without related cards or available chips',()=>{
    const { vitalExplanation } = load(path.resolve(__dirname,'../assets/game/presentation/ui/BattleVitalModel.ts'));
    const suit = {pot:0, pendingLoss:1, turn:{}, powers:[]};
    const game = {profession:'magician', battle:{suit}, usableCards:[{kind:'suit_b1'}]};
    const row = () => battleVitals(game).effects;
    const [badge] = row();
    assert.deepEqual(row().map(e=>e.icon),['loss']);
    assert.equal(badge.tile,tiles.loss);
    assert.equal(badge.amount,1);
    const hint = vitalExplanation(badge,true);
    assert.match(hint.title,/亏损筹码.*1 枚/);
    assert.equal(hint.body,'跨回合保留，不能押注。');
    game.usableCards.push({kind:'suit_27'});
    assert.deepEqual(vitalExplanation(row()[0],true),hint);
    suit.pendingLoss=0;
    assert.deepEqual(row(),[]);
});
test('cards and active insurance add details to the read-only loss badge',()=>{
    const { vitalExplanation } = load(path.resolve(__dirname,'../assets/game/presentation/ui/BattleVitalModel.ts'));
    const suit = {pot:0, pendingLoss:19, turn:{}, powers:['suit_27_plus'], insuranceProgress:[2]};
    const game = {profession:'magician', battle:{suit}, usableCards:[{kind:'suit_11'},{kind:'suit_20_plus'}]};
    const row = () => battleVitals(game).effects;
    const [loss] = row();
    assert.equal(row().length,1);
    assert.deepEqual([loss.icon, loss.tile, loss.amount],['loss',tiles.loss,19]);
    const hint = vitalExplanation(loss,true);
    assert.match(hint.title,/亏损筹码.*19 枚/);
    assert.match(hint.body,/守本\+.*格挡\+8.*16枚/);
    assert.match(hint.body,/败局反扑.*伤害\+9/);
    assert.match(hint.body,/止损保险\+.*2\/4/);
    suit.pot=5;
    suit.ticket={id:1,colors:['♣'],entries:[{kind:'manual',amount:4}],riders:[],rescues:0};
    assert.deepEqual(row().map(e=>e.icon),['chips','stake','loss']);
    suit.pendingLoss=0;
    assert.deepEqual(row().map(e=>e.icon),['chips','stake']);
    suit.pendingLoss=5;
    game.usableCards=[{kind:'suit_59'}];
    assert.deepEqual(row().map(e=>e.icon),['chips','stake','loss']);
    const policyOnly=vitalExplanation(row().at(-1),true);
    assert.match(policyOnly.body,/止损保险\+.*2\/4/);
    assert.doesNotMatch(policyOnly.body,/守本|败局反扑/);
    suit.powers=[];
    suit.insuranceProgress=[];
    assert.deepEqual(row().map(e=>e.icon),['chips','stake','loss']);
    assert.doesNotMatch(vitalExplanation(row().at(-1),true).body,/守本|败局反扑|止损保险/);
});
test('pot and shared multi-entry stake remain separate, including when the remaining pot is empty',()=>{
    for(const key of magician.badges.filter(k=>k!=='chips')){
        const suit={pot:0,turn:{},ticket:{colors:[...key].reverse(),entries:[{amount:2},{amount:3}]}};
        const game={profession:'magician',battle:{suit}};
        const [pot,stake]=battleVitals(game).effects;
        assert.deepEqual(pot,{icon:'chips',amount:0,tile:tiles.badges+magician.badges.indexOf('chips')});
        assert.deepEqual(stake,{icon:'stake',amount:5,tile:tiles.badges+magician.badges.indexOf(key)});
        assert.deepEqual(wagerBadges({...game,profession:'warrior'}),[]);
    }
});
test('53 shows its pending hit on chips or stake and leaves the return unchanged',()=>{
    const {vitalExplanation}=load(path.resolve(__dirname,'../assets/game/presentation/ui/BattleVitalModel.ts'));
    const effects={riders:[],rescues:0,profitHits:['suit_53','suit_53_plus']};
    const suit={pot:0,turn:{},powers:[],preparedWager:effects};
    const game={profession:'magician',battle:{suit}};
    const hint=()=>vitalExplanation(battleVitals(game).effects.at(-1),true).body;
    assert.match(hint(),/下次开奖若押中.*\n每个敌人受到2次伤害/);
    assert.doesNotMatch(hint(),/返还增加/);
    delete suit.preparedWager;
    suit.ticket={...effects,id:1,colors:['♠','♦'],entries:[{kind:'manual',amount:3}]};
    assert.match(hint(),/押中返还6枚筹码/);
    assert.match(hint(),/净赚的筹码数/);
    assert.doesNotMatch(hint(),/返还增加/);
});

test('chip and ticket explanations show prepared effects and the exact enhanced return',()=>{
    const {vitalExplanation}=load(path.resolve(__dirname,'../assets/game/presentation/ui/BattleVitalModel.ts'));
    const effects={returnBonusPercent:75,rescues:1,riders:[{kind:'suit_10',damage:8}]};
    const suit={pot:0,turn:{},powers:[],preparedWager:effects};
    const game={profession:'magician',battle:{suit}};
    const [chips]=battleVitals(game).effects;
    assert.equal(chips.amount,0);
    assert.match(vitalExplanation(chips,true).body,/获得筹码.*\n.*75%\n.*补掷1次\n.*全体1次/);
    delete suit.preparedWager;
    suit.ticket={...effects,id:1,colors:['♣','♥'],entries:[{kind:'manual',amount:3}]};
    const stake=()=>vitalExplanation(battleVitals(game).effects[1],true).body;
    assert.match(stake(),/押中返还10枚筹码/);
    suit.powers.push('suit_69');
    assert.match(stake(),/押中返还17枚筹码/);
});

test('a wager stays together across row breaks, large values and payout',()=>{
    const effects=['weak','prevent','strength','vulnerable'].map(icon=>({icon,amount:1}));
    const chips={icon:'chips',amount:12}, stake={icon:'stake',amount:6};
    for(const count of [2,3,4]){
        const cells=statusPositions([...effects.slice(0,count),chips,stake]);
        assert.equal(cells[count].y,cells[count+1].y);
        assert.equal(cells[count].y===cells[0].y,count===2);
        if(count>2)assert.equal(cells[count].x,cells[0].x);
    }
    const large=statusPositions([...effects,{...chips,amount:120},{...stake,amount:325}]);
    assert.equal(large[4].width,2);
    assert(large[5].x-large[4].x>=76);
    assert.equal(statusPositions([effects[0],chips])[1].y,large[0].y);
});
test('full lights reach the configured peak and return to rest at the wrap',()=>{
    const {breathSeconds,risePercent,glowOpacity}=magician;
    assert.equal(lampOpacity(0),0);
    assert.equal(lampOpacity(breathSeconds*risePercent/100),glowOpacity);
    assert.equal(lampOpacity(breathSeconds),0);
});
test('a fourth suit gradually illuminates all marks and meets the breath at its peak',()=>{
    const {glowRiseSeconds:duration,glowOpacity:peak,breathSeconds:period,risePercent}=magician;
    const steps=Array.from({length:33},(_,i)=>fullSetOpacity(i*duration/32));
    assert.equal(steps[0],0);
    assert(Math.abs(steps[16]-peak/2)<=.5);
    assert.equal(steps[32],peak);
    assert(steps.every((level,i)=>i===0||level>=steps[i-1]));
    assert.equal(fullSetOpacity(duration+.0001),peak);
    assert.equal(fullSetOpacity(duration+period*(1-risePercent/100)),Math.round(.76*peak));
    assert.equal(fullSetOpacity(duration+period),peak);
});
test('only the outgoing ticket can trigger a tear, not a rescue, refund or restored result',()=>{
    const suit={pot:8,turn:{},ticket:{id:7,colors:['♠','♥'],entries:[{amount:5}]}};
    const snapshot=()=>battleVitals({profession:'magician',battle:{suit}});
    const before=snapshot();
    suit.lastWager={id:6,outcome:'loss'};
    assert.equal(lostWagerTile(before,snapshot()),undefined);
    delete suit.ticket;
    assert.equal(lostWagerTile(before,snapshot()),undefined);
    for (const outcome of ['win','refund','loss']) {
        suit.lastWager={id:7,outcome};
        const next=snapshot();
        const expected=outcome==='loss'?tiles.badges+magician.badges.indexOf('♠♥'):undefined;
        assert.equal(lostWagerTile(before,next),expected);
        assert.equal(lostWagerTile(next,next),undefined);
        assert.equal(lostWagerTile(undefined,next),undefined);
    }
});
