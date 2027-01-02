'use strict';
// Record each painted island's UVs. The original transparent sheets stay intact.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {PNG}=require('playwright-core/lib/utilsBundle');
const root=path.resolve(__dirname,'../../../..'),file=n=>path.join(__dirname,n);
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const cfg=require(path.join(root,'assets/config/presentation/terrace.json'));
const {order,roles}=require('./study.json');
const read=name=>PNG.sync.read(fs.readFileSync(name));
const data={sheets:{},coverage:cfg.landmarks.coverage};
const pack=(img,rects)=>({w:img.width,h:img.height,rects});
const atlas=read(path.join(root,'assets/resources',cfg.atlas+'.png'));
const old=data.sheets.original=pack(atlas,{});
for(const role of roles){
    if(cfg.relicSheet.frames[role])old.rects[role]=cfg.relicSheet.frames[role];
    else{
        const i=cfg.glyphs.indexOf(role),n=cfg.tile;
        old.rects[role]=[(i%cfg.columns)*n+2,Math.floor(i/cfg.columns)*n+2,n-4,n-4];
    }
}
function boxes(image,name){
    const {width:w,height:h,data:rgba}=image;
    const stack=new Int32Array(w*h),mark=new Uint8Array(w*h);
    const cells=roles.map(()=>[w,h,0,0]);
    for(let i=0;i<w*h;i++){
        if(mark[i]||rgba[i*4+3]<80)continue;
        let n=1,l=w,t=h,r=0,b=0;
        stack[0]=i;mark[i]=1;
        for(let k=0;k<n;k++){
            const x=stack[k]%w,y=Math.floor(stack[k]/w);
            l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
            for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)
                for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++){
                    const id=yy*w+xx;
                    if(!mark[id]&&rgba[id*4+3]>=80){stack[n++]=id;mark[id]=1}
                }
        }
        if(n<w*h*.00009)continue;
        const cell=cells[Math.floor((l+r)*2/w)+4*Math.floor((t+b)*1.5/h)];
        cell[0]=Math.min(cell[0],l);cell[1]=Math.min(cell[1],t);
        cell[2]=Math.max(cell[2],r);cell[3]=Math.max(cell[3],b);
    }
    const rects={};
    for(let i=0;i<cells.length;i++){
        let [x,y,r,b]=cells[i];
        x=Math.max(0,x-2);y=Math.max(0,y-2);
        const width=Math.min(r+3,w)-x,height=Math.min(b+3,h)-y;
        assert.ok(width>0&&height>0,'Missing '+name+' '+roles[i]);
        rects[roles[i]]=[x,y,width,height];
        if(width>w*.29||height>h*.4)console.warn('Inspect:',name,roles[i],rects[roles[i]]);
    }
    return rects;
}
for(const name of order.filter(n=>n!=='original'&&n!=='adaptive')){
    if(!fs.existsSync(file(name+'.png')))continue;
    const img=read(file(name==='notes'?'approved-shape.png':name+'.png'));
    data.sheets[name]=pack(img,boxes(img,name));
    console.log(name,img.width,img.height,Object.values(data.sheets[name].rects).map(q=>q.slice(2).join('x')).join(' '));
}
fs.writeFileSync(file('regions.json'),JSON.stringify(data,null,2));
