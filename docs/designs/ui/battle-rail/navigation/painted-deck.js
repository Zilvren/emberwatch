// Hand-painted deck study. The first option reuses the uploaded art at its
// natural aspect. The others position three painted leaves at uniform scale.
import {outlines} from './outline.js';
import {roundedFrames} from './rounded.js';

export const choices=['原 T2','原画等比','手绘竖牌','手绘加大剑'];
const side=210;
const frames={
    group:[29,54,586,521],
    portrait:[75,93,940,1274],
};
async function bitmap(url) {
    const image=new Image();
    image.src=url;
    await image.decode();
    return image;
}
function layer(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=side;
    return canvas;
}

function lay(ctx,asset,crop,x,y,width,angle,depth=0) {
    const h=width*crop[3]/crop[2];
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle*Math.PI/180);
    ctx.shadowColor='rgba(9,12,23,0.62)';
    ctx.shadowBlur=depth*1.2;
    ctx.shadowOffsetX=-depth*0.6;
    ctx.shadowOffsetY=depth;
    ctx.drawImage(asset,...crop,-width/2,-h/2,width,h);
    ctx.restore();
}

export async function deckArt(){
    const [live,original,front,bold]=await Promise.all([
        roundedFrames(true,true).then(series=>series[2][0]), bitmap('/navigation/selected-objects.png'),
        bitmap('/navigation/sword-face.png'), bitmap('/navigation/sword-face-bold.png')
    ]);
    const art=choices.map(layer);
    const [current,untouched,standard,larger]=art.map(c=>{
        const ctx=c.getContext('2d');
        ctx.imageSmoothingQuality='high';
        return ctx;
    });
    // Recreate the T2 control even after the production slot has moved to E3.
    current.drawImage(live,(side-live.width)/2,(side-live.height)/2);
    lay(untouched,original,frames.group,105,105,166,0);
    for(const [ctx,face] of [[standard,front],[larger,bold]]){
        lay(ctx,front,frames.portrait,82,106,105,-19);
        lay(ctx,front,frames.portrait,100,96,111,-7,2);
        lay(ctx,face,frames.portrait,119,112,117,6,2);
    }
    const [masks]=outlines(art.slice(1),53,[{ink:2,gains:[0,0,0]}]);
    for(const [i,mask] of masks.entries()){
        const ctx=art[i+1].getContext('2d');
        ctx.save();
        ctx.globalCompositeOperation='destination-over';
        ctx.drawImage(mask,(side-mask.width)/2,(side-mask.height)/2);
        ctx.restore();
    }
    return art;
}
