'use strict';
// Compute UV rectangles only. Leave the transparent original paintings unmodified.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {PNG}=require('playwright-core/lib/utilsBundle');
const root=path.resolve(__dirname,'../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const config=require(path.join(root,'assets/config/presentation/terrace.json'));
const roles=['hero','monster','elite','boss','chest','campfire','unknown','rift','gate','start','relicChest','openedChest'];
const file=key=>path.join(__dirname,key+'.png');
function inspect(key,ids=roles,cols=4,rows=3){
    const png=PNG.sync.read(fs.readFileSync(file(key))),{width:w,height:h,data}=png;
    const areas=new Map(),seen=new Uint8Array(w*h),q=new Int32Array(w*h);
    for(let i=0;i<w*h;i++){
        if(seen[i]||data[i*4+3]<57)continue;
        seen[i]=1;
        let size=1,l=w,r=0,t=h,b=0;q[0]=i;
        for(let k=0;k<size;k++){
            const id=q[k],x=id%w,y=Math.floor(id/w);
            l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
            for(let j=Math.max(0,y-1);j<=Math.min(h-1,y+1);j++){
                for(let u=Math.max(0,x-1);u<=Math.min(w-1,x+1);u++){
                    const at=j*w+u;
                    if(!seen[at]&&data[at*4+3]>=57){seen[at]=1;q[size++]=at}
                }
            }
        }
        if(size<160)continue;
        const index=Math.floor((l+r)*cols/(2*w))+cols*Math.floor((t+b)*rows/(2*h));
        const old=areas.get(index);
        areas.set(index,old?[Math.min(old[0],l),Math.min(old[1],t),Math.max(old[2],r),Math.max(old[3],b)]:[l,t,r,b]);
    }
    const rects={};
    for(let i=0;i<ids.length;i++){
        assert.ok(areas.has(i),'Missing '+key+' '+ids[i]);
        let [x,y,right,bottom]=areas.get(i);
        x=Math.max(0,x-2);y=Math.max(0,y-2);
        rects[ids[i]]=[x,y,Math.min(w,right+3)-x,Math.min(h,bottom+3)-y];
    }
    return {w,h,rects};
}
const data={roles,coverage:config.landmarks.coverage,sheets:{}};
const original={w:0,h:0,rects:{}};
const sheet=PNG.sync.read(fs.readFileSync(path.join(root,'assets/resources',config.atlas+'.png')));
original.w=sheet.width;original.h=sheet.height;
for(const k of [...roles,'deck','bag']){
    if(config.relicSheet.frames[k]){original.rects[k]=config.relicSheet.frames[k];continue;}
    const i=config.glyphs.indexOf(k),n=config.tile;
    let l=sheet.width,r=0,t=sheet.height,b=0;
    const x0=i%config.columns*n,y0=Math.floor(i/config.columns)*n;
    for(let y=y0+2;y<y0+n-2;y++)for(let x=x0+2;x<x0+n-2;x++){
        if(sheet.data[(y*sheet.width+x)*4+3]<60)continue;
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
    }
    original.rects[k]=[l-2,t-2,r-l+5,b-t+5];
}
data.sheets.original=original;
for(const k of ['A','B','C']){
    if(!fs.existsSync(file(k)))continue;
    const s=data.sheets[k]=inspect(k);
    console.log(k,s.w,s.h,JSON.stringify(s.rects));
}
data.masters={};
for(const [name,ids] of Object.entries({
    arms:['hero','monster','elite','boss'],
    trail:['campfire','unknown','rift','start'],
    cases:['chest','relicChest','openedChest','gate']
})){
    const key='D-'+name;
    if(!fs.existsSync(file(key)))continue;
    const s=inspect(key,ids,2,2);data.masters[key]=s;
    console.log(key,s.w,s.h,JSON.stringify(s.rects));
}
data.forms={};
for(const v of ['E','F','G']){
    const key='map-'+v;
    if(!fs.existsSync(file(key)))continue;
    const sheet=inspect(key);
    data.forms[key]=sheet;
    console.log(key,sheet.w,sheet.h,JSON.stringify(sheet.rects));
}
fs.writeFileSync(path.join(__dirname,'regions.json'),JSON.stringify(data,null,2));
