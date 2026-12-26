// Check the staged offline atlas, including local links and enlarged terrain.
require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {maps,scenes} = require('./atlas.json');
const file = name=>path.join(__dirname,name);
async function review(browser, phone) {
    const page=await browser.newPage({viewport:phone?{width:844,height:390}:{width:1600,height:960},hasTouch:phone,isMobile:phone});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('requestfailed',r=>errors.push(r.url()));
    page.setDefaultTimeout(5000);
    const at = sel=>page.locator(sel);
    const click = async sel=>phone?at(sel).tap():at(sel).click();
    const screenshot = name=>page.screenshot({path:file(name+'.jpg'),quality:96,fullPage:true});
    const ready = async ()=>page.evaluate(async()=>{
        await Promise.all([...document.images].map(el=>el.decode()));
        await document.fonts.ready;
    });
    try {
        await page.goto(pathToFileURL(file('index.html')).href);
        await ready();
        await click('#all');
        if(!phone){
            const tag=await page.addStyleTag({content:'#back{display:none} #sheet{padding:26px 23px;width:100%} #pairs span{font-size:15px} #pairs{column-gap:22px}'});
            await screenshot('overview');
            await tag.evaluate(e=>e.remove());
        }
        await click('#pairs button:nth-child(4)');
        await click('#routes');
        await click('#modes button:nth-child(2)');
        await ready();
        if(!phone)await screenshot('preview');
        const reachable = new Set();
        let count=0;
        for(let i=0;i<maps.length;i++){
            await click('#places button:nth-child('+(i+1)+')');
            for(const seed of ['2','17','42']){
                await at('#seed').selectOption(seed);
                assert.equal(await at('.pin').count(),60);
                assert.equal(await at('line').count(),59);
                assert.equal(await at('#label').textContent(),scenes[maps[i][1]]);
                const mapping=await page.evaluate(()=>[...document.querySelectorAll('button.pin')].map(b=>{
                    const r=b.getBoundingClientRect();
                    return {index:b.dataset.i,shot:b.title.split(' · ').pop(),hit:document.elementFromPoint(
                        r.x+r.width/2,r.y+r.height/2)?.closest('.pin')===b};
                }));
                for(const m of mapping){
                    if(!phone)assert(m.hit,'Obscured '+m.index+' in '+maps[i][0]);
                    if(reachable.has(m.shot))continue;
                    await click('.pin[data-i="'+m.index+'"]');
                    assert.equal(await at('#label').textContent(),m.shot);
                    for(let mode=1;mode<=4;mode++){
                        await click('#modes button:nth-child('+mode+')');await ready();
                    }
                    reachable.add(m.shot);
                }
                count+=mapping.length;
                assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
            }
        }
        assert.equal(reachable.size,9);
        await click('#original');
        assert.equal(await at('#label').textContent(),'林间空地');
        await click('#original');
        await click('#first');
        assert.match(await at('#label').textContent(),/初稿/);
        await click('#first');
        await click('#expand');
        await click('#viewer .pin[data-boss=true]');
        await at('#mapbox #board').waitFor();
        await click('#larger');await ready();
        await click('#close');
        await at('#viewer').waitFor({state:'hidden'});
        assert.deepEqual(errors,[]);
        return {width:phone?844:1600,maps:maps.length,seeds:[2,17,42],battleMarkers:count,scenes:[...reachable],errors};
    } finally {await page.close();}
}
(async()=>{
    const b=await chromium.launch({channel:'chrome'});
    try {
        const results=[await review(b,false),await review(b,true)];
        fs.writeFileSync(file('review.json'),JSON.stringify(results,null,2));
        console.log(results);
    } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
