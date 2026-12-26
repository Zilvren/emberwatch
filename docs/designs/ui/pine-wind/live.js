// Review-only bootstrap for the built Pink game. Native Room is the only affected layer.
(async()=>{
    const q=new URLSearchParams(location.search);
    const keys=Object.keys(groveLooks);
    const controls=document.createElement('nav');
    document.body.append(controls);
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
    controls.textContent='正在载入林间空地…';
    let look=keys.includes(q.get('wind'))?q.get('wind'):'breeze';
    function url(){
        history.replaceState(null,'','?'+new URLSearchParams({
            seed:17,save:'off',preview:'encounter',enemy:'s01',partner:'s02',wind:look
        }));
    }
    url();
    try{
        const ready=()=>window.cc?.director?.getScene()?.getComponentInChildren('GameDirector');
        while(!ready()?.renderer?.shoulder?.backdrop.spriteFrame)await new Promise(requestAnimationFrame);
        const director=ready();
        const [effect,art]=await Promise.all([PineWind.load(),Canopy.load()]);
        let instance=null,manual=false,age=0,previous=performance.now(),paused=false,reduced=false;
        let shown='',lastTime=-1,oldWidth=0,oldHeight=0;
        function update(){
            const now=performance.now();
            const delta=Math.min(.12,(now-previous)/1000);
            previous=now;
            const current=director.renderer.shoulder;
            if(instance && instance.battle!==current){
                instance.dispose();
                instance=null;
            }
            const active=current?.backdrop.node.activeInHierarchy && director.game.phase==='battle';
            if(!active||current.backdrop.spriteFrame?.name!=='surface'){
                if(instance){instance.dispose();instance=null}
                return;
            }
            if(!instance){instance=new PineWind(current,effect,art);shown='';}
            if(reduced!==!!director.ui.reduced){
                reduced=!!director.ui.reduced;
                showState();
            }
            if(!manual&&!paused&&!reduced&&!document.hidden)age+=delta;
            const next=reduced?'still':look;
            const {width,height}=instance.surface;
            if(shown===next && (age===lastTime || next==='still') && width===oldWidth && height===oldHeight)return;
            shown=next;lastTime=age;oldWidth=width;oldHeight=height;
            instance.update(age,next);
        }
        function showState(){
            for(const btn of controls.querySelectorAll('[data-look]')){
                btn.setAttribute('aria-pressed',(reduced?'still':look)===btn.dataset.look);
            }
            freeze.textContent=reduced?'已减少动态':paused?'继续环境':'暂停环境';
            freeze.disabled=reduced;
            document.title='A01 · '+groveLooks[reduced?'still':look].title;
        }
        function select(key){
            if(!keys.includes(key))return;
            look=key;
            url();showState();
        }
        controls.replaceChildren();
        function button(text,action){
            const btn=document.createElement('button');
            btn.textContent=text;btn.onclick=()=>{action();btn.blur()};
            controls.append(btn);
            return btn;
        }
        for(const key of keys)button(groveLooks[key].title,()=>select(key)).dataset.look=key;
        const freeze=button('暂停环境',()=>{paused=!paused;showState()});
        button('收起 H',()=>controls.hidden=true);
        window.addEventListener('keydown',e=>{
            if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
            const idx=['Digit0','KeyA','KeyB','KeyC'].indexOf(e.code);
            if(idx>=0)select(keys[idx]);
            else if(e.code==='KeyH')controls.hidden=!controls.hidden;
            else return;
            e.preventDefault();e.stopPropagation();
        },true);
        window.addEventListener('pointerdown',e=>{
            if(controls.hidden&&e.clientY<34&&Math.abs(e.clientX-innerWidth/2)<130)controls.hidden=false;
        });
        showState();
        cc.director.on('director_before_draw',update);
        window.pineStudy={select,controls,keys,get stage(){return instance},get age(){return age},
            get look(){return look},seek(t){age=t;manual=true},resume(){manual=false;previous=performance.now()}};
    }catch(err){console.error(err);controls.textContent='林间空地加载失败'}
})();
