(()=>{

    const period=3200;
    const rise=1360;
    const patterns=[
        {face:.42, rim:.32, halo:0},
        {face:.50, rim:.68, halo:.51},
        {face:.63, rim:.94, halo:.9}
    ];
    // The whole row shares a single phase, starting at the steady color on completion.
    function breath(t) {
        const tick=t%period;
        const u=tick<rise?tick/rise:(period-tick)/(period-rise);
        return (1-Math.cos(Math.PI*u))*.5;
    }
    function setupLight(svg,id,currentIndex=1,phaseSlots=order.keys()){
        if(litSuits(lamps).length!==order.length)return;
        svg.insertAdjacentHTML('afterbegin',`<defs>
            <filter id="soft${id}" x="-100%" y="-90%" width="300%" height="280%" color-interpolation-filters="sRGB">
              <feGaussianBlur stdDeviation="3.3"/>
            </filter>
            <linearGradient id="amber${id}" x1="0" y1="0" x2="0" y2="1">
              <stop stop-color="#ffffef"/><stop offset=".46" stop-color="#fff2a5"/><stop offset="1" stop-color="#ffc34a"/>
            </linearGradient>
            <linearGradient id="ivory${id}" x1="0" y1="0" x2="0" y2="1">
              <stop stop-color="#fffcec"/><stop offset=".52" stop-color="#fffce1"/><stop offset="1" stop-color="#ffe88f"/>
            </linearGradient>
        </defs>`);
        const {face,rim,halo}=patterns[id];
        const slots=svg.querySelectorAll('[data-suits] > g');
        for(const index of phaseSlots) {
            const glyph=slots[index].firstElementChild;
            const path=glyph.children[1].getAttribute('d');
            const current=index===currentIndex;
            const fill=current?'amber':'ivory';
            const edge=current?'#ffb941':'#ffdf8a';
            const layers=[];
            if(halo){
                glyph.insertAdjacentHTML('afterbegin',`<g opacity="0"><path d="${path}" stroke-linejoin="round"
                 fill="#ffb641" stroke="#ffb641" stroke-width="5" filter="url(#soft${id})"/></g>`);
                layers.push(glyph.firstElementChild);
            }
            glyph.insertAdjacentHTML('beforeend',`<g opacity="0">
                <path d="${path}" fill="url(#${fill}${id})" fill-opacity="${face}" stroke="${edge}" stroke-opacity="${rim}" stroke-width="1.45"/>
                <path d="${path}" fill="none" stroke="#fffbcd" stroke-width=".55" stroke-opacity="${rim}"/>
            </g>`);
            layers.push(glyph.lastElementChild);
            tracks.push({id,index,glyph,layers,halo});
        }
    }
    function draw(t){
        time=t;
        const strength=breath(t);
        for(const {layers,halo} of tracks) {
            if(halo)layers[0].setAttribute('opacity',(strength*halo).toFixed(4));
            layers.at(-1).setAttribute('opacity',strength.toFixed(4));
        }
    }
    const recording=location.hash==='#sample';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const style=document.createElement('style');
    style.textContent='#grid{width:min(100vw,1380px,400vh);padding:0 12px 12px;gap:0 12px}#grid b{font-size:22px;line-height:44px;font-variant-numeric:lining-nums}';
    document.head.appendChild(style);
    // Same two rows as the selected layout, now just past the right edge of the HP bar.
    const anchor={x:278,y:147};
    detailView='0 56 442 178';
    const drawSuits=lights,drawWager=overlay;
    const offset='translate('+(anchor.x-28)+' '+(anchor.y-rowY)+')';
    lights=version=>'<g data-suits="" transform="'+offset+'">'+drawSuits(version,false)+'</g>';
    overlay=version=>'<g data-ticket="" transform="'+offset+'">'+drawWager(version)+'</g>';
    let active=-1, material='B', playing=!reduced.matches, time=0, last=0, tracks=[];
    lamps=4;
    let replayStart=null;
    function count(n){
        if(n===lamps)return;
        lamps=n;
        time=0;
        mount();
    }
    function mount() {
        tracks=[];
        grid.replaceChildren();full.replaceChildren();
        grid.hidden=active!==-1;
        full.hidden=active===-1;
        for (const id of active===-1?[0,1,2]:[active]){
            const panel=active===-1?document.createElement('button'):full;
            panel.innerHTML=(active===-1?'<b>0'+(id+1)+'</b>':'')+scene(material,active===-1)
                .replaceAll('id="','id="p'+id+'-').replaceAll('url(#','url(#p'+id+'-');
            if(active===-1)grid.appendChild(panel);
            panel.onclick=()=>{active=active===-1?id:-1;mount();};
            const svg=panel.querySelector('svg');
            setupLight(svg,id);
        }
        draw(time);
    }
    function tick(now){
        if(playing && last){
            const step=Math.min(55,now-last);
            if(replayStart!==null){
                replayStart+=step;
                const n=1+Math.floor(replayStart/800);
                count(n);
                if(n===4)replayStart=null;
            }else if(tracks.length)draw(time+step);
        }
        last=now;
        requestAnimationFrame(tick);
    }
    window.addEventListener('keydown',e=>{
        const k=e.key.toUpperCase();
        if(e.ctrlKey||e.metaKey||e.altKey)return;
        e.stopImmediatePropagation();
        if(k===' '){e.preventDefault();playing=!playing;return}
        if(k==='ESCAPE')active=-1;
        else if(['Q','W','E'].includes(k))active=['Q','W','E'].indexOf(k);
        else if(['1','2','3','4'].includes(k)){replayStart=null;count(+k);return}
        else if(Object.hasOwn(states,k))kind=k;
        else if(['5','T','H'].includes(k))hand=k==='H'?'hover':k==='5'?5:10;
        else if(k==='A'||k==='B')material=k;
        else if(k==='R'){playing=true;replayStart=0;count(1);return}
        else return;
        mount();
    },true);
    reduced.addEventListener('change',()=>{playing=!reduced.matches;draw(0)});
    mount();
    if(recording)window.motionStudy={
        draw,period,rise,count,setupLight,
        choose(n,l=4){active=n;lamps=l;time=0;mount()},
        get tracks(){return tracks}
    };
    else requestAnimationFrame(tick);
})();
