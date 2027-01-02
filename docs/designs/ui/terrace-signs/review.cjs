'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright'),file=n=>path.join(__dirname,n);
async function review(){
    const forms=process.argv.includes('--forms'),ink=process.argv.includes('--ink'),prefix=forms?'forms-':ink?'finish-':'';
    const origin=fs.readFileSync(file(prefix+'origin.txt'),'utf8').trim(),url=origin+'/signs/index.html';
    const b=await chromium.launch(require(path.join(root,'tools/playwright.config.json')).browser.launchOptions);
    try{
        const p=await b.newPage({viewport:{width:1824,height:1070}}),errors=[];
        p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});p.on('pageerror',e=>errors.push(e.message));
        for(const id of ['catalog','pair']){
            await p.goto(url+'?board=1'+(id==='pair'?'&pair=1':''),{waitUntil:'networkidle'});
            await p.locator('#'+id).screenshot({path:file(prefix+id+'.png')});
        }
        await p.setViewportSize({width:1440,height:900});
        await p.goto(url,{waitUntil:'networkidle'});
        await p.screenshot({path:file(prefix+'page.png')});
        await p.mouse.click(307,430);
        await p.waitForSelector('dialog[open]',{timeout:3000});
        console.log('detail',await p.locator('#subject').textContent());await p.keyboard.press('Escape');
        for(const view of ['near','clear','key','phone','narrow','route','all']){
            await p.locator('[data-id="'+view+'"]').click();
            for(const k of forms?['original','E','F','G']:ink?['original','D1','D2','D3']:['original','A','B','C']){
                await p.locator('[data-id="'+k+'"]').click();
                assert.equal(await p.locator('#shot').evaluate(async i=>{await i.decode();return i.src.split('/').pop()}),k+'-'+view+'.png');
            }
        }
        await p.keyboard.down('Space');assert.equal(await p.locator('#shot').getAttribute('src'),'original-all.png');
        await p.keyboard.up('Space');assert.equal(await p.locator('#shot').getAttribute('src'),forms?'G-all.png':ink?'D3-all.png':'C-all.png');
        assert.deepEqual(errors,[]);console.log('All views verified',url);
    }finally{await b.close()}
}
review().catch(e=>{console.error(e);process.exitCode=1});
