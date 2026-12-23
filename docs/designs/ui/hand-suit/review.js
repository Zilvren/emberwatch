(() => {
    const {set, sizes, finishes, profiles} = window.HandSuitDivider;
    const prints = window.HandSuitSamples;
    const $ = id => document.getElementById(id);
    const query = new URLSearchParams(location.search);
    const pages = {full:'整牌对照',size:'尺寸',metal:'做工',macro:'放大',deck:'四种花色',hand:'战斗手牌'};
    const suits = ['b3','21','b4','56'];
    const mode = {
        tab:Object.hasOwn(pages, query.get('view')) ? query.get('view') : 'metal',
        choice:/^[ABC][123]$/.test(query.get('v')) ? query.get('v') : 'B1',
        sample:suits.includes(query.get('card')) ? query.get('card') : 'b3',
        original:false
    };
    const exporting = query.has('export');
    if (exporting) document.body.classList.add('export');
    $('empty').checked = query.has('blank') ? query.get('blank') === '1' : ['metal','size','macro','hand'].includes(mode.tab);

    function card(id, version, scale) {
        const print = prints[id];
        const stage = document.createElement('div');
        stage.className = 'stage';
        stage.style.cssText = 'width:'+224*scale+'px;height:'+340*scale+'px;--scale:'+scale;
        const [col, row, intensity] = print.cloth;
        const p = print.cell, count = print.sheet === 'foundation'?2:3;
        const style = [
            '--tile:'+(-96*col)+'px '+(-154*row)+'px',
            '--fabric-y:'+(-154*row)+'px',
            '--lit:'+intensity,
            '--grade:'+['#bcb4ab','#9bbfd9','#e8c17a'][col],
            '--art:url("../../../../assets/resources/art/suit-paintings/'+print.sheet+'.png")',
            '--sheet:'+count*100+'% '+count*100+'%',
            '--pos:'+(p%count)*100/(count-1)+'% '+Math.floor(p/count)*100/(count-1)+'%'
        ].join(';');
        stage.innerHTML='<div class="card"><span class="stone"></span><span class="art"><i></i></span>'+
            '<span class="frame"></span>'+(row===2?'<span class="shadow"></span>':'')+
            '<span class="cloth"></span><span class="badge"></span><span class="divider"></span>'+
            '<span class="title"></span><span class="type"></span><span class="effect"></span><span class="detail"></span></div>';
        const el=stage.firstElementChild;
        el.style.cssText=style;
        for(const [field,value] of Object.entries({badge:print.cost,title:print.title,type:print.type,effect:print.effect,detail:print.description}))
            el.querySelector('.'+field).textContent=value;
        const v=mode.original?'00':version;
        set(el.querySelector('.divider'),print.suit,v);

        return stage;
    }
    function label(code, description, name) {
        const box=document.createElement('div');
        box.className=name;
        box.innerHTML='<b></b><em></em>';
        box.firstChild.textContent=code;
        box.lastChild.textContent=description;
        return box;
    }
    function pick(el, code, id) {
        if (code==='00') return;
        el.dataset.pick=code;
        el.tabIndex=0;
        el.setAttribute('role','button');
        el.onclick=()=>{if(id) mode.sample=id;mode.choice=code;mode.tab=id?'full':'deck';if(!blankOverride) $('empty').checked=false;render()};
        el.onkeydown=e=>{if(e.key==='Enter') el.click()};
    }
    function full() {
        const row=document.createElement('div');
        row.className='row';
        for (const letter of ['0',...Object.keys(sizes)]) {
            const code=letter==='0'?'00':letter+mode.choice[1];
            const f=document.createElement('figure');
            f.append(card(mode.sample,code,1.51),label(code,code==='00'?'原菱形':sizes[letter]+' px','legend'));
            pick(f,code);
            row.append(f);
        }
        return row;
    }
    function details(isSize) {
        const group=document.createElement('div');
        group.className='group';
        const codes=['00',...(isSize ? Object.keys(sizes).map(k=>k+mode.choice[1]) : Object.keys(finishes).map(k=>mode.choice[0]+k))];
        for (const code of codes) {
            const row=document.createElement('div');
            row.className='detail-row';
            const desc=code==='00'?'原菱形':isSize?sizes[code[0]]+' px':finishes[code[1]];
            row.append(label(code,desc,'stamp'));
            for(const id of suits) {
                const crop=document.createElement('div');
                crop.className='crop';
                crop.append(card(id,code,mode.tab==='macro'?7.25:3.1));
                pick(crop,code);
                row.append(crop);
            }
            group.append(row);
        }
        return group;
    }
    function deck() {
        const row=document.createElement('div');
        row.className='row';
        for (const id of ['b1',...suits]){
            const tile=document.createElement('figure');
            const print=prints[id];
            tile.append(card(id,mode.choice,1.225),label('',profiles[print.suit]?.name??'无花色','legend'));
            if(print.suit) pick(tile,mode.choice,id);
            row.append(tile);
        }
        return row;
    }
    function hand() {
        const group=document.createElement('div');
        group.className='group';
        const frame=window.HandSuitFan;
        const lineup=['b1','b3','21','b4','56','b2'];
        const dense=['b1','b3','21','b4','56','b2','04','22','40','57'];
        for(const n of [6,10]) {
            const row=document.createElement('div');
            row.className='hand-row';
            const cards=document.createElement('div');
            cards.className='fan';
            for(const [i,[x,y,angle]] of frame[n].entries()) {
                const tile=card(n===6?lineup[i]:dense[i],mode.choice,1);
                tile.style.left='calc(50% + '+x*frame.scale+'px)';
                tile.style.bottom=(y*frame.scale)+'px';
                tile.style.transform='translate(-50%,50%) rotate('+(-angle)+'deg) scale('+
                    (frame.scale*frame.width/224)+','+(frame.scale*frame.height/340)+')';
                cards.append(tile);
            }
            row.append(label(n+' 张',n===6?'常规手牌':'满手牌','stamp'),cards);
            group.append(row);
        }
        return group;
    }
    function tabs(id, entries, select) {
        for(const [value,text] of Object.entries(entries)) {
            const btn=document.createElement('button');
            btn.textContent=text;
            btn.dataset.val=value;
            btn.onclick=()=>{select(value);render()};
            $(id).append(btn);
        }
    }
    tabs('tabs',pages,s=>{
        mode.tab=s;
        if(!blankOverride) $('empty').checked=['metal','size','macro','hand'].includes(s);
    });
    tabs('sizes',Object.fromEntries(Object.entries(sizes).map(([k,v])=>[k,k+'  '+v+' px'])),s=>mode.choice=s+mode.choice[1]);
    tabs('materials',Object.fromEntries(Object.entries(finishes).map(([k,v])=>[k,k+'  '+v])),s=>mode.choice=mode.choice[0]+s);
    let blankOverride=false;
    $('empty').onchange=()=>{blankOverride=true;render()};
    function fit() {
        const f=$('canvas').clientWidth/1536;
        $('plate').style.transform='scale('+f+')';
        $('canvas').style.height=Math.ceil(f*$('plate').offsetHeight)+'px';
    }
    function render() {
        const {tab,choice}=mode;
        const size=sizes[choice[0]],material=finishes[choice[1]];
        const plate=$('plate');
        plate.dataset.mode=tab;
        plate.dataset.empty=$('empty').checked;
        const text={
            full:['手牌模板 · 花色尺寸', material+'　 /　 '+prints[mode.sample].title, '保留原分隔线，依次放大中央花色。','00    →    A    →    B    →    C'],
            size:['花色尺寸', material+'　 /　 局部放大', '只改变图案大小。四列依次为黑桃、方片、梅花、红桃。','224 × 340  基准牌面'],
            metal:['旧铜花色 · 做工对比',size+' px　 /　 局部放大','同一块旧铜，比较镂空、内凹和隆起的受光。','♠　 ♦　 ♣　 ♥'],
            macro:['旧铜花色 · 局部放大',size+' px　 /　 同色对照','原菱形与三种花色做工共用同一挂点。','黑桃　　方片　　梅花　　红桃'],
            hand:['战斗手牌 · '+choice,material+'　 /　 '+size+' px','沿用 1440 × 900 战斗手牌排布，按原比例截取下沿。','模板试配'],
            deck:['手牌模板 · '+choice,material+'　 /　 '+size+' px','无花色沿用小菱形。有花色时，分隔线中央直接显示当前花色。','四面骰　 /　 普通灰']
        }[tab];
        for(const [i,s] of ['h1','header p','footer span','footer b'].entries()) plate.querySelector(s).textContent=text[i];
        $('preview').replaceChildren(tab==='full'?full():tab==='deck'?deck():tab==='hand'?hand():details(tab==='size'));
        for(const [id,key] of Object.entries({tabs:tab,sizes:choice[0],materials:choice[1]})) {
            for(const button of $(id).children) button.setAttribute('aria-pressed',String(button.dataset.val===key));
        }
        $('result').textContent=mode.original?'00　原版':choice+'　'+size+' px · '+material;
        if(!exporting){
            const url=new URL(location.href);
            for(const [key,val] of Object.entries({view:tab,v:choice,card:mode.sample,blank:Number($('empty').checked)}))
                url.searchParams.set(key,String(val));
            history.replaceState(null,'',url.href);
        }
        fit();
    }
    window.addEventListener('resize',fit);
    window.addEventListener('keydown',e=>{
        if(e.code!=='Space'||e.target.matches('input, button, a'))return;
        e.preventDefault();
        if(!mode.original){mode.original=true;render()}
    });
    const release=()=>{if(mode.original){mode.original=false;render()}};
    window.addEventListener('keyup',e=>{if(e.code==='Space')release()});
    window.addEventListener('blur',release);
    render();
    document.fonts.ready.then(fit);
})();
