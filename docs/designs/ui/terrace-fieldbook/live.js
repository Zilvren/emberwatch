// Independent Cocos map study. Keep the original hit nodes, fog, routes, save and clock.
// Construct atlas frames at load. No per-frame painting or camera alteration during play.
(async()=>{
    const api=window.fieldbook={ready:false};
    const [study,meta]=await Promise.all(['study','regions'].map(k=>fetch('/book/'+k+'.json').then(r=>r.json())));
    const find=()=>window.cc?.director?.getScene()?.getComponentsInChildren('ParchmentOnionMap')
        .find(m=>m.node.activeInHierarchy&&m.model?.zones&&m.terrain?.getChildByName('Landmarks'));
    while(!find())await new Promise(r=>requestAnimationFrame(r));
    const {Sprite,Node,Color,SpriteFrame,Texture2D,ImageAsset,director,Director}=cc;
    const {roles,order,lod}=study,params=new URLSearchParams(location.search);
    let chosen=study.refined.includes(params.get('tone'))?params.get('tone'):'cognac';
    let look=order.includes(params.get('look'))?params.get('look'):'cognac';
    const sample=find().terrain.getChildByName('Landmarks').children[0];
    const ui=n=>n.getComponent('cc.UITransform'), Transform=ui(sample).constructor;
    const sf=sample.getComponent(Sprite).spriteFrame,Rect=sf.rect.constructor,Size=sf.originalSize.constructor,Vec2=sf.offset.constructor;
    if(study.refined.includes(look))chosen=look;
    const versions={};
    const ratio=240/184;
    function atlas(key,paint,n=240){
        const cell=n,extent=cell/ratio;
        const texCanvas=document.createElement('canvas');texCanvas.width=4*cell;texCanvas.height=3*cell;
        const ctx=texCanvas.getContext('2d');ctx.imageSmoothingQuality='high';
        roles.forEach((role,i)=>{
            const x=(i%4)*cell,y=Math.floor(i/4)*cell;
            ctx.save();ctx.beginPath();ctx.rect(x+2,y+2,cell-4,cell-4);ctx.clip();
            ctx.translate(x+cell/2,y+cell/2);ctx.scale(extent/100,extent/100);ctx.translate(-50,-50);
            paint(ctx,role);
            ctx.restore();
        });
        const tex=new Texture2D();
        tex.image=new ImageAsset(texCanvas);
        const frames=versions[key]={};
        roles.forEach((role,i)=>{
            const f=new SpriteFrame();
            f.reset({texture:tex,rect:new Rect(i%4*cell,Math.floor(i/4)*cell,cell,cell),
                originalSize:new Size(cell,cell),offset:new Vec2(0,0),isRotate:false});
            f.name='fieldbook-'+key+'-'+role;f.packable=false;f.addRef();frames[role]=f;
        });
    }
    // Ink stays attached to the object. Its short local shadow is separate from
    // the painted territory and the game's existing ground-contact and light sprites.
    function shadow(ctx){
        ctx.shadowBlur=9;ctx.shadowOffsetY=5;ctx.shadowColor='rgba(5,13,22,.95)';
    }
    await Promise.all(order.filter(n=>n!=='original'&&n!=='adaptive').map(async key=>{
        const source=new Image();source.src='/book/'+key+'.png';await source.decode();
        const cuts=meta.sheets[key].rects;
        const paint=(ctx,role)=>{
            const rect=cuts[role],s=100/Math.max(rect[2],rect[3]),w=s*rect[2],h=s*rect[3];
            shadow(ctx);
            if(key==='shadows'){
                ctx.shadowColor='rgba(246,227,183,.62)';
                ctx.shadowBlur=6;ctx.shadowOffsetY=-1;
            }
            ctx.drawImage(source,...rect,(100-w)/2,(100-h)/2,w,h);
        };
        atlas(key,paint,study.refined.includes(key)?384:240);
        if(study.refined.includes(key)){
            atlas(key+'-mid',paint,80);
            atlas(key+'-wide',(ctx,role)=>{shadow(ctx);window.drawFieldSign(ctx,role,study.chestTones[key])},136);
        }
    }));
    // Exact common artwork across every colour choice. Only swap container states.
    for(const key of study.refined)for(const suffix of ['','-mid','-wide'])for(const role of roles){
        if(!study.caseKeys.includes(role))versions[key+suffix][role]=versions[study.fixedSource+suffix][role];
    }
    const saved=new WeakMap();
    let current,items=[],pointer=null,hovered=null,controlled;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    function bind(node,legend,canGo){
        const sp=node.getComponent(Sprite),frame=sp?.spriteFrame;
        if(!frame)return;
        if(!saved.has(node)){
            const role=frame.name.replace(/^(terrace|relic)-/,'');
            if(!roles.includes(role))return;
            const t=ui(node);
            const scale=role==='relicChest'||role==='start'?1:meta.coverage;
            const side=t.width*scale;
            const fx=new Node('FieldbookDetail');fx.layer=node.layer;fx.parent=node;
            fx.addComponent(Transform).setContentSize(side*ratio,side*ratio);
            const extra=fx.addComponent(Sprite);extra.sizeMode=Sprite.SizeMode.CUSTOM;extra.trim=false;fx.active=false;
            saved.set(node,{node,role,sp,t,extra,legend,side,orig:{frame,color:sp.color.clone(),width:t.width,height:t.height,scale:node.scale.clone()},weight:0});
        }
        const item=saved.get(node);item.canGo=!!canGo;items.push(item);
    }
    const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
    function scan(m){
        const layer=m.terrain.getChildByName('Landmarks'), key=m.legendOpen?m.legendRoot.getChildByName('Key'):null;
        if(layer===current?.layer&&key===current.key)return;
        current={layer,key};items=[];hovered=null;
        const reach=new Set(m.model.nodes.filter(n=>n.reachable).map(n=>'node-'+n.id));
        for(const g of m.model.gates)if(g.adjacent)reach.add('gate-'+g.edgeId);
        for(const child of layer.children)bind(child,false,reach.has(child.name));
        if(key)for(const child of key.children)if(child.name.startsWith('Key-'))bind(child,true,false);
        controlled=undefined;
    }
    function point(item){
        const p=item.node.worldPosition,cen=director.getScene().getComponentInChildren('GameDirector').node.worldPosition;
        const rect=cc.game.canvas.getBoundingClientRect(),k=Math.min(rect.width/1440,rect.height/900);
        return {x:rect.left+rect.width/2+(p.x-cen.x)*k,y:rect.top+rect.height/2-(p.y-cen.y)*k,
            hit:Math.max(10,item.side*k*item.node.parent.worldScale.x*.59)};
    }
    function focused(m){
        if(!pointer||m.legendOpen||m.model.previewPopup||look!=='adaptive')return null;
        let active=null,best=Infinity;
        for(const item of items){
            if(!item.canGo||item.legend)continue;
            const p=point(item),d=Math.hypot(pointer.x-p.x,pointer.y-p.y);
            if(d<p.hit&&d<best){active=item;best=d}
        }
        return active;
    }
    function assign(sp,frame,a){
        if(sp.spriteFrame!==frame)sp.spriteFrame=frame;
        if(sp.color.a!==a||sp.color.r!==255)sp.color=new Color(255,255,255,a);
    }
    // Only already-revealed symbols participate. Wide and near cameras share
    // the actual model's positions, tiers, cleared alpha and interactive bounds.
    function update(){
        const m=find();
        if(!m){current=null;items=[];return}
        scan(m);
        const z=m.zoom;
        if(current.key&&controlled?.look!==look){
            const updated=study.refined.includes(look)||look==='adaptive';
            for(const [role,title] of [['chest','物资箱'],['gate','区域门锁']]){
                const field=current.key.getChildByName('Name-'+role)?.getComponent(cc.Label);
                if(!field)continue;
                current.defaults??={};current.defaults[role]??=field.string;
                field.string=updated?title:current.defaults[role];
            }
        }
        const selected=focused(m);
        const dt=Math.min(.06,director.getDeltaTime()||.016);
        const changed=!controlled||controlled.zoom!==z||controlled.look!==look;
        for(const t of items){
            const {sp,extra,orig,node,role}=t;
            const target=selected===t?1:0;
            if(!changed&&t.weight===target)continue;
            const f=reduced.matches?1:1-Math.exp(-dt*18);
            t.weight+=f*(target-t.weight);
            if(Math.abs(t.weight-target)<.008)t.weight=target;
            const factor=1+t.weight*lod.hoverGain;
            node.setScale(orig.scale.x*factor,orig.scale.y*factor,1);
            if(look==='original'){
                sp.spriteFrame=orig.frame;sp.color=orig.color;
                extra.node.active=false;t.t.setContentSize(orig.width,orig.height);continue;
            }
            const side=t.side*ratio;
            if(t.t.width!==side||t.t.height!==side)t.t.setContentSize(side,side);
            if(look!=='adaptive'){
                extra.node.active=false;
                assign(sp,versions[look][role],orig.color.a);continue;
            }
            const magnification=t.legend?lod.standard:z;
            const low=magnification<lod.standard;
            const a=chosen+(low?'-wide':'-mid'),b=chosen+(low?'-mid':'');
            const blend=low?smooth((magnification-lod.wide)/(lod.standard-lod.wide)):
                smooth((magnification-lod.nearStart)/(lod.near-lod.nearStart));
            const mix=magnification>=lod.standard?Math.max(blend,t.weight):blend;
            if(mix>.995){
                assign(sp,versions[b][role],orig.color.a);extra.node.active=false;
            }else{
                assign(sp,versions[a][role],Math.round(orig.color.a*(1-mix*mix)));
                extra.node.active=mix>.005;
                if(extra.node.active)assign(extra,versions[b][role],Math.round(orig.color.a*mix));
            }
        }
        hovered=selected;controlled={zoom:z,look};
    }
    api.set=k=>{if(!order.includes(k))throw Error('Invalid study mode');look=k;if(study.refined.includes(k))chosen=k;controlled=undefined;update()};
    api.map=find;api.mode=()=>look;api.tone=()=>chosen;api.items=()=>items;api.hover=()=>hovered?.node.name;
    api.point=point;
    api.camera=name=>{
        const m=find();
        if(m.legendOpen&&name!=='key')m.toggleLegend();
        if(name==='clear'||name==='phone'||name==='narrow'){
            m.setLinearZoom(name==='narrow'?1.24:1.6,true);
            const p=m.clampPan(name==='narrow'?126:257,-76,m.zoom);
            m.targetPanX=m.panX=p.x;m.targetPanY=m.panY=p.y;m.applyCanvasTransform();
        }else if(name==='all'||name==='overview')m.showOverview(true);
        else m.focusOnCurrentNode(true,name==='close'?1.5:1);
        if(name==='key'&&!m.legendOpen)m.toggleLegend();
        update();
    };
    cc.game.canvas.addEventListener('pointermove',e=>{if(!e.buttons)pointer={x:e.clientX,y:e.clientY}});
    for(const action of ['pointerdown','pointerleave','pointercancel'])cc.game.canvas.addEventListener(action,()=>pointer=null);
    window.addEventListener('keydown',e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
        const i=study.keys.indexOf(e.key);
        if(i>=0)api.set(order[i]);
    });
    director.on(Director.EVENT_BEFORE_DRAW,update);
    api.camera(location.pathname.endsWith('summit.html')?'clear':'route');
    api.ready=true;
})().catch(error=>{window.fieldbook.error=String(error.stack||error);console.error(error)});
