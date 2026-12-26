// Isolated Pink preview. Reuse actual buttons, focus, flight targets, text and counters.
(() => {
    const choices = {original:'00　现行'};
    for(const [key,sheet] of Object.entries(actionSheets)) choices[key]=sheet.title;
    const keys = Object.keys(choices);
    const query = new URLSearchParams(location.search);
    const requested = query.get('look');
    let look = keys.includes(requested) ? requested : 'threshold';
    const link = () => '?' + new URLSearchParams({
        seed:'17', save:'off', preview:'encounter', enemy:'s01', partner:'s02', look
    });
    history.replaceState(null,'',link());
    const nav = document.createElement('nav');
    const styles = document.createElement('style');
    styles.textContent = `
      nav{position:fixed;top:6px;left:50%;transform:translateX(-50%);display:flex;gap:3px;
          padding:3px;background:#0f1825ec;border:1px solid #776247;z-index:8;border-radius:4px}
      nav[hidden]{display:none} nav button{font:14px "Noto Serif SC",serif;color:#d6d3ce;white-space:nowrap;
          padding:4px 11px;border:0;background:none;cursor:pointer}
      nav button:hover,nav button[aria-pressed=true]{color:#ffdda2;background:#3a3026}
      @media(max-width:950px),(max-height:520px){nav{top:1px;gap:1px;padding:1px}nav button{font-size:11px;padding:3px 6px}}
    `;
    document.head.append(styles);
    document.body.append(nav);
    nav.textContent = '正在载入战斗…';
    nav.style.color = '#e8dabb';
    const frames = new Map();
    async function load(id) {
        const img = new Image();
        img.src = '/'+id+'.png';
        await img.decode();
        const texture = new cc.Texture2D();
        if (cc.game.canvas.getContext('webgl2')) texture.setMipFilter(2);
        texture.image = new cc.ImageAsset(img);
        for (const part of ['energy','draw','discard','turn']) {
            const [x,y,w,h] = actionSheets[id][part];
            const frame = new cc.SpriteFrame();
            frame.reset({texture,rect:new cc.Rect(x,y,w,h),originalSize:new cc.Size(w,h),
                offset:new cc.Vec2(0,0),isRotate:false});
            frame.packable=false;
            frame.name=id+'-'+part;
            frame.addRef();
            frames.set(frame.name,frame);
        }
    }
    function layer(parent,name) {
        const n = new cc.Node(name);
        n.layer = parent.layer;
        parent.addChild(n);
        n.setSiblingIndex(0);
        const t=n.addComponent('cc.UITransform');
        const s=n.addComponent('cc.Sprite');
        s.sizeMode=0;
        n.active=false;
        return (key,w,h) => {
            n.active=Boolean(key);
            if (!key) return;
            const f=frames.get(key);
            if (!f) throw Error('Missing artwork '+key);
            s.spriteFrame=f;
            t.setContentSize(w,h);
            return s;
        };
    }
    async function install(d) {
        const screen=d.scene.screens.battle;
        const controls=screen.getComponent('BattleControls');
        await Promise.all(Object.keys(actionSheets).map(load));
        const energy=layer(controls.flame.node.parent,'StudyEnergy');
        const energyShadow=layer(controls.flame.node.parent,'StudyEmberShadow');
        const turn=controls.endTurn;
        const end=layer(turn.surface,'StudyTurn');
        const under=layer(turn.surface,'StudyTurnShadow');
        const piles=controls.piles.map((stack,i)=>{
            const parent=stack.node.parent;
            const label=id=>parent.getChildByName(parent.name+'-text'+id).getComponent('cc.Label');
            return {stack, count:label(0), title:label(1), leaves:['Top','Middle','Base'].map(part=>layer(stack.node,'StudyStack'+part)),
                button:parent.getChildByName(i?'discard-pile':'draw-pile').getComponent('ButtonPresentation'),
                amountX:label(0).node.position.x};
        });
        let last='',previousLook='';
        const color=v=>new cc.Color().fromHEX(v);
        const tune=(label,size,lh,x,y)=>{
            label.fontSize=size; label.lineHeight=lh;
            label.node.setPosition(x,y);
        };
        function apply() {
            if (!screen.activeInHierarchy || !d.game.battle) return;
            const {stamina,maxStamina}=d.game.battle;
            const state=[look,stamina,maxStamina,turn.state,turn.caption.string,...piles.flatMap(p=>[p.stack.count,p.button.state])].join('/');
            if(state===last)return;
            const vanilla=look==='original';
            last=state;
            if(look!==previousLook){
                controls.flame.node.active=vanilla;
                controls.trim.node.active=vanilla;
                turn.paintedSurface.node.active=vanilla;
                for(const {stack,count,title,amountX} of piles) {
                    stack.painted.node.active=vanilla;
                    for(const leaf of [stack.rearLeaf,stack.middleLeaf])leaf.getComponent('cc.Sprite').enabled=vanilla;
                    tune(count,vanilla?19:23,vanilla?22:27,amountX,vanilla?-15:-18);
                    tune(title,vanilla?16:17,vanilla?19:21,0,vanilla?-44:-47);
                }
                previousLook=look;
            }
            const lit=turn.state==='hover'||turn.state==='focus';
            const down=turn.state==='pressed',disabled=turn.state==='disabled';
            const plaque=vanilla?null:look+'-turn';
            const shadow=under(plaque,190,55);
            const button=end(plaque,190,55);
            if(button){
                shadow.color=color('#00000088');
                shadow.node.setPosition(0,-3);
                button.color=color(disabled?'#8a8789':down?'#aca39b':lit?'#ffffff':'#e2dedb');
                button.node.setPosition(0,down?-2:0);
            }
            const long=turn.caption.string.length>4;
            tune(turn.caption,vanilla?24:long?20:25,30,0,down&&!vanilla?-2:0);
            turn.caption.node.getComponent('cc.UITransform').setContentSize(vanilla?130:148,44);

            // A single flame indicates the spendable resource. The two original
            // labels remain authoritative even when a card grants excess energy.
            const power=vanilla?null:look+'-energy';
            const ember=energy(power,86,105);
            const backing=energyShadow(power,90,109);
            if(ember){
                backing.node.setPosition(0,-2);
                backing.color=color('#110e17b8');
                const t=Math.min(1,Math.max(0,stamina)/Math.max(1,maxStamina));
                const light=Math.round(t*88);
                ember.grayscale=stamina<=0;
                ember.color=t?new cc.Color(208+Math.round(light*.53),167+light,146+light):color('#ada8b4');
            }
            piles.forEach(({stack,button,leaves},i)=>{
                const hot=['hover','focus'].includes(button.state);
                const count=Math.max(0,stack.count);
                const side=i?-1:1;
                leaves.forEach((show,j)=>{
                    const key=vanilla||(j>0&&count<=j)?null:look+(i?'-discard':'-draw');
                    const sprite=show(key,63,92);
                    if(!sprite)return;
                    sprite.node.setPosition(side*(1-j*5),j*2+(hot?3:0));
                    sprite.node.angle=side*(-6+j*5);
                    sprite.color=color(j===2?'#918989':j===1?'#c3bab5':button.state==='pressed'?'#bbb6ad':
                        button.state==='disabled'?'#8a8891':hot?'#ffffff':count?'#fbf9f8':'#aab2c2');
                });
            });
        }
        function select(key) {
            if(!keys.includes(key))return;
            look=key;apply();
            nav.querySelectorAll('button[data-look]').forEach(n=>n.setAttribute('aria-pressed',key===n.dataset.look));
            document.title='星辉高台 · '+choices[look];
            history.replaceState(null,'',link());
        }
        nav.replaceChildren();
        for(const [id,label] of Object.entries(choices)) {
            const btn=document.createElement('button');
            btn.textContent=label;btn.dataset.look=id;
            btn.onclick=()=>{select(id);btn.blur()};
            nav.append(btn);
        }
        const hide=document.createElement('button');hide.textContent='收起 H';
        hide.onclick=()=>{nav.hidden=true};nav.append(hide);
        window.addEventListener('keydown',e=>{
            if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
            if(e.code==='KeyH')nav.hidden=!nav.hidden;
            else if(/^Digit[0-3]$/.test(e.code)&&!d.game.battle?.suit?.choice)select(keys[+e.key]);
            else return;
            e.stopPropagation();
        },true);
        window.addEventListener('pointerdown',e=>{
            if(nav.hidden && e.clientY<32 && Math.abs(e.clientX-innerWidth/2)<110)nav.hidden=false;
        });
        cc.director.on('director_before_draw',apply);
        select(look);
        window.actionStudy={keys,nav,select,look:()=>look,controls,apply,piles};
    }
    function start(){
        const d=window.cc?.director?.getScene()?.getComponentInChildren('GameDirector');
        if(!d?.scene || !d.scene.screens.battle?.getComponent('BattleControls')?.trim){
            requestAnimationFrame(start);
            return;
        }
        install(d).catch(e=>{nav.textContent='试稿载入异常';console.error(e)});
    }
    requestAnimationFrame(start);
})();
