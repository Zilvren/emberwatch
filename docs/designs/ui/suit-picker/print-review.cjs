const fs=require('node:fs'),path=require('node:path');
const {base,actions,setup}=require('./fixture.cjs');
const {servePreview}=require(path.join(base,'tools/serve-preview.cjs'));
require(path.join(base,'tools/stage-art-review.cjs')).runReview(__filename);
const file=n=>path.join(__dirname,n);
const web=process.env.THE_END_QA_WEB_DIR||path.join(base,'build/web-desktop');
const files=new Map(['print.html','ink.js','hand-ink.js','print-sprite.js','print-review.js'].map(n=>['/'+n,file(n)]));
for(const key of ['chips','paper','ink']){
    const png=key==='paper'?path.join(base,'art-source/ashen-labyrinth/interface/suit-choice-paper.png'):file('prints/'+key+'.png');
    if(!fs.existsSync(png))throw Error('Missing study '+png);
    files.set('/proof-'+key+'.png',png);
}
files.set('/comparison.png',file('prints/compare.png'));
const doc=fs.readFileSync(path.join(web,'index.html'),'utf8');
for(const mode of Object.keys(actions)){
    const entries=process.env.THE_END_QA_FIXTURE_DIR?[]:setup(mode,true).entries;
    const init='<script>(()=>{const db=new Map('+JSON.stringify(entries).replace(/</g,'\\u003c')+');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem(k){return db.get(String(k))??null},setItem(k,v){db.set(String(k),String(v))},removeItem(k){db.delete(String(k))},clear(){db.clear()},key(i){return Array.from(db.keys())[i]??null}}});window.handStudy={cfg:'+JSON.stringify(require('./hand-study.json'))+'}})();</script>';
    const name='print-'+mode+'.html';
    // Reuse only the isolated fixtures exported with this exact build if the live card catalog has moved.
    const pinned=process.env.THE_END_QA_FIXTURE_DIR;
    const html=pinned?fs.readFileSync(path.join(pinned,'play-'+mode+'.html'),'utf8')
        .replace('<head>',()=>'<head><script>window.handStudy={cfg:'+JSON.stringify(require('./hand-study.json'))+'}</script>')
        :doc.replace('<head>',()=>'<head>'+init);
    fs.writeFileSync(file(name),html.replace('</body>',
        '<script src="/ink.js"></script><script src="/hand-ink.js"></script><script src="/print-sprite.js"></script><script src="/print-review.js"></script></body>'));
    files.set('/'+name,file(name));
}
const s=servePreview({directory:web,port:0,label:'Illustration review',files});
s.on('listening',()=>{const origin='http://127.0.0.1:'+s.address().port;
    fs.writeFileSync(file('prints/origin.txt'),origin);console.log(origin+'/print.html')});
