// The end. Three different mounts for a D4. Polygon coordinates and bevel
// widths use the 224 × 340 design grid. The die consumes no game state itself.
(() => {
    const {palette,noise,smooth,clamp}=CardMaster.metal;
    const cache=new Map();
    const point=(x,y)=>[x,y];
    // A is viewed just across an edge (two visible faces), B and C across
    // a vertex (three visible faces). No extra faces or decorative diagonals.
    const front={
        origin:[112,215.2],box:[-21,-24,49,35],
        vertices:[point(-.45,-20.5),point(-17.2,7.65),point(14.3,7.9),point(23,-.65)],
        faces:[
            {corners:[0,1,2],tone:.87,bed:true,pips:[]},
            {corners:[0,2,3],tone:2.68,pips:[[.21,.52],[.53,.26]]}
        ],width:1.18
    };
    const loose={
        box:[-15,-15,30,27],
        vertices:[point(-.35,-12.8),point(-12.7,8.3),point(.9,1.52),point(12.7,7.45)],
        faces:[
            {corners:[0,1,2],tone:3.55,pips:[[.333,.333]]},
            {corners:[0,2,3],tone:2.12,pips:[[.46,.24],[.26,.585]]},
            {corners:[1,3,2],tone:1.36,pips:[[.225,.24],[.4,.24],[.575,.24]]}
        ],width:.95
    };
    const variants={
        A:front,
        B:{...loose,origin:[112,198.48]},
        C:{...loose,origin:[20.1,211.65]},
    };
    const norm=Math.hypot;
    function triangle(t,vertices){
        const [a,b,c]=t.corners.map(i=>vertices[i]);
        const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        const sign=Math.sign(det);
        const lines=[[a,b],[b,c],[c,a]].map(([s,e])=>{
            const vx=e[0]-s[0],vy=e[1]-s[1],k=sign/norm(vx,vy);
            return [-vy*k,vx*k,(vy*s[0]-vx*s[1])*k,s[0],s[1],vx,vy,1/(vx*vx+vy*vy)];
        });
        const dots=t.pips.map(([u,v])=>[a[0]*(1-u-v)+b[0]*u+c[0]*v,a[1]*(1-u-v)+b[1]*u+c[1]*v]);
        return {...t,lines,dots};
    }
    const dist=(v,x,y)=>v[0]*x+v[1]*y+v[2];
    function endDist(v,x,y) {
        const a=x-v[3], b=y-v[4];
        const t=clamp((a*v[5]+b*v[6])*v[7]);
        return norm(a-t*v[5],b-t*v[6]);
    }
    function stamp(style,ready) {
        const key=style+Number(ready);
        if(cache.has(key))return cache.get(key);
        const spec=variants[style];
        const {box,width}=spec;
        const faces=spec.faces.map(f=>triangle(f,spec.vertices));
        const c=document.createElement('canvas');
        const scale=14;
        const w=c.width=box[2]*scale,h=c.height=box[3]*scale;
        const ctx=c.getContext('2d');
        const colors=ctx.createImageData(w,h),pixels=colors.data;
        const micro=new Float32Array(w*h),tones=new Float32Array(w*h),polish=new Float32Array(w*h);
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
            const p=j*w+i,x=box[0]+(i+.5)/scale,y=box[1]+(j+.5)/scale;
            let edge=-100,face;
            for(const f of faces){
                const b=f.lines;
                let d=Math.min(dist(b[0],x,y),dist(b[1],x,y),dist(b[2],x,y));
                // Use a finite edge outside each face. Infinite lines leave spurs at acute corners.
                if(d<0)d=-Math.min(endDist(b[0],x,y),endDist(b[1],x,y),endDist(b[2],x,y));
                if(d>edge){edge=d;face=f}
            }
            const r=width*.55;
            if(edge<-r-.52)continue;
            const wear=noise(x*1.55,y*1.55)+.5*noise(x*4,y*4);
            const grain=noise(x*8,y*8)+.48*noise(x*2,y*12+x*3);
            const brush=noise(x*.51+y*.07,y*.67-x*.15);
            edge+=.033*grain+.029*wear;
            const slit=smooth(r+.13,r-.012,Math.abs(edge));
            const ridge=smooth(r,.14*r,Math.abs(edge));
            const step=smooth(r+.6,r+.07,edge);
            const recessed=face.bed;
            const fringe=smooth(-r-.48,-r-.26,edge);
            let l=face.tone+(.29*brush-.039*y-.024*x)*(recessed?.35:1);
            let z=(recessed?.08:.25)*smooth(-r,r,edge);
            // Dark valleys in the casting lie just behind the burnished ridge.
            l*=1-.64*step;
            l=l*(1-slit)+slit*(3.2+.85*ridge-.033*y-.012*x);
            z+=.37*ridge+.12*slit;
            let buff=slit;
            for(const dot of face.dots) {
                const rDot=face.dots.length===3?.736:face.dots.length===2?.875:1.06;
                const d=norm(x-dot[0],(y-dot[1])*(face.dots.length===3?1.12:1))/rDot;
                if(d>1.58)continue;
                const pit=smooth(1,.58,d),lip=smooth(.38,.04,Math.abs(d-1.08));
                z+=.092*lip-pit*.34;
                l=l*(1-.91*pit)+.69*lip;
                buff=Math.max(buff,lip);
            }
            const scorch=smooth(.27,.46,.53*grain+.36*wear);
            z+=.016*wear+.011*grain-.021*scorch;
            micro[p]=z*fringe;
            tones[p]=l+wear*.43+grain*.38+brush*.46-.62*scorch;
            polish[p]=buff;
            pixels[p*4+3]=Math.round(255*fringe);
        }
        for(let i=w*2;i<w*(h-2);i++){
            const a=i*4;
            if(!pixels[a+3])continue;
            const nx=(micro[i-2]-micro[i+2])*scale*.25;
            const ny=(micro[i-2*w]-micro[i+2*w])*scale*.25;
            const nz=1/Math.sqrt(nx*nx+ny*ny+1);
            const spec=clamp((.902-.24*nx-.36*ny)*nz);
            const fill=clamp((.76+.35*nx+.54*ny)*nz);
            const light=(.66-.37*nx-.65*ny)*nz;
            const k=polish[i];
            const highlight=1.22*spec**17+1.28*spec**43+1.36*fill**28;
            const lambert=(light-.66)*(1.5+k*.68);
            const value=tones[i]+lambert+highlight*(.42+.72*k);
            const tone=Math.max(0,Math.min(6.999,ready?value*1.08+.38+1.02*k:value*.79));
            const lo=Math.floor(tone),t=tone-lo;
            for(let j=0;j<3;j++)pixels[a+j]=palette[lo][j]*(1-t)+palette[lo+1][j]*t;
        }
        ctx.putImageData(colors,0,0);
        cache.set(key,c);
        return c;
    }
    // Use decoded textures in the small hand, where the stamp is only ~18 px.
    const textures=new Map();
    async function prepare(){
        await Promise.all(['A','B','C'].flatMap(key=>[false,true].map(async ready=>{
            const img=new Image();
            img.src=stamp(key,ready).toDataURL();
            await img.decode();
            textures.set(key+Number(ready),img);
        })));
    }
    function mount(variant){
        if(!Object.hasOwn(variants,variant))return null;
        return (g,{state,scale,hasPip})=>{
            if(state!=='unmet' && state!=='ready')return;
            const style=variant==='A'&&!hasPip?'B':variant;
            const spec=variants[style],ready=state==='ready';
            const [x,y]=spec.origin;
            const [l,t,w,h]=spec.box;
            const tile=textures.get(style+Number(ready)) || stamp(style,ready);
            g.save();
            if (ready) {
                const radius=style==='A'?26:19;
                const flare=g.createRadialGradient(x,y-2,2,x,y-2,radius);
                flare.addColorStop(0,'rgba(243,210,161,.37)');
                flare.addColorStop(.48,'rgba(225,189,132,.15)');
                flare.addColorStop(1,'rgba(197,153,102,0)');
                g.fillStyle=flare;
                g.fillRect(x-radius,y-2-radius,radius*2,radius*2);
            }
            g.shadowColor=ready?'rgba(237,201,146,.86)':'rgba(5,4,6,.92)';
            g.shadowBlur=(ready?3.4:1.65)*scale;
            g.shadowOffsetY=ready?0:scale*.89;
            g.drawImage(tile,x+l,y+t,w,h);
            g.restore();
        };
    }
    window.FourSuitDie=Object.freeze({mount,stamp,variants,prepare});
})();
