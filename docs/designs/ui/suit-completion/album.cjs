if (require.main === module) require('../../../../tools/stage-art-review.cjs').runReview(__filename);
// Generate lightweight thumbnails from live card fixtures for the whole-deck visual comparison.
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {capture}=require('../card-pilot/capture.cjs');
const approved=require('../../../../art-source/ashen-labyrinth/suit-paintings/approved.json');
const cards=require('../../../../assets/config/gameplay/four-suit-cards.json');
const release=process.argv.includes('--release');
const studies=require('./paintings.json').cards;
const local=p=>path.join(__dirname,release?'../suit-release':'.',p);
const anchors = cards.map(c=>c.code).filter(id=>approved[id] && (release||!studies[id]));
const trios={};
for(let i=0; i<anchors.length; i+=3)trios['live'+i/3]=[...anchors.slice(i,i+3),'B2','19'].slice(0,3);

async function main(){
    const fresh=release||process.argv.includes('--live');
    const atlas=require('../../../../assets/config/catalogs/card-atlases.json').paintings;
    if(fresh)await capture(local('approved'),['00'],()=>null,{desk:Object.keys(trios),hands:trios,printedDesk:true,atlas:release?atlas:null});
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const page=await browser.newPage({viewport:{width:1320,height:660}});
        await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
        const catalog=release?{}:JSON.parse(fs.readFileSync(local('catalog.js'),'utf8').split(' = ')[1].trim().replace(/;$/,''));
        const thumbs=local('thumbnails');
        fs.mkdirSync(thumbs,{recursive:true});
        const sources=new Map();
        for (const [i,code] of anchors.entries()){
            const file='approved/view/00-live'+Math.floor(i/3)+'.png';
            if (fs.existsSync(local(file))) sources.set(file,anchors.slice(Math.floor(i/3)*3,Math.floor(i/3)*3+3).map(id=>id+'-00'));
        }
        for(const [batch,entries] of Object.entries(catalog)){
            const versions=entries.some(c=>c.C)?['00','A','B','C']:['00','A','B'];
            for(let i=0;i<entries.length;i+=3)for(const v of versions){
                const file=batch+'/view/'+v+'-desk'+i/3+'.png';
                const slots=entries.slice(i,i+3).map(c=>v==='C'&&!c.C?null:c.code+'-'+v);
                if(slots.some(Boolean))sources.set(file,slots);
            }
        }
        await page.setContent('<meta charset="utf-8"><body style="margin:0;background:#12151e"><img style="display:block;width:720px"></body>');
        const output=[];
        for(const [src,slots] of sources){
            const dest=k=>path.join(thumbs,k+'.jpg');
            output.push(...slots.filter(Boolean));
            if(slots.every(k=>!k || (fs.existsSync(dest(k)) && fs.statSync(dest(k)).mtimeMs>=fs.statSync(local(src)).mtimeMs)))continue;
            await page.locator('img').evaluate(async(img,s)=>{img.src=s;await img.decode();},pathToFileURL(local(src)).href);
            for (const [i,k] of slots.entries()){
                if(!k) continue;
                const clip={x:22+i*228,y:65,width:220,height:320};
                await page.screenshot({path:dest(k),clip,quality:96});
            }
        }
        assert.equal(output.length,new Set(output).size);
        console.log('Native card thumbnails',output.length);
        if(fresh) assert(anchors.every(c=>output.includes(c+'-00')));
        const live=cards.filter(c=>anchors.includes(c.code)).map(({code,name,type,rarity})=>({code,name,type,rarity}));
        if (release) {
            assert.equal(live.length, cards.length);
            const rows=fs.readFileSync(path.resolve(__dirname,'../../../../docs/designs/card-illustration-plan.md'),'utf8').split(/\r?\n/);
            const crypto=require('node:crypto');
            for (const card of live.filter(c=>studies[c.code])){
                const row=rows.find(r=>r.startsWith('| `'+card.code+'` |'));
                card.pick=row?.split('|')[7]?.match(/\[([ABC]) · /)?.[1];
                assert(card.pick,'No matching selection for '+card.name);
                card.title=studies[card.code][card.pick].title;
                const file=path.join(__dirname,'art',card.code+'-'+card.pick+'.png');
                if(fs.existsSync(file))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
                    approved[card.code].sha256,card.name);
            }
        }
        fs.writeFileSync(local('approved.js'),'const released = '+JSON.stringify(live,null,2)+';\n');
    } finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
