// Source rectangles in the user-provided sheet. Aspect and lighting trials
// only affect the four native button sprites in the review session.
import {outlines} from './outline.js';
const regions=[
    [29,54,586,521], [619,86,614,501],
    [23,688,605,498], [636,646,580,566],
];
export const roundedLooks=[
    {scale:1, name:'原图',note:'自带轮廓',ink:false},
    {scale:1, name:'100%',note:'黑描边',ink:true},
    {scale:.94,name:'94%',note:'黑描边',ink:true},
    {scale:.88,name:'88%',note:'黑描边',ink:true},
];

export const heightLooks=[0,1,2,3].map(k=>({
    scale:1,ink:true,gains:[k*3,k*5,k*5,0],
    name:k?'背包、地图':'参照比例', note:k?'高度 +'+k*5+'%':'哑光齿轮',
}));

export const tallLooks=[0,20,40,60].map(percent=>({
    scale:1,ink:true,gains:[percent,percent,percent,0],
}));

export async function roundedFrames(heightStudy=false,tall=false){
    const atlas=new Image();
    atlas.src='/navigation/selected-objects.png';
    await atlas.decode();
    if(atlas.naturalWidth!==1254||atlas.naturalHeight!==1254)throw Error('Unexpected rounded icon atlas');
    const gear=new Image();
    if(heightStudy){
        gear.src='/navigation/pewter-gear.png';
        await gear.decode();
    }
    const size=168,looks=tall?tallLooks:heightStudy?heightLooks:roundedLooks;
    return looks.map(({scale,ink,gains})=>{
        const sprites=regions.map(([x,y,w,h],i)=>{
            const canvas=document.createElement('canvas');
            canvas.width=size;
            // Reserve room above and below for the tallest silhouette and its contour.
            canvas.height=tall && i<3 ? 236 : size;
            const ctx=canvas.getContext('2d');
            const width=154*scale;
            const height=width*h/w*(1+(gains?.[i]||0)/100);
            ctx.imageSmoothingQuality='high';
            if(heightStudy&&i===3){
                // Match the physical diameter; keep the bore circular and open.
                ctx.drawImage(gear,50,62,1152,1152,7,7,154,154);
            }else{
                ctx.drawImage(atlas,x,y,w,h,(size-width)/2,(canvas.height-height)/2,width,height);
            }
            return canvas;
        });
        if(ink){
            const [layers]=outlines(sprites,undefined,[{ink:2,gains:[0,0,0,0]}]);
            for(const [i,canvas] of sprites.entries()){
                const ctx=canvas.getContext('2d');
                ctx.save();
                ctx.globalCompositeOperation='destination-over';
                const layer=layers[i];
                ctx.drawImage(layer,(size-layer.width)/2,(canvas.height-layer.height)/2);
                ctx.restore();
            }
        }
        return sprites;
    });
}
