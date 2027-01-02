'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../../..');
const symbols=process.argv.includes('--symbols');
const base=name=>path.join(__dirname,name), local=name=>base((symbols?'symbols/':'')+name);
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {servePreview}=require(path.join(root,'tools/serve-preview.cjs'));
const {from,seed}=require(path.join(root,'tools/qa/magician-choices-fixture.cjs'));
const {GameSession}=from('application/GameSession');
const dir=process.env.THE_END_QA_WEB_DIR||path.join(root,'build/web-desktop');
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8'),files=new Map();
const study=require(local('study.json')),cfg=require(path.join(root,'assets/config/presentation/terrace.json'));
for(const exposed of [false,true]){
    const g=new GameSession(17).game;
    if(!g.start('standard',undefined,'magician').ok)throw Error('Map fixture failed');
    if(exposed)g.extractionMap.revealedSectors=g.extractionMap.map.sectors.map(s=>s.id);
    const saved=JSON.stringify(seed(g)).replace(/</g,'\\u003c');
    const memory='<script>(()=>{const db=new Map('+saved+');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),clear:()=>db.clear(),key:i=>Array.from(db.keys())[i]??null}})})();</script>';
    const name=exposed?'summit.html':'start.html';
    fs.writeFileSync(local(name),html.replace('<head>',()=>'<head>'+memory)
        .replace('</body>','<script src="/signs/live.js"></script><script src="/signs/focus.js"></script></body>'));
    files.set('/'+name,local(name));
}
if(symbols){
    files.set('/signs/alphabet.js',local('alphabet.js'));
    files.set('/signs/markers.png',base('B.png'));
    files.set('/signs/ref.png',base('../camp-meridian/day.png'));
    files.set('/signs/functions.png',local('functions.png'));
}
files.set('/signs/focus.js',base('focus.js'));
for(const f of ['index.html','study.json','regions.json','board.png','context.png','mono.png'])
    files.set('/signs/'+f,local(f));
for(const [key,record] of Object.entries(study.sets)){
    if(record.source)files.set('/signs/'+record.source+'.png',local(record.source+'.png'));
    files.set('/signs/'+key+'.png',key==='original'?path.join(root,'assets/resources',cfg.atlas+'.png'):local(key+'.png'));
    for(const view of Object.keys(study.cameras)){
        const f=key+'-'+view+'.png';files.set('/signs/'+f,local(f));
    }
}
for(const f of ['ink.js','live.js'])files.set('/signs/'+f,base('../terrace-signs/'+f));
files.set('/signs/outline.js',base('../battle-rail/navigation/outline.js'));
for (const key of ['stamina-seal','draw-sword','discard-broken-sword'])
    files.set('/signs/'+key+'.png',path.join(root,'assets/ashen-labyrinth/interface',key+'.png'));
const server=servePreview({directory:dir,files,label:'星辉高台 · 战斗标记',port:0});
server.once('listening',()=>fs.writeFileSync(local('origin.txt'),'http://127.0.0.1:'+server.address().port));
