/* global catalog, released, suggestions */
'use strict';
const $ = id => document.getElementById(id);
const groups = Object.keys(catalog);
const names = {3:'守势与流转',4:'破甲与锋刃',5:'清算与换防',6:'护甲与反制',7:'守势与转机',8:'时序与赌局',9:'虚招与变色',10:'回响与终幕'};
const type = {skill:'技能',attack:'攻击',power:'能力'}, grade = {common:'普通',rare:'稀有',scarce:'罕见'};
const inventory = groups.flatMap(n => catalog[n].map((entry,i) => ({...entry,n,i})));
const key = 'the-end-suit-paintings-20261226';
const values = ['00','A','B','C'];
let current = groups.includes(location.hash.slice(1)) ? location.hash.slice(1) : groups[0];
let picks = {}, saved = true;
let inAlbum = location.hash === '#album';
try { picks = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { saved = false; }
const label = n => n === '3' ? '3B' : n;
const selected = () => inventory.filter(c => values.includes(picks[c.code]));
function el(tag, className, text) {
    const result = document.createElement(tag);
    if (className) result.className = className;
    if (text) result.textContent = text;
    return result;
}
function setBatch(n) {
    inAlbum = false;
    current = n;
    $('search').value = '';
    try { history.replaceState(null,'','#'+n); } catch { location.hash = n; }
    render();
    window.scrollTo(0,0);
}

function showAlbum(){
    const fixed = typeof released === 'undefined' ? [] : released;
    const list = [...inventory,...fixed].sort((a,b) => {
        const rank = id => id.startsWith('B') ? +id[1]-5 : +id;
        return rank(a.code)-rank(b.code);
    });
    const stage = $('stage');
    stage.className='album';
    stage.replaceChildren();
    $('heading').textContent='全册速览　·　'+list.length+' 张';
    $('note').textContent='历史对照。未选牌显示当时的建议搭配，已选牌标出 ✓ 。实际采用版本请看正式图集。';
    $('foot').textContent='速览仅供比较，建议搭配不会写入你的选择。';
    for(const row of list){
        const choice=values.includes(picks[row.code]) ? picks[row.code] : null;
        const v=row.n ? choice || suggestions[row.code] || 'A' : '00';
        const btn = el('button'), image = el('img'), details = el('small');
        image.src='thumbnails/'+row.code+'-'+v+'.jpg';
        image.alt=row.name;
        details.append(el('b',null,row.code),'　',row.n ? (choice?'✓ ':'')+v : '正式');
        btn.append(image,details);
        if(!row.n){
            btn.disabled=true;
            btn.dataset.fixed='yes';
        }else{
            btn.onclick=()=>{
                $('view').value='cards';
                $('compare').value=v==='00'?'00AB':'AB';
                setBatch(row.n);
                const target=document.querySelector('[data-card="'+row.code+'"][data-value="'+v+'"]');
                target.closest('article').scrollIntoView({block:'center'});
                target.focus({preventScroll:true});
            };
        }
        stage.append(btn);
    }
}
function counter() {
    $('count').textContent = inventory.length + ' 张卡牌　·　' + inventory.reduce((n,c)=>n+(c.C?3:2),0) +
        ' 个候选　·　已选 ' + selected().length + ' 张' + (saved ? '' : '　·　仅本页临时保存');
}
function pick(code, version) {
    if (picks[code] === version) delete picks[code]; else picks[code] = version;
    try { localStorage.setItem(key, JSON.stringify(picks)); } catch { saved = false; }
    counter();
    if ($('compare').value === 'chosen') return render();
    document.querySelectorAll('[data-card="' + code + '"]').forEach(b =>
        b.setAttribute('aria-pressed',picks[code] === b.dataset.value));
}
function dialog(src, caption) {
    const list = !src;
    $('caption').textContent = caption;
    $('zoom').hidden = $('open').hidden = list;
    $('text').hidden = $('copy').hidden = !list;
    if (list) {
        $('text').value = selected().map(c=>c.code+' '+c.name+' '+picks[c.code]).join('\n') || '点击卡面下方的版本名即可选择。';
        $('copy').disabled = !selected().length;
        $('copy').textContent = '复制';
    } else {
        $('zoom').src = $('open').href = src;
        $('zoom').alt = caption;
    }
    $('modal').showModal();
}
function imageButton(src, caption, kind, slot) {
    const button = el('button',kind), img = el('img');
    button.setAttribute('aria-label','放大 '+caption);
    img.src = src;
    img.alt = caption;
    if (kind === 'frame') button.style.setProperty('--x', (-(44+456*slot)/440*100)+'%');
    button.append(img);
    button.onclick=()=>dialog(src,caption);
    return button;
}
function card(c, variants, art) {
    const article = el('article'), head = el('div','cap'), name = el('strong');
    name.append(el('b',null,c.code),c.name);
    head.append(name,el('small',null,grade[c.rarity]+' · '+type[c.type]));
    const choices = el('div','choices');
    choices.style.setProperty('--cols',variants.length);
    for (const v of variants) {
        const title = v==='00' ? '旧版' : c[v];
        const src = art ? 'art/'+c.code+'-'+v+'.png' : c.n+'/view/'+v+'-desk'+Math.floor(c.i/3)+'.png';
        const figure = el('figure','choice');
        const action=el('button','pick');
        action.append(el('span', null, v),title);
        action.dataset.card=c.code;
        action.dataset.value=v;
        action.setAttribute('aria-pressed',picks[c.code] === v);
        action.onclick=()=>pick(c.code,v);
        const caption = c.name+' · '+v+' '+title+(art ? '':'　同组整卡');
        figure.append(imageButton(src,caption,art?'art':'frame',c.i%3),action);
        choices.append(figure);
    }
    article.append(head,choices);
    return article;
}
function render() {
    $('album').setAttribute('aria-pressed',inAlbum);
    $('album').textContent=inAlbum?'返回选稿':'全册速览';
    $('search').hidden=inAlbum;
    $('view').parentElement.hidden=inAlbum;
    $('previous').parentElement.hidden=inAlbum;
    const target = $('stage'), view = $('view').value, mode = $('compare').value;
    const battle = view === 'landscape' || view === 'view';
    const query = $('search').value.trim().toLowerCase();
    const chosen = mode === 'chosen';
    const versions = values.filter(v => mode.includes(v) || (v==='C' && mode.includes('AB')));
    $('scene').hidden = !battle;
    $('search').disabled = battle;
    $('compare').querySelector('[value="chosen"]').disabled = battle;
    $('previous').disabled = current===groups[0];
    $('next').disabled = current===groups.at(-1);
    for(const b of $('batch').children) b.setAttribute('aria-pressed', !inAlbum && b.dataset.group===current && !query);
    $('heading').textContent = query ? '搜索结果' : '第 '+label(current)+' 批　'+names[current];
    $('foot').textContent = '仅供选稿　·　点击图片可放大　·　选择不会修改正式游戏';
    target.replaceChildren();
    counter();
    if(inAlbum) return showAlbum();
    if (battle) {
        target.className='battle';
        const scene = $('scene').value, title = $('scene').selectedOptions[0].text;
        $('note').textContent = (view==='landscape'?'844 × 390 横屏模拟':'1440 × 900 桌面')+
            '　·　整批切换，手牌位置固定。战斗数值含敌方减伤与当令等影响，整卡页可看基础数值。';
        for(const v of versions) {
            const correction=catalog[current].find(c=>c.C);
            if(v==='C'&&!correction) continue;
            const suffix=v==='C'?'　仅 '+correction.name+' 换用 C，其余沿用 B':'';
            const figure=el('figure'), caption=label(current)+' / '+v+'　'+title+suffix;
            figure.append(el('h2','cap',caption),imageButton(current+'/'+view+'/'+v+'-'+scene+'.jpg',caption,'scene'));
            target.append(figure);
        }
    } else {
        const filtered=inventory.filter(c=>(query ? (c.name+c.code+c.A+c.B+(c.C||'')).toLowerCase().includes(query) : c.n===current) &&
            (!chosen || values.includes(picks[c.code])));
        target.className = chosen || versions.length===1 ? 'single' : '';
        $('note').textContent = '选稿已完成。00 是更新前的旧图，C 是局部修订稿。此处保留比较和本机选择，实际采用版本请看正式图集。';
        for(const c of filtered) target.append(card(c,chosen?[picks[c.code]]:versions.filter(v=>v!=='C'||c.C),view==='art'));
        if(!filtered.length) {
            const info = el('p',null,chosen?'当前范围还没有选择。切换到候选并排即可选稿。':'没有匹配的卡牌。');
            info.id='empty'; target.append(info);
        }
    }
}
for(const n of groups) {
    const b=el('button');
    b.dataset.group=n;
    b.append(el('b',null,label(n)),names[n]);
    b.onclick=()=>setBatch(n);
    $('batch').append(b);
}
$('search').oninput=render;
$('compare').onchange=$('scene').onchange=render;
$('view').onchange=()=>{
    if(['landscape','view'].includes($('view').value)) {
        $('search').value='';
        if($('compare').value==='chosen') $('compare').value='AB';
    }
    render();
};
$('gray').onclick=()=> $('gray').setAttribute('aria-pressed', document.body.classList.toggle('gray'));
$('families').hidden = inventory.length!==Object.keys(suggestions).length || groups.length!==8;
$('families').onclick=()=>dialog(document.body.classList.contains('gray')?'families-gray.jpg':'families.jpg','同类手牌 · 建议搭配　/　横屏模拟局部');
$('album').onclick=()=>{
    inAlbum=!inAlbum;
    try { history.replaceState(null,'',inAlbum?'#album':'#'+current); } catch { location.hash=inAlbum?'album':current; }
    render();
};
$('picks').onclick=()=>dialog(null,'已选 '+selected().length+' / '+inventory.length);
$('close').onclick=()=>$('modal').close();
$('copy').onclick=async()=>{
    $('text').select();
    try { await navigator.clipboard.writeText($('text').value); $('copy').textContent='已复制'; }
    catch { $('copy').textContent='已选中，可手动复制'; }
};
$('previous').onclick=()=>setBatch(groups[groups.indexOf(current)-1]);
$('next').onclick=()=>setBatch(groups[groups.indexOf(current)+1]);
render();
