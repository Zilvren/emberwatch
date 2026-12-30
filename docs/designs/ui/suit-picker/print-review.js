// The shipped decision, hand poses, stock and labels stay active. Only the illustration is auditioned.
(() => {
 const kit=window.handStudy;
 const styles={A:'chips',B:'paper',C:'ink'};
 let picker,edition=new URLSearchParams(location.search).get('v')||'B';
 function print(c){
    const card=c.card;
    if(edition==='O'){
        const art=c.originalFrame;
        card.artwork.spriteFrame=art;
        card.finishIllustration(card.artwork,art);
    }else kit.paintIllustration(card,c.suit,edition,'idle');
 }
 kit.change=code=>{
    if(!['O','A','B','C'].includes(code))return;
    edition=code;
    if(picker&&!picker.disposed)picker.cards.forEach(print);
    if(window.parent!==window)parent.postMessage({version:edition},location.origin);
 };
 async function run(){
    await Promise.all(Object.entries(styles).map(([key,name])=>kit.loadSheet(key,'/proof-'+name+'.png')));
    const check=()=>{
        if(!window.__emberUI?.snapshot?.()?.ready){requestAnimationFrame(check);return}
        const d=cc.director.getScene().getComponentInChildren('GameDirector');
        function attach(){
            const view=d.compass.picker;
            if(!view||picker===view)return;
            picker=view;
            const original=view.paintFace.bind(view);
            view.paintFace=(c,initial)=>{
                original(c,initial);
                c.originalFrame=c.card.artwork.spriteFrame;
                print(c);
            };
            view.cards.forEach(c=>{c.originalFrame=c.card.artwork.spriteFrame;print(c)});
        }
        const show=d.compass.render.bind(d.compass);
        d.compass.render=(...args)=>{show(...args);attach()};
        attach();
        kit.ready=true;
    };
    check();
 }
 run().catch(err=>{kit.error=err.message;console.error(err)});
})();
