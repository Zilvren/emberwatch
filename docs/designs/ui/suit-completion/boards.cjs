if (require.main === module) require('../../../../tools/stage-art-review.cjs').runReview(__filename);
// Contact sheets and review controls run only on the staged local page.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const out = p => path.join(__dirname, p);

function validateFiles(groups) {
    const planned = require('./paintings.json').cards;
    const choices = require('./suggestions.js');
    const live = Object.fromEntries(Object.entries(require('../../../../art-source/ashen-labyrinth/suit-paintings/approved.json'))
        .filter(([id])=>!planned[id]));
    const cards = require('../../../../assets/config/gameplay/four-suit-cards.json');
    assert.deepEqual([...Object.keys(planned), ...Object.keys(live)].sort(), cards.map(c=>c.code).sort());
    const hashes = new Set(Object.values(live).map(r=>r.sha256)), candidates = [];
    for (const {code,name} of cards) {
        if (live[code]) continue;
        const versions = planned[code].C ? ['A','B','C'] : ['A','B'];
        assert(versions.includes(choices[code]),code);
        for (const version of versions) {
            const file='art/'+code+'-'+version+'.png';
            const png=fs.readFileSync(out(file));
            const size=png.readUInt32BE(16);
            const sha256=crypto.createHash('sha256').update(png).digest('hex');
            assert(size>=1024 && size===png.readUInt32BE(20),file);
            assert(!hashes.has(sha256), 'Duplicate painting '+file);
            hashes.add(sha256);
            candidates.push({code,name,version,title:planned[code][version].title,file,size,sha256});
        }
    }
    assert.equal(groups.length,8);
    assert.deepEqual(Object.keys(choices).sort(), Object.keys(planned).sort());
    assert.equal(candidates.length,2*Object.keys(planned).length + Object.values(planned).filter(c=>c.C).length);
    fs.writeFileSync(out('candidates.json'),JSON.stringify({status:'待选稿',candidates},null,2)+'\n');
    return {candidates:candidates.length,approved:Object.keys(live).length,uniqueImages:hashes.size};
}

async function run(){
    const browser = await chromium.launch({channel:'chrome'});
    try{
        const page = await browser.newPage({viewport:{width:1460,height:1000}});
        const errors = [];
        page.on('pageerror',e=>errors.push(String(e)));
        page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,200))});
        await page.goto(pathToFileURL(out('index.html')).href);
        const decode = async () => page.evaluate(async()=>{
            await Promise.all([...document.querySelectorAll('main img')].map(i=>i.decode()));
            await document.fonts.ready;
            if(document.documentElement.scrollWidth>innerWidth)throw Error('horizontal overflow');
            return document.querySelectorAll('main img').length;
        });
        const groups = await page.evaluate(()=> Object.keys(catalog));
        const todo = process.argv.length>2 ? process.argv.slice(2) : groups;
        const stats=[];
        for(const n of todo){
            assert(groups.includes(n),'Batch not published: '+n);
            await page.locator('[data-group="'+n+'"]').click();
            const count=await page.evaluate(n=>catalog[n].length,n);
            const extras=await page.evaluate(n=>catalog[n].filter(c=>c.C).length,n);
            const show=async (view,compare)=>{
                await page.selectOption('#view',view);
                await page.selectOption('#compare',compare);
                return decode();
            };
            assert.equal(await show('cards','AB'),count*2+extras);
            const board = (kind)=>page.locator('main').screenshot({path:out(n+'/'+kind+'.jpg'),quality:95});
            await board('cards');
            await page.click('#gray');
            await board('gray');
            await page.click('#gray');
            await page.locator('.frame').first().click();
            await page.locator('dialog img').evaluate(i=>i.decode());
            await page.click('#close');
            assert.equal(await show('cards','00AB'),count*3+extras);
            assert.equal(await show('art','00AB'),count*3+extras);
            await show('art','AB');
            await board('art');
            for(const view of ['landscape','view']){
                await show(view,'00AB');
                for(const mode of ['full','nine','repeat','focus']){
                    await page.selectOption('#scene',mode);
                    assert.equal(await decode(),3+Number(extras>0));
                    if(view==='landscape' && mode==='full') await board('phone');
                }
            }
            await show('cards','AB');
            const pick=page.locator(extras?'.pick[data-value=C]':'.pick').first();
            await pick.click();
            assert.equal(await pick.getAttribute('aria-pressed'),'true');
            await page.reload();
            assert.equal(await pick.getAttribute('aria-pressed'),'true');
            await page.click('#picks');
            const list=await page.locator('textarea').inputValue();
            assert(list.startsWith(await pick.getAttribute('data-card')));
            await page.click('#close');
            await pick.click();
            stats.push({batch:n,count});
            console.log('checked',n,count);
        }
        const total = await page.evaluate(()=>inventory.length + released.length);
        await page.click('#album');
        assert.equal(await decode(),total);
        await page.locator('main').screenshot({path:out('album.jpg'),quality:96});
        await page.click('#gray');
        await page.locator('main').screenshot({path:out('album-gray.jpg'),quality:92});
        await page.click('#gray');
        await page.locator('.album button:enabled').last().click();
        assert(await page.locator('.pick:focus').count());
        for (const [width,height] of [[844,390],[390,844],[320,640],[1440,900]]) {
            await page.setViewportSize({width,height});
            await decode();
            await page.click('#album');
            assert.equal(await decode(),total);
            await page.click('#album');
            await page.selectOption('#compare','00AB');
            await decode();
            await page.selectOption('#compare','AB');
        }
        const name=await page.evaluate(()=>inventory.at(-1).name);
        await page.fill('#search',name);
        assert.equal(await decode(),2);
        await page.fill('#search','');
        await decode();
        assert.deepEqual(errors,[]);
        const inventory = process.argv.length>2 ? null : validateFiles(groups);
        fs.writeFileSync(out('review-check.json'),JSON.stringify({stats,errors,inventory},null,2)+'\n');
    } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
