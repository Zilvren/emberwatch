'use strict';
// Read alpha bounds to assign UVs without baking scene positions into the art.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..'),file=n=>path.join(__dirname,n);
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {chromium}=require('playwright'),{PNG}=require('playwright-core/lib/utilsBundle');
const cfg=require(path.join(root,'assets/config/presentation/terrace.json')),study=require('./study.json');
const origin=fs.readFileSync(file('origin.txt'),'utf8').trim();
const data={variants:Object.keys(study.sets),roles:study.roles,coverage:cfg.landmarks.coverage,sheets:{},sources:{}};
function strip(name) {
    const {width:w,height:h,data:p}=PNG.sync.read(fs.readFileSync(file(name+'.png')));
    const rects={},columns=Array(w).fill(0);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(p[(y*w+x)*4+3]>100)columns[x]++;
    // Locate the actual transparent valleys, allowing variable-width silhouettes.
    const edges=[0,1,2,3].map(i=>{
        if(!i||i===3)return i?w:0;
        let best=1e9,edge=0;
        for(let x=Math.round((i-.39)*w/3);x<(i+.39)*w/3;x++){
            let sum=0;for(let k=-4;k<=4;k++)sum+=columns[x+k];
            const score=sum+Math.abs(x-i*w/3)/w;
            if(score<best){best=score;edge=x}
        }
        return edge;
    });
    for(let i=0;i<3;i++){
        let l=w,t=h,r=0,b=0;
        for(let y=0;y<h;y++)for(let x=edges[i];x<edges[i+1];x++){
            if(p[(w*y+x)*4+3]<112||columns[x]<3)continue;
            l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);
        }
        assert.ok(r-l>w/16 && b-t>h/4,'empty tile '+name);
        const u=Math.max(edges[i],l-2),v=Math.max(0,t-2);
        rects[study.roles[i]]=[u,v,Math.min(edges[i+1],r+3)-u,Math.min(h,b+3)-v];
    }
    return {w,h,rects};
}
async function run(){
    const old=PNG.sync.read(fs.readFileSync(path.join(root,'assets/resources',cfg.atlas+'.png')));
    const rects={};
    for(const role of [...study.roles,'deck','bag']){
        const i=cfg.glyphs.indexOf(role);
        const x=i%cfg.columns*cfg.tile+2,y=Math.floor(i/cfg.columns)*cfg.tile+2;
        rects[role]=[x,y,cfg.tile-4,cfg.tile-4];
    }
    data.sheets.original={w:old.width,h:old.height,rects};
    for(const [name,look] of Object.entries(study.sets))if(look.source){
        data.sources[look.source]=strip(look.source);
        console.log(name,JSON.stringify(data.sources[look.source]));
    }
    const browser=await chromium.launch(require(path.join(root,'tools/playwright.config.json')).browser.launchOptions);
    try{
        const page=await browser.newPage();await page.goto(origin+'/signs/ink.js');
        for(const [name,look] of Object.entries(study.sets))if(look.source){
            const result=await page.evaluate(async ({name,roles,src,sheet})=>{
                const {renderInk}=await import('/signs/ink.js');
                const {canvas,rects,factor}=(await renderInk({roles,masters:{[src]:sheet}},[name]))[name];
                return {w:canvas.width,h:canvas.height,rects,factor,png:canvas.toDataURL().split(',')[1]};
            },{name,roles:study.roles,src:look.source,sheet:data.sources[look.source]});
            const {png,factor,...sheet}=result;
            data.sheets[name]=sheet;data.ink={factor};
            fs.writeFileSync(file(name+'.png'),Buffer.from(png,'base64'));
        }
    }finally{await browser.close()}
    fs.writeFileSync(file('regions.json'),JSON.stringify(data,null,2));
}
run().catch(e=>{console.error(e);process.exitCode=1});
