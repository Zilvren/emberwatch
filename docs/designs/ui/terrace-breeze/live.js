// Only attached to the isolated Web Desktop review. Retain native combat and save=off.
(async()=>{
    const q=new URLSearchParams(location.search);
    const controls=document.createElement('nav'),shield=document.createElement('div');
    shield.hidden=true;
    shield.style.cssText='position:fixed;inset:0;z-index:11';
    document.body.append(shield,controls);
    const style=document.createElement('style');
    style.textContent=`
    nav{position:fixed;top:9px;left:50%;transform:translateX(-50%);display:flex;gap:2px;background:#0b1824e6;
        color:#ffedce;z-index:12;padding:3px;border-radius:4px;border:1px solid #806c4e}
    nav[hidden]{display:none}nav button{white-space:nowrap;background:none;color:#dcdacd;border:0;
        font:14px 'Noto Serif SC',serif;cursor:pointer;padding:6px 12px}
    nav button:hover,nav button[aria-pressed=true]{background:#58452db0;color:#ffe3ac}
    @media(max-width:970px),(max-height:520px){nav{top:2px}nav button{font-size:11px;padding:3px 4px}}
    `;
    document.head.append(style);
    controls.textContent='正在载入星辉高台…';
    let zone=q.get('land')==='lake'?'lake':'cliff';
    let look=q.get('motion')==='still'?'still':'breeze';
    function url(){
        history.replaceState(null,'','?'+new URLSearchParams({
            seed:17,save:'off',preview:'encounter',enemy:'s01',partner:'s02',land:zone,motion:look
        }));
    }
    url();
    try{
        const ready=()=>window.cc?.director?.getScene()?.getComponentInChildren('GameDirector');
        while(!ready()?.renderer?.shoulder?.backdrop.spriteFrame)await new Promise(requestAnimationFrame);
        const director=ready();
        const load=async key=>{
            const cfg=terracePaintings[key];
            const base=await new Promise((resolve,reject)=>cc.resources.load('art/shoulder/'+cfg.name+'/spriteFrame',
                cc.SpriteFrame,(err,img)=>err?reject(err):resolve(img)));
            return {base,art:await Canopy.load(cfg)};
        };
        const [effect,cliff,lake]=await Promise.all([PineWind.load('terrace-breeze'),load('cliff'),load('lake')]);
        const sets={cliff,lake};
        let instance=null,age=0,paused=false,manual=false,reduced=false,previous=performance.now();
        let shown='',oldTime=-1,oldWidth=0,oldHeight=0;
        const hidden=new Map();
        function scenic(on){
            if(on===!shield.hidden)return;
            shield.hidden=!on;
            if(on && instance){
                let node=instance.room.node;
                while(node.parent&&node.parent!==cc.director.getScene()){
                    for(const sibling of node.parent.children){
                        if(!sibling.active||sibling===node||!sibling.getComponent('cc.UITransform'))continue;
                        const opacity=sibling.getComponent('cc.UIOpacity')??sibling.addComponent('cc.UIOpacity');
                        hidden.set(opacity,opacity.opacity);
                        opacity.opacity=0;
                    }
                    node=node.parent;
                }
            }else{
                for(const [opacity,original] of hidden)if(opacity.isValid)opacity.opacity=original;
                hidden.clear();
            }
            view.setAttribute('aria-pressed',on);
            view.textContent=on?'返回战斗':'只看场景';
        }
        function update(){
            const now=performance.now();
            const dt=Math.min(.1,(now-previous)/1000);
            previous=now;
            const battle=director.renderer.shoulder;
            if(!battle?.backdrop.node.activeInHierarchy||director.game.phase!=='battle'){
                if(instance){scenic(false);instance.dispose();instance=null}
                return;
            }
            const {base,art}=sets[zone];
            if(instance&&(instance.battle!==battle||instance.frame!==base)){
                instance.dispose();instance=null;
            }
            // The preview pins one environment for the same encounter. The ordinary
            // renderer can refresh the source SpriteFrame after a card is played.
            if(battle.backdrop.spriteFrame!==base){
                battle.backdrop.spriteFrame=base;
                if(battle.currentWindow)battle.fit(battle.currentWindow);
            }
            if(!instance){instance=new PineWind(battle,effect,art);shown='';}
            if(reduced!==!!director.ui.reduced){reduced=!!director.ui.reduced;showState()}
            if(!manual&&!paused&&!reduced&&!document.hidden)age+=dt;
            const next=reduced?'still':look;
            const {width,height}=instance.surface;
            if(shown===next&&(next==='still'||oldTime===age)&&width===oldWidth&&height===oldHeight)return;
            shown=next;oldTime=age;oldWidth=width;oldHeight=height;
            instance.update(age,next);
        }
        function showState(){
            for(const btn of controls.querySelectorAll('[data-zone]'))
                btn.setAttribute('aria-pressed',zone===btn.dataset.zone);
            for(const btn of controls.querySelectorAll('[data-look]'))
                btn.setAttribute('aria-pressed',(reduced?'still':look)===btn.dataset.look);
            freeze.textContent=reduced?'已减少动态':paused?'继续环境':'暂停环境';
            freeze.disabled=reduced||look==='still';
            document.title=terracePaintings[zone].label+' · 星辉高台';
        }
        function select(k){
            if(k in sets)zone=k;
            else if(['still','breeze'].includes(k))look=k;
            else return;
            url();showState();
        }
        controls.replaceChildren();
        function button(text,action){
            const btn=document.createElement('button');btn.textContent=text;
            btn.onclick=()=>{action();btn.blur()};controls.append(btn);return btn;
        }
        for(const [key,cfg] of Object.entries(terracePaintings))button(cfg.label,()=>select(key)).dataset.zone=key;
        for(const [key,name] of [['still','原画'],['breeze','微风']])button(name,()=>select(key)).dataset.look=key;
        const view=button('只看场景',()=>scenic(shield.hidden));
        const freeze=button('暂停环境',()=>{paused=!paused;showState()});
        button('收起 H',()=>controls.hidden=true);
        window.addEventListener('keydown',e=>{
            if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
            const k={KeyB:'cliff',KeyC:'lake',Digit0:'still',Digit1:'breeze'}[e.code];
            if(k)select(k);
            else if(e.code==='KeyH')controls.hidden=!controls.hidden;
            else if(e.code==='KeyV')scenic(shield.hidden);
            else if(shield.hidden)return;
            e.preventDefault();e.stopPropagation();
        },true);
        window.addEventListener('pointerdown',e=>{
            if(controls.hidden&&e.clientY<34&&Math.abs(e.clientX-innerWidth/2)<138)controls.hidden=false;
        });
        showState();
        cc.director.on('director_before_draw',update);
        window.pineStudy={select,controls,scenic,get stage(){return instance},get age(){return age},
            get zone(){return zone},get look(){return look},seek(t){age=t;manual=true},resume(){manual=false;previous=performance.now()}};
    }catch(err){console.error(err);controls.textContent='场景载入异常'}
})();
