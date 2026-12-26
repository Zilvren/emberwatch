// Injected into a disposable Pink/Cocos instance by capture.cjs, never shipped in the game.
async function installReview({roles, styles, extent}) {
    const {Node,SpriteFrame,Texture2D,ImageAsset,Color,director}=cc;
    const UITransform='cc.UITransform', Graphics='cc.Graphics', Label='cc.Label';
    const panel=director.getScene().getComponentsInChildren('ParchmentOnionMap')
        .find(p=>p.node.activeInHierarchy&&p.model?.zones);
    const model=panel.model, surface=panel.terrain;
    const original=['Light','Landmarks','ZoneLabels'].map(n=>surface.getChildByName(n));
    const Sprite=original[1].children[0].getComponent('cc.Sprite').constructor;
    const routes=surface.getChildByName('Routes'), fog=surface.getChildByName('ExplorationFog');
    const rgb=(hex,a=255)=>{const c=new Color().fromHEX('#'+hex); c.a=a; return c;};
    const element=(parent,name,x=0,y=0,w=0,h=0)=>{
        const n=new Node(name); n.layer=parent.layer; n.parent=parent;
        n.addComponent(UITransform).setContentSize(w,h);
        n.setPosition(x,y);return n;
    };
    async function image(url){
        const im=new Image(); im.src=url; await im.decode(); return im;
    }
    function texture(canvas){
        const tex=new Texture2D();
        tex.image=new ImageAsset(canvas);
        const sf=new SpriteFrame();sf.texture=tex;sf.packable=false;
        return sf.addRef();
    }
    function canvas(size=192){
        const c=document.createElement('canvas');c.width=c.height=size;return c.getContext('2d');
    }
    function sprite(parent,name,frame,x,y,width,height=width,alpha=255){
        const n=element(parent,name,x,y,width,height);
        const sp=n.addComponent(Sprite);sp.sizeMode=Sprite.SizeMode.CUSTOM;
        sp.trim=false;sp.spriteFrame=frame;sp.color=rgb('ffffff',alpha);
        return sp;
    }
    // Generate the local contact and bounce light textures once per review, not per node.
    function soft(center,edge){
        const ctx=canvas(128),fill=ctx.createRadialGradient(64,64,0,64,64,64);
        fill.addColorStop(0,center);fill.addColorStop(1,edge);ctx.fillStyle=fill;
        ctx.fillRect(0,0,128,128);return texture(ctx.canvas);
    }
    const shadow=soft('rgba(4,12,24,0.94)','rgba(6,18,25,0)');
    const warmth=soft('rgba(255,173,51,.57)','rgba(246,161,51,0)');
    const frost=soft('rgba(96,246,246,.56)','rgba(60,218,249,0)');
    const moon=soft('rgba(255,226,146,.47)','rgba(247,191,97,0)');
    const sets={};
    for(const [key,style] of Object.entries(styles)){
        if(key==='original') continue;
        const sheet=style.atlas?await image('/review/'+style.atlas):null;
        const frames={};
        for(const [i,role] of roles.entries()){
            const src=sheet||await image(silverImage(role));
            const [x,y,w,h]=style.clips?.[i]||[0,0,256,256];
            const ctx=canvas(), k=144/Math.max(w,h);
            ctx.imageSmoothingQuality='high';
            ctx.shadowColor='#071121';ctx.shadowBlur=key==='silver'?6:4;
            ctx.shadowOffsetY=4;
            const draw=()=>ctx.drawImage(src,x,y,w,h,96-w*k/2,96-h*k/2,w*k,h*k);
            draw();
            if(key==='silver'){ctx.shadowOffsetY=0;draw();}
            frames[role]=texture(ctx.canvas);
        }
        sets[key]=frames;
    }
    cc.game.pause();
    const layers={};
    function preview(key) {
        const frames=sets[key];
        const group=element(surface,key), ground=element(group,'Contact'), objects=element(group,'Marks');
        const focus=element(group,'Available').addComponent(Graphics);
        const sizes=Object.fromEntries(roles.map((role,i)=>[role,extent[key][i]]));
        function draw(role,x,y,reach=false,faded=false,offset=false) {
            const size=offset?40:sizes[role];
            const strength=faded?145:255;
            const isLand=key==='landmarks';
            const height=role==='chest'?0.27:0.36;
            const r=role==='gate'?25:(role==='elite'?31:27);
            sprite(ground,'Contact',shadow,x+size*.065,y-height*size,size*1.35,size*.44,strength*.7);
            if (!faded){
                if(role==='campfire') sprite(ground,'Ember',warmth,x,y-5,86,61);
                if(role==='hero'||role==='rift') sprite(ground,'Ice',frost,x,y-3,size*1.57,size*1.37);
                if(role==='boss'||reach) sprite(ground,'Moon',moon,x,y-2,size*1.83,size*1.46);
            }
            if(reach) {
                for (const [tint,width] of [[rgb('17212b',212),4.5],[rgb('ffe1a0'),2.3]]){
                    focus.strokeColor=tint;focus.lineWidth=width;
                    for (const a of [0,Math.PI]) {
                        focus.arc(x,y,r,a-1.30,a+1.30,false);
                        focus.stroke();
                    }
                }
                focus.fillColor=rgb('ffe4ab');focus.moveTo(x-6,y+r+7);focus.lineTo(x,y+r-2);
                focus.lineTo(x+6,y+r+7);focus.close();focus.fill();
                focus.moveTo(x-3,y-r);focus.lineTo(x,y-r+3);focus.lineTo(x+3,y-r);
                focus.lineTo(x,y-r-3);focus.close();focus.fill();
            }
            const obj=sprite(objects,role,frames[role],x,y,size*4/3,size*4/3,strength);
            if(role==='monster'||role==='chest'||role==='unknown') {
                obj.color=rgb(isLand?'e3e9f2':'e1e7ef',strength);
            }
        }
        for(const n of model.nodes) {
            const {x,y,role}=n, landmark=role==='boss'||role==='rift';
            if(!n.revealed&&!landmark){
                const sp=original[1].getChildByName('fog-'+n.id).getComponent(Sprite);
                const m=sprite(objects,'Uncharted',sp.spriteFrame,x,y,42);
                m.color=sp.color;continue;
            }
            if(!n.current||landmark){
                if(role==='start'){
                    const sp=original[1].getChildByName('node-'+n.id).getComponent(Sprite);
                    sprite(objects,'Origin',sp.spriteFrame,x,y,40,40,sp.color.a);
                } else draw(role,x,y,n.reachable,n.cleared&&!landmark);
            }
            if(n.current) draw('hero',x-(landmark?sizes[role]*.55:0),y-(landmark?sizes[role]*.35:0),false,false,landmark);
        }
        for(const gate of model.gates){
            const {x,y,targetDanger,badgeDx,badgeDy}=gate;
            draw('gate',x,y,gate.adjacent);
            if(targetDanger==='core')continue;
            const high=targetDanger==='high';
            const n=element(group,'Risk',x+badgeDx,y+badgeDy,46,23);
            const g=n.addComponent(Graphics);
            g.fillColor=rgb('101d28',196);g.roundRect(-21,-11,42,22,5);g.fill();
            const text=element(n,'Text',0,0,176,92).addComponent(Label);
            text.node.setScale(.25,.25,1);
            text.fontFamily='"Source Han Serif SC","SimSun",serif';text.isBold=true;
            text.fontSize=64;text.lineHeight=84;text.color=rgb(high?'ffb09d':'a3e0d1');
            text.string=high?'高危':'低危';
        }
        return group;
    }
    for(const key of Object.keys(sets)) layers[key]=preview(key);
    const fine=element(surface,'FineRoutes');
    fine.setSiblingIndex(routes.getSiblingIndex()+1);
    const paths=fine.addComponent(Graphics);
    paths.lineCap=paths.constructor.LineCap.BUTT;
    function strand(x1,y1,x2,y2,start,end,kind,next){
        const dx=x2-x1,dy=y2-y1,distance=Math.hypot(dx,dy);
        const hidden=kind==='fog',done=kind==='explored';
        const stroke=next?3.6:hidden?1.65:2.05;
        const gap=next?7:9;
        const padding=Math.max(0,Math.min(1,(distance-11)/(start+end)));
        const span=distance-(start+end)*padding;
        const count=Math.max(1,Math.round((span+gap)/((next?15:11)+gap)));
        const dash=(span-(count-1)*gap)/count;
        const color=next?rgb('ffcf71'):hidden?rgb('a2b8d3',172):done?rgb('90c2c3',202):rgb('e9d3a2',225);
        for(const [tint,width] of [[rgb('101c27',Math.round(color.a*.65)),stroke+1.9],[color,stroke]]){
            paths.lineWidth=width;paths.strokeColor=tint;
            for(let i=0;i<count;i++){
                const a=(start*padding+i*(dash+gap))/distance;
                const b=a+dash/distance;
                paths.moveTo(x1+dx*a,y1+dy*a);
                paths.lineTo(x1+dx*b,y1+dy*b);
            }
            paths.stroke();
        }
    }
    // Only C+ uses this second stroke. Margins follow the visible silhouette, including
    // rifts inside fog. The hidden role of an unrevealed room never affects its endpoint.
    const edgeMargin=(x,y)=>{
        const n=model.nodes.find(p=>p.x===x&&p.y===y);
        if(!n)throw Error('Unknown route endpoint');
        if(n.current||n.reachable)return 32;
        if(n.role==='boss')return 44;
        if(n.role==='rift')return 34;
        if(!n.revealed)return 10;
        return n.role==='elite'?29:26;
    };
    for(const e of model.edges){
        const {x1,y1,x2,y2,state,next}=e;
        const a=edgeMargin(x1,y1),b=edgeMargin(x2,y2);
        if(state==='gate'){
            const x=(x1+x2)/2,y=(y1+y2)/2;
            strand(x1,y1,x,y,a,next?31:21,state,next);
            strand(x,y,x2,y2,next?31:21,b,'fog',false);
        }else strand(x1,y1,x2,y2,a,b,state,next);
    }
    window.selectReview=(key,view)=>{
        fine.active=key==='fine';routes.active=!fine.active;
        if(fine.active)key='landmarks';
        original.forEach(n=>n.active=key==='original');
        for(const [id,layer] of Object.entries(layers))layer.active=key===id;
        if(view==='wide'||view==='clear')panel.showOverview(true);
        else if(view==='summit'){
            panel.zoom=panel.targetZoom=1.8;
            panel.panX=panel.panY=panel.targetPanX=panel.targetPanY=0;
            panel.applyCanvasTransform();
        } else if(view==='near')panel.focusOnCurrentNode(true,1.8,.29);
        else panel.focusOnCurrentNode(true);
        director.tick(0);director.tick(0);
        if(routes.activeInHierarchy===fine.activeInHierarchy||!fog.activeInHierarchy)throw Error('Missing map layers');
        return JSON.stringify([__survivalGame.exportState(),model.nodes,model.gates,model.edges,
            panel.mapCanvas.position,panel.zoom,panel.scaledHits.map(h=>[h.box.width,h.box.height]),
            surface.getChildByName('StarlitTerrace').uuid,fog.uuid,routes.uuid]);
    };
    return {nodes:model.nodes.length,visible:model.nodes.filter(n=>n.revealed).length,
        edges:model.edges.length,locks:model.gates.length, seed:17, preservedCameraRoutesFogAndSave:true};
}
