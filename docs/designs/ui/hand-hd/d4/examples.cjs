if (require.main === module) require("../../../../../tools/stage-art-review.cjs").runReview(__filename);
// Explicit authoring step from the project root. Copy text and condition states
// from combat. Never infer a personal trigger from suit identity alone.
const fs=require('node:fs'),path=require('node:path');
const load=require(path.join(process.cwd(),'tools/load-ts.cjs')).createLoader();
const core=p=>load('assets/game/core/'+p+'.ts');
const ui=p=>load('assets/game/presentation/cards/'+p+'.ts');
const {SUIT_CARDS,suitCard,SUITS}=core('content/SuitCards');
const {SuitCombat}=core('systems/SuitCombat'),{Random}=core('Random');
const {cardViewModel}=ui('CardViewModel'),{suitHandContext}=ui('SuitCardContext');
const cards=Object.fromEntries(SUIT_CARDS.map(d=>[d.id,d]));
const sheets=['foundation','edge','reckoning','bastion','oath','movement','clockwork','alchemy','fortune'];
function sample(code,ready){
    const c={id:'chosen',kind:'suit_'+code};
    const d=suitCard(c.kind);
    const b={enemy:'first',hp:90,maxHp:90,turn:1,intent:'attack',attack:8,hand:[c,{id:'other',kind:'suit_b1'}],draw:[],discard:[],companions:[],stamina:3,block:0};
    const e=new SuitCombat(b,new Random(9),{nextId:()=>'copy',emit(){}});
    const face=ready&&d.suit ? d.suit : SUITS.find(s=>s!==d.suit);
    b.suit.face=face;b.suit.lit=[face];b.suit.turn.colors=[SUITS.find(s=>s!==face)];
    const view={battle:b,content:{cards},suitPreview:(card,slot)=>e.preview(card,slot)};
    const m=cardViewModel(cards[c.kind],cards,'体力',{suit:suitHandContext(view,c,0)});
    const base=code.startsWith('b');
    return {cloth:m.frameType,cost:m.cost,title:m.displayTitle,type:m.plaqueLabel,effect:m.effect,extra:m.description,condition:m.conditionState,
        pip:['spade','diamond','club','heart'][SUITS.indexOf(m.suitMark.current)]||'neutral',
        art:[sheets[base?0:1+Math.floor((Number(code)-1)/9)],base?2:3,base?Number(code[1])-1:(Number(code)-1)%9]};
}
const choices=['b1','b4','b3','22','38','56','21','37','b2'];
const samples=Object.fromEntries(choices.map(k=>[k,[sample(k,false),sample(k,true)]]));

const {battleHandSlots}=load('assets/game/presentation/cards/CardMotionCurves.ts');
const {battleWindowLayout}=load('assets/game/presentation/ui/BattleWindowLayout.ts');
const read=file=>JSON.parse(fs.readFileSync('assets/'+file,'utf8'));
const hp=read('prefabs/cards/HandCard.prefab');
const {width,height}=hp[hp[0].data.__id__]._components.map(r=>hp[r.__id__]).find(a=>a.__type__==='cc.UITransform')._contentSize;
const f=battleWindowLayout(1440,900);
const cfg=read('config/presentation/motion.json').cards;
const face={width,height,titleDrop:height*66/340,titleHeight:height*.092};
const fan={width,height,scale:f.handScale};
for(const n of [6,10])fan[n]=battleHandSlots(n,f.handWidth/f.handScale,face,cfg).map(q=>[q.x,q.y,q.angle,q.scale]);
const source='// Generated only for this review by examples.cjs.\nwindow.DieSamples='+JSON.stringify(samples,null,2)+';\nwindow.DieFan='+JSON.stringify(fan)+';\n';
fs.writeFileSync(path.join(__dirname,'cards.js'),source);
