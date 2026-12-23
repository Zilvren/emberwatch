const viewport=document.querySelector('#viewport'),stage=document.querySelector('#stage'),hint=document.querySelector('#hint');
const choices=['00','A','B','C'];
let size=innerWidth<950?'phone':'desk', choice='B';
const glyphs={
    day:'<path d="M13 2a10 10 0 1 0 9 14A9 9 0 0 1 13 2Z"/><path fill="currentColor" stroke="none" d="M18 2l1.4 4.5L23 8l-3.6 1.4L18 14l-1.4-4.6L13 8l3.6-1.5Z"/>',
    stock:'<path d="m3 7 9-4 9 4v11l-9 4-9-4ZM3 7l9 4 9-4m-9 4v11M7.5 5l9 4v5"/>',
    clear:'<path d="M4 21V9l8-7 8 7v12H4Zm4 0V11l4-3.5 4 3.5v10"/>',
    audio:'<path d="M3 9h4l5-5v16l-5-5H3ZM16 9q3 3 0 6m3-9q6 6 0 12"/>',
    settings:'<path d="m10 2-.6 2.5L7 5.7l-2.6-.4-2 3.5 1.9 2v2.4l-1.9 2 2 3.5 2.6-.4 2.4 1.2.6 2.5h4l.6-2.5 2.4-1.2 2.6.4 2-3.5-1.9-2v-2.4l1.9-2-2-3.5-2.6.4-2.4-1.2L14 2Z"/><circle cx="12" cy="12" r="3.5"/>'
};
const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">'+glyphs[id]+'</svg>';
const pin='<svg class="pin" aria-hidden="true" viewBox="0 0 20 20"><path d="M10 2L16 10 10 18 4 10Z" fill="#151927" stroke="currentColor"/><path d="M10 5L13 10 10 15 7 10Z" fill="currentColor"/></svg>';
const portal=`<svg viewBox="0 0 254 96" aria-hidden="true" fill="none" stroke="var(--mark)">
<defs>
<linearGradient id="stone" x2="0" y2="1"><stop stop-color="#302c32"/><stop offset=".46" stop-color="#191a26"/><stop offset="1" stop-color="#10131e"/></linearGradient>
<linearGradient id="rim"><stop stop-color="#a68a61"/><stop offset=".5" stop-color="#fff0bd"/><stop offset="1" stop-color="#ae8a55"/></linearGradient>
<g id="edge"><path d="M20 19H110L127 8 144 19H234L250 48 234 77H20L4 48Z"/></g>
</defs>
<use href="#edge" fill="url(#stone)" fill-opacity=".94" stroke="url(#rim)" stroke-width="1.6"/>
<use href="#edge" transform="translate(8 5)scale(.937 .895)" opacity=".38"/>
<path d="M67 19H110L127 8 144 19H187M97 77H157" stroke-width="1.5"/>
<path d="M119 18L127 5 135 18 127 25Z" fill="#141522"/>
<path d="M127 9L129 16 134 18 129 19 127 25 125 19 120 18 125 16Z" fill="#ffdf99" stroke="none"/>
<path d="M25 38L32 48 25 58M229 38L222 48 229 58" stroke-width="1.6"/>
<path d="M18 48l4-5 4 5-4 5ZM228 48l4-5 4 5-4 5Z" fill="var(--mark)" stroke="none"/>
</svg>`;
function fit(){
    const {width,height}=layouts[size];
    const available=document.querySelector('main').clientWidth;
    const compact=innerHeight<560 && innerWidth>innerHeight;
    const k=Math.min(1,available/width,Math.max(.4,(innerHeight-(compact?46:146))/height));
    viewport.style.width=width*k+'px';viewport.style.height=height*k+'px';
    stage.style.transform='scale('+k+')';
}
function render(){
    const {width,height,stats,stations}=layouts[size];
    stage.style.width=width+'px';stage.style.height=height+'px';stage.className=size+' '+choice;
    stage.style.backgroundImage='url('+size+'-'+(choice==='00'?'00':'world')+'.jpg)';
    hint.textContent=choice==='00'?'当前游戏截图':'首屏试稿　·　点选入口检查反馈';
    const fields=stats.map((s,i)=>'<span class="stat">'+icon(['day','stock','clear'][i])+s+'</span>').join('');
    stage.innerHTML=choice==='00'?'':'<div class="hud">'+fields+'<button aria-label="声音">'+icon('audio')+'</button><button aria-label="设置">'+icon('settings')+'</button></div>';
    if(choice!=='00')for(const {id,label,hit,badge} of stations){
        const [cx,cy,w,h]=hit, [tx,ty]=badge;
        const left=cx-w/2,top=cy-h/2;
        const button=document.createElement('button');
        button.className='spot '+id;
        button.style.cssText='left:'+left*width+'px;top:'+top*height+'px;width:'+w*width+'px;height:'+h*height+'px';
        const sign=document.createElement('span');
        const gate=id==='camp-gate';
        sign.className='sign '+(gate?'portal':'station');
        sign.style.left=(tx-left)*width+'px';sign.style.top=(ty-top)*height+'px';
        sign.innerHTML=(gate?portal:pin)+label;
        button.append(sign);stage.append(button);
    }
    document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.choice===choice||b.dataset.size===size)));
    fit();
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
    if(b.dataset.choice)choice=b.dataset.choice;else size=b.dataset.size;
    render();
});
stage.onclick=event=>{
    const b=event.target.closest('button');
    stage.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
    hint.textContent=b?'选中　·　'+(b.getAttribute('aria-label')||b.textContent.trim()):'首屏试稿　·　点选入口检查反馈';
};
window.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
    choice=choices[(choices.indexOf(choice)+(e.key==='ArrowRight'?1:3))%4];
    render();
};
window.onresize=fit;render();
