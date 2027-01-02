// Same contour creation and downsampling as E3 / T2. Generated sprites remain untouched.
// Three in-memory Cocos review treatments, normalized to the same projected size.
import {outlines} from './outline.js';
export async function renderInk(data,variants=['D1','D2','D3']){
    const roles=data.roles;
    const items={};
    await Promise.all(Object.entries(data.masters).map(async ([name,sheet])=>{
        const img=new Image();img.src='/signs/'+name+'.png';await img.decode();
        for(const [role,rect] of Object.entries(sheet.rects)) items[role]={img,rect};
    }));
    const side=192, visible=151;
    const art=roles.map(key=>{
        const {img,rect}=items[key];
        const c=document.createElement('canvas');c.width=c.height=side;
        const ctx=c.getContext('2d');
        ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
        const scale=visible/Math.max(rect[2],rect[3]),w=rect[2]*scale,h=rect[3]*scale;
        ctx.drawImage(img,...rect,(side-w)/2,(side-h)/2,w,h);
        return c;
    });
    const levels=outlines(art);
    const frames={};
    for(const [i,name] of variants.entries()){
        const canvas=document.createElement('canvas');canvas.width=side*4;canvas.height=side*3;
        const ctx=canvas.getContext('2d'),rects={};
        for(const [index,role] of roles.entries()){
            const x=side*(index%4),y=side*Math.floor(index/4),ink=levels[i+1][index];
            ctx.drawImage(ink,x+(side-ink.width)/2,y+(side-ink.height)/2);
            ctx.drawImage(art[index],x,y);
            rects[role]=[x,y,side,side];
        }
        frames[name]={canvas,rects,factor:side/visible};
    }
    return frames;
}
