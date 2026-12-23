const camp=document.querySelector('#camp'),view=document.querySelector('#view'),message=document.querySelector('#message');
let size=innerWidth>960?'desk':'phone', id='B';
const variants=['00','A','B','C'];
const route=['journal','skills','keeper','warehouse'];
const stations=Object.fromEntries(layouts.desk.stations.map(s=>[s.id.slice(5),s.label]));
const note={'00':'当前游戏画面',A:'所有入口沿左侧排列',B:'左手管理营地，右手出发',C:'物件和名字都可以点选'};
function action(key){
    const gate=key==='gate';
    const glyph=gate&&id==='C'?glint:icon(key);
    return '<button class="station '+key+'" data-key="'+key+'"><span class="line">'+glyph+'<span>'+stations[key]+'</span>'+(gate?arrow:'')+'</span></button>';
}
function render(){
    const {stats,width,height}=layouts[size];
    const h=1440*height/width;
    camp.className=size+' mode'+id;
    camp.style.height=h+'px';
    const old=id==='00';
    camp.style.backgroundImage='url('+(old?'../camp-first-screen/'+size+'-00.jpg':'night.png')+')';
    const controls='<div class="tools"><button aria-label="声音" data-key="audio">'+icon('audio')+'</button><button aria-label="设置" data-key="settings">'+icon('settings')+'</button></div>';
    const info='<div class="stats">'+stats.map(s=>'<span>'+s+'</span>').join('')+'</div>';
    const links='<div class="links">'+route.map(action).join('')+'</div>';
    camp.innerHTML=old?'':'<div class="shade"></div><div class="brand">'+title+info+'</div>'+controls+
        '<div class="menu">'+action('gate')+links+'</div>';
    document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.size===size||b.dataset.id===id)));
    message.textContent=note[id];
    fit();
}
function fit(){
    const h=parseFloat(camp.style.height);
    const available=innerHeight-(innerHeight<=545?52:162);
    const k=Math.min(document.body.clientWidth/1440,Math.max(.19,available/h));
    view.style.width=k*1440+'px';view.style.height=k*h+'px';camp.style.transform='scale('+k+')';
}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>{
    if(b.dataset.id)id=b.dataset.id;else size=b.dataset.size;
    render();
};
camp.onclick=e=>{
    const picked=e.target.closest('button');
    for(const b of camp.querySelectorAll('button'))b.classList.toggle('picked',b===picked);
    message.textContent=picked?'已选　·　'+(stations[picked.dataset.key]||picked.ariaLabel):note[id];
};
window.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();id=variants[(variants.indexOf(id)+(e.key==='ArrowRight'?1:3))%4];render();
};
window.onresize=fit;render();
