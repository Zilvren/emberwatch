// Isolated Cocos study. Every build uses the same memory-only game fixture.
// Only the four deployed resource routes are exchanged; no renderer hooks.
const fs=require('node:fs'),path=require('node:path'),{once}=require('node:events');
const root=path.resolve(__dirname,'../../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {from,seed}=require(path.join(root,'tools/qa/magician-choices-fixture.cjs'));
const {GameSession}=from('application/GameSession');
const {SUITS}=from('core/content/SuitCards');
const {servePreview}=require(path.join(root,'tools/serve-preview.cjs'));
const directory=process.env.THE_END_QA_WEB_DIR||path.join(root,'build/web-desktop');
const {divider}=require(path.join(root,'assets/config/catalogs/card-atlases.json'));
const {four_suit_die:relic}=require(path.join(root,'assets/config/presentation/starting-relic-art.json'));
const spec=require(path.join(root,'assets/config/presentation/battle-hud.json')).magician;
const resources=[relic.resource,divider.resource,spec.resource,spec.fullGlowResource];
const file=name=>path.join(__dirname,name);
function fixture(full){
    const g=new GameSession(17).game;
    const types=['b3','b4','21','56','b1','b2'].map(n=>'suit_'+n);
    if(!g.start('standard',undefined,'magician').ok)throw Error('Could not start');
    types.forEach((kind,i)=>g.cards[i].kind=kind);
    if(!g.startPreviewEncounter('s04','s05').ok)throw Error('Could not start preview');
    const b=g.battle, cards=[...b.hand,...b.draw];
    b.hand=types.map(kind=>cards.find(c=>c.kind===kind));
    b.draw=cards.filter(c=>!b.hand.includes(c));
    b.suit.face=SUITS[0];
    b.suit.lit=full?[...SUITS]:[SUITS[0]];
    return JSON.stringify(seed(g)).replace(/</g,'\\u003c');
}
const game=fs.readFileSync(path.join(directory,'index.html'),'utf8');
const samples=['play','full'];
for(const id of samples){
    const init='<script>(()=>{const db=new Map('+fixture(id==='full')+');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),clear:()=>db.clear(),key:i=>Array.from(db.keys())[i]??null}});})();</script>';
    fs.writeFileSync(file(id+'.html'),game.replace('<head>',()=>'<head>'+init));
}
async function serve(label,files){
    const server=servePreview({directory,files,label,port:0});
    await once(server,'listening');
    return 'http://127.0.0.1:'+server.address().port;
}
(async()=>{
    if(process.argv.includes('--native')){
        const files=new Map(samples.map(page=>['/'+page+'.html',file(page+'.html')]));
        const origin=await serve('Production die',files);
        fs.writeFileSync(file('native-origin.txt'),origin);
        console.log(origin+'/play.html?save=on');
        return;
    }
    const origins={},gallery=new Map([['/',file('index.html')],['/origins.json',file('origins.json')]]);
    for(const code of ['0','A','B','C','AB','A65','L1','L2','L3']){
        const files=new Map(samples.map(page=>['/'+page+'.html',file(page+'.html')]));
        for(const resource of resources){
            const src=path.join(root,'assets/resources',resource+'.png');
            const {uuid}=JSON.parse(fs.readFileSync(src+'.meta','utf8'));
            const url='/assets/resources/native/'+uuid.slice(0,2)+'/'+uuid+'.png';
            const paint=file(code+'/'+path.basename(src));
            if(!fs.existsSync(paint)||!fs.existsSync(path.join(directory,url)))throw Error(paint);
            files.set(url,paint);
            if(resource===relic.resource)gallery.set('/'+code+'-relic.png',paint);
        }
        for(const view of ['rest','open','highlight','full','hover','small','large','single','card','fold','all','bag','relicbar','fan'])
            gallery.set('/'+code+'-'+view+'.png',file(code+'-'+view+'.png'));
        origins[code]=await serve('Die '+code,files);
    }
    fs.writeFileSync(file('origins.json'),JSON.stringify(origins,null,2));
    const origin=await serve('Material board',gallery);
    fs.writeFileSync(file('origin.txt'),origin);
    console.log(origin,origins);
})().catch(e=>{console.error(e);process.exit(1)});
