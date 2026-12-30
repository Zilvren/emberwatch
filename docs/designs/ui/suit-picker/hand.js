// Browser-only study mounted on the native suit picker. The original choice model
// keeps the option ids, keyboard, gamepad, quote, stake and cancel permissions.
(() => {
 const study=window.handStudy;
 if(!study || new URLSearchParams(location.search).get('qa')!=='1')return;
 const params=new URLSearchParams(location.search);
 const {hand:cfg,fold}=study.cfg;
 study.variant=params.get('v')||'B';
 const limits=x=>Math.max(0,Math.min(1,x));
 const mix=(a,b,p)=>a+(b-a)*p;
 const ramp=x=>{const t=limits(x);return t*t*(3-2*t)};
 const fast=x=>1-(1-limits(x))**3;
 const rect=n=>n.getComponent('cc.UITransform');
 function part(p,name,x=0,y=0){
    const n=new cc.Node(name);n.layer=p.layer;p.addChild(n);n.setPosition(x,y);n.addComponent('cc.UITransform');
    return n;
 }
 function opacity(n,a) {
    const c=n.getComponent('cc.UIOpacity')||n.addComponent('cc.UIOpacity');
    const next=Math.round(limits(a)*255);if(c.opacity!==next)c.opacity=next;
 }
 function skin(c,hand) {
    c.paper.node.active=false;
    c.lift.getChildByName('Print').active=false;
    // Same serialized prefab, font sampling, title band, fabric and die as a real hand card.
    const layer=cc.instantiate(hand.cardTemplate);
    layer.name='SelectionCard';c.lift.addChild(layer);layer.active=true;layer.setPosition(0,0);
    layer.angle=0;layer.setScale(1,1,1);
    const card=layer.getComponent('CardPresentation');
    card.resetMotion();
    card.fieldFace=true;card.conditionReduced=true;
    const suit=c.suit,name=study.names[suit],id='selection-'+suit;
    card.showModel({
        id,template:'die',frameType:'skill',displayTitle:name,title:name,tag:'',plaqueLabel:'',
        art:'',artIndex:0,keywords:[],keywordIds:[],tooltips:[],cost:'',costUnit:'',showCost:false,
        fullDescription:'',effect:'',description:'',weight:'',temporary:false,conditionState:'none',
        suitMark:{original:suit,current:suit,hint:'',temporary:false}
    },'','',id);
    card.setDocked(true);
    if(card.sideTabNode)card.sideTabNode.active=false;
    if(card.sideTabShadow)card.sideTabShadow.node.active=false;
    if(card.costBadge)card.costBadge.active=false;

    c.badge.setSiblingIndex(c.lift.children.length-1);
    c.badge.setPosition(0,-88);
    rect(c.badge).setContentSize(59,59);
    c.face={layer,card};
 }
 function construct(d,picker) {
    const h=d.hand, model=picker.model,root=picker.root;
    const original=h.entries().filter(c=>c.node.parent===h.node);
    const sample=original.find(c=>c.faceSurface) || h.cardPool.find(c=>c.faceSurface) || h.cardTemplate.data.getComponent('CardPresentation');
    const cards=picker.cards;
    const rank=[];
    function bringForward(){
        for(let i=rank.length-1;i>=0;i--)if(!model.marked(rank[i].suit))rank.splice(i,1);
        for(const c of cards)if(model.marked(c.suit)&&!rank.includes(c))rank.push(c);
        [...cards.filter(c=>!model.marked(c.suit)),...rank].forEach((c,i)=>c.hit.node.setSiblingIndex(i));
    }
    const moves=original.map((card,i)=>({card,n:card.node,i}));
    const end=d.scene.screens.battle.getChildByName('end-turn');
    const endFade=end.getComponent('cc.UIOpacity')||end.addComponent('cc.UIOpacity');
    const endNormal=endFade.opacity;
    const studyStart=performance.now(),allowMotion=()=>!d.ui.reduced&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nativePaint=picker.paint.bind(picker);
    const saveDims=new Map();
    let releaseAt=0,answer,ended=false,ready=false,pose;
    const duration=fold.seconds+fold.deal+(cards.length-1)*fold.stagger;
    for(const c of cards)skin(c,h);
    for(const n of root.children){
        if(n.name==='Heading'){
            n.active=model.forward;
            const l=n.getComponent(cc.Label);l.fontSize=27;l.lineHeight=33;
        }
        if(n.name==='Rule')n.active=false;
    }
    function setFeedback(c,instant){
        const enabled=model.enabled(c.suit),picked=model.marked(c.suit);
        const hover=enabled&&c.focused;
        if(!enabled)c.focused=false;
        c.hit.interactable=enabled;
        c.badge.active=picked;
        const state=picked?'chosen':hover?'hover':'idle';
        if(c.graphic!==study.variant+state){
            study.paintIllustration(c.face.card,c.suit,study.variant,state);
            c.graphic=study.variant+state;
        }
        c.face.card.setSelected(picked);
        c.face.card.setHovered(hover);
        c.face.card.artwork.color=new cc.Color().fromHEX(enabled?'#ffffff':'#757782');
        c.face.card.faceSurface.trim.color=new cc.Color().fromHEX(picked?'#fff5d6':enabled?'#ffffff':'#777883');
        c.face.card.titleLabel.color=new cc.Color().fromHEX(picked?'#ffe1a1':enabled?'#f2e7d2':'#a8a197');
        const y=picked?cfg.selected:hover?cfg.hover:0;
        const a=picked?-c.target.angle*.52:hover?-c.target.angle*.36:0;
        const s=picked?1.035:hover?1.048:1;
        cc.Tween.stopAllByTarget(c.lift);
        if(instant||!allowMotion()){c.lift.setPosition(0,y);c.lift.angle=a;c.lift.setScale(s,s,1)}
        else cc.tween(c.lift).to(.14,{position:new cc.Vec3(0,y,0),angle:a,scale:new cc.Vec3(s,s,1)},{easing:'quadOut'}).start();
    }
    function tools(){
        const {toolsY}=pose;
        const point=rect(root).convertToNodeSpaceAR(end.worldPosition);
        for(const n of root.children){
            if(n.name==='Quote'){
                if(!saveDims.has(n)) saveDims.set(n,{x:n.position.x,scale:n.scale.x});
                const q=saveDims.get(n),k=Math.min(1,341/Math.max(1,-q.x*2));
                n.setScale(k*q.scale,k*q.scale,1);n.setPosition(q.x*k,toolsY);
            }
            if(n.name==='PlaceWager') n.setPosition(point.x,point.y);
            if(n.name==='Cancel'){n.setPosition(point.x,point.y-64);rect(n).height=52}
            if(n.name==='Heading') n.setPosition(0,toolsY-4);
        }
    }
    function fit() {
        const parent=root.parent,modalSize=rect(parent),handScale=h.node.worldScale.x/parent.worldScale.x;
        const at=rect(parent).convertToNodeSpaceAR(h.node.worldPosition);
        const slots=h.handSlots(cards.length,sample);
        const room=Math.min(539,modalSize.width/(2*handScale)-150);
        const base=slots.map(s=>({...s,y:s.y+cfg.raise}));
        const top=Math.max(...base.map(s=>s.y+129*s.scale));
        const limit=room<412?Math.max(.75,room/440):1;
        pose={from:at,k:handScale,base,toolsY:top+cfg.selected+28,deck:-Math.min(464,room),stack:cfg.stackScale*limit};
        root.setScale(handScale,handScale,1);root.setPosition(at.x,at.y);
        picker.shade.setContentSize(modalSize.width+4,modalSize.height+4);
        cards.forEach((c,i)=>{
            c.target=base[i];
            rect(c.hit.node).setContentSize(172,258+cfg.selected);
            c.lift.parent.setPosition(0,-cfg.selected/2);
        });
        tools();
    }
    function pack(t){
        for(const {card,n,i} of moves){
            if(!n.isValid||n.parent!==h.node||!n.active)continue;
            const slot=h.slotsById.get(card.cardId);if(!slot)continue;
            const at=i-(moves.length-1)/2;
            const amount=ramp((t-(moves.length>1?.095*i/(moves.length-1):0))/.905);
            const k=mix(slot.scale,pose.stack,amount);
            n.setPosition(mix(slot.x,pose.deck+at*cfg.stackSpread,amount),mix(slot.y,82+at*2.8,amount)-Math.sin(amount*Math.PI)*13);
            n.setScale(k,k,1);n.angle=mix(slot.angle,7-at*1.7,amount);
        }
    }
    function handPose(level,fade){
        for(const [i,c] of cards.entries()){
            const n=c.hit.node,s=c.target;
            const p=level(i);
            const x=mix((i-(cards.length-1)/2)*13,s.x,p);
            const y=mix(-118,s.y,p)+Math.sin(p*Math.PI)*8;
            const k=mix(.79,s.scale,p);
            const angle=mix(0,s.angle,p);
            n.setPosition(x,y+cfg.selected/2*k);n.angle=angle;n.setScale(k,k,1);
            opacity(n,limits(p*2.4));
        }
        for(const n of root.children)if(['Heading','Quote','PlaceWager','Cancel'].includes(n.name))opacity(n,fade*(n.name==='PlaceWager'&&!model.submit()? .76:1));
        opacity(picker.shade.node,fade*study.cfg.shadeOpacity/255);
        endFade.opacity=Math.round((1-fade)*endNormal);
    }
    function tick(){
        if(ended || !root.isValid || !root.activeInHierarchy)return;
        const now=performance.now(), t=(now-studyStart)/1000;
        if(releaseAt){
            const u=allowMotion()?limits((now-releaseAt)/1000/fold.return):1;
            pack(1-fast((u-.27)/.73));
            handPose(i=>1-ramp((u-.03*(cards.length-i-1))/.56),1-ramp(u/.5));
            if(u===1){const done=answer;stop();done()}
        } else {
            const a=allowMotion()?t:duration+1;
            pack(ramp(a/fold.seconds));
            handPose(i=>fast((a-fold.seconds-i*fold.stagger)/fold.deal),ramp((a-fold.seconds)/.17));
            ready=a>=duration;
        }
    }
    function stop(){
        if(ended)return;
        ended=true;cc.director.off(cc.Director.EVENT_BEFORE_DRAW,tick);
        pack(0);endFade.opacity=endNormal;
    }
    const originalFit=picker.fit.bind(picker);
    picker.fit=(...args)=>{originalFit(...args);fit();tick()};
    picker.paintFace=setFeedback;
    picker.paint=(initial)=>{nativePaint(initial);bringForward();tools()};
    const pick=picker.pick.bind(picker);
    picker.pick=i=>{if(ready&&!releaseAt)pick(i)};
    const cleanup=picker.dispose.bind(picker);
    picker.dispose=()=>{stop();cleanup();if(study.active?.root===root)study.active=null};
    study.active={root,model,release(done){
        if(!ready||releaseAt)return;
        if(!allowMotion()){stop();done();return}
        releaseAt=performance.now();answer=done;
    },redraw(){picker.paint(true)},get ready(){return ready&&!releaseAt},get pose(){return pose}};
    fit();picker.paint(true);tick();
    cc.director.on(cc.Director.EVENT_BEFORE_DRAW,tick);
 }
 async function init(){
    study.names=(await System.import('chunks:///_virtual/SuitFace.js')).suitNames;
    const d=cc.director.getScene().getComponentInChildren('GameDirector'),host=d.compass;
    const render=host.render.bind(host),choose=host.choose.bind(host);
    host.render=(...args)=>{
        render(...args);
        if(host.picker && study.variant!=='O' && study.active?.root!==host.picker.root)construct(d,host.picker);
    };
    host.choose=id=>{
        if(study.active)study.active.release(()=>choose(id));else choose(id);
    };
    study.switch=key=>{
        if(!study.cfg.poses[key])return;
        study.variant=key;
        study.active?.redraw();
        if(window.parent!==window)parent.postMessage({version:key},location.origin);
    };
    window.addEventListener('keydown',e=>{
        if(!e.ctrlKey && !e.altKey && !e.metaKey && study.cfg.poses[e.key.toUpperCase()])study.switch(e.key.toUpperCase());
    },true);
    study.open=()=>{
        if(!study.action)return;
        if(study.action==='manual')d.act({type:'wager'});
        else d.playCard(d.game.battle.hand.find(c=>c.kind===study.action).id,0);
    };
    study.ready=true;
    if(!params.has('hold'))setTimeout(study.open,480);
 }
 function boot(){
    const status=window.__emberUI?.snapshot?.();
    if(status?.phase!=='battle'||status.busy||status.handMotion?.dealing)requestAnimationFrame(boot);
    else init();
 }
 boot();
})();
