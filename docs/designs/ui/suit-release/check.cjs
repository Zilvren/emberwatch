if(require.main===module)require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs=require('node:fs');
const path=require('node:path');
const {fileURLToPath,pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const data=require('../../../../art-source/ashen-labyrinth/suit-paintings/approved.json');
const {paintings}=require('../../../../assets/config/catalogs/card-atlases.json');
const at=file=>path.join(__dirname,file);
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
async function run(){
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const page=await browser.newPage({viewport:{width:1580,height:960}});
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120))});
        await page.goto(pathToFileURL(at('index.html')).href);
        const decode=()=>page.evaluate(async()=>{
            await Promise.all(Array.from(document.querySelectorAll('main img'),i=>i.decode()));
            await document.fonts.ready;
            if(document.documentElement.scrollWidth>innerWidth) throw Error('Horizontal overflow');
            return document.querySelectorAll('.tile').length;
        });
        assert.equal(await decode(),76);
        const cards=await page.evaluate(()=>released);
        const text=fs.readFileSync(at('../../../../docs/designs/art-bible.md'),'utf8').split('<a id="suit-release"></a>')[1].split('### 插画画法与参照')[0];
        const selection={};
        for (const row of text.split(/\r?\n/).filter(r=>/^\| (3B|[4-9]|10) \|/.test(r))){
            for (const [index, picks] of row.split('|').slice(2,4).entries()){
                for (const item of picks.trim().split('、')){
                    const [code,name]=item.split(' ');
                    assert(!selection[code], 'Repeated selection '+code);
                    selection[code]={name,pick:index===0?'A':'B'};
                }
            }
        }
        if(fs.existsSync(at('selection.txt')))assert.deepEqual(selection,Object.fromEntries(fs.readFileSync(at('selection.txt'),'utf8').trim().split(/\r?\n/).map(line=>{
            const [code,name,pick]=line.split(/\s+/);
            return [code,{name,pick}];
        })));
        assert.equal(Object.keys(selection).length,61);
        for (const c of cards){
            if(c.pick)assert.deepEqual({name:c.name,pick:c.pick},selection[c.code]);
            else assert(!selection[c.code]);
        }
        await page.screenshot({path:at('all.jpg'),quality:97,fullPage:true});
        for(const [filter,count] of [['new',61],['A',32],['B',29],['old',15],['',76]]){
            await page.selectOption('#filter',filter);
            assert.equal(await decode(),count);
        }
        await page.click('.tile');
        for(const c of cards){
            const info=await page.evaluate(async()=>{
                const img=document.getElementById('large');
                await img.decode();
                return [img.alt,document.querySelector('#source').href];
            });
            assert.equal(info[0],c.name);
            assert.equal(hash(fileURLToPath(info[1])),data[c.code].sha256);
            await page.keyboard.press('ArrowRight');
        }
        await page.keyboard.press('Escape');
        await page.click('#gray');
        assert.equal(await page.locator('#hands').getAttribute('href'),'families-gray.jpg');
        await page.click('#gray');
        for (const [width,height] of [[844,390],[390,844],[320,640],[1440,900]]){
            await page.setViewportSize({width,height});
            await decode();
        }
        await page.fill('#search','稳守');
        assert.equal(await decode(),1);
        const files=[];
        for(const {name} of paintings.sheets){
            const runtime='../../../../assets/resources/'+paintings.directory+'/'+name+'.png';
            const meta=JSON.parse(fs.readFileSync(at(runtime+'.meta'),'utf8'));
            const rel=meta.uuid.slice(0,2)+'/'+meta.uuid+'.png';
            const sum=hash(at(runtime));
            assert(meta.subMetas.f9941.imported);
            assert.equal(sum,hash(at('../../../../library/'+rel)),name+' import');
            assert.equal(sum,hash(at('../../../../build/web-desktop/assets/resources/native/'+rel)),name+' export');
            files.push({name,uuid:meta.uuid,sha256:sum});
        }
        assert.deepEqual(errors,[]);
        const ordered=Object.fromEntries(Object.keys(selection).sort().map(code=>[code,selection[code]]));
        fs.writeFileSync(at('release-check.json'),JSON.stringify({cards:cards.length,files,selection:ordered,errors},null,2)+'\n');
        console.log('Verified 76 card faces, 61 picks, 9 native sheets and 4 viewport sizes');
    }finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
