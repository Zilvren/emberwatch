const $=s=>document.querySelector(s);
const params=new URLSearchParams(location.search);
$('#back').href='../camp-gate-labels/index.html#'+(params.get('camp')==='night'?'night':'day');
// Blank slots serve only to check composition. They own no common scene or hero.
const roster=[magician,...[2,3,4].map(n=>({name:'职业预留 '+n,background:null,figure:null,preview:true}))];
// Preview-only image overrides. No upload, save, or game data mutation.
const previews=new Map();
function paintBackground(role){
    const src=previews.get(role)||role.background;
    $('#background').style.backgroundImage=src?'url("'+src+'")':'none';
    $('#resetArt').hidden=!previews.has(role);
    $('main').classList.toggle('hasArt',!!src);
}
function releasePreview(role){
    if(previews.has(role))URL.revokeObjectURL(previews.get(role));
    previews.delete(role);
}
$('#tryArt').onclick=()=>$('#artFile').click();
$('#artFile').onchange=async e=>{
    const role=roster[current],file=e.target.files[0];
    if(!file)return;
    e.target.value='';
    const src=URL.createObjectURL(file);
    const img=new Image();img.src=src;
    try{await img.decode()}
    catch{URL.revokeObjectURL(src);alert('无法读取图片，请选择 PNG、JPEG 或 WebP 图片。');return}
    releasePreview(role);
    previews.set(role,src);
    if(role===roster[current])paintBackground(role);
};
$('#resetArt').onclick=()=>{releasePreview(roster[current]);paintBackground(roster[current])};
const paths={
 hp:'M12 20 3 11C-2 3 8 0 12 6c4-6 14-3 9 5Z',
 total:'M2 8l10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
 draw:'m5 18-3-11 8-3 1 3M9 5l11-2 2 15-11 2Zm5 6 2-3 2.5 3-2 3Z'
};
let current=0,design='C3';
const symbol=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const portrait='<span class="portrait" aria-hidden="true"></span>';
const placeholder='<svg class="unknown" viewBox="0 0 64 64" aria-hidden="true"><path d="M8 56q1-10 14-14l3-3q-9-13-4-22a12 12 0 0 1 22 0q5 9-4 22l3 3q13 4 14 14M12 56h40" stroke="currentColor" stroke-width="1.4" fill="#1f222a"/></svg>';
const art=key=>'<span class="art '+key+'" aria-hidden="true"></span>';
const total=c=>c.deck.reduce((n,card)=>n+card.count,0);
function renderProfile(c){
    const el=$('#profile');
    if(folio.active(design))return folio.profile(el,c);
    if(c.preview){
        el.innerHTML='<h2>'+c.name+'</h2><p>此处将随职业切换专属背景、立绘和职业介绍。</p>';
        return;
    }
    const values=[['hp','初始生命',c.hp],['draw','每回合抽牌',c.draw+' 张'],['total','初始牌组',total(c)+' 张']];
    el.innerHTML='<h2>'+c.name+'</h2><p>'+c.intro+'</p><dl>'+values.map(([key,label,value])=>
        '<div><dt>'+symbol(key)+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>';
}
function renderFeatures(c){
    const el=$('#features');
    el.replaceChildren();
    if(c.preview)return;
    if(folio.active(design))return folio.features(el,c,showDetails);
    const heading=document.createElement('h3');
    heading.textContent=design==='C'?'起始配置':'职业特色';
    el.append(heading);
    const makeRow=(code,title,copy)=>{
        const btn=document.createElement('button');
        btn.className='feature';
        btn.innerHTML=art(code)+'<span><b>'+title+'</b><small>'+copy+'</small></span>';
        btn.onclick=()=>showDetails(code);
        el.append(btn);
    };
    makeRow('die',c.relic.name,'每回合掷骰定花色。<br>同花色可触发当令效果。');
    if(design==='C'){
        const row=document.createElement('div');row.className='miniDeck';
        for(const card of c.deck){
            const button=document.createElement('button');
            button.innerHTML=art(card.code)+'<small>'+card.name+'</small><b>× '+card.count+'</b>';
            button.onclick=()=>showDetails(card.code);
            row.append(button);
        }
        el.append(row);
    }else{
        for(const card of c.deck.filter(x=>x.suit)){
            const copy=card.text.replace(/([，。])(?=.)/,'$1<br>').replace(/\d+/g,' $& ');
            makeRow(card.code,card.name+' <em>'+card.suit+'</em>',copy);
        }
    }
}
function renderRoster(){
    $('#roster').replaceChildren();
    roster.forEach((c,i)=>{
        const b=document.createElement('button');
        b.setAttribute('aria-label',c.name);b.setAttribute('aria-pressed',String(i===current));
        b.innerHTML=c.preview?placeholder:portrait;
        b.onclick=()=>{select(i);$('#roster').children[i].focus({preventScroll:true})};
        $('#roster').append(b);
    });
}
function select(index){
    current=index;
    const c=roster[index];
    paintBackground(c);
    if(c.figure)$('#figure').src=c.figure;else $('#figure').removeAttribute('src');
    $('main').classList.toggle('empty',!c.figure);
    $('main').style.setProperty('--ink',c.accent||'#e6c18c');
    $('#deck').disabled=$('#choose').disabled=!!c.preview;
    renderProfile(c);renderFeatures(c);renderRoster();
}
const dialog=$('dialog');
function showDetails(key){
    const c=roster[current];if(c.preview)return;
    if(folio.active(design)&&key==='die'){
        folio.relicDetail($('#info'),c);
        dialog.showModal();
        return;
    }
    const deck=key==='deck';
    const relic=key==='die';
    const cards=c.deck.filter(card=>deck||card.code===key);
    const line=(name,code,copy)=>'<div class="detail">'+art(code)+'<div><b>'+name+'</b><small>'+copy+'</small></div></div>';
    let title=deck?'初始牌组 · '+total(c)+' 张':relic?'固有遗物':'起始牌';
    let content=relic?line(c.relic.name,'die',c.relic.effect):cards.map(card=>line(card.name+' '+card.suit+'　× '+card.count,card.code,card.cost+' 费　'+card.text)).join('');
    if(key==='confirm'){
        title='已选职业 · '+c.name;
        content='<p>下一步为出发准备，选择入场投入与随行遗物。</p><small>本次评审止于选人，不消耗物资或更改存档。</small>';
    }
    $('#info').innerHTML='<h2 id="detailTitle">'+title+'</h2>'+content;
    dialog.showModal();
}
function setDesign(key){
    design=key;$('main').dataset.design=key;
    $('main').classList.toggle('folio',folio.active(key));
    $('#deck').hidden=folio.active(key);
    document.querySelectorAll('nav [data-design]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.design===key)));
    select(current);
}
for(const b of document.querySelectorAll('nav [data-design]'))b.onclick=()=>setDesign(b.dataset.design);
$('#toggle').onclick=()=>{
 const hidden=$('main').classList.toggle('noFigure');
 $('#toggle').setAttribute('aria-pressed',String(!hidden));
};
$('#deck').onclick=()=>showDetails('deck');
$('#choose').onclick=()=>showDetails('confirm');
$('.close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
window.onkeydown=e=>{
    if(dialog.open)return;
    if(e.key==='Escape')$('#back').click();
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();select((current+roster.length+(e.key==='ArrowRight'?1:-1))%roster.length);
    }
};
setDesign(design);
