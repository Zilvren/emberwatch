// In-memory input for live selection and art review. All decisions go through the game API.
const path = require('node:path'),assert = require('node:assert/strict');
const base=path.resolve(__dirname,'../..');
const load=require('../load-ts.cjs').createGameLoader();
const from=name=>load(path.join(base,'assets/game',name+'.ts'));
const { GameSession }=from('application/GameSession');
const { FourSuitSaves }=from('infrastructure/FourSuitSaves');
const { suitCard }=from('core/content/SuitCards');
const { MANUAL_WAGER }=from('core/state/SuitState');
const cases={
    back:'28', backOne:'28', backNone:'28', dye:'58', double:'58_plus', return:'58',
    ink:'56', drawn:'40_plus', retain:'44', last:'44', crowded:'44', newColor:'58', free:'58', start:'58',
    allInk:'56', flow:'40', same:'58', forward:'b4', throw:'b4', quick:'38_plus', two:'58_plus'
};
function sample(name) {
    const g=new GameSession(17).game;
    assert(g.start('standard',undefined,'magician').ok);
    const wanted=[cases[name],'b1','b2','b3','b2','b4'].map(code=>'suit_'+code);
    wanted.forEach((kind,i)=>g.cards[i].kind=kind);
    assert(g.startPreviewEncounter('e01').ok);
    const b=g.battle,s=b.suit,all=[...b.hand,...b.draw];
    b.hand=wanted.map(kind=>{
        const i=all.findIndex(c=>c.kind===kind);
        assert.notEqual(i,-1);return all.splice(i,1)[0];
    });
    b.draw=all;
    if(name==='last')b.draw.push(...b.hand.splice(2));
    if(name==='crowded')b.hand.push(...b.draw.splice(0,4));
    s.face=['drawn','flow','allInk','quick'].includes(name)?suitCard(wanted[0]).suit:'♦';
    if (name === 'flow' || name === 'drawn') b.draw.sort((a,b) => Number(suitCard(a.kind).suit===s.face)-Number(suitCard(b.kind).suit===s.face));
    s.lit=name==='back'?['♥','♠','♦']:name==='backOne'?['♣','♦']:[s.face];
    if(name==='return')s.turn.dye[b.hand[3].id]='♥';
    if(name.startsWith('back')||name==='forward'||name==='throw'){
        s.wagerSerial=1;
        s.ticket={id:1,colors:['♥'],entries:[{kind:MANUAL_WAGER,amount:3}],riders:[],rescues:0};
    }
    if(name==='free')s.pot=6;
    return g;
}
function pending(name){
    const g=sample(name);
    if(!['start','free','allInk','flow','throw','two'].includes(name)){
        const result=g.play(g.battle.hand[0].id,0);
        assert(result.ok,result.message);
    }
    if(['dye','double','return','same'].includes(name)){
        const result=g.resolveCombatChoice(['return','same'].includes(name)?'♠':'♥');
        assert(result.ok,result.message);
    }
    return g;
}
function seed(g){
    const db=new Map();
    const store=new FourSuitSaves({getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)});
    store.save(g.exportState());
    assert(store.load().state,store.warning);
    return [...db];
}
function serve({directory=process.env.THE_END_QA_WEB_DIR||path.join(base,'build/web-desktop'),extra='',files=new Map(),out=path.join(base,'output/verification/magician-choice')}={}){
    const fs=require('node:fs');
    const {servePreview}=require('../serve-preview.cjs');
    fs.mkdirSync(out,{recursive:true});
    const html=fs.readFileSync(path.join(directory,'index.html'),'utf8');
    for(const key of Object.keys(cases)){
        const entries=JSON.stringify(seed(pending(key))).replace(/</g,'\\u003c');
        const init='<script>(()=>{const db=new Map('+entries+');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem(k){return db.get(String(k))??null},setItem(k,v){db.set(String(k),String(v))},removeItem(k){db.delete(String(k))},clear(){db.clear()},key(i){return Array.from(db.keys())[i]??null}}})})();</script>';
        const page=key+'.html',name=path.join(out,page);
        fs.writeFileSync(name,html.replace('<head>',()=>'<head>'+init).replace('</body>',()=>extra+'</body>'));
        files.set('/'+page,name);
    }
    const server=servePreview({directory,files,port:0,label:'Magician choices'});
    server.on('listening',()=>{
        const origin='http://127.0.0.1:'+server.address().port;
        fs.writeFileSync(path.join(out,'origin.txt'),origin);
        console.log(origin+'/newColor.html?qa=1&save=on');
    });
    return server;
}
module.exports={base,from,cases,sample,pending,seed,serve};
if(require.main===module)serve();
