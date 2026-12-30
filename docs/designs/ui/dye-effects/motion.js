// Preview-only native Cocos layers. The caller supplies the real card and the resolved faces.
(() => {
    const api=window.dyeReview,cfg=api.config;
    const clamp=t=>Math.max(0,Math.min(1,t));
    const ease=t=>{const u=clamp(t);return u*u*(3-2*u)};
    const part=(t,a,b)=>ease((t-a)/(b-a));
    const lift=t=>Math.sin(Math.PI*clamp(t));
    const TAU=Math.PI*2;
    function add(parent,name,width=0,height=0){
        const n=new cc.Node(name);n.layer=parent.layer;parent.addChild(n);
        n.addComponent('cc.UITransform').setContentSize(width,height);return n;
    }
    function opacity(n,amount){
        const o=n.getComponent('cc.UIOpacity')||n.addComponent('cc.UIOpacity');
        const v=Math.round(clamp(amount)*255);if(o.opacity!==v)o.opacity=v;
    }
    function sprite(parent,name,frame,w,h){
        const n=add(parent,name,w,h),s=n.addComponent(cc.Sprite);
        s.sizeMode=cc.Sprite.SizeMode.CUSTOM;s.spriteFrame=frame;
        n.getComponent('cc.UITransform').setContentSize(w,h);
        return s;
    }
    function ink(hex,alpha=1) {
        const color=new cc.Color().fromHEX(hex);
        color.a=Math.round(255*clamp(alpha));return color;
    }
    function oval(g,x,y,rx,ry,fill){
        g.fillColor=fill;g.ellipse(x,y,rx,ry);g.fill();
    }
    function poly(g,pts,color){
        g.fillColor=color;
        g.moveTo(pts[0].x,pts[0].y);
        for(const p of pts.slice(1))g.lineTo(p.x,p.y);
        g.close();g.fill();
    }
    // Pigment reaches the raised grain at different times. The strongest colour is at
    // the advancing wet edge so that the illustration stays readable underneath.
    function stain({card,after,stamp,anchor}){
        const host=add(card.visualRoot,'DyeInk');
        const trim=card.visualRoot.getChildByName('CardTrimSurface');
        if(trim)host.setSiblingIndex(trim.getSiblingIndex());
        const frame=card.panel.node.getComponent('cc.UITransform');
        const width=frame.width-12,low=anchor.y-6,high=frame.height/2-7;
        const height=high-low;
        const cv=document.createElement('canvas');
        const w=cv.width=Math.round(width*2),h=cv.height=Math.round(height*2);
        const ctx=cv.getContext('2d'),pixels=ctx.createImageData(w,h),data=pixels.data;
        const count=w*h;
        const arrival=new Float32Array(count),grain=new Float32Array(count),feather=new Float32Array(count);
        let seed=137;
        const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        const noise=Float32Array.from({length:128*128},()=>rnd()-.5);
        function sample(x,y){
            const i=Math.floor(x),j=Math.floor(y);
            const v=(x,y)=>noise[(x&127)+((y&127)<<7)];
            const s=ease(x-i),t=ease(y-j);
            return ((1-s)*v(i,j)+s*v(i+1,j))*(1-t)+((1-s)*v(i,j+1)+s*v(i+1,j+1))*t;
        }
        for(let i=0;i<count;i++){
            const x=(i%w+.5)/2-width/2,y=high-(Math.floor(i/w)+.5)/2-anchor.y;
            const x1=x+12*Math.sin(y*.054)+13*sample(.02*x,.02*y);
            const y1=y+8*Math.sin(x*.078+1.4)+19*sample(.024*x+5,.034*y+2);
            const r=Math.hypot(x1*1.22,y1),a=Math.atan2(y1,x1);
            const curl=Math.sin(a*4+r*.074+2.6*sample(x1/36,y1/40));
            const n=sample(x1/27,y1/19)*18+sample(x1/9,y1/9)*7+sample(x/3,y/3)*4;
            arrival[i]=(r+curl*11+n)*Math.min(1,r/29);
            grain[i]=sample(x/23,y/21)*.6+sample(x/5,y/6)*.24+rnd()*.11;
            const edge=Math.min(width/2-Math.abs(x),y+6,height-y-6);
            feather[i]=ease(edge/7);
        }
        const tex=new cc.Texture2D(),image=new cc.ImageAsset(cv);
        tex.image=image;
        const sf=new cc.SpriteFrame();sf.texture=tex;sf.packable=false;
        const wash=sprite(host,'CapillaryFlow',sf,width,height);
        wash.node.setPosition(0,(low+high)/2);
        const drops=add(host,'Droplets').addComponent(cc.Graphics);
        const tones=cfg.ink[after];
        const colours=tones.map(s=>ink(s));
        const [base,mid,tip]=colours;
        const table=new Uint8ClampedArray(256*3);
        for(let j=0;j<=255;j++){
            const t=j/255;
            for(const [k,channel] of ['r','g','b'].entries()){
                table[j*3+k]=t<.56?base[channel]+(mid[channel]-base[channel])*(t/.56)
                    :mid[channel]+(tip[channel]-mid[channel])*((t-.56)/.44);
            }
        }
        return {node:host,play(t){
            const grow=part(t,.025,.58),pull=part(t,.49,.98);
            const front=130*grow*(1-pull*.96);
            const wet=part(t,0,.125)*(1-part(t,.53,.97));
            const body=(.66-.5*grow)*(1-.58*pull);
            for(let i=0;i<count;i++){
                const dist=front-arrival[i],j=i*4;
                if(dist < -6 || feather[i]===0){data[j+3]=0;continue}
                const f=grain[i],outer=clamp(1-Math.abs(dist+1)/4.3);
                const rim=clamp(1-Math.abs(dist-4)/9);
                const pigment=clamp(1-Math.abs(dist-10)/22);
                const index=3*Math.floor(clamp(.22+f*.86+outer*.69+rim*.34+pigment*.17)*255);
                data[j]=table[index];data[j+1]=table[index+1];data[j+2]=table[index+2];
                data[j+3]=255*wet*feather[i]*clamp((body+f*.25+outer*.36+rim*.25+pigment*.56)*ease((dist+5)/6));
            }
            ctx.putImageData(pixels,0,0);tex.uploadData(cv);
            drops.clear();
            for(let i=0;i<11;i++){
                const u=clamp((t-.06-.021*(i%5))/.67);
                const a=.41+((i*1.33)%2.31),d=u*(128+6*(i%4));
                const x=Math.cos(a)*d,y=anchor.y+Math.sin(a)*d-14*u*u;
                if(Math.abs(x)>width/2-5||y>high-7||!u||u>=1)continue;
                const r=(1.55+.79*(i%4))*lift(u);
                oval(drops,x,y,r,r*1.18,ink(tones[0],wet));
                oval(drops,x-.27*r,y+.25*r,r*.75,r*.83,ink(tones[1],wet));
                oval(drops,x-.33*r,y+.52*r,.29*r,.25*r,ink('#ffd4aa',wet*.9));
            }
            stamp(t>=.42);
            const pulse=part(t,.28,.48)*(1-part(t,.48,.84));
            card.dieSprite.node.setScale(1+.39*pulse,1+.39*pulse,1);
        },restore(){wash.spriteFrame=null;sf.destroy();tex.destroy();image.destroy()}};
    }
    // Rotate both real sides around a common hinge. Orthographic camera, separate physical edge.
    function flick({card,d,stamp}){
        const motion=card.node.getChildByName('Motion');
        const face=card.visualRoot;
        const oldRotation=motion.rotation.clone(),oldPosition=motion.position.clone();
        const bounds=card.panel.node.getComponent('cc.UITransform');
        const w=bounds.width,h=bounds.height;
        const holder=add(motion,'DyeReverse');
        const sheet=d.scene.screens.battle.getComponent('BattleControls').piles[0].cardBackFrame;
        const back=sprite(holder,'Reverse',sheet,w,h);
        back.node.setRotationFromEuler(0,180,0);
        const edge=add(holder,'CardEdge').addComponent(cc.Graphics);
        edge.fillColor=ink('#c39b62');edge.rect(-cfg.flip.edge/2,-h*.485,cfg.flip.edge,h*.97);edge.fill();
        edge.node.setRotationFromEuler(0,90,0);
        return {node:holder,play(t){
            const jump=lift(t),angle=181*part(t,.045,.50)+179*part(t,.53,.96)-7*lift(t/.23);
            const yaw=angle*Math.PI/180,front=Math.cos(yaw)>=0;
            motion.setPosition(oldPosition.x,oldPosition.y+cfg.flip.rise*jump,oldPosition.z);
            motion.setRotationFromEuler(-5*jump,angle,cfg.flip.tilt*Math.sin(t*TAU)*jump);
            holder.setPosition(face.position);holder.setScale(face.scale);
            const turn=Math.round(183+72*Math.abs(Math.cos(yaw)));
            back.color=new cc.Color(turn,turn,turn);
            back.node.active=!front;
            edge.node.active=Math.abs(Math.cos(yaw))<.25;
            edge.node.setPosition(Math.sin(yaw)>0?-w*.5:w*.5,0);
            opacity(face,front?1:0);stamp(t>.5);
        },restore(){
            motion.setRotation(oldRotation);motion.setPosition(oldPosition);opacity(face,1);
        }};
    }
    // The same tetrahedron, hinge plane and printed faces as the battle die.
    function imprint({card,api:lib,before,after,stamp,anchor}){
        const symbols=lib.SUITS;
        const from=symbols.indexOf(before),to=symbols.indexOf(after);
        const order=to>=0?to:0;
        const first=from>=0?from:(order+1)%4;
        const q0=lib.facePose(first),q1=lib.facePose(order);
        const host=add(card.visualRoot,'DyeDie');
        const shadow=add(host,'Contact').addComponent(cc.Graphics);
        const object=add(host,'Roll');
        const shell=add(object,'Shell').addComponent(cc.Graphics);
        const planes=symbols.map((s,i)=>sprite(object,'Panel-'+s,lib.dieFrame(lib.tiles.lit+i),40,40));
        const size=card.dieSprite.node.getComponent('cc.UITransform').width||34;
        const turn=new cc.Quat(),roll=new cc.Quat(),rotation=new cc.Quat();
        const letter=card.dieSprite.node;
        return {node:host,play(t){
            const u=part(t,.12,.81),air=lift(part(t,.01,.97));
            const alpha=part(t,.06,.23)*(1-part(t,.78,.96));
            const k=size*(1+(cfg.die.zoom-1)*air)/2;
            const tip=Math.sin(u*TAU)*cfg.die.lean;
            const y=anchor.y+cfg.die.lift*air;
            stamp(t>.5);
            opacity(letter,1-alpha);
            opacity(host,alpha);
            object.setPosition(anchor.x,y);
            cc.Quat.slerp(turn,q0,q1,u);
            cc.Quat.fromEuler(roll,6*air,0,tip);
            cc.Quat.multiply(rotation,roll,turn);
            shadow.clear();
            oval(shadow,anchor.x,anchor.y-10,12+air*4,3,ink('#070913',.47));
            shell.clear();
            poly(shell,lib.outline(rotation).map(p=>({x:p.x*k*.994,y:p.y*k*.994})),ink('#a17a4a'));
            planes.forEach((s,i)=>{
                const pose=lib.panelPose(i,first,rotation,0);
                s.node.active=pose.normal.z>.0001;
                if(!s.node.active)return;
                s.node.setPosition(pose.at.x*k,pose.at.y*k);
                s.node.setRotation(pose.q);s.node.setScale(k/20,k/20,1);
                const value=Math.max(113,Math.min(255,Math.round(166+89*pose.normal.z+20*pose.normal.y)));
                s.color=new cc.Color(value,value,value);
            });
        },restore(){opacity(letter,1)}};
    }
    api.effect=(style,ref,d,lib)=>{
        const { card,before,after,oldInk,newInk,oldStamp,newStamp }=ref;
        const die=card.dieSprite;
        const dieScale=die.node.scale.clone();
        const anchor={x:0,y:card.titleDividerNode.position.y+die.node.position.y};
        let prior;
        function stamp(next){
            if(prior===next)return;
            prior=next;card.titleDividerSprite.spriteFrame=next?newInk:oldInk;
            die.spriteFrame=next?newStamp:oldStamp;die.node.active=!!die.spriteFrame;
        }
        const factory=api.inkVariants?.[style] ?? ({A:stain,B:flick,C:imprint})[style];
        const effect=factory({card,before,after,stamp,anchor,d,api:lib,style});
        return {run:effect.play,clean(){
            effect.restore?.();stamp(true);
            die.node.setScale(dieScale);
            if(effect.node.isValid){effect.node.active=false;effect.node.destroy()}
        }};
    };
    api.baseStain=stain;
})();
