// Temporary direction review. Use the real exported controller, only vary its presentation.
const fs=require('node:fs'),path=require('node:path');
const {base,setup}=require('./fixture.cjs');
const {servePreview}=require(path.join(base,'tools/serve-preview.cjs'));
const file=n=>path.join(__dirname,n);
const web=process.env.THE_END_QA_WEB_DIR || path.join(base,'build/web-desktop');
function serve(){
    const html=fs.readFileSync(path.join(web,'index.html'),'utf8');
    const files=new Map(['hand-review.html','ink.js','hand-ink.js','hand.js','hand-board.png'].map(f=>['/'+f,file(f)]));
    for(const name of ['wager','advance','pair','round','narrow','card','high','open','full','empty','follow']){
        const {entries,action}=setup(name);
        const store=JSON.stringify(entries).replace(/</g,'\\u003c');
        const init='<script>(()=>{const db=new Map('+store+');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem(k){return db.get(String(k))??null},setItem(k,v){db.set(String(k),String(v))},removeItem(k){db.delete(String(k))},key(i){return Array.from(db.keys())[i]??null},clear(){db.clear()}}});window.handStudy='+JSON.stringify({case:name,action,cfg:require('./hand-study.json')})+';})();</script>';
        const page='hand-'+name+'.html';
        fs.writeFileSync(file(page),html.replace('<head>',()=>'<head>'+init)
            .replace('</body>','<script src="/ink.js"></script><script src="/hand-ink.js"></script><script src="/hand.js"></script></body>'));
        files.set('/'+page,file(page));
    }
    const s=servePreview({directory:web,port:0,label:'Hand trial',files});
    s.on('listening',()=>{const origin='http://127.0.0.1:'+s.address().port;
        fs.writeFileSync(file('hand-origin.txt'),origin);console.log(origin+'/hand-review.html')});
    return s;
}
if(require.main===module){
    require(path.join(base,'tools/stage-art-review.cjs')).runReview(__filename);
    serve();
}
module.exports={serve};
