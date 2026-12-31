// Local review only. Keep every action, sprite, label, combat effect and hit area on its real node.
(async () => {
    const review=window.railReview={};
    const modeKeys=['0','A','B','C'];
    const {Node,Sprite,SpriteFrame,Texture2D,ImageAsset}=await new Promise(resolve=>{
        function ready(){
            if(window.cc?.director?.getScene?.())return resolve(cc);
            requestAnimationFrame(ready);
        } ready();
    });
    const tr=n=>n.getComponent('cc.UITransform');
    const {d,hud,view,scene}=await new Promise(resolve=>{
        function ready(){
            const d=cc.director.getScene()?.getComponentInChildren('GameDirector');
            const hud=d?.node.getComponentsInChildren('StatusBar').find(n=>n.battleRail && n.node.activeInHierarchy);
            const view=d?.renderer?.battleLayout,scene=d?.scene?.screens?.battle;
            if(!hud||!view?.relicBar?.slots?.length||!scene?.activeInHierarchy||d.ui.busy||!d.hand?.entries()?.length)return requestAnimationFrame(ready);
            resolve({d,hud,view,scene});
        } ready();
    });
    const deckSample=new URLSearchParams(location.search).get('deck');
    if(/^[0-3]$/.test(deckSample)){
        const {runDeckStudy}=await import('./navigation/deck-session.js');
        await runDeckStudy(hud,d,+deckSample);
        review.ready=true;
        return;
    }
    const material=await prepareRailSurface();
    // The live build now carries the B2 sprite. Hide it while rendering a
    // historical study, or the two stone layers would stack.
    const liveStone=scene.getChildByName('BattleStoneRail')?.getComponent(Sprite);
    const vitals=scene.getChildByName('PlayerVitals'),relics=view.relicBar;
    const meter=view.playerMeter;
    // Keep the balance, its number, touch target, and chip arrival sprites in the same space.
    const statusLine=new Node('StudyStatusLine');
    statusLine.layer=vitals.layer;
    statusLine.parent=vitals;
    statusLine.addComponent(tr(scene).constructor);
    meter.statuses.root=statusLine;
    for(const slot of meter.badges) slot.root.parent=statusLine;
    const newSlot=meter.createSlot.bind(meter);
    meter.createSlot=index=>{
        const slot=newSlot(index);
        slot.root.parent=statusLine;
        return slot;
    };
    // The renderer resolves CriticalWarning by its prefab path on every command.
    const warning=meter.warning.node;
    let warningY=warning.position.y;
    const paint=meter.paint.bind(meter);
    meter.paint=(...args)=>{
        paint(...args);
        warningY=warning.position.y;
        warning.setPosition(0,warningY+statusLine.position.y);
    };
    const buttons=[hud.bag,...hud.utilities].map(node=>{
        const button=node.getComponent('ButtonPresentation');
        const action=node.getComponent('ButtonAction');
        return {node,button,icon:button.paintedIcon,action,scale:node.scale.clone()};
    });
    const counter=buttons[0].button.surface.getChildByName('ControlQuantity');
    const rail=new Node('TemporaryBattleRail');
    rail.layer=scene.layer;
    rail.parent=scene;
    rail.setSiblingIndex(vitals.getSiblingIndex());
    const ut=rail.addComponent(tr(scene).constructor);
    const art=rail.addComponent(Sprite);
    art.sizeMode=Sprite.SizeMode.CUSTOM;
    // The stone, its natural edge and its shadow are one isolated layer. All readings
    // and targets sit on different nodes and keep their native tint and opacity.
    const query=new URLSearchParams(location.search);
    const iconStudy=query.has('icons');
    const transparencyStudy=!iconStudy && query.has('transparency');
    const samples=[0,20,40,60];
    review.transparency=0;
    function tint(){
        const percent=review.mode==='B'?review.transparency:0;
        art.color=new cc.Color(255,255,255,Math.round(255*(1-percent/100)));
        if (transparencyStudy) document.title='青石横栏 · '+percent+'% 透明';
    }
    review.transmit=percent=>{
        if (!Number.isFinite(percent)) return;
        review.transparency=Math.min(100,Math.max(0,Math.round(percent)));
        tint();
    };
    const surfaces=new Map();
    const id=key=>key==='0'?'当前版':key;
    function getFrame(mode,width,h,end,split){
        const key=[mode,width,h,end,split].join('/');
        if(!surfaces.has(key)){
            const layer=material(mode,width,h,end,split);
            const texture=new Texture2D();texture.image=new ImageAsset(layer);
            const frame=new SpriteFrame();frame.texture=texture;frame.packable=false;
            surfaces.set(key,frame);
        }
        return surfaces.get(key);
    }
    const place=view.placeInWindow.bind(view);
    // In the stone version only, leave room for the health readout under the first relic.
    const tooltip=d.cardTooltip;
    const align=tooltip.positionLayer.bind(tooltip);
    tooltip.positionLayer=()=>{
        align();
        if(review.mode!=='B'||!tooltip.layer?.active||tooltip.anchor?.parent!==relics.container)return;
        const left=tr(tooltip.root).convertToNodeSpaceAR(vitals.worldPosition).x;
        const padding=118*vitals.worldScale.x/tooltip.root.worldScale.x;
        const limit=left+padding+tooltip.sheetWidth/2;
        const p=tooltip.layer.position;
        if(p.x<limit && limit+tooltip.sheetWidth/2<tooltip.windowWidth/2-14)
            tooltip.layer.setPosition(Math.ceil(limit),p.y,0);
    };
    function render(){
        if(!hud.battleRail||!hud.node.activeInHierarchy||!scene.activeInHierarchy){
            rail.active=false;return;
        }
        const mode=review.mode, original=mode==='0',ledge=mode==='B';
        const grid=hud.geometry;
        const {width,height}=view.frame;
        const short=Math.min(window.innerHeight,window.innerWidth);
        const k=Math.max(1,Math.min(1.46,575/short,width/1120));
        const w=width/k;
        const h=106;
        const top=height/2;
        const left=-width/2;
        const xHP=144,baseY=ledge?125:45;
        const trim=mode==='C'?35:ledge?39:37.5;
        const offsets=[279,196,112,48];
        const p=ledge?26:270;
        const n=relics.slots.filter(s=>s.root.active).length;
        const gap=Math.min(55,Math.max(43,(w-424-p)/Math.max(1,n)));
        const limit=Math.max(1,Math.floor((w-402-p)/gap));
        const end=p+Math.min(n,limit)*gap;
        const center=w-(offsets[1]+offsets[2])/2;
        rail.active=!original;
        if(liveStone)liveStone.enabled=original;
        hud.battleRail.surface.node.active=original;
        statusLine.setPosition(0,original||ledge?0:-25);
        warning.setPosition(0,warningY+statusLine.position.y);
        const slots=[grid.sections[4], ...grid.utilities];
        if(!original){
            art.spriteFrame=getFrame(mode,w,h,end,center);
            tint();
            ut.setContentSize(width+2,h*k);
            rail.setPosition(0,top-h*k/2+1);
            vitals.setPosition(left+xHP*k,top-baseY*k);
            vitals.setScale(k,k,1);
            relics.layout={left:left+p*k,y:top-trim*k,slotSize:44*k,gap:(gap-44)*k,scale:k};
            const a=relics.layout;
            relics.container.setPosition(a.left,a.y);
            relics.positionSlots();
            if(n>limit)relics.slots.forEach(({root},i)=>{
                root.setPosition((22+(i%limit)*gap)*k,-Math.floor(i/limit)*50*k);
            });
        }
        buttons.forEach(({node,button,icon,scale},i)=>{
            const slot=slots[i];
            const z=original?1:k;
            if(original){
                node.setPosition(i?slot.x:0,i?slot.y:0);
                node.setScale(scale);
            }else{
                const x=width/2-offsets[i]*k,y=grid.height/2-trim*k;
                node.setScale(z,z,1);
                node.setPosition(i?x:x-slot.x,i?y:y-slot.y);
            }
            const originalScale=slot.height>62?1.13:.79;
            const ratio=original?originalScale:.79*review.size/100;
            icon.node.setScale(ratio,ratio,1);
            button.refreshInteractable();
        });
        review.icons?.fit?.();
        if(counter)counter.setPosition((original?0.19*slots[0].width:17),0);
        review.placement={width,height,zoom:k,gap,limit,count:n};
    }
    function refresh(){
        if(!scene.isValid||!hud.battleRail)return;
        place();
        render();
    }
    view.placeInWindow=function(){
        place();
        render();
    };
    review.use=key=>{
        if(!modeKeys.includes(key))return;
        review.mode=key;
        document.title='战斗顶栏 · '+id(key);
        refresh();
    };
    review.zoom=value=>{
        if(![100,115,125].includes(value))return;
        review.size=value;
        refresh();
    };
    const toScreen=(node)=>{
        const base=d.node.worldPosition,r=cc.game.canvas.getBoundingClientRect(),t=tr(node);
        const x=node.worldPosition.x,y=node.worldPosition.y;
        const width=t.width*node.worldScale.x,height=t.height*node.worldScale.y;
        const w=d.cardTooltip.windowWidth,h=d.cardTooltip.windowHeight;
        return {x:r.x+r.width*(.5+(x-width*t.anchorX-base.x)/w),y:r.y+r.height*(.5-(y+height*(1-t.anchorY)-base.y)/h),
            w:width*r.width/w,h:height*r.height/h};
    };
    review.inspect=()=>({
        mode:review.mode,scale:review.size,layout:review.placement,count:counter?.getComponent('cc.Label')?.string,
        transparency:review.transparency,stoneAlpha:art.color.a,
        controls:buttons.map(({node,button,icon,action})=>({action:action.actionId,frame:icon.spriteFrame?.name,box:toScreen(icon.node),hit:toScreen(node),hover:button.hovered})),
        relics:relics.slots.filter(s=>s.root.active).map(s=>({key:s.relic.id,hit:toScreen(s.root),hover:s.hovered})),
        hp:toScreen(vitals.getChildByName('BattleArt-meter')),
        buffs:view.playerMeter.badges.filter(b=>b.root.active).map(b=>toScreen(b.root)),
        actions:d.ui.overlay,tip:d.controls.tip.active?d.controls.tipText.string:null,
        tooltip:d.cardTooltip.inspect(),hero:d.game.profession,health:d.game.health,turn:d.game.battle?.turn,phase:d.game.phase
    });
    review.size=iconStudy?125:+[100,115,125].find(s=>String(s)===query.get('size'))||125;
    review.use(iconStudy||transparencyStudy?'B':(query.get('rail')||'C').toUpperCase());
    if(iconStudy){
        review.transmit(60);
        const {mount}=await import('./navigation/sprites.js');
        review.icons=await mount(buttons,query.get('icons'));
        review.icons.select(query.get('icons'));
    }
    if(transparencyStudy)review.transmit(Number(query.get('transparency')));
    window.addEventListener('keydown',e=>{
        const key=e.key.toUpperCase();
        if(e.ctrlKey||e.altKey||e.metaKey||d.ui.overlay||d.game.phase!=='battle')return;
        if(iconStudy){
            if(!review.icons.keys.includes(key))return;
            e.preventDefault();e.stopImmediatePropagation();
            review.icons.select(key);
            return;
        }
        if(transparencyStudy){
            if(!['0','1','2','3','[',']'].includes(key))return;
            e.preventDefault();e.stopImmediatePropagation();
            review.transmit(key==='['?review.transparency-5:key===']'?review.transparency+5:samples[Number(key)]);
            return;
        }
        if(!modeKeys.includes(key)&&!['1','2','3'].includes(key))return;
        e.preventDefault();e.stopImmediatePropagation();
        if(modeKeys.includes(key))review.use(key);
        else review.zoom([100,115,125][Number(key)-1]);
    },true);
    let resize;
    window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(refresh,300)});
    review.ready=true;
})().catch(e=>{console.error(e.stack);window.railReview.error=e.stack});
