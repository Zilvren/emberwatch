// The scene die sits on its own anchor. It never reads or moves the relic slot.
window.DieField=(()=>{
    const q=id=>document.getElementById(id), frame=q('game');
    const params=new URLSearchParams(location.search);
    const live=location.protocol.startsWith('http')&&params.has('live');
    document.body.classList.add('field');
    const hit=document.createElement('div');
    hit.id='gesture';
    hit.setAttribute('aria-hidden','true');
    q('die').after(hit);
    q('help').textContent='按住骰子原地转动　·　单击展开或收回　·　方向键换面';
    q('die').setAttribute('aria-label','拖动旋转，单击展开或合拢四面骰');
    const size=184, lift=74;
    let action=null;
    function pose(face,open){
        const button=action??layout[face].button;
        const extent=(44-9*open)*2/size;
        hit.style.left=button.x/14.4+'%';
        hit.style.top=(button.y-lift)/9+'%';
        hit.style.width=size/14.4+'%';
        return {x:button.x,y:button.y-lift,size,frame:[0,0,extent]};
    }
    function attach(update){
        if(!live)return;
        document.body.classList.add('running');
        // A live game loads one pair of native atlases at startup.
        if(breath.matched){
            for(const button of q('materials').children){
                button.hidden=button.dataset.skin!==q('materials').dataset.initial;
                button.disabled=button.hidden;
            }
        }
        const canvas=q('die');
        hit.hidden=canvas.hidden=true;
        frame.hidden=false;
        frame.src='/?save=off&seed=17&preview=encounter&enemy=s04&partner=s05';
        let previous='';
        function tick(){
            const w=frame.contentWindow;
            const d=w?.cc?.director?.getScene()?.getComponentInChildren('GameDirector');
            const b=d?.game?.battle,scene=d?.scene?.screens?.battle;
            const button=scene?.getChildByName('end-turn');
            const visible=b?.suit && d.game.phase==='battle' && !d.ui?.overlay &&
                scene?.activeInHierarchy && button?.activeInHierarchy;
            hit.hidden=canvas.hidden=!visible;
            if(!visible){previous='';return}
            // Only the old four-lamp display is suppressed in this isolated review.
            const lamps=d.renderer.battleLayout.magician.root;
            if(lamps.active)lamps.active=false;
            const pt=button.worldPosition;
            const key=[pt.x,pt.y,b.suit.face,b.suit.lit.join('')].join('/');
            if(key===previous)return;
            previous=key;
            action={x:pt.x,y:900-pt.y};
            update(b.suit.face,b.suit.lit);
        }
        const timer=setInterval(tick,90);
        window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
    }
    return {live,pose,attach,hit};
})();
