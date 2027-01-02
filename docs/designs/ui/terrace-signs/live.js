// Presentation only. Use existing Cocos sprites; never alter map state, labels, fog, routes or hit nodes.
(async()=>{
    const api=window.terraceSigns={ready:false};
    const data=await fetch('/signs/regions.json').then(r=>r.json());
    const find=()=>window.cc?.director?.getScene()?.getComponentsInChildren('ParchmentOnionMap')
        .find(h=>h.node.activeInHierarchy && h.model?.zones && h.terrain?.getChildByName('Landmarks'));
    while(!find())await new Promise(r=>requestAnimationFrame(r));
    const {Sprite,Color,SpriteFrame,Texture2D,ImageAsset,director,Director}=cc;
    const options=data.variants??(data.round==='forms'?['original','E','F','G']:data.ink ? ['original','D1','D2','D3'] : ['original','A','B','C']);
    const query=new URLSearchParams(location.search);
    const combo={...data.mix};
    if(data.mix&&/^[EFG]{12}$/.test(query.get('mix')||'')){
        data.roles.forEach((name,i)=>combo[name]=query.get('mix')[i]);
        combo.openedChest=combo.relicChest;
    }
    let mode=query.get('look');
    if(!options.includes(mode)&&!(data.mix&&mode==='mix'))mode=options[2];
    const sets={}, saved=new WeakMap();
    const sample=find().terrain.getChildByName('Landmarks').children[0].getComponent(Sprite).spriteFrame;
    const Rect=sample.rect.constructor, Size=sample.originalSize.constructor, Vec2=sample.offset.constructor;
    await Promise.all(options.slice(1).map(async key=>{
        const source=new Image();source.src='/signs/'+key+'.png';await source.decode();
        const tex=new Texture2D();tex.image=new ImageAsset(source);
        const frames=sets[key]={};
        for(const [role,[x,y,w,h]] of Object.entries(data.sheets[key].rects)){
            const frame=new SpriteFrame();
            frame.reset({texture:tex,rect:new Rect(x,y,w,h),originalSize:new Size(w,h),offset:new Vec2(0,0),isRotate:false});
            frame.name='terraceStudy-'+key+'-'+role;frame.packable=false;frame.addRef();
            frames[role]={frame,w,h};
        }
    }));
    if(data.mix)options.push('mix');
    function apply(node){
        const sp=node.getComponent(Sprite);
        if(!sp)return;
        const t=node.getComponent('cc.UITransform');
        if(!saved.has(node)){
            const frame=sp.spriteFrame;
            if(!frame)return;
            const key=frame.name.replace(/^(terrace|relic)-/,'');
            if(!Object.hasOwn(sets[options[1]],key))return;
            saved.set(node,{frame,key,w:t.width,h:t.height,color:sp.color.clone()});
        }
        const orig=saved.get(node);
        if(mode==='original'){
            sp.spriteFrame=orig.frame;
            t.setContentSize(orig.w,orig.h);sp.color=orig.color;
            return;
        }
        const next=sets[mode==='mix'?combo[orig.key]:mode][orig.key];
        const extent=orig.w*(orig.key==='relicChest'||orig.key==='start' ? 1 : data.coverage);
        const scale=extent*(data.ink?data.ink.factor:1)/Math.max(next.w,next.h);
        sp.spriteFrame=next.frame;
        t.setContentSize(next.w*scale,next.h*scale);
        // These paintings include their own shadows. Preserve the visited alpha.
        sp.color=new Color(255,255,255,orig.color.a);
    }
    let previous;
    function update(force=false){
        const m=find();
        if(!m){previous=null;return}
        const marks=m.terrain.getChildByName('Landmarks');
        const key=m.legendOpen?m.legendRoot.getChildByName('Key'):null;
        if(!force&&previous?.marks===marks&&previous?.key===key)return;
        for(const n of marks.children)apply(n);
        if(key)for(const n of key.children)if(n.name.startsWith('Key-'))apply(n);
        previous={marks,key};api.ready=true;
    }
    api.set=value=>{
        if(!options.includes(value))throw Error('Unknown selection');
        mode=value;update(true);return mode;
    };
    api.mode=()=>mode;api.map=find;
    api.camera=name=>{
        const m=find();
        if(m.legendOpen && name!=='key')m.toggleLegend();
        if(name==='clear'){
            // A fixed, revealed camera shared by all variants.
            m.setLinearZoom(1.62,true);
            m.panX=m.targetPanX=255;m.panY=m.targetPanY=-88;m.applyCanvasTransform();
        }else if(name==='all')m.showOverview(true);
        else m.focusOnCurrentNode(true,name==='near'?1.52:1);
        if(name==='key'&&!m.legendOpen)m.toggleLegend();
        update(true);
    };
    window.addEventListener('keydown',e=>{
        if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&/^[0-4]$/.test(e.key)&&options[+e.key])api.set(options[+e.key]);
    });
    director.on(Director.EVENT_BEFORE_DRAW,()=>update());
    update(true);
})().catch(error=>{window.terraceSigns.error=error.stack||error.message;console.error(error);});
