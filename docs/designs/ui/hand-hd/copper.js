// The end | HD card master. All distances are card-space units, before export.
// Match the approved B1 die. The three samples change the section of the rails.
(() => {
    const palette = [[17,15,17],[43,38,34],[73,62,51],[109,93,74],[150,129,100],[191,167,132],[225,205,172],[245,232,207]];
    const clamp = x => Math.max(0, Math.min(1, x));
    function smooth(a,b,x) {
        const v=clamp((x-a)/(b-a));
        return v*v*(3-2*v);
    }
    function random(i,j) {
        let n=(Math.imul(i,1597334677)^Math.imul(j,3812015801))|0;
        n=Math.imul(n^(n>>>15),2246822519);
        n=Math.imul(n^(n>>>13),3266489917);
        return ((n^(n>>>16))>>>0)/4294967296;
    }
    function noise(x,y) {
        const a=Math.floor(x), b=Math.floor(y), u=smooth(0,1,x-a), v=smooth(0,1,y-b);
        return ((1-u)*random(a,b)+u*random(a+1,b))*(1-v)
             + ((1-u)*random(a,b+1)+u*random(a+1,b+1))*v-.5;
    }
    function blank(w,h,z) {
        const c=document.createElement('canvas');
        c.width=w*z;
        c.height=h*z;
        return c;
    }
    // A dark slate reading surface. The painting and all text are separate layers.
    function slate(z) {
        const c=blank(224,340,z), ctx=c.getContext('2d');
        const out=ctx.createImageData(c.width,c.height), data=out.data;
        for(let j=0;j<c.height;j++){
            const y=(j+.5)/z, f=smooth(199,217,y);
            for(let i=0;i<c.width;i++){
                const x=(i+.5)/z,u=Math.min(x,224-x),v=Math.min(y,340-y),k=(j*c.width+i)*4;
                const a=Math.max(0,9-u),b=Math.max(0,9-v);
                const clip=9-Math.sqrt(a*a+b*b);
                if(clip<0)continue;
                const cloud=noise(x/29,y/34)*.85+noise(x/9,y/12)*.47+noise(x/4.8,y/5.3)*.32;
                const area=noise(.065*x+.036*y,.105*y-.018*x);
                const veins=noise(.065*x+.037*y+.52*area,.024*y+.29*cloud);
                const chips=noise(.9*x,1.1*y)+.58*noise(3.7*x,3.4*y);
                const hand=1.8*noise(x*.38,y*.59)+.9*noise(x*1.48,y*2.2);
                const facets=u+v+cloud*2;
                const lower=32 + (1.4-3.2*smooth(35,194,x)) + (y-236)*.013 -
                    3.1*(1-smooth(0,26,u)) - 2.2*(1-smooth(0,12,v)) +
                    4.9*cloud+3.2*area+.86*hand+2.3*chips+
                    2.1*smooth(.072,0,Math.abs(veins-.33)) -
                    3.8*smooth(28,27,facets)+3.5*smooth(1.5,.15,Math.abs(facets-29)) -
                    4.6*smooth(43,41,facets)*smooth(30,35,facets);
                const well=50-16*smooth(8,201,y)+1.75*cloud+.51*hand+1.1*chips+
                    2.8*noise(x/62,y/81)-5.2*smooth(38,2,u);
                const light=(1-f)*well+f*lower;
                const rim=smooth(1.1,8.5,Math.min(u,v));
                data[k]=light*rim+14*(1-rim);
                data[k+1]=(light-2.1)*rim+12*(1-rim);
                data[k+2]=(light+4.3-1.7*f)*rim+14*(1-rim);
                data[k+3]=255*clamp(clip*z);
            }
        }
        ctx.putImageData(out,0,0);
        return c;
    }
    // Centerlines for the rim, crossed return at each corner, and twin-wire
    // arched divider. Measuring the curves directly avoids scaling a sprite.
    function rim(x,y) {
        const u=Math.min(x,224-x),v=Math.min(y,340-y),r=10.15;
        const a=Math.max(0,r-u),b=Math.max(0,r-v);
        const d=(a+b>0? r-Math.sqrt(a*a+b*b) : Math.min(u,v));
        return d;
    }
    function geometry(x,y,part,kind) {
        if(part==='rim'){
            const u=Math.min(x,224-x),v=Math.min(y,340-y);
            const dist=rim(x,y);
            if(dist<0||dist>11&&Math.min(u,v)>20)return null;
            const half=[1.28,1.48,1.78][kind];
            let band=[dist-2.72,half,0,1];
            const inside=dist-5.48;
            if(Math.abs(inside)-.35<Math.abs(band[0])-half)band=[inside,.35,1,.7];
            if(u<20&&v<20){
                const near=24.7-Math.hypot(u+5.65,v+5.65);
                // A single returning arc crosses the two bronze rails.
                const joint=smooth(1.24,3.46,Math.min(u,v));
                if(joint>0&&Math.abs(near)<1.1){
                    // Sink the final millimetres of each return into the rail.
                    const notch=.64+joint*.46;
                    if(Math.abs(near)<notch)
                        band=[near,.64+.04*joint,2,1,band[0],joint];
                }
            }
            return band;
        }
        const a=Math.abs(x-112),b=y-215.2;
        if(part==='neutral'){
            const d=(a+Math.abs(b)-5.01)*Math.SQRT1_2;
            return a<7&&Math.abs(b)<7?[d,.665,2,1]:null;
        }
        const rad=Math.hypot(a-97.62,b+1.8);
        if(rad<2.83)return [rad-1.73,.63,2,1];
        if(a>96.28)return null;
        const plain=part==='plain';
        const arch=plain?-3.59:-8.15+4.56*clamp((a-16.33)/6.26);
        const shoulder=!plain&&a>16.33&&a<22.59;
        const upper=(b-arch)*(shoulder?.808:1);
        const lower=b;
        const h=[.60,.74,.93][kind];
        if((!plain&&a<3.55)||Math.abs(upper)<Math.abs(lower))return [upper,h,2,1];
        return [lower,h*.90,2,.96];
    }
    function height(q,kind,type) {
        if(q>=1)return 0;
        const bevel=smooth(1,.5,q);
        if(kind===0)return .42*smooth(1,.62,q)+.067*(1-q*q);
        if(kind===1)return .67*bevel+.42*(1-q*q);
        // The last sample has a fine chasing groove running inside the broad rail.
        return .69*smooth(1,.74,q)+.38*(1-q*q)+.22*bevel-
            (type===0?.52:.075)*Math.exp(-((q/.14)**2));
    }
    function surface(part,variant,z) {
        const kind=variant-1;
        const [w,h,ox,oy]=part==='rim'?[224,340,0,0]:part==='neutral'?[16,16,104,207.2]:[212,24,6,200];
        const c=blank(w,h,z),ctx=c.getContext('2d');
        const out=ctx.createImageData(c.width,c.height),data=out.data;
        const bump=new Float32Array(c.width*c.height);
        const track=new Float32Array(bump.length), tone=new Float32Array(bump.length);
        const W=c.width;
        for(let j=0;j<c.height;j++)for(let i=0;i<W;i++){
            if(part==='rim'&&i>21*z&&i<W-21*z&&j>12*z&&j<c.height-12*z)continue;
            const x=ox+(i+.5)/z,y=oy+(j+.5)/z,k=j*W+i;
            const shape=geometry(x,y,part,kind);
            if(!shape)continue;
            const [d,r,type,weight,cross,join]=shape;
            const chip=noise(x*4.4,y*4.4)+.38*noise(x*9,y*9);
            const taper=.017*noise(.41*x,.3*y)+.052*chip;
            const q=Math.abs(d+taper)/r;
            const fade=type===0?.61:.37;
            if(q>1+fade/r)continue;
            const coarse=noise(.35*x+.18*y,.47*y);
            const fine=noise(2.95*x,2.51*y);
            const brush=noise(x*.83+y*.69,y*7.1-x*4);
            const nick=smooth(.18,.44,chip*.65+fine*.36+.3*coarse);
            const aging=[.68,1,1.26][kind];
            const texture=aging*(.021*fine+.013*brush+.013*coarse-.04*nick);
            const metal=smooth(1.08,.84,q);
            const z0=height(q,kind,type);
            bump[k]=Math.max(0,(z0*r+texture)*metal);
            track[k]=weight*metal;
            if(cross!==undefined && join<1){
                const radius=[1.28,1.48,1.78][kind], q0=Math.abs(cross)/radius;
                const merged=height(q0,kind,0)*radius;
                bump[k]=merged*(1-join)+bump[k]*join;
                track[k]=smooth(1.08,.84,q0)*(1-join)+track[k]*join;
            }
            tone[k]=aging*(1.03*coarse+.54*fine+.38*brush-.85*nick)+.32*noise(x/3,y/4);
            data[k*4+3]=Math.round(255*clamp((r+fade-Math.abs(d))*z));
        }
        for(let k=0;k<bump.length;k++){
            const off=k*4;
            if(!data[off+3])continue;
            const dx=((bump[k-1]||0)-(bump[k+1]||0))*z*.5;
            const dy=((bump[k-W]||0)-(bump[k+W]||0))*z*.5;
            const inv=1/Math.sqrt(1+dx*dx+dy*dy);
            const key=clamp((.66-.37*dx-.65*dy)*inv);
            const shine=clamp((.902-.24*dx-.36*dy)*inv);
            const bounce=clamp((.76+.35*dx+.54*dy)*inv);
            const x=ox+(k%W)/z,y=oy+Math.floor(k/W)/z;
            const patina=part==='rim'?-.36+.28*Math.cos(x*.061+y*.045)+.2*Math.sin(.09*y-.023*x):.04;
            const polish=[.42,1,1.2][kind];
            const beam=2.1*shine**15+1.16*shine**45+1.42*bounce**26;
            const light=1.31+3.1*key+polish*beam+tone[k]+patina+[-.18,0,.1][kind];
            const brightness=clamp((track[k]*light+.033)/7)*6.9999;
            const lo=Math.floor(brightness),t=brightness-lo;
            for(let channel=0;channel<3;channel++)
                data[off+channel]=(1-t)*palette[lo][channel]+t*palette[lo+1][channel];
        }
        ctx.putImageData(out,0,0);
        return c;
    }
    window.CardMaster = {surface,slate,metal:Object.freeze({palette,noise,smooth,clamp})};
})();
