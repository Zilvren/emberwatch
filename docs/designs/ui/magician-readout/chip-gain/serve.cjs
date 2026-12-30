// Isolated review. Only legitimate card commands in a private, in-memory save affect the balance.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'../../../../..');
require(path.join(base,'tools/stage-art-review.cjs')).runReview(__filename);
const {servePreview}=require(path.join(base,'tools/serve-preview.cjs'));
const {sample,seed}=require(path.join(base,'tools/qa/magician-choices-fixture.cjs'));
const {MANUAL_WAGER}=require(path.join(base,'tools/load-ts.cjs')).createGameLoader()(path.join(base,'assets/game/core/state/SuitState.ts'));
const directory=path.resolve(process.env.THE_END_QA_WEB_DIR||path.join(base,'build/web-desktop'));
const panel=path.join(__dirname,'..'),page=fs.readFileSync(path.join(directory,'index.html'),'utf8');
const fall=process.argv.includes('--drop');
const native=process.argv.includes('--native');
const profiles=require(fall?'./drop.json':'./profiles.json');
const out=native?path.join(__dirname,'native'):fall?path.join(__dirname,'drop'):__dirname;
fs.mkdirSync(out,{recursive:true});

function setup(mode){
    const g=sample('start'),b=g.battle,s=b.suit;
    const kinds=['suit_01','suit_59','suit_59_plus','suit_01','suit_46'];
    kinds.forEach((kind,i)=>{
        const card=b.hand[i];g.cards.find(row=>row.id===card.id).kind=card.kind=kind;
    });
    const full=mode==='full';
    s.pot=mode==='first'?0:mode==='wide'?98:mode==='refund'||mode==='win'?0:6;
    if (full || mode==='win'||mode==='refund'){
        s.wagerSerial=1;
        s.ticket={id:1,colors:['♠','♥'],entries:[{kind:MANUAL_WAGER,amount:5}],riders:[],rescues:mode==='refund'?1:0};
        if (mode==='win') s.rng.roll=1;
        if (mode==='refund'){s.rng.roll=4500;s.rng.rescue=1}
    }
    if(full){s.playerWeak=1;s.playerVulnerable=2;s.turn.reduction=1;s.preventHits=2}
    if(mode==='four'||mode==='eight'||mode==='many'){
        b.block=50;
        s.powers=Array(mode==='four'?1:mode==='eight'?2:5).fill('suit_67');
    }
    const data=seed(g);
    assert(data.length);
    return data;
}
function serve(){
    const files=new Map();
    for (const name of ['first','stack','wide','full','refund','win','four','eight','many']) {
        const db=JSON.stringify(setup(name)).replace(/</g,'\\u003c');
        const study=native?'':'window.chipProfiles='+JSON.stringify(profiles)+';';
        const init='<script>(()=>{const db=new Map('+db+');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),clear:()=>db.clear(),key:i=>Array.from(db.keys())[i]??null}});'+study+'})();</script>';
        const html=page.replace('<head>',()=>'<head>'+init);
        const source=native?html:html.replace('</body>',()=>'<script src="/chip-trial.js"></script></body>');
        const file=path.join(out,name+'.html');
        fs.writeFileSync(file,source);files.set('/'+name+'.html',file);
    }
    if (process.argv.includes('--fixtures-only')) return;
    if (!native) {
        const libraries={'status-badges.js':'status-badges.js','paint.js':'../battle-vitals/paint.js','settings.js':'../battle-vitals/settings.js'};
        for (const [name,file] of Object.entries(libraries))files.set('/'+name,path.resolve(panel,file));
        files.set('/chip-trial.js',path.join(__dirname,'chip-trial.js'));
    }
    for (const name of ['review.html','compare.mp4','compare.gif','compare.png','live.mp4','slow.mp4'])files.set('/'+name,path.join(out,name));
    const server=servePreview({directory,files,port:0,label:'Chip gain'});
    server.on('listening',()=>{
        const url='http://127.0.0.1:'+server.address().port;
        fs.writeFileSync(path.join(out,'origin.txt'),url);
        console.log(url+(native?'/stack.html?save=on':'/review.html'));
    });
    return server;
}
if (require.main===module)serve();
module.exports={serve};
