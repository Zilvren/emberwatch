// A refinement study for the actual Cocos artwork. Sample the native card's paper, not the viewport.
// The active material and face data never change; the moving pigment is a temporary transparent layer.
(() => {
    const study=window.dyeReview;
    const clamp=v=>Math.max(0,Math.min(1,v));
    const curve=v=>{const t=clamp(v);return t*t*(3-2*t)};
    const phase=(t,a,b)=>curve((t-a)/(b-a));
    const lerp=(a,b,t)=>a+(b-a)*t;
    const ball=(x,centre,span)=>clamp(1-Math.abs(x-centre)/span);
    const rect=n=>n.getComponent('cc.UITransform');
    function node(parent,name,x,y,w=0,h=0) {
        const n=new cc.Node(name);n.layer=parent.layer;parent.addChild(n);n.setPosition(x,y);
        n.addComponent('cc.UITransform').setContentSize(w,h);
        return n;
    }
    function colour(hex,a=1) {
        const c=new cc.Color().fromHEX(hex);c.a=Math.round(255*clamp(a));return c;
    }
    const palette={
        '♥':['#270e20','#60112a','#a62538','#da404a','#fa8b67','#ffdca3'],
        '♦':['#240f25','#602033','#ae3340','#e45838','#faa25a','#ffe1ac'],
        '♠':['#0d1525','#192954','#405983','#90a5c0','#e3c791','#ffedbf'],
        '♣':['#091d2d','#104149','#1f7274','#65a498','#c5b681','#ffedbb']
    };
    function gradient(suit){
        const shades=palette[suit].map(s=>colour(s));
        const table=new Uint8ClampedArray(256*3);
        for(let i=0;i<256;i++){
            const v=i*(shades.length-1)/255,l=Math.min(shades.length-2,Math.floor(v));
            for(const [channel,c] of ['r','g','b'].entries()) table[i*3+channel]=lerp(shades[l][c],shades[l+1][c],v-l);
        }
        return table;
    }
    // Local height, paper fibres and capillary speed. High-contrast parts keep the original edge.
    function surface(card,anchor,style){
        const art=card.artwork,frame=art.spriteFrame,r=frame.rect,image=frame.texture.image.data;
        const bounds=rect(art.node),x0=art.node.position.x,y0=art.node.position.y;
        const left=x0-bounds.width/2+2,top=y0+bounds.height/2-3;
        const width=bounds.width-4,height=top-anchor.y+8;
        const w=Math.ceil(width*2),h=Math.ceil(height*2);
        const cv=document.createElement('canvas');cv.width=w;cv.height=h;
        const ctx=cv.getContext('2d',{willReadFrequently:true});
        const uv=art.customMaterial?.getProperty('atlasCropX');
        const keep=uv?.z||1,pan=uv?.w||0;
        const regionX=(.5+(2/bounds.width-.5)*keep-pan)*r.width;
        const regionY=3*r.height/(bounds.height*.9);
        ctx.drawImage(image,r.x+regionX,r.y+regionY,r.width*width/bounds.width*keep,
            Math.min(r.height-regionY,r.height*height/(bounds.height*.9)),0,0,w,h);
        const pixels=ctx.getImageData(0,0,w,h);
        const count=w*h,luma=new Float32Array(count),paper=new Float32Array(count),wave=new Float32Array(count);
        const vein=new Float32Array(count),rim=new Float32Array(count),mask=new Float32Array(count);
        let seed=723;
        const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        const noise=Float32Array.from({length:64*64},()=>rand()-.5);
        const sample=(x,y)=>{
            const i=Math.floor(x),j=Math.floor(y),sx=curve(x-i),sy=curve(y-j);
            const at=(a,b)=>noise[(a&63)+((b&63)<<6)];
            return lerp(lerp(at(i,j),at(i+1,j),sx),lerp(at(i,j+1),at(i+1,j+1),sx),sy);
        };
        for(let i=0;i<count;i++){
            const j=i*4;
            luma[i]=(.24*pixels.data[j]+.63*pixels.data[j+1]+.13*pixels.data[j+2])/255;
        }
        for(let i=0;i<count;i++){
            const u=(i%w+.5)/w,v=(Math.floor(i/w)+.5)/h;
            const x=left+width*u-anchor.x,y=top-height*v-anchor.y;
            const f=sample(x/3,y/1.8)*.67+sample(x/8,y/6)*.27+rand()*.06;
            const wind=sample(x/24,y/20);
            const bend=10*Math.sin((y+9)*.063)+8*wind;
            const d=Math.hypot(x*1.14+bend,y);
            const a=Math.atan2(y,x);
            const contour=Math.abs(luma[i]-(luma[i+3]??0))+Math.abs(luma[i]-(luma[i+2*w]??0));
            const hard=clamp(3.2*contour);
            const curl=7*Math.sin(a*6+d*.074+wind*3)+3.4*Math.sin(a*15-d*.13);
            const noiseFront=15*wind+9*sample(x/10,y/7)+5.8*f;
            const soak=(d+curl+noiseFront)*Math.min(1,d*.045);
            // Balance a spreading wash with the dominant diagonal of the illustration.
            const tangent=(y*1.1+x*.37+8.2*Math.sin((x-y)*.033)-13*wind);
            const run=Math.max(.4*d,tangent+noiseFront*.42);
            const bias=style==='B'?.62:style==='C'?.36:.09;
            wave[i]=lerp(soak,run,bias)-luma[i]*17-3.2*hard;
            vein[i]=clamp(.27+.79*luma[i]+.31*hard+f*.12);
            paper[i]=f;
            rim[i]=hard;
            const dist=Math.min(u*width,(1-u)*width,v*height,(1-v)*height);
            mask[i]=curve(dist/6);
        }
        ctx.clearRect(0,0,w,h);
        return {cv,ctx,pixels,left,top,width,height,count,paper,luma,wave,vein,rim,mask};
    }

    function pathPoint(t,size,pass){
        const k=clamp(t);
        const y=123*k;
        const x=(pass===1?-1:1)*size*(.87*Math.sin(k*5.83-.04)-.32*Math.sin(k*9.4+.1))*Math.pow(k,.48);
        return {x,y};
    }
    function ribbon(g,from,to,width,bend,alpha,pal,sign){
        if(alpha<=.001||to<=from)return;
        const n=38;
        const curve=[];
        for(let i=0;i<=n;i++){
            const p=i/n,k=lerp(from,to,p);
            const pt=pathPoint(k,bend,sign),prev=pathPoint(k-.006,bend,sign),next=pathPoint(k+.006,bend,sign);
            const dx=next.x-prev.x,dy=next.y-prev.y,mag=Math.hypot(dx,dy)||1;
            const strength=Math.sin(Math.PI*p)**.74*(.86+.14*Math.cos(k*22));
            curve.push({x:pt.x,y:pt.y,vx:-dy/mag*width*strength,vy:dx/mag*width*strength});
        }
        function band(r1,r2,fill,first=0,last=n){
            const p=(p,r,move=false)=>g[move?'moveTo':'lineTo'](p.x+p.vx*r,p.y+p.vy*r);
            g.fillColor=fill;p(curve[first],r1,true);
            for(let i=first+1;i<=last;i++)p(curve[i],r1);
            for(let i=last;i>=first;i--)p(curve[i],r2);
            g.close();g.fill();
        }
        band(-1,1,colour(pal[1],.91*alpha));
        band(-.96,.56,colour(pal[2],.95*alpha),2,n-1);
        band(-.94,-.30,colour(pal[3],alpha),3,n-2);
        band(-.91,-.70,colour(pal[4],.88*alpha),7,21);
        band(-.88,-.81,colour(pal[5],alpha),10,18);
    }
    function refined({card,anchor,after,stamp,style}){
        const cfg=study.config.styles[style],pal=palette[after],lut=gradient(after);
        const film=surface(card,anchor,style);
        const {cv,ctx,pixels,left,top,width,height,count,paper,luma,wave,vein,rim,mask}=film;
        const host=node(card.visualRoot,'WetInk',0,0);
        const trim=card.visualRoot.getChildByName('CardTrimSurface');
        if(trim)host.setSiblingIndex(trim.getSiblingIndex());
        const image=new cc.ImageAsset(cv),tex=new cc.Texture2D();tex.image=image;
        const sf=new cc.SpriteFrame();sf.texture=tex;sf.packable=false;
        const wash=node(host,'PaperPigment',left+width/2,top-height/2,width,height).addComponent(cc.Sprite);
        wash.sizeMode=cc.Sprite.SizeMode.CUSTOM;wash.spriteFrame=sf;
        rect(wash.node).setContentSize(width,height);
        const streak=node(host,'Fluid',anchor.x,anchor.y).addComponent(cc.Graphics);
        const die=card.dieSprite.node;
        const dieOrigin=die.position.clone();
        const foreground=node(card.visualRoot,'ReturningDrop',anchor.x,anchor.y).addComponent(cc.Graphics);
        const spot=(g,x,y,rx,ry,c)=>{g.fillColor=c;g.ellipse(x,y,rx,ry);g.fill()};
        const power=style==='C'?1:style==='B'?.75:.37;
        function droplet(g,x,y,r,a,bias=1){
            spot(g,x,y,r,r*bias,colour(pal[0],a));
            spot(g,x-r*.05,y+r*.13,r*.91,r*.93*bias,colour(pal[2],a));
            spot(g,x-r*.20,y+r*.34,r*.69,r*.50*bias,colour(pal[3],a*.81));
            spot(g,x-r*.37,y+r*.49,r*.19,r*.16*bias,colour(pal[5],a*.95));
        }
        function draw(t){
            const lead=phase(t,0,cfg.travel),returning=phase(t,cfg.pull,cfg.pulse+.075);
            const reach=cfg.reach*lead*(1-.94*returning);
            const wet=phase(t,.005,.10)*(1-phase(t,cfg.pull,cfg.pulse+.10));
            const data=pixels.data,weight=cfg.pigment,edge=cfg.rim;
            for(let i=0;i<count;i++){
                const d=reach-wave[i];
                if(d< -5||mask[i]===0){data[i*4+3]=0;continue}
                const belly=ball(d,13,23);
                const pen=ball(d,2,3.2);
                const ink=vein[i];
                const fibre=paper[i];
                const luminosity=clamp(.095+luma[i]*.68+fibre*.115+belly*.09+edge*(pen*.21+rim[i]*.29));
                const p=(luminosity*255|0)*3,j=i*4;
                data[j]=lut[p];data[j+1]=lut[p+1];data[j+2]=lut[p+2];
                const alpha=weight*(.28+.56*ink+pen*.48+belly*.22+rim[i]*.1);
                data[j+3]=255*mask[i]*wet*clamp(alpha)*curve((d+5)/9);
            }
            ctx.putImageData(pixels,0,0);tex.uploadData(cv);
            streak.clear();foreground.clear();
            if(style!=='A'){
                const launch=phase(t,.015,cfg.travel+.05);
                const vanish=phase(t,cfg.travel*.56,cfg.travel+.11);
                ribbon(streak,.8*vanish,.91*launch,style==='C'?8:4.1,36+6*launch,
                    (1-vanish)*launch*(style==='C'?1.1:.72),pal,1);
                if(style==='C'){
                    const tail=phase(t,.425,.775),u=1-tail;
                    ribbon(streak,Math.max(0,u*.61-.21),u*.87,8.3,46-13*tail,phase(t,.365,.535)*(1-phase(t,.73,.79)),pal,0);
                }
            }
            for(let j=0;j<cfg.drops;j++){
                const p=phase(t,.045+j*.018,cfg.pulse-.05+j*.006);
                const height=38+j*71/cfg.drops;
                const x=(j%2?1:-1)*(19+5*j);
                const a=Math.sin(p*Math.PI);
                const y=14+height*a;
                if(a>.01)droplet(streak,x*a,y,(1.45+((j*7)%5)*.55)*a,Math.min(1,a*1.5),1+.15*(j%3));
            }
            const returnT=phase(t,cfg.pull-.032,cfg.pulse);
            const powerDrop=phase(t,cfg.pull-.13,cfg.pull+.03)*(1-phase(t,cfg.pulse-.008,cfg.pulse+.042));
            if(style!=='A'&&powerDrop>.008){
                const x=style==='C'?Math.sin(returnT*Math.PI)*12:Math.sin(returnT*Math.PI)*4;
                const y=(1-returnT)*(style==='C'?64:37);
                const radius=(style==='C'?6:4)*Math.sqrt(powerDrop);
                droplet(foreground,x,y,radius,powerDrop,1.25+.56*Math.sin(returnT*Math.PI));
            }
            const hit=phase(t,cfg.pulse-.072,cfg.pulse+.024)*(1-phase(t,cfg.pulse+.024,1));
            const compression=ball(t,cfg.pulse-.037,.06);
            const size=1+hit*.39+Math.sin(Math.PI*t)*power*.09;
            die.setScale(size+.055*compression,size-.18*compression,1);
            die.setPosition(dieOrigin.x,dieOrigin.y+3.2*hit-2*compression,dieOrigin.z);
            stamp(t>=cfg.pulse);
            // Short directional recoil, always within the divider band.
            const burst=phase(t,cfg.pulse,cfg.pulse+.17);
            if(burst>0&&burst<1)for(const sign of [-1,1]){
                const w=7*(1-burst),x=sign*(9+25*burst),y=3+11*Math.sin(burst*2.75);
                streak.fillColor=colour(pal[4],(1-burst)*power);
                streak.moveTo(x-sign*w,y);streak.lineTo(x,y+1.4);streak.lineTo(x+sign*w*.85,y+3);streak.close();streak.fill();
            }
        }
        return {
            node:host,play:draw,
            restore(){
                die.setPosition(dieOrigin);foreground.node.active=false;foreground.node.destroy();
                wash.spriteFrame=null;sf.destroy();tex.destroy();image.destroy();
            }
        };
    }
    study.inkVariants={O:study.baseStain,A:refined,B:refined,C:refined};
})();
