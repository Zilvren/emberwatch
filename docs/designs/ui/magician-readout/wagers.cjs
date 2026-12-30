const { runReview } = require('../../../../tools/stage-art-review.cjs');
if(require.main===module)runReview(__filename);
const { chromium }=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const file=n=>path.join(__dirname,n);
async function main(){
    const b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
    try { await render(b); } finally {await b.close();}
}
if(require.main===module)main().catch(e=>{ console.error(e); process.exitCode=1; });
module.exports={reviewHTML};
function reviewHTML({above,inks,mix,artOnly=false}){
    const base=name=>artOnly?'':fs.readFileSync(file('energy-base-'+name+'.png')).toString('base64');
    const paths=fs.readFileSync(file('layout.html'),'utf8').match(/const shapes = (\{[\s\S]*?\n\});/);
    return fs.readFileSync(file('energy-template.html'),'utf8')
        .replace('{{PATHS}}',paths[1])
        .replace('/* OPTIONAL_REVIEW */',()=>'window.wagerRowAbove='+above+';\n'+fs.readFileSync(file('wager-study.js'),'utf8'))
        .replace('/* LIGHT_REVIEW */',()=>inks?'window.inkMix='+mix+';\n'+fs.readFileSync(file('suit-ink.js'),'utf8'):'')
        .replace('{{FIVE}}',base(5))
        .replace('{{TEN}}',base(10))
        .replace('const bases={5:',"const bases={hover:'data:image/png;base64,"+base('hover')+"',5:");
}
async function render(browser) {
    const mix=process.argv.includes('--mix');
    const inks=mix||process.argv.includes('--ink');
    const above=inks||process.argv.includes('--above');
    const pageFile=mix?'suit-mix.html':inks?'suit-ink.html':above?'wagers-above.html':'wagers.html';
    const prefix=mix?'mix-':inks?'ink-':above?'above-':'wager-';
    const html=reviewHTML({above,inks,mix});
    fs.writeFileSync(file(pageFile),html);
    const p=await browser.newPage({viewport:{width:1500,height:920}});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    await p.goto(pathToFileURL(file(pageFile)).href);
    const snap=async (id,name)=>{
        await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        await p.locator(id).screenshot({path:file(prefix+name+'.png')});
    };
    assert.equal(await p.locator('#grid button').count(),mix?3:inks?5:4);
    if(mix) {
        await snap('#grid','comparison');
        const checks=await p.evaluate(()=>{
            const outlines=[];
            for(const button of document.querySelectorAll('#grid button')){
                const groups=Array.from(button.querySelectorAll('svg > g')).slice(0,4);
                outlines.push(groups.map(g=>[
                    g.getAttribute('transform'),g.firstElementChild.getAttribute('transform'),
                    g.querySelector('path').getAttribute('d')
                ]));
            }
            const placed=mark('A',0,true,false).replaceAll('facet-A','facet-4').replace('#Abone','#4bone');
            const paper=mark('4',0,true,false).replace('rotate(-8)','rotate(0)');
            return {outlines,materialMatch:placed===paper};
        });
        assert.equal(checks.outlines[0].length,4);
        assert.deepEqual(checks.outlines[1],checks.outlines[0]);
        assert.deepEqual(checks.outlines[2],checks.outlines[0]);
        assert(checks.materialMatch);
        await p.keyboard.press('1');
        await p.keyboard.press('n');
        await snap('#grid','opening');
        await p.keyboard.press('v');
        await p.keyboard.press('3');
        await snap('#grid','three');
        await p.setViewportSize({width:1440,height:900});
        await p.locator('#grid button').nth(1).click();
        await snap('#full','battle');
        await p.keyboard.press('h');
        await snap('#full','hover');
        await p.keyboard.press('t');
        await p.keyboard.press('4');
        await snap('#full','full-set');
        await p.keyboard.press('b');
        assert.equal(await p.evaluate(()=>mode),'B');
        await snap('#full','light');
        await p.click('#full');
        assert(await p.isVisible('#grid'));
        assert.deepEqual(errors,[]);
        console.log('01 silhouettes and 04 paper verified',file(pageFile));
        return;
    }
    if(inks) {
        await snap('#grid','comparison');
        await p.keyboard.press('4');
        await snap('#grid','full-set');
        await p.keyboard.press('1');
        await p.keyboard.press('n');
        await snap('#grid','opening');
        await p.keyboard.press('v');
        await p.keyboard.press('3');
        await p.setViewportSize({width:1440,height:900});
        for(const key of ['o','a','b','c','d']){
            await p.keyboard.press(key);
            const variant=await p.evaluate(()=>mode);
            await snap('#full',variant);
        }
        await p.keyboard.press('h');
        await p.keyboard.press('d');
        await snap('#full','hover');
        await p.click('#full');
        await p.locator('#grid button').nth(1).click();
        assert.equal(await p.evaluate(()=>mode+'-'+hand+'-'+ticket.length),'01-hover-2');
        assert.deepEqual(errors,[]);
        console.log('Review only',file(pageFile));
        return;
    }
    if(above) {
        await snap('#grid','states');
        await p.setViewportSize({width:1440,height:900});
        await p.keyboard.press('v');
        await snap('#full','double');
        await p.keyboard.press('h');
        await snap('#full','hover');
        await p.keyboard.press('5');
        await p.keyboard.press('x');
        await snap('#full','single');
        await p.keyboard.press('t');
        await p.click('#full');
        await p.evaluate(()=>{
            const board=document.querySelector('#grid');
            const names=['A','A1','A2','A3'];
            const rows=[741,576,570,564];
            board.replaceChildren();
            const style=document.createElement('style');
            style.textContent='#grid b{display:block}#grid{padding-top:0;width:min(100vw,1320px,192vh)}';
            document.head.appendChild(style);
            rows.forEach((y,i)=>{
                rowY=y;
                const tile=document.createElement('button');
                // Give each copy separate SVG paint IDs.
                tile.innerHTML='<b>'+names[i]+'</b>'+scene('V',true)
                    .replaceAll('id="V','id="v'+i).replaceAll('url(#V','url(#v'+i);
                board.append(tile);
            });
            rowY=570;
        });
        await snap('#grid','spacing');
        await p.keyboard.press('Escape');
        await p.locator('#grid button').nth(3).click();
        assert.equal(await p.evaluate(()=>mode+'-'+hand+'-'+ticket.length),'V-10-2');
        assert.deepEqual(errors,[]);
        console.log('Review only',file(pageFile));
        return;
    }
    await snap('#grid','board');
    await p.keyboard.press('h');await snap('#grid','hover');
    await p.keyboard.press('5');await snap('#grid','five');
    await p.keyboard.press('x');await snap('#grid','single');
    await p.keyboard.press('n');await snap('#grid','clear');
    await p.keyboard.press('v');
    await p.setViewportSize({width:1440,height:900});
    for (const key of ['5','t']) {
        await p.keyboard.press(key);
        for(const m of ['C','D','A','B']){
            await p.keyboard.press(m);
            await snap('#full',m+'-'+(key==='5'?5:10));
        }
    }
    await p.click('#full');
    await p.locator('#grid button').nth(2).click();
    assert.equal(await p.evaluate(()=>mode+'-'+hand+'-'+ticket.length),'C-10-2');
    assert.deepEqual(errors,[]);
    console.log('Review only',file(pageFile));
}
