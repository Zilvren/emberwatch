// Isolated Cocos review. Keep the original presentation, input nodes and game model.
(async function () {
    const review=window.terraceStudy={ready:false};
    const [design,theme]=await Promise.all(['design','terrace'].map(n=>fetch('/study/'+n+'.json').then(r=>r.json())));
    const stone=new Image();
    stone.src='/stone.png';
    await stone.decode();
    const wait=()=>new Promise(r=>requestAnimationFrame(r));
    const host=()=>window.cc?.director?.getScene()?.getComponentsInChildren('ParchmentOnionMap')
        .find(m=>m.node.activeInHierarchy&&m.model?.zones&&m.terrain?.getChildByName('Landmarks'));
    while(!host())await wait();
    const {Node,Color,Sprite,Label,Graphics,director,Director}=cc;
    const UITransform=host().stageRoot.getComponent('cc.UITransform').constructor;
    const art=terraceSurfaces(cc,stone);
    const child=(n,k)=>n.getChildByName(k),tr=n=>n.getComponent(UITransform);
    const color=(hex,a=255)=>{const c=new Color().fromHEX(hex);c.a=a;return c};
    const label=n=>n.getComponent(Label),image=n=>n.getComponent(Sprite);
    const q=new URLSearchParams(location.search),looks=Object.keys(design.versions);
    const valid=k=>looks.includes(k)?k:'B';
    let id=valid(q.get('look')),mounted,undo=[];
    const owns=n=>{undo.push(()=>{if(n.isValid){n.active=false;n.removeFromParent();n.destroy()}});return n};
    const edit=(n,p,v)=>{const previous=n[p] instanceof Color?n[p].clone():n[p];undo.push(()=>{if(n.isValid)n[p]=previous});n[p]=v};
    const move=(n,x,y=0)=>{const v=n.position.clone();undo.push(()=>n.isValid&&n.setPosition(v));n.setPosition(x,y)};
    const size=(n,w,h)=>{const t=tr(n),old=t.contentSize.clone();undo.push(()=>t.isValid&&t.setContentSize(old));t.setContentSize(w,h)};
    const scale=(n,s)=>{const v=n.scale.clone();undo.push(()=>n.isValid&&n.setScale(v));n.setScale(s,s,1)};
    function node(p,k,w=1,h=w,x=0,y=0){
        const n=owns(new Node('Review-'+k));n.layer=p.layer;n.parent=p;
        n.addComponent(UITransform).setContentSize(w,h);n.setPosition(x,y);return n;
    }
    function sprite(p,k,frame,w,h=w,x=0,y=0,behind=false){
        const n=node(p,k,w,h,x,y);
        const sp=n.addComponent(Sprite);sp.sizeMode=Sprite.SizeMode.CUSTOM;sp.trim=false;sp.spriteFrame=frame;
        if(behind)n.setSiblingIndex(0);
        return n;
    }
    const plate=(p,k,w,h,x=0,y=0)=>sprite(p,k,art.plate(k,w,h),w,h,x,y,true);
    function digits(n,sz,w,x=0){
        const l=label(n);
        move(n,x,0);
        size(n,w*3,126);scale(n,1/3);
        edit(l,'fontSize',sz*3);edit(l,'lineHeight',Math.ceil(sz*3.6));
        edit(l,'enableOutline',true);edit(l,'outlineColor',color('#0c101b',228));edit(l,'outlineWidth',3.1);
    }
    function header(bar,mode,mobile){
        const factor=mobile?design.base.scaleMobile:.93;
        const half=tr(bar).width/2/factor;
        const h=design.base.topHeight;
        const top=bar.position.y+26*bar.scale.y;
        move(bar,bar.position.x,top-h*bar.scale.y*factor*.5);
        scale(bar,bar.scale.x*factor);
        edit(bar.getComponent(Graphics),'enabled',false);
        if(mode==='rail')plate(bar,'rail',half*2+4,h+16,0,-8);
        if(mode==='wings'){
            plate(bar,'left',267,h+10,-half+132,-5);
            plate(bar,'right',308,h+10,half-153,-5);
            plate(bar,'crest',116,h+12,0,-6);
        }
        if(mode==='fade')plate(bar,'air',half*2+4,h*2.26,0,-h*.63);
        const data=[
           ['Health',-half+80,122,33,21,84],
           ['Supplies',-half+193,88,35,21,45],
           ['Area',0,72,34,23,33],
           ['Deck',half-232,82,design.base.accessorySize,21,41],
           ['Pack',half-128,120,design.base.accessorySize,20,78],
           ['Settings',half-37,58,39,0,0]
        ];
        for(const [key,x,w,iconSize,sz,box] of data){
            const n=child(bar,key),glyph=child(n,key+'Glyph');
            move(n,x);size(n,w,50);
            if(['Health','Supplies','Area'].includes(key))edit(image(glyph),'spriteFrame',art.icon(key));
            size(glyph,iconSize,iconSize);move(glyph,key==='Settings'?0:-w/2+18);
            if(sz)digits(child(n,key+'Value'),sz,box,19);
        }
    }
    function tools(m,layout,mobile){
        const z=m.zoomBarRoot, left=child(z,'Camera'), right=child(z,'LegendToggle');
        const s=mobile?1.36:.94,half=m.model.designWidth/(2*s);
        const baseline=39;
        move(z,0,-m.model.designHeight/2+baseline*s);scale(z,s);
        for(const item of [left,right])edit(item.getComponent(Graphics),'enabled',false);
        const center=layout==='center', corners=layout==='corners';
        // On a short display the small bottom strip between the forks disappears.
        const dock=mobile||m.model.designWidth>1600?-half+198:0;
        move(left,center?dock-31:-half+153);
        move(right,center?dock+148:half-46);
        size(left,280,58);size(right,58,58);
        if(layout==='edge'){
            plate(z,'foot',half*2+2,108,0,54-baseline);
            move(left,-half+160);move(right,half-45);
        }else if(corners){
            plate(left,'tile',284,59);plate(right,'tile',64,59);
        }else{
            plate(z,'tile',366,62,dock,0);
        }
        const camera=child(left,'ZoomReadout');
        digits(camera,19,65,-59);
        const hero=image(child(child(m.terrain,'Landmarks'),'hero-token'))?.spriteFrame;
        const buttons=[
            ['ZoomOutBtn','minus',-115,26,48],['ZoomInBtn','plus',-4,26,48],
            ['ZoomOverviewBtn','overview',55,39,51],['ZoomLocateBtn','locate',111,48,53],
            ['ZoomLegendBtn','legend',0,40,58]
        ];
        for(const [name,key,x,dim,span] of buttons){
            const btn=child(key==='legend'?right:left,name);
            move(btn,x);size(btn,span,56);
            if(key==='legend'&&m.legendOpen)continue;
            for(const v of btn.children.slice())edit(v,'active',false);
            const frame=key==='locate'?hero:art.icon(key);
            sprite(btn,key,frame,dim);
        }
        if(layout!=='edge'){
            const g=node(left,'split').addComponent(Graphics);
            for(const x of center?[25,151]:[25]){
                g.fillColor=color('#cab99a',115);g.rect(x,-10,1,20);g.fill();
            }
        }
    }
    function lines(g,m,mobile){
        const styles={...theme.routes,...design.trail};
        g.lineCap=Graphics.LineCap.BUTT;
        function segment(e){
            const st=styles[e.next?'next':e.state==='gate'?'revealed':e.state];
            const dx=e.x2-e.x1,dy=e.y2-e.y1,len=Math.hypot(dx,dy);
            if(len<1)return;
            const gap=r=>e.next?Math.max(r,36):r<15?r:1.08*r;
            const start=gap(e.fromMargin),end=gap(e.toMargin);
            const portion=Math.max(0,Math.min(1,(len-st.dash)/(start+end)));
            const span=len-(start+end)*portion;
            const count=Math.max(1,Math.round((span+st.gap)/(st.dash+st.gap)));
            const dash=(span-(count-1)*st.gap)/count;
            function stroke(tint,alpha,width){
                g.lineWidth=width;g.strokeColor=color(tint,alpha);
                for(let i=0;i<count;i++){
                    const a=(start*portion+i*(dash+st.gap))/len, b=a+dash/len;
                    g.moveTo(e.x1+a*dx,e.y1+a*dy);
                    g.lineTo(e.x1+b*dx,e.y1+b*dy);
                }
                g.stroke();
            }
            const w=st.width*(mobile?1.5:1);
            stroke(styles.shadow,Math.round(st.alpha*.68),w+2.1);
            stroke(st.tint,st.alpha,w);
        }
        for(const e of m.model.edges){
            if(e.state!=='gate'){segment(e);continue}
            const x=(e.x1+e.x2)/2,y=(e.y1+e.y2)/2;
            segment({...e,x2:x,y2:y,toMargin:23});
            segment({...e,x1:x,y1:y,fromMargin:24,state:'fog',next:false});
        }
    }
    function marker(g,x,y,r){
        const stroke=(c,w,a=255)=>{
            g.lineWidth=w;g.strokeColor=color(c,a);g.circle(x,y,r);g.stroke()
        };
        stroke('#121621',5.2,229);stroke('#b68044',3.4);stroke('#ffe3a3',2.1);
        const pointer=(c,rw,h,up)=>{
            g.fillColor=color(c);
            g.moveTo(x-rw,y+r+up);g.lineTo(x+rw,y+r+up);
            g.lineTo(x,y+r+up-h);g.close();g.fill()
        };
        pointer('#201b20',10,12,8);pointer('#f4bb62',8,10,7);pointer('#fff0c4',7,4.4,7);
    }
    function land(m,mobile){
        const t=m.terrain,style=design.terrain;
        const fog=child(child(t,'ExplorationFog'),'SectorMist');
        if(fog)edit(image(fog),'color',color('#ffffff',style.mist));
        const routes=child(t,'Routes'),front=child(t,'Available');
        edit(routes,'active',false);edit(front,'active',false);
        const paths=node(t,'Trails');paths.setSiblingIndex(routes.getSiblingIndex());
        lines(paths.addComponent(Graphics),m,mobile);
        const ring=node(t,'Next');ring.setSiblingIndex(front.getSiblingIndex());
        const brush=ring.addComponent(Graphics);
        const marks=child(t,'Landmarks');
        const targets=m.model.nodes.filter(o=>o.reachable).concat(m.model.gates.filter(g=>g.adjacent));
        const nearby=new Set(targets.map(x=>'node-'+x.id));
        const adapt=mobile?1.19:1;
        for(const n of marks.children){
            if(n.name.startsWith('fog-')){
                edit(image(n),'spriteFrame',art.icon('mistPin'));
                edit(image(n),'color',color('#ffffff',style.fogOpacity));
                const diameter=15*style.fogMark*(mobile?1.32:1);
                size(n,diameter,diameter);
            }else if(n.name==='hero-token')scale(n,style.heroSize*adapt);
            else if(nearby.has(n.name))scale(n,style.activeSize*adapt);
            else if(n.name.startsWith('node-'))scale(n,(n.name==='node-core-boss'?1:style.otherSize)*adapt);
        }
        for(const point of targets){
            const r=theme.landmarks.radius[point.role||'gate']||theme.landmarks.radius.normal;
            marker(brush,point.x,point.y,r+(mobile?4:1));
        }
    }
    function legend(m){
        const root=child(m.legendRoot,'Key');if(!root||!m.legendOpen)return;
        const bg=root.getComponent(Graphics);
        edit(bg,'enabled',false);
        plate(root,'key',544,514);
        const g=node(root,'keys').addComponent(Graphics);
        marker(g,43,161,15);
        const pin=child(root,'Key-hidden');
        if(pin){edit(image(pin),'spriteFrame',art.icon('mistPin'));size(pin,19,19)}
        const hint=child(root,'Hint');
        digits(hint,16,498);move(hint,0,-218);
        const title=child(root,'Title');
        digits(title,24,397);move(title,0,215);
        for(const n of root.children){
            if(n.name.startsWith('Name-')||n.name==='Fog'){
                const pos=n.position.clone();digits(n,19,182);move(n,pos.x,pos.y);
            }
        }
    }
    function reset(){
        while(undo.length)undo.pop()();
        mounted=null;
    }
    function update(){
        const m=host();if(!m){if(mounted)reset();return}
        const presenter=director.getScene().getComponentInChildren('GameDirector')?.mapBar;
        const bar=presenter?.bar;
        if(!bar?.activeInHierarchy)return;
        const camera=child(m.zoomBarRoot,'Camera'),routes=child(m.terrain,'Routes');
        if(!camera||!routes)return;
        const mobile=innerHeight<560;
        if(mounted&&mounted.camera===camera&&mounted.bar===bar&&mounted.routes===routes&&mounted.mobile===mobile)return;
        reset();
        // fit() may already have run on a new window before the old review is unwound.
        const {designWidth,designHeight,fitScale}=m.model;
        presenter.fit(designWidth*fitScale,designHeight*fitScale);
        mounted={bar,camera,routes,mobile};
        if(id!=='original'){
            const v=design.versions[id];
            header(bar,v.top,mobile);tools(m,v.tools,mobile);land(m,mobile);legend(m);
        }
        review.ready=true;
    }
    function choose(key){
        if(id!==valid(key)){reset();id=valid(key)}
        update();
        return id;
    }
    review.set=choose;
    review.host=host;
    review.mode=()=>id;
    review.focus=where=>{
        const map=host();
        if(where==='overview')map.showOverview(true);
        else map.focusOnCurrentNode(true,where==='close'?1.5:1);
    };
    window.addEventListener('keydown',e=>{
        if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&/^[0-3]$/.test(e.key))choose(looks[+e.key]);
    });
    director.on(Director.EVENT_BEFORE_DRAW,update);
    update();
})().catch(e=>{console.error(e);window.terraceStudy.error=e.stack||e.message});
