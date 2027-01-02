'use strict';
// Bind exactly one disposable map to each preview, with no access to existing progress.
const fs = require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'../../../..'), file=f=>path.join(__dirname,f);
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {servePreview}=require(path.join(root,'tools/serve-preview.cjs'));
const {from,seed}=require(path.join(root,'tools/qa/magician-choices-fixture.cjs'));
const {GameSession}=from('application/GameSession');
const directory=process.env.THE_END_QA_WEB_DIR||path.join(root,'build/web-desktop');
const source=fs.readFileSync(path.join(directory,'index.html'),'utf8');
const forms=process.argv.includes('--forms'), ink=forms||process.argv.includes('--ink');
const dest=forms?'forms-':ink?'finish-':'';
const files=new Map();
for(const full of [false,true]){
    const game=new GameSession(17).game;
    if(!game.start('standard',undefined,'magician').ok)throw Error('Cannot start');
    if(full){
        // In the revealed test save, collect one actual relic then walk back.
        // Include both chest states and the original starting gate on the same floor.
        const {resolveCurrentNode}=from('core/systems/ExtractionMapState');
        const map=game.extractionMap;
        map.revealedSectors=map.map.sectors.map(sector=>sector.id);
        const chest=map.map.nodes.filter(n=>n.role==='relicChest').at(-1);
        const edge=map.map.edges.find(e=>e.to===chest.id||e.from===chest.id);
        const start=edge.from===chest.id?edge.to:edge.from;
        map.currentNodeId=start;
        map.exploredNodeIds.push(start);
        resolveCurrentNode(map);
        if(!game.enterNode(chest.id).ok || !game.chooseRelic(map.relicOffer[0]).ok ||
           !game.enterNode(start).ok || game.phase!=='map')throw Error('Cannot set up the opened chest');
    }
    const mem=JSON.stringify(seed(game)).replace(/</g,'\\u003c');
    const install='<script>(()=>{const db=new Map('+mem+');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),clear:()=>db.clear(),key:i=>[...db.keys()][i]??null}})})();</script>';
    const page=full?'atlas.html':'trail.html';
    fs.writeFileSync(file(page),source.replace('<head>',()=>'<head>'+install)
       .replace('</body>','<script src="/signs/live.js"></script></body>'));
    files.set('/'+page,file(page));
}
for(const name of ['index.html','live.js','regions.json','A.png','B.png','C.png','catalog.png','comparison.png','pair.png']){
    files.set('/signs/'+name,file(name));
}
if(ink){
    for(const asset of ['D-arms.png','D-trail.png','D-cases.png','ink.js','D1.png','D2.png','D3.png']){
        files.set('/signs/'+asset,file(asset));
    }
    if(forms){
        for(const key of ['E','F','G']){
            files.set('/signs/map-'+key+'.png', file('map-'+key+'.png'));
            files.set('/signs/'+key+'.png',file(key+'.png'));
        }
        for(const key of ['draw-sword','discard-broken-sword','stamina-seal']){
            files.set('/signs/'+key+'.png',path.join(root,'assets/ashen-labyrinth/interface',key+'.png'));
        }
    }
    files.set('/signs/outline.js',path.join(__dirname,'../battle-rail/navigation/outline.js'));
    files.set('/signs/regions.json',file(dest+'regions.json'));
    files.set('/signs/catalog.png',file(dest+'catalog.png'));
    files.set('/signs/pair.png',file(dest+'pair.png'));
}
files.set('/signs/terrace-icons.png',path.join(root,'assets/resources/art/onion-map/terrace-icons.png'));
files.set('/signs/treasure.png',path.join(root,'assets/resources/art/遗物宝箱.png'));
for(const v of ['original','A','B','C','D1','D2','D3','E','F','G'])for(const scene of ['near','clear','route','all','narrow','key','phone']){
    const f=v+'-'+scene+'.png';
    files.set('/signs/'+f,file(f));
}
if(process.argv.includes('--fixtures-only')) process.exit(0);
const server=servePreview({directory,files,label:'星辉高台 · 地图节点评审',port:0});
server.once('listening',()=>fs.writeFileSync(file(dest+'origin.txt'),'http://127.0.0.1:'+server.address().port));
