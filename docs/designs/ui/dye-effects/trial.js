// Review pages only. Execute one actual card selection and replay the presentation of that same result.
(() => {
 const review=window.dyeReview;
 if(!review || new URLSearchParams(location.search).get('qa')!=='1')return;
 const q=new URLSearchParams(location.search);
 const C=review.config;
 review.variant=C.styles[q.get('v')]?q.get('v'):'A';
 review.speed=1;
 review.playing=false;
 const post=()=>{if(parent!==window)parent.postMessage({dye:true,ready:review.ready,playing:review.playing,
     version:review.variant,hasResult:!!review.sample,progress:review.progress??0,speed:review.speed},location.origin)};
 async function mount(){
    const d=cc.director.getScene().getComponentInChildren('GameDirector'),h=d.hand;
    const lib=Object.assign({},...await Promise.all(['MagicianArt','MagicianReadoutModel','BattleDiePose','SuitCards'].map(n=>System.import('chunks:///_virtual/'+n+'.js'))));
    const snap=id=>{
        const c=h.getCard(id);
        return c?.suitMark?{id,card:c,suit:c.suitMark.current,
            ink:c.titleDividerSprite.spriteFrame,die:c.dieSprite.spriteFrame}:null;
    };
    let active=null,clock=0,hold=0,paused=false;
    const finish=()=>{
        if(!active)return;
        const cleanup=active;active=null;
        cleanup.fx?.clean();h.focusChoice('');h.setLocked(!!d.compass.blocked||!!d.ui.overlay||d.ui.busy);
        if(cleanup.blocker.isValid){cleanup.blocker.active=false;cleanup.blocker.destroy()}
        review.playing=false;review.progress=1;paused=false;post();
    };
    function render(u) {
        if(!active)return;
        review.progress=Math.max(0,Math.min(1,u));
        active.fx?.run(review.progress);
    }
    function play(version,scrub=false){
        if(!C.styles[version])return;
        finish();
        review.variant=version;
        const m=review.sample;
        if(!m || !m.card.node?.activeInHierarchy || h.getCard(m.id)!==m.card){post();return}
        const blocker=new cc.Node('ReviewInputGuard');blocker.layer=h.node.layer;
        d.scene.screens.battle.addChild(blocker);
        blocker.addComponent('cc.UITransform').setContentSize(5000,4000);
        blocker.addComponent('cc.BlockInputEvents');
        h.setLocked(true);h.focusChoice(m.id);
        const reduce=d.ui.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
        const style=reduce?'O':version;
        const fx=reduce||!C.styles[style].duration?null:review.effect(style,m,d,lib);
        active={fx,blocker,duration:C.styles[style].duration};clock=0;paused=scrub;
        hold=0;review.playing=true;render(0);post();
    }
    function loop(){
        if(!active||paused)return;
        const dt=Math.min(.055,Math.max(.001,cc.director.getDeltaTime())) * review.speed;
        clock+=dt;
        if(clock<.18)return;
        const t=active.duration?(clock-.18)/active.duration:1;
        render(t);
        if(t>=1){
            hold+=dt;
            if(hold>C.hold)finish();
        }
    }
    const settle=d.resolveSuit.bind(d);
    d.resolveSuit=id=>{
        const state=d.game.battle?.suit,task=state?.stack.at(-1);
        const prev=task?.step==='dye'&&task.color?snap(id):null;
        settle(id);
        const after=prev?snap(id):null;
        if(prev && after && !state.choice && after.suit!==prev.suit){
            review.sample={id,card:after.card,before:prev.suit,after:after.suit,oldStamp:prev.die,
                newStamp:after.die,oldInk:prev.ink,newInk:after.ink};
            play(review.variant);
        }
    };
    review.play=v=>play(v);
    review.seek=(v,p)=>{
        if(!active||!paused||review.variant!==v)play(v,true);
        paused=true;render(p);post();
    };
    review.finish=finish;
    review.snapshot=()=>({id:review.sample?.id,from:review.sample?.before,to:review.sample?.after,
        variant:review.variant,playing:review.playing,t:review.progress,saved:JSON.stringify(d.game.exportState())});
    review.speedTo=value=>{review.speed=[1,.5,.25].includes(value)?value:1;post()};
    window.addEventListener('keydown',e=>{
        if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
        const code=review.inkVariants&&/^[0-3]$/.test(e.key)&&review.sample?['O','A','B','C'][Number(e.key)]:e.key.toUpperCase();
        if(C.styles[code]){e.preventDefault();e.stopImmediatePropagation();play(code)}
        else if(e.key===' '&&review.sample){e.preventDefault();e.stopImmediatePropagation();play(review.variant)}
    },true);
    cc.director.on(cc.Director.EVENT_BEFORE_DRAW,loop);
    review.ready=true;post();
 }
 function ready(){
    const s=window.__emberUI?.snapshot?.();
    if(s?.phase!=='battle'||s.busy||s.handMotion?.dealing){requestAnimationFrame(ready);return}
    mount().catch(e=>{review.error=String(e.stack);console.error(e)});
 }
 ready();
})();
