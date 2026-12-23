(() => {
    const $=id=>document.getElementById(id);
    const {make}=HandHD;
    const views={detail:'局部对照',cards:'整牌对照',logic:'前置规则',suits:'四种花色',hand:'满手对照'};
    const styles={A:'骰面嵌花',B:'中置小骰',C:'左端小骰'};
    const subjects={b3:'♠ 顺风一击','22':'♦ 换防','38':'♣ 快拨','56':'♥ 墨染'};
    const order=['b3','22','38','56'];
    const query=new URLSearchParams(location.search);
    const opt=(k,o,def)=>Object.hasOwn(o,query.get(k))?query.get(k):def;
    const cfg={
        view:opt('view',views,'detail'),style:opt('pick',styles,'A'),id:opt('card',subjects,'b3'),
        art:query.get('art')==='1',lit:query.get('lit')!=='0'
    };
    const exporting=query.has('export');
    if(exporting)document.body.classList.add('shot');
    $('art').checked=cfg.art;$('lit').checked=cfg.lit;
    const mk=(tag,cls,txt)=>{
        const n=document.createElement(tag);
        if(cls)n.className=cls;if(txt)n.textContent=txt;
        return n;
    };
    function click(n,go){
        n.setAttribute('role','button');n.tabIndex=0;n.dataset.pick='true';
        n.onclick=go;n.onkeydown=e=>{if(e.key==='Enter')go()};
    }
    function buttons(root,keys,labels,f){
        for(const key of keys) {
            const btn=mk('button','',labels(key));
            btn.value=key;
            btn.onclick=()=>{f(key);render()};
            $(root).append(btn);
        }
    }
    function stamp(code,caption){
        const n=mk('div','stamp');n.append(mk('b','',code),mk('span','',caption));return n;
    }
    function reviewStyle(pick){
        cfg.style=pick;
        if(cfg.view==='detail'||cfg.view==='cards')cfg.view='logic';
        render();
    }
    async function card(id,pick,lit,z,region=null,compact=false){
        const sample=DieSamples[id][Number(lit)];
        const condition=sample.condition;
        const c=await make({
            example:sample,version:2,scale:z,region,compact,painting:cfg.art,
            history:true,condition,conditionMount:FourSuitDie.mount(pick),
        });
        c.dataset.state=condition;
        c.dataset.mark=condition==='none'||!pick?'none':pick;
        c.dataset.card=id;c.setAttribute('aria-label',sample.title+' · '+sample.effect);
        return c;
    }
    async function tile(id,pick,lit,number,caption,scale=1.66){
        const f=mk('figure',cfg.view==='suits'?'role':'');
        const tag=mk('figcaption');
        tag.append(mk('b','',number),mk('span','',caption));
        f.append(await card(id,pick,lit,scale),tag);
        if(pick)click(f,()=>{if(cfg.view==='cards')reviewStyle(pick);else zoom(id,pick,lit)});
        return f;
    }
    const codes=['A','B','C'];
    async function details(){
        const out=['','前置未满足','前置已满足'].map(title=>mk('div','column',title));
        for(const key of codes) {
            out.push(stamp(key,styles[key]));
            for(const lit of [false,true]){
                const box=mk('div','close');
                box.append(await card(cfg.id,key,lit,4,[-2,172,228,75]));
                click(box,()=>reviewStyle(key));
                out.push(box);
            }
        }
        return out;
    }
    async function fan(){
        const p=DieFan;
        const out=[];
        // One possible ten-card hand with spades in season. Never light every suit at once.
        const ids=['b1','b3','21','b4','56','b2','22','38','b3','37'];
        for(const key of codes){
            const holder=mk('div','fan');
            out.push(stamp(key,styles[key]),holder);
            const tiles=await Promise.all(p[10].map(async([x,y,a,s=1],i)=>{
                const id=ids[i];
                const c=await card(id,key,cfg.lit&&id==='b3',2,null,true);
                c.style.width='240px';c.style.height='356px';
                c.style.left='calc(50% + '+x*p.scale+'px)';
                c.style.bottom=p.scale*y+'px';
                c.style.transform='translate(-50%,50%) rotate('+(-a)+'deg) scale('+
                    p.scale*s*p.width/224+','+p.scale*s*p.height/340+')';
                return c;
            }));
            holder.append(...tiles);
        }
        return out;
    }
    async function create(){
        const {view,id,lit,style}=cfg;
        if(view==='detail')return details();
        if(view==='cards')return Promise.all(['',...codes].map(s=>tile(id,s,lit,s||'00',styles[s]||'只看花色')));
        if(view==='logic')return Promise.all([
            tile('b1',style,false,'01','无花色 · 无前置'),
            tile('b4',style,false,'02','有花色 · 无前置'),
            tile(id,style,false,'03','有前置 · 未满足'),
            tile(id,style,true,'04','有前置 · 已满足')
        ]);
        if(view==='suits')return Promise.all(order.map(k=>tile(k,style,lit,'',DieSamples[k][0].title)));
        return fan();
    }
    function fit(){
        if($('window').classList.contains('zoom'))return;
        const fraction=$('window').clientWidth/1760;
        $('plate').style.transform='scale('+fraction+')';
        $('window').style.height=Math.ceil($('plate').offsetHeight*fraction)+'px';
    }
    let serial=0;
    const prep=FourSuitDie.prepare();
    async function render(){
        const ticket=++serial;
        document.body.dataset.ready='0';
        await prep;
        if(ticket!==serial)return;
        const {view,id,lit,style}=cfg;
        const active=lit?'已满足':'未满足', name=DieSamples[id][0].title;
        const mark=style+'　'+styles[style];
        const meta={
            detail:['四面骰 · 前置标记',name+'　 /　 B1 镂空','同一张牌，左侧条件未满足，右侧条件已满足。只有骰子的铜棱提亮。','A 已选　/　原挂点对照'],
            cards:['四面骰 · 位置对比',name+'　 /　 '+active,'00 为上一轮 B1 花色。后三张保持花色、帘布和文字位置一致。','02 圆脊旧铜'],
            logic:['四面骰 · 什么时候显示',mark,'花色表示牌的属性。只有牌本身带当令加成时，才显示四面骰。','无前置　→　有前置'],
            suits:['四面骰 · 四种花色',mark+'　 /　 '+active,'每张牌单独预览，沿用 B1 镂空形状。换防还要求接续异色当令牌。','四种独立局面'],
            hand:['四面骰 · 十张手牌',lit?'黑桃当令':'无加成示例','沿用当前 1440 × 900 手扇排布。悬停可看被挡住的标记。','同一手牌　 /　 三种挂点']
        }[view];
        const line=await create();
        if(ticket!==serial)return;
        for(const [i,sel]of ['h1','header p','footer span','footer em'].entries())$('plate').querySelector(sel).textContent=meta[i];
        $('lineup').dataset.page=view;$('lineup').replaceChildren(...line);
        for(const [k,v]of [['views',view],['pick',style],['examples',id]])
            for(const node of $(k).children)node.setAttribute('aria-pressed',String(node.value===v));
        $('lit').checked=lit;$('lit').disabled=['logic','detail'].includes(view);
        if(!exporting){
            const url=new URL(location.href);
            for (const [k,value] of Object.entries({view,pick:style,card:id,lit:+lit,art:+cfg.art}))url.searchParams.set(k,value);
            history.replaceState(null,'',url.href);
        }
        fit();
        document.body.dataset.ready='1';
    }
    buttons('views',Object.keys(views),s=>views[s],s=>cfg.view=s);
    buttons('pick',codes,s=>s+' '+styles[s],s=>{cfg.style=s;if(!['logic','suits'].includes(cfg.view))cfg.view='logic'});
    buttons('examples',order,s=>subjects[s],s=>{cfg.id=s;if(['suits','hand'].includes(cfg.view))cfg.view='detail'});
    $('art').onchange=()=>{cfg.art=$('art').checked;render()};
    $('lit').onchange=()=>{cfg.lit=$('lit').checked;render()};
    function dismiss(){
        const el=$('window');
        if(!el.classList.contains('zoom'))return;
        el.querySelector(':scope > canvas')?.remove();
        el.classList.remove('zoom');el.onclick=null;fit();
    }
    async function zoom(id,style,lit){
        const el=$('window');
        const tile=await card(id,style,lit,5);
        el.classList.add('zoom');el.style.height='auto';
        el.append(tile);
        el.scrollLeft=Math.max(0,(tile.width-el.offsetWidth)/2);
        el.scrollTop=Math.max(0,tile.height*.62-el.offsetHeight/2);
        el.onclick=e=>{if(e.target===tile||e.target===el)dismiss()};
    }
    $('save').onclick=()=>zoom(cfg.id,cfg.style,cfg.lit);
    window.addEventListener('resize',fit);
    let before;
    window.addEventListener('keydown',e=>{
        if(e.code==='Escape')dismiss();
        if(e.code!=='Space'||e.target.matches('input, button, a')||$('lit').disabled||e.repeat)return;
        e.preventDefault();before=cfg.lit;cfg.lit=!cfg.lit;render();
    });
    function release(){if(before!==undefined){cfg.lit=before;before=undefined;render()}}
    window.addEventListener('blur',release);
    window.addEventListener('keyup',e=>{if(e.code==='Space')release()});
    render().catch(e=>{$('status').textContent='加载失败，请检查模板文件。';console.error(e)});
})();
