// Shared by the illustration study and the production atlas packer. Each suit has its own
// silhouette, so register its visible centre, not the centre of a transparent square.
(() => {
 const kit=window.handStudy;
 const symbols=['♠','♦','♣','♥'];
 const sp={A:82,B:82,C:98};
 const available=new Map();
 function bounds(image){
    const layer=document.createElement('canvas');
    layer.width=image.width;layer.height=image.height;
    const context=layer.getContext('2d');context.drawImage(image,0,0);
    const data=context.getImageData(0,0,image.width,image.height).data;
    const w=layer.width/2,h=layer.height/2;
    return symbols.map((_,n)=>{
        let left=w,right=0,top=h,bottom=0;
        const x0=n%2*w,y0=Math.floor(n/2)*h;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
            if(data[((y+y0)*image.width+x+x0)*4+3]<120)continue;
            left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
        }
        return {x:x0,y:y0,w,h,cx:(right+left)/2,cy:(bottom+top)/2,dim:Math.max(right-left,bottom-top)};
    });
 }
 kit.motif=(c,suit,key)=>{
    const resource=available.get(key);
    const box=resource.regions[symbols.indexOf(suit)];
    const k=sp[key]/box.dim;
    c.save();c.imageSmoothingQuality='high';
    c.shadowColor='#04050acd';c.shadowOffsetX=4;c.shadowOffsetY=13;c.shadowBlur=14;
    c.drawImage(resource.image,box.x,box.y,box.w,box.h,-box.cx*k,(key==='C'?-2:-4)-box.cy*k,box.w*k,box.h*k);
    c.restore();
 };

 kit.loadSheet=async (key,url)=>{
     const image = new Image();
     image.src=url;
     await image.decode();
     if(image.width!==image.height || image.width%2)throw Error('Expected a 2 x 2 suit sheet');
     available.set(key,{image,regions:bounds(image)});
 };
})();
