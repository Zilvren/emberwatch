// Static prints only. The live game and workshop do not load these paths.
require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const { atlas, pattern, render } = require('./single-mark.cjs');
const items = require('./silhouettes.json');
const out=path.join(__dirname,'silhouettes');

function inspect(src) {
    // Check the paths themselves before the common print pass applies the paper grain.
    const c=document.createElement('canvas');
    const w=c.width=480, h=c.height=720;
    const ctx=c.getContext('2d');
    ctx.fill(new Path2D(src));
    const px=ctx.getImageData(0,0,w,h).data;
    const occupied=Uint8Array.from({length:w*h},(_,i)=>Number(px[4*i+3]>127));
    let shapes=0, coverage=0, unequal=0;
    for(let i=0;i<occupied.length;i++){
        coverage+=occupied[i];
        if(occupied[i]!==occupied[occupied.length-i-1])unequal++;
    }
    for(let i=0;i<occupied.length;i++){
        if(!occupied[i])continue;
        shapes++;
        const pending=[i];
        occupied[i]=0;
        while(pending.length){
            const at=pending.pop();
            for(const k of [at-1,at+1,at-w,at+w]){
                if(occupied[k]){occupied[k]=0;pending.push(k);}
            }
        }
    }
    return {shapes,percent:+(coverage*100/(w*h)).toFixed(2),rasterEdgeDiff:unequal};
}

async function main(){
    fs.mkdirSync(out,{recursive:true});
    const browser=await chromium.launch({channel:'chrome'});
    const uri='data:image/png;base64,'+fs.readFileSync(atlas,'base64');
    try{
        const p=await browser.newPage({viewport:{width:1420,height:1030}});
        const checks=[];
        for(const item of items){
            const settings={...pattern,silhouette:item.shape||pattern.silhouette};
            const check=await p.evaluate(inspect,settings.silhouette);
            assert.equal(check.shapes,1,item.code);
            assert(check.rasterEdgeDiff<100,'Unpaired contour '+item.code);
            const body=Buffer.from(await p.evaluate(render,{uri,pattern:settings}),'base64');
            const target=path.join(out,item.id+'.png');
            if(item.code==='A'){
                const old=path.join(__dirname,'single/keystone.png');
                if(fs.existsSync(old))assert(body.equals(fs.readFileSync(old)),'Reference has drifted');
            }
            fs.writeFileSync(target,body);
            checks.push({code:item.code,...check,printHalfTurn:true});
        }
        fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(checks,null,2));
        console.log(checks);
        fs.writeFileSync(path.join(out,'marks.js'),'window.markStudies='+JSON.stringify(items.map(({shape,...item})=>item))+';');
        const gallery=path.join(__dirname,'silhouettes.html');
        if(!fs.existsSync(gallery))return;
        for(const id of ['all','spires','others']){
            await p.goto(pathToFileURL(gallery).href+'?sheet='+id);
            await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
            await p.locator('main').screenshot({path:path.join(out,id+'.png')});
        }
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
