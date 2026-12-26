// Isolated shape studies, without HUD, quantity labels, card names or gameplay hooks.
require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const spec=require('./counterforms.json');
const {engrave}=require('./counterforms-art.cjs');
const folder=path.join(__dirname,'counterforms');
const atlas=path.resolve(__dirname,'../../../../assets/ashen-labyrinth/interface/card-rarity.png');
async function main(){
    fs.mkdirSync(folder,{recursive:true});
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const page=await browser.newPage({viewport:{width:1480,height:900}});
        const item = path.join(folder,'counterforms.js');
        fs.writeFileSync(item,'window.deckPrints='+JSON.stringify(spec)+';');
        await page.addScriptTag({path:item});
        const png='data:image/png;base64,'+fs.readFileSync(atlas,'base64');
        await page.evaluate(async uri=>{
           const rim=new Image();rim.src=uri;await rim.decode();
           window.cardRim=rim;
        },png);
        const checks=[];
        for (const {id} of spec.pairs){
            const data=await page.evaluate(engrave,id);
            for(const [tag,content] of Object.entries(data.files)){
                fs.writeFileSync(path.join(folder,id+'-'+tag+'.png'),Buffer.from(content,'base64'));
            }
            if(data.check.rotationErrors!==0)throw Error('Invalid rotational symmetry '+id);
            checks.push(data.check);
        }
        fs.writeFileSync(path.join(folder,'print-checks.json'),JSON.stringify(checks,null,2));
        console.log(checks);
        const markup=spec.pairs.map(p=>'<img style="width:270px;height:auto" src="'+p.id+'-card.png">').join('');
        fs.writeFileSync(path.join(folder,'sample.html'),'<body style="background:#101723;display:flex;align-items:center;gap:12px;margin:14px">'+markup+'</body>');
        await page.setViewportSize({width:1144,height:440});
        await page.goto(pathToFileURL(path.join(folder,'sample.html')).href);
        await page.screenshot({path:path.join(folder,'sample.png')});
        const board=path.join(__dirname,'counterforms.html');
        if(!fs.existsSync(board))return;
        await page.setViewportSize({width:1500,height:1220});
        for(const mode of ['neutral','proof','key']){
            await page.goto(pathToFileURL(board).href+'?print='+mode);
            await page.evaluate(async()=>{
               await Promise.all([...document.images].map(i=>i.decode()));
               await document.fonts.ready;
            });
            await page.locator('#proof').screenshot({path:path.join(folder,mode+'.png')});
        }
    }finally{await browser.close()}
}
function serve(){
    const {servePreview}=require('../../../../tools/serve-preview.cjs');
    const gallery=path.join(__dirname,'counterforms.html');
    const files=new Map([['/',gallery],['/compare',gallery]]);
    for(const name of fs.readdirSync(folder)){
        if(/^(?:[a-z]+-(?:key|print|card)\.png|counterforms\.js|(?:neutral|proof|key)\.png)$/.test(name))
            files.set('/output/designs/ui/card-backs/counterforms/'+name,path.join(folder,name));
    }
    servePreview({directory:folder,port:7473,files,label:'卡背构图评审'});
}
if(process.argv.includes('--serve'))serve();
else main().catch(e=>{console.error(e);process.exitCode=1});
