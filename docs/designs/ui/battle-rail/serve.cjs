// Isolated Cocos build, deterministic review saves. The browser's game saves are never accessed.
const path=require('node:path'), fs=require('node:fs'), {once}=require('node:events');
const root=path.resolve(__dirname,'../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {servePreview}=require(path.join(root,'tools/serve-preview.cjs'));
const {from,seed}=require(path.join(root,'tools/qa/magician-choices-fixture.cjs'));
const directory=path.resolve(process.env.THE_END_QA_WEB_DIR||path.join(root,'build/web-desktop'));
const here=file=>path.join(__dirname,file);
const translucent=process.argv.includes('--transparency');
const navigation=process.argv.includes('--navigation');
const native=process.argv.includes('--native');
if(native)fs.mkdirSync(here('native'),{recursive:true});
function fixture(mode){
 const { GameSession }=from('application/GameSession');
 const g=new GameSession(mode==='forest'?11:17).game;
 g.storedRelics={keeper_watch:1};
 const result=g.start('standard',mode==='plain'?undefined:'keeper_watch',mode==='warrior'?'warrior':'magician');
 if(!result.ok)throw Error(result.message);
 if(mode==='trail'||mode==='forest'||(native&&mode==='warrior')){
   const map=g.extractionMap;
   const chests=map.map.nodes.filter(n=>n.role==='relicChest').slice(0,3);
   for(const n of chests){
     for(const ids of [map.exploredNodeIds,map.claimedNormalNodeIds,map.clearedNodeIds]) if(!ids.includes(n.id))ids.push(n.id);
     if(!map.revealedSectors.includes(n.sectorId))map.revealedSectors.push(n.sectorId);
   }
   map.foundRelics={quill_book:1,wind_wheel:1,victory_bell:1};
 }
 if(!native&&['full','warrior'].includes(mode)){
   const map=g.extractionMap;
   map.foundRelics={scale_shield:1,quill_book:1,wind_wheel:1,victory_bell:1,ember_censer:1,hunter_badge:1};
   map.relicCountAtEntry=Object.keys(map.foundRelics).length;
   map.stage=1+Math.ceil(map.relicCountAtEntry/map.map.nodes.filter(n=>n.role==='relicChest').length);
 }
 g.health-=12;
 const entry=g.startPreviewEncounter('s04','s05');
 if(!entry.ok)throw Error(entry.message);
 const b=g.battle;
 b.block=7;
 if(b.suit)b.suit.pot=5;
 return g;
}
const source=fs.readFileSync(path.join(directory,'index.html'),'utf8');
const files=new Map();
for(const mode of native?['trail','forest','plain','warrior']:navigation?['trail','forest']:['trail','forest','plain','full','warrior']){
 const records=JSON.stringify(seed(fixture(mode))).replace(/</g,'\\u003c');
 const init='<script>(()=>{const db=new Map('+records+');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),clear:()=>db.clear(),key:i=>Array.from(db.keys())[i]??null}});})();</script>';
 const seeded=source.replace('<head>',()=>'<head>'+init);
 const html=native?seeded:seeded.replace('</body>',()=>'<script src="/surfaces.js"></script><script src="/rail.js"></script></body>');
 const file=(native?'native/':'')+mode+'.html';fs.writeFileSync(here(file),html);files.set('/'+mode+'.html',here(file));
}
files.set('/',native?path.join(directory,'index.html'):here(navigation?'navigation/index.html':translucent?'transparency.html':'index.html'));
if(navigation) {
 const master=path.join(root,'art-source/ashen-labyrinth/interface');
 files.set('/pile-swords.svg',path.join(master,'pile-swords.svg'));
 files.set('/deck.html',here('navigation/deck.html'));
 files.set('/painted-deck.html',here('navigation/deck.html'));
 for(const name of ['sword-face.png','sword-face-bold.png'])
   files.set('/navigation/'+name,here('navigation/painted/'+name));
 files.set('/navigation/sword-deck.png',path.join(master,'navigation/sword-deck.png'));
 for(const name of ['deck.js','deck-session.js','painted-deck.js'])files.set('/navigation/'+name,here('navigation/'+name));
 files.set('/saturation.html',here('navigation/index.html'));
 files.set('/palettes.html',here('navigation/index.html'));
 files.set('/outline.html',here('navigation/index.html'));
 files.set('/width.html',here('navigation/index.html'));
 files.set('/rounded.html',here('navigation/index.html'));
 files.set('/height.html',here('navigation/index.html'));
 files.set('/tall.html',here('navigation/index.html'));
 files.set('/navigation/pewter-gear.png',here('navigation/height/pewter-gear.png'));
 files.set('/navigation/selected-objects.png',here('navigation/shape/selected-objects.png'));
 files.set('/navigation/rounded.js',here('navigation/rounded.js'));
 for(const name of ['sprites.js','illustrations.js','palettes.js','outline.js','moonlit-objects.png','contact.png'])
   files.set('/navigation/'+name,here('navigation/'+name));
 const galleries={'':['0','A','B','C'],'saturation/':['A0','A1','A2','A3'],'palettes/':['P0','P1','P2','P3'],'outline/':['K0','K1','K2','K3'],'width/':['F0','F1','F2','F3']};
 galleries['rounded/']=['R0','R1','R2','R3'];
 galleries['height/']=['H0','H1','H2','H3'];
 galleries['tall/']=['T0','T1','T2','T3'];
 galleries['deck/']=['D0','D1','D2','D3'];
 galleries['painted/']=['E0','E1','E2','E3'];
 for(const [folder,sets] of Object.entries(galleries))for(const scene of ['forest','trail','small']) for(const set of sets){
   for(const suffix of ['', '-corner','-hover']){
     const file='navigation/'+folder+scene+'-'+set+suffix+'.png';
     files.set('/'+file,here(file));
   }
 }
}
files.set('/transparency.html',here('transparency.html'));
{
 for(const view of ['trail','forest','small','plain','strip','canopy']){
   for(const alpha of [0,20,40,60]){
    const file=view+'-'+alpha+'.png';files.set('/opacity/'+file,here('opacity/'+file));
   }
 }
 files.set('/opacity/compare.png', here('opacity/compare.png'));
}
files.set('/pile.svg',path.join(root,'art-source/ashen-labyrinth/interface/pile-bluestone.svg'));
for(const name of ['rail.js','surfaces.js','blue-lintel.png','index.html','compare.png'])files.set('/'+name,here(name));
for(const view of ['trail','plain','full','warrior','small','strip','over','context','crop']){
 for(const id of ['0','A','B','C']){
   const file=view+'-'+id+'.png';files.set('/'+file,here(file));
 }
}
const port=Number(process.argv.slice(2).find(a=>/^\d+$/.test(a))||0);
const server=servePreview({directory,files,port,label:'Battle rail'});
once(server,'listening').then(()=>{
 const origin='http://127.0.0.1:'+server.address().port;
 fs.writeFileSync(here(native?'native/origin.txt':navigation?'navigation/origin.txt':translucent?'transparency-origin.txt':'origin.txt'),origin);
 console.log(origin+(native?'/trail.html?save=on':navigation?'/trail.html?save=on&icons=B':translucent?'/trail.html?save=on&transparency=40':'/trail.html?save=on&rail=C'));
});
