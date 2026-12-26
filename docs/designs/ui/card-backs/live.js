// Runs in the disposable build served by preview.cjs. No changes to the native project.
(() => {
    const {choices,seed,rounds} = window.cardBackStudy;
    const keys = Object.keys(choices);
    const initial = new URLSearchParams(location.search).get('back');
    let choice = keys.includes(initial) ? initial : window.cardBackStudy.defaultBack || 'moon';
    function address() {
        const query = new URLSearchParams({seed,save:'off',preview:'encounter',enemy:'s01',partner:'s02',back:choice});
        history.replaceState(null,'',location.pathname+'?'+query);
        document.title='卡背试配 · '+choices[choice].name;
    }
    address();
    const nav = document.createElement('nav');
    nav.setAttribute('aria-label','卡背试配');
    const css = document.createElement('style');
    css.textContent = `
        nav{position:fixed;top:6px;left:50%;transform:translateX(-50%);display:flex;
            padding:3px;gap:2px;background:#0b121fed;border:1px solid #847050;border-radius:5px;z-index:33}
        nav[hidden]{display:none}
        nav button{border:none;padding:6px 11px;border-radius:3px;background:none;color:#d7d7d6;white-space:nowrap;
          font:14px "Microsoft YaHei",sans-serif;cursor:pointer;}
        nav button:hover,nav [aria-pressed=true]{color:#ffedc8;background:#453824}
        @media(max-width:1020px),(max-height:540px){nav{gap:0;top:1px;padding:1px}nav button{padding:4px 8px;font-size:11px}}
        @media(max-width:770px){nav{top:36px}}
    `;
    document.head.append(css);
    document.body.append(nav);
    nav.textContent='正在载入卡背…';
    nav.style.color='#ead7b3';
    const box = n=>n.getComponent('cc.UITransform');
    const sprite = n=>n.getComponent('cc.Sprite');
    function tile(texture,x,y,w,h,name) {
        const result=new cc.SpriteFrame();
        result.reset({texture,rect:new cc.Rect(x,y,w,h),originalSize:new cc.Size(w,h),
            offset:new cc.Vec2(0,0),isRotate:false});
        result.packable=false;
        result.name=name;
        return result.addRef();
    }
    const textures = new Map();
    async function loadSource(key) {
        const img=new Image();
        img.src='/'+key+'.png';
        await img.decode();
        const tex=new cc.Texture2D();
        if (cc.game.canvas.getContext('webgl2')) tex.setMipFilter(2);
        tex.image=new cc.ImageAsset(img);
        return {tex,width:img.naturalWidth,h:img.naturalHeight};
    }
    async function loadPrint(key,ratio) {
        const source=choices[key].art||key;
        if(!textures.has(source))textures.set(source,loadSource(source));
        const {tex,width,h}=await textures.get(source);
        const w=Math.round(width*(choices[key].fieldWidth||1));
        const x=Math.round((width-w)/2);
        const fieldHeight=Math.round(w/ratio);
        const y=Math.round(h*choices[key].anchor-fieldHeight/2);
        if(x<0||w<=0||y<0||y+fieldHeight>h) throw Error('Invalid registration '+key);
        return {
            full:tile(tex,0,0,width,h,key+'-full'),
            inset:tile(tex,x,y,w,fieldHeight,key+'-print')
        };
    }
    function surface(parent,name,frame,w,h){
        const node=new cc.Node(name);
        node.layer=parent.layer;parent.addChild(node);
        const t=node.addComponent('cc.UITransform');
        const sp=node.addComponent('cc.Sprite');
        sp.sizeMode=0;sp.trim=false;sp.spriteFrame=frame;t.setContentSize(w,h);
        return sp;
    }
    function swap(sp,frame) {
        const t=box(sp.node),w=t.width,h=t.height;
        sp.spriteFrame=frame;
        t.setContentSize(w,h);
    }
    async function install(controls) {
        const stacks=controls.piles;
        const frame = sprite(stacks[0].painted.node.getChildByName('CopperInlay')).spriteFrame;
        const printBox=box(stacks[0].illustration.node),ratio=printBox.width/printBox.height;
        const prints={};
        await Promise.all(keys.slice(1).map(async key=>prints[key]=await loadPrint(key,ratio)));
        const old=stacks[0].cardBackFrame;
        const piles=stacks.map(pile=>({
            pile, front:pile.illustration.spriteFrame,
            leaves:[pile.rearLeaf,pile.middleLeaf].map(n=>{
                const sp=sprite(n);
                const {width,height}=box(n);
                const rim=surface(n,'StudyRim',frame,width+2,height+2);
                rim.color=sp.color.clone();rim.node.active=false;
                return {sp,rim,back:sp.spriteFrame};
            })
        }));
        // A separate, opt-in comparison using the same game counters and click targets.
        const canCompare=!!window.cardBackStudy.wholeBack;
        let whole=canCompare&&new URLSearchParams(location.search).get('pile')!=='inset';
        const corners=canCompare?piles.map(({pile},i)=>{
            const group=pile.node.parent;
            const rule=pile.painted.node.getChildByName('CountRule');
            const label=group.getChildByName(group.name+'-text0');
            const art=pile.illustration.node,t=box(art);
            const home={w:t.width,h:t.height,p:art.position.clone(),l:label.position.clone()};
            const badge=new cc.Node('StudyQuantity');
            badge.layer=group.layer;group.addChild(badge);
            badge.setSiblingIndex(label.getSiblingIndex());
            badge.addComponent('cc.UITransform').setContentSize(37,29);
            badge.setPosition(i?-27:27,-14);
            const g=badge.addComponent('cc.Graphics');
            const color=h=>new cc.Color().fromHEX(h);
            g.fillColor=color('#121925');g.strokeColor=color('#b19364');g.lineWidth=1.4;
            g.moveTo(-18,7);g.lineTo(-11,14);g.lineTo(11,14);g.lineTo(18,7);
            g.lineTo(18,-7);g.lineTo(11,-14);g.lineTo(-11,-14);g.lineTo(-18,-7);g.close();
            g.fill();g.stroke();
            return active=>{
                badge.active=active;rule.active=!active;
                label.setPosition(active?badge.position:home.l);
                if(active){art.setPosition(0,0);t.setContentSize(59,88);}
                else {art.setPosition(home.p);t.setContentSize(home.w,home.h);}
            };
        }):[];
        function select(id) {
            if(!keys.includes(id))throw Error('Unknown back');
            const print=prints[id];
            for(const [i,{pile,front,leaves}] of piles.entries()){
                corners[i]?.(!!print&&whole);
                swap(pile.illustration,print?(whole?print.full:print.inset):front);
                for(const {sp,rim,back} of leaves){
                    swap(sp,print?print.full:back);
                    rim.node.active=!!print;
                }
            }
            choice=id;address();
            if(canCompare){
                const url=new URL(location.href);url.searchParams.set('pile',whole?'whole':'inset');
                history.replaceState(null,'',url);
                const knob=nav.querySelector('[data-mode]');
                knob.textContent=whole?'切回内嵌数字':'看整背角标';
                knob.disabled=!print;
            }
            for (const b of nav.querySelectorAll('[data-back]'))b.setAttribute('aria-pressed',b.dataset.back===id);
        }
        // Dedicated proof on the same canvas. Restored before resuming gameplay.
        function specimen(key) {
            const plate=new cc.Node('BackStudy');
            plate.layer=controls.node.layer;
            controls.node.addChild(plate);
            plate.addComponent('cc.UITransform').setContentSize(620,800);
            const g=plate.addComponent('cc.Graphics');
            g.fillColor=new cc.Color(16,23,35);
            g.rect(-310,-400,620,800);g.fill();
            const print=prints[key];
            if(print){
                surface(plate,'Print',print.full,434,659);
                surface(plate,'Rim',frame,456,688);
            } else surface(plate,'Original',old,456,688);
            return plate;
        }
        nav.replaceChildren();
        if(window.cardBackStudy.reviewOnly){
            const badge=document.createElement('span');
            badge.textContent='未定稿';
            badge.style.cssText='color:#d8c5a8;font:12px sans-serif;align-self:center;white-space:nowrap;padding:0 6px';
            nav.append(badge);
        }
        const order=window.cardBackStudy.defaultBack?keys:[...keys].sort((a,b)=>choices[a].code.localeCompare(choices[b].code));
        for(const key of order){
            const {code,name}=choices[key];
            const button=document.createElement('button');
            button.dataset.back=key;button.textContent=key==='original'?'00 原版':(window.cardBackStudy.defaultBack?code+' '+name:code);
            button.title=code+' '+name;button.setAttribute('aria-label',button.title);
            button.onclick=()=>{select(key);button.blur();};
            nav.append(button);
        }
        function showWhole(enable){whole=canCompare&&enable;select(choice);}
        if(canCompare){
            const action=document.createElement('button');
            action.dataset.mode='true';action.onclick=()=>{showWhole(!whole);action.blur()};nav.append(action);
        }
        const toggle=document.createElement('button');
        toggle.textContent='收起 H';
        toggle.onclick=()=>nav.hidden=true;
        nav.append(toggle);
        window.addEventListener('pointerdown',e=>{
            if(nav.hidden&&e.clientY<32&&Math.abs(e.clientX-innerWidth/2)<95)nav.hidden=false;
        });
        window.addEventListener('keydown',e=>{
            if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
            if(e.code==='KeyH')nav.hidden=!nav.hidden;
            else if(/^[0-9]$/.test(e.key)&&Number(e.key)<rounds[0].length&&!__survivalGame.exportState().battle?.suit?.choice){
                const family=[...new Set(rounds.map(group=>group[Number(e.key)]).reverse())];
                select(family[(family.indexOf(choice)+1)%family.length]);
            }
            else return;
            e.stopPropagation();
        },true);
        select(choice);
        window.backStudy={keys,select,piles,nav,controls,prints,old,specimen,current:()=>choice,showWhole,whole:()=>whole};
    }
    function start() {
        const director=window.cc?.director?.getScene()?.getComponentInChildren('GameDirector');
        const controls=director?.scene?.screens?.battle?.getComponent('BattleControls');
        if(!controls?.piles?.[0]?.illustration||!controls.trim){requestAnimationFrame(start);return;}
        install(controls).catch(e=>{nav.textContent='载入失败';console.error(e);});
    }
    start();
})();
