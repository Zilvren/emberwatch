// The roster and the illustration layers are shared with the comparison views.
const folio=(()=>{
    const ornament=`<svg class="trick" viewBox="0 0 300 34" aria-hidden="true" fill="none" stroke="currentColor">
        <path d="M0 17h112l12-4 10 4-10 4-12-4m22 0h32m0 0 10-4 12 4-12 4-10-4m22 0h112" stroke-width=".85"/>
        <path d="m150 2 4 11 10 4-10 4-4 11-4-11-10-4 10-4Z"/>
        <path d="M150 7v10h10l-8 2-2 8V17h-10l8-2Z" fill="currentColor"/>
    </svg>`;
    function profile(el,role){
        if(role.preview){
            el.innerHTML='<h2>'+role.name+'</h2><p>此页仅供试放角色背景</p>';
            return;
        }
        el.innerHTML=`<div class="titleBlock">
          <span class="subtitle" lang="en">${role.subtitle||''}</span>
          <h2>${role.name}</h2>${ornament}
        </div>
        <p>${role.intro}</p>
        <div class="facts">生命 <b>${role.hp}</b><i></i>每回合抽 <b>${role.draw}</b> 张</div>`;
    }
    function features(el,role,show){
        el.innerHTML=`<button class="keepsake" aria-label="查看固有遗物 ${role.relic.name}">
            <span class="art die" aria-hidden="true"></span>
            <span><small>固有遗物</small><b>${role.relic.name}</b></span>
        </button>
        <p class="rule">${role.summary}</p>`;
        el.querySelector('.keepsake').onclick=()=>show('die');
    }
    function relicDetail(el,role){
        el.innerHTML='<h2 id="detailTitle">固有遗物 · '+role.relic.name+'</h2><div class="detail"><span class="art die"></span><p>'+role.relic.effect+'</p></div>';
    }
    return {active:key=>key==='C3'||key==='C3v',profile,features,relicDetail};
})();
