'use strict';
// Isolated native preview. The visible and concealed versions are separate
// temporary saves from one map seed. No workshop files or user data are written.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..'),local=f=>path.join(__dirname,f);
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const study=require('./study.json'),cfg=require(path.join(root,'assets/config/presentation/terrace.json'));
const {servePreview}=require(path.join(root,'tools/serve-preview.cjs'));
const {from,seed}=require(path.join(root,'tools/qa/magician-choices-fixture.cjs'));
const {GameSession}=from('application/GameSession');
const {resolveCurrentNode}=from('core/systems/ExtractionMapState');
const directory=process.env.THE_END_QA_WEB_DIR||path.join(root,'build/web-desktop');
const src=fs.readFileSync(path.join(directory,'index.html'),'utf8'), files=new Map();
for(const exposed of [false,true]){
    const g=new GameSession(17).game;
    assert(g.start('standard',undefined,'magician').ok);
    if(exposed){
        const m=g.extractionMap;
        m.revealedSectors=m.map.sectors.map(s=>s.id);
        const chest=m.map.nodes.filter(n=>n.role==='relicChest').at(-1);
        const edge=m.map.edges.find(e=>e.to===chest.id||e.from===chest.id);
        const prev=edge.to===chest.id?edge.from:edge.to;
        m.currentNodeId=prev;m.exploredNodeIds.push(prev);resolveCurrentNode(m);
        assert(g.enterNode(chest.id).ok&&g.chooseRelic(m.relicOffer[0]).ok&&g.enterNode(prev).ok&&g.phase==='map');
    }
    const data=JSON.stringify(seed(g)).replace(/</g,'\\u003c');
    const storage='<script>(()=>{const db=new Map('+data+');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),clear:()=>db.clear(),key:i=>Array.from(db.keys())[i]??null}})})();</script>';
    const name=exposed?'summit.html':'start.html';
    fs.writeFileSync(local(name),src.replace('<head>',()=>'<head>'+storage)
       .replace('</body>','<script src="/book/glyphs.js"></script><script src="/book/live.js"></script></body>'));
    files.set('/'+name,local(name));
}
const bind=(name,src=name)=>files.set('/book/'+name,local(src));
for(const f of ['index.html','glyphs.js','live.js','study.json','regions.json','samples.png','zoom.png','contact.png','comparison.png','small.png','overview.png','actual.png'])bind(f);
for(const id of study.controls)
    files.set('/book/'+id+'.png',path.join(root,'art-source/ashen-labyrinth/interface/navigation',id+'.png'));
for(const page of ['paint','scene','types','detail','zoom','hover','overview','focus','compare','cases','collection','layouts'])bind(page+'.png');
for(const id of study.refined)bind(id+'-sheet.png');
for(const v of study.order){
    if(v!=='original'&&v!=='adaptive')bind(v+'.png',v==='notes'?'approved-shape.png':v+'.png');
    for(const view of Object.keys(study.cameras))bind(v+'-'+view+'.png');
}
files.set('/book/styles.png',local('styles.png'));
for(const zoom of ['wide','standard','near','hover','transition','before'])bind('zoom-'+zoom+'.png');
files.set('/book/original.png',path.join(root,'assets/resources',cfg.atlas+'.png'));
files.set('/book/chests.png',path.join(root,'assets/resources',cfg.relicSheet.resource+'.png'));
const server=servePreview({directory,files,label:'星辉高台 · 画法与缩放',port:0});
server.once('listening',()=>fs.writeFileSync(local('origin.txt'),'http://127.0.0.1:'+server.address().port));
