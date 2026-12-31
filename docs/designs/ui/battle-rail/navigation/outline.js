// Pixel weights refer to the 1440-wide desktop review. The contour is a distinct
// layer under the real button art; the label and the hit target never inherit it.
export const weights = [
    { px:0, name:'P1 原稿' },
    { px:0.75, name:'细黑边' },
    { px:1.25, name:'中黑边' },
    { px:1.75, name:'粗黑边' },
];
const padding=10;
// Small UITransform adjustments, ordered deck / bag / scroll / gear.
// Keep the same painted P1 frames, vertical dimensions, anchors and button boxes.
export const widthProfiles=[0,1,2,3].map(i=>({
    name:['P1 原稿','轻微加宽','适中加宽','稍宽'][i],
    gains:[3*i,4*i,2*i,0],
    ink:2,
}));

// Trace the half-alpha contour at subpixel precision. Restrict ink to the exterior:
// empty islands such as the hole in the gear remain exactly as in the P1 render.
function boundary(art) {
    const {width:w,height:h}=art;
    const pixels=art.getContext('2d').getImageData(0,0,w,h).data;
    const stride=w+2, mask=new Uint8Array(stride*(h+2));
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)
        mask[(y+1)*stride+x+1]=pixels[(y*w+x)*4+3];
    const seen=new Uint8Array(mask.length), todo=[0], points=[];
    seen[0]=1;
    for(let head=0;head<todo.length;head++){
        const index=todo[head],x=index%stride,y=Math.floor(index/stride);
        const visit=(dx,dy)=>{
            const nx=x+dx,ny=y+dy;
            if(nx<0||nx>w+1||ny<0||ny>h+1)return;
            const next=ny*stride+nx;
            if(mask[next]>=128){
                const t=(127.5-mask[index])/(mask[next]-mask[index]);
                points.push([x-.5+dx*t,y-.5+dy*t]);
            }else if(!seen[next]){
                seen[next]=1;todo.push(next);
            }
        };
        visit(1,0);visit(-1,0);visit(0,-1);visit(0,1);
    }
    return points;
}
export function outlines(art, referenceSize=42.4625, profiles=null) {
    const vertices=art.map(boundary);
    const set=profiles||weights;
    return set.map(profile=>art.map((source,i)=>{
        const px=profiles ? weights[profile.ink].px : profile.px;
        const canvas=document.createElement('canvas');
        canvas.width=source.width+2*padding;
        canvas.height=source.height+2*padding;
        if(!px)return canvas;
        const ctx=canvas.getContext('2d');
        const r=px*source.width/referenceSize;
        const rx=profiles?r/(1+profile.gains[i]/100):r;
        if(r+1>padding)throw Error('Insufficient space for the icon outline');
        ctx.translate(padding,padding);
        ctx.fillStyle='#000000';
        ctx.beginPath();
        for(const [x,y] of vertices[i]){
            ctx.moveTo(x+rx,y);
            if(rx===r)ctx.arc(x,y,r,0,Math.PI*2);
            else ctx.ellipse(x,y,rx,r,0,0,Math.PI*2);
        }
        ctx.fill();
        return canvas;
    }));
}

export function mountInk(buttons,art,makeFrame,ids,widthStudy=false) {
    const frames=outlines(art,undefined,widthStudy?widthProfiles:null);
    const underlays=buttons.map(({icon},i)=>{
        const original=icon.node,box=original.getComponent('cc.UITransform');
        const node=new cc.Node('P1Outline');
        node.layer=original.layer;
        node.parent=original.parent;
        node.setSiblingIndex(original.getSiblingIndex());
        const transform=node.addComponent(box.constructor),sprite=node.addComponent(cc.Sprite);
        sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM;
        transform.setContentSize(box.width*frames[0][i].width/art[i].width,box.height*frames[0][i].height/art[i].height);
        node.setScale(original.scale);
        node.setPosition(original.position);
        icon.sizeMode=cc.Sprite.SizeMode.CUSTOM;
        icon.spriteFrame=makeFrame(art[i],'P1-'+ids[i]);
        return {sprite,box,transform,base:box.width,outer:transform.width,
            frames:frames.map((row,k)=>(widthStudy||k)?makeFrame(row[i],'ink-'+k+'-'+i):null)};
    });
    return {keys:'0123',select(value){
        const k=Number(value.slice(-1));
        this.current=(widthStudy?'F':'K')+k;
        for(const [i,{sprite,frames,box,transform,base,outer}] of underlays.entries()){
            sprite.node.active=widthStudy||k!==0;
            if(frames[k])sprite.spriteFrame=frames[k];
            if(widthStudy){
                const ratio=1+widthProfiles[k].gains[i]/100;
                box.width=base*ratio;
                transform.width=outer*ratio;
            }
        }
        document.title='P1 海青与栗棕 · '+(widthStudy?widthProfiles:weights)[k].name;
    }};
}
