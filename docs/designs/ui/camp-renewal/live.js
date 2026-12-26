// Review switcher only. Use the actual game flow, native camp layout & routing.
(async()=>{
    const req=new URLSearchParams(location.search);
    const keys=Object.keys(campStudy.variants);
    let key=keys.includes(req.get('design'))?req.get('design'):'meridian';
    function address(){
        history.replaceState(null,'','?'+new URLSearchParams({seed:'17',save:'off',design:key}));
    }
    address();
    const nav=document.createElement('nav'),skin=document.createElement('style');
    skin.textContent=`
    nav{position:fixed;top:8px;left:50%;transform:translateX(-50%);display:flex;gap:3px;z-index:12;
        padding:3px;background:#101b29ec;border:1px solid #8f7954;border-radius:3px;color:#f4ebd9}
    nav[hidden]{display:none}
    nav button{font:14px "Noto Serif SC",STSong,SimSun,serif;white-space:nowrap;background:none;color:inherit;
        padding:6px 10px;border:0;cursor:pointer}
    nav button:hover,nav button[aria-pressed=true]{background:#50402d;color:#ffdda5}
    @media(max-width:980px),(max-height:510px){nav{top:2px;gap:0}nav button{font-size:11px;padding:4px 6px}}`;
    document.head.append(skin);document.body.append(nav);nav.textContent='正在准备营地…';
    try{
        const ready=()=>window.cc?.director?.getScene()?.getComponentInChildren('GameDirector');
        while(!ready()?.campLayout?.sky||!window.__emberUI?.snapshot()?.ready)await new Promise(requestAnimationFrame);
        const d=ready(),layout=d.campLayout,sky=layout.sky;
        const rig=sky.instruments,day=sky.day;
        const frames=new Map();
        await Promise.all(Object.values(campStudy.variants).filter(v=>v.plate).map(async({plate})=>{
            const image=new Image();image.src='/art/'+plate+'.png';await image.decode();
            const texture=new cc.Texture2D();texture.image=new cc.ImageAsset(image);texture.addRef();
            const f=new cc.SpriteFrame();f.texture=texture;f.packable=false;frames.set(plate,f.addRef());
        }));
        const fit=layout.fit.bind(layout);
        layout.fit=(...args)=>{
            fit(...args);
            if(!sky.landscape)return;
            const original=key==='original';
            rig.root.active=!original;
            rig.disc.node.parent.active=key!=='passage';
            for(const [k,[x,y]] of Object.entries(campStudy.oldTags)){
                const label=sky[k].node.getComponent('ButtonAction').caption;
                if(original){
                    const {width,height}=layout.painting.getComponent('cc.UITransform');
                    const w=38+24*label.string.length;
                    label.node.parent.setPosition((x/1671-.5)*width,(.5-y/941)*height);
                    label.node.parent.getComponent('cc.UITransform').setContentSize(w,38);
                    label.node.getComponent('cc.UITransform').setContentSize(w-16,32);
                    label.fontSize=22;label.lineHeight=28;label.spacingX=0;
                }
                sky.sign(sky[k],false,false);
            }
            sky.states.clear();
        };
        function select(id){
            if(!keys.includes(id))return;
            key=id;address();
            const v=campStudy.variants[id];
            sky.day=frames.get(v.plate)??day;
            layout.night=!!v.night;
            d.fitHudToWindow();
            nav.querySelectorAll('[data-id]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===id));
            document.title='门外营地 · '+campStudy.variants[key].name;
        }
        nav.replaceChildren();
        for(const id of keys){
            const b=document.createElement('button');
            b.textContent=campStudy.variants[id].name;b.dataset.id=id;
            b.onclick=()=>{select(id);b.blur()};nav.append(b);
        }
        let visible=true;
        const hide=document.createElement('button');hide.textContent='收起 H';hide.onclick=()=>visible=false;nav.append(hide);
        const atCamp=()=>d.scene.screens.camp.activeInHierarchy&&!d.ui.overlay;
        window.addEventListener('keydown',e=>{
            if(!atCamp()||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
            const id={Digit0:'original',KeyA:'passage',KeyB:'meridian',KeyC:'court',KeyN:'night'}[e.code];
            if(id)select(id);
            else if(e.code==='KeyH')visible=!visible;else return;
            e.preventDefault();e.stopPropagation();
        },true);
        window.addEventListener('pointerdown',e=>{
            if(!visible&&e.clientY<33&&Math.abs(e.clientX-innerWidth/2)<128)visible=true;
        });
        cc.director.on('director_before_draw',()=>nav.hidden=!visible||!atCamp());
        select(key);
        window.campReview={keys,rig,select,show:value=>visible=value,current:()=>key};
    }catch(e){nav.textContent='营地试配加载异常';console.error(e)}
})();
