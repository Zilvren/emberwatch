(async()=>{
    const $=id=>document.getElementById(id), canvas=$('die'), stage=$('stage');
    const M=dieMath, {symbols,apply,mul,rot,slerp,smooth,mix,clamp}=M;
    const record=location.hash==='#record', reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const field=window.DieField;
    let sampleAll=false;
    const full=()=>sampleAll||symbols.every((s,i)=>lit.has(i));
    const period=breath.breathSeconds*1000, peak=breath.risePercent/100;
    function pulse(time){
        if(reduced.matches)return 1;
        const p=(time%period)/period, rise=p<peak?p/peak:(1-p)/(1-peak);
        return .76+.24*breath.glowOpacity/255*(1-Math.cos(Math.PI*rise))*.5;
    }
    const defaults={active:breath.matched?3:1,lit:[0,1,3]};
    let active=defaults.active,lit=new Set(defaults.lit),face=active,cut=1,material=Number($('materials').dataset.initial);
    let orientation=M.front(active), mode='look',opened=0, drag=null, lastTap=null, homeAt=0;
    let current=null, frame=0, stampFace=-1, sequence=0;
    const inspectSize=408;
    const stateLabel=i=>HandSuitDivider.profiles[symbols[i]].name;
    const pip=(i,color,edge,width=0)=>`<svg viewBox="-59 -59 118 118"><path fill="${color}" stroke="${edge}" stroke-width="${width}" stroke-linejoin="round" d="${HandSuitDivider.profiles[symbols[i]].d}"/></svg>`;
    function status(){
        stage.dataset.mode=mode;
        stage.dataset.material=material;
        stage.dataset.current=symbols[active];
        stage.dataset.viewing=symbols[face];
        stage.dataset.lit=lit.size;
        for(const b of document.querySelectorAll('[data-skin]'))b.setAttribute('aria-pressed',+b.dataset.skin===material);
        if(!field?.live){
            const image=(breath.matched?battleFrames[material]:battleFrames)[active];
            if($('back').getAttribute('src')!==image)$('back').src=image;
        }
        $('all').hidden=!breath.matched;
        $('all').setAttribute('aria-pressed',String(sampleAll));
        $('all').textContent=sampleAll?'恢复实际花色':'试亮四面';
        stage.dataset.charged=String(full());
        $('faces').hidden=!!field||mode!=='look';
        $('net').textContent=mode==='net'?'合拢':'展开四面';
        for(const id of ['look','net','hud'])$(id).setAttribute('aria-pressed',id===mode);
        document.querySelectorAll('[data-id]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.id)===cut));
        for(let i=0;i<4;i++){
            const b=$('faces').children[i];
            b.title=b.ariaLabel=stateLabel(i);
            b.innerHTML=pip(i,active===i?'#ffca6d':lit.has(i)?'#ffe5b4':'#192638',lit.has(i)?'#0f1623':'#adc1d5',lit.has(i)?3:6);
        }
    }
    function place(size,x,y,opacity,dimmer,shade,width,sy){
        canvas.style.width=size/14.4+'%';
        canvas.style.left=x/14.4+'%'; canvas.style.top=y/9+'%';
        canvas.style.opacity=opacity;
        $('veil').style.opacity=dimmer;
        const shadow=$('shadow').style;
        shadow.left=x/14.4+'%';shadow.top=sy/9+'%';
        shadow.opacity=shade;shadow.width=width/14.4+'%';
    }
    const studio=BronzeStudio.create(canvas,true,window.DieAlloy);
    const mesh=studio.draw(2,'♠',{matrix:orientation,material}).geometry;
    if(mesh.faceSymbols.join('')!==symbols.join(''))throw Error('骰面顺序不一致');
    // The rounded corners, not the engraving floor, define floor contact for every pose.
    const shell=mesh.packed.subarray(mesh.faceSize*4*9);
    function support(matrix){
        let h=-Infinity;
        for(let i=0;i<shell.length;i+=9) h=Math.max(h,-matrix[1]*shell[i]-matrix[4]*shell[i+1]-matrix[7]*shell[i+2]);
        return h;
    }
    function shade(time){
        if(full())return symbols.map(()=>breath.matched?1:pulse(time));
        return symbols.map((s,i)=>i===active ? .83 : lit.has(i) ? .48 : 0);
    }
    function draw(time=record?0:performance.now()){
        const atRest=mode==='hud';
        const anchor=field?.pose(active,opened);
        const size=anchor?.size??(atRest?58:inspectSize+opened*108);
        const x=anchor?.x??(atRest?layout[active].relic.x:720+10*(1-opened));
        const y=anchor?.y??(atRest?layout[active].relic.y:427+opened*9);
        const lights=atRest&&lit.size<4?[0,0,0,0]:shade(time);
        const pose={matrix:orientation,lights,material,inspect:!atRest};
        if(breath.matched&&full())pose.emissions=Array(4).fill(pulse(time));
        if(!atRest){
            pose.frame=anchor?.frame??[0,.57735*opened,mix(.845,.466,opened)];
            if(opened>.0001){
                pose.parts=M.unfold(active,opened,orientation);
                for(const [i,part] of pose.parts.entries()){
                    if(i===active)continue;
                    const n=apply(orientation,M.normals[i]);
                    const gap=.051*smooth((opened-.78)/.22);
                    part.offset[0]+=n[0]*gap;part.offset[1]+=n[1]*gap;
                }
            }
        }
        studio.draw(2,'♠',pose,false,1,.013);
        stage.toggleAttribute('data-folding',opened>.001);
        place(size,x,y,1,field||atRest?0:1,field||atRest?0:.58*(1-opened),270,574);
        $('stamp').style.opacity=0;
        canvas.style.cursor=atRest?'zoom-in':mode==='net'?'zoom-out':drag?'grabbing':'grab';
    }
    function stop(){
        current=null;homeAt=0;drag=null;
    }
    function animate(ms,sample,end){
        current={ms,at:performance.now(),sample,end};
        sample(0);
        wake();
    }
    function setInstant(next){
        if(field&&next==='hud')next='look';
        stop();mode=next;face=active;opened=next==='net'?1:0;
        orientation=opened?M.flat(active):M.front(active);
        status();draw();wake();
    }
    function view(i,autohome=true){
        stop();
        const base=orientation,start=opened;
        mode='look';face=i;status();
        const dest=M.front(i);
        animate(reduced.matches?1:410,t=>{
            const u=smooth(t);
            opened=start*(1-smooth(t/.74));
            orientation=slerp(base,dest,start?smooth((t-.46)/.54):u);
            draw();
        },()=>{if(autohome&&i!==active)homeAt=performance.now()+1800});
    }
    function fold(){
        if(mode==='throw')return;
        if(mode==='net'){view(active,false);return;}
        stop();
        const base=orientation,start=opened;
        mode='net';face=active;status();
        animate(reduced.matches?1:750,t=>{
            orientation=slerp(base,M.flat(active),smooth(t/.58));
            opened=mix(start,1,smooth((t-.33)/.67));
            draw();
        });
    }
    function turnResult(previous,result){
        const full=previous.size===4;
        return new Set([...(full?[]:previous),result]);
    }
    // Fixed center toss. No travel from the relic strip. Only finish() can commit a trial roll.
    let lastResult=null;
    function rollFrame(i,which,t){
        const h=M.toss(i,which,t,support);
        const factor=.82, size=284,unit=size*factor/2;
        const settle=h.reveal;
        const x=720+h.x*unit,y=467+h.y*unit-settle*17;
        const dim=smooth(t/128)*(1-smooth((h.rest-695)/195));
        const faded=clamp(1-h.height/1.5);
        place(size,x,y,h.appear,.91*dim,h.appear*(.23+.53*faded),196-60*h.height,524+settle*30);
        studio.draw(2,'♠',{material,matrix:h.matrix,frame:[0,0,factor],lights:[0,0,0,0]},false,1,.03);
        const stamp=$('stamp');
        if(stampFace!==i){stamp.innerHTML=pip(i,'#0a0b0e','#c4b799',1.4);stampFace=i}
        stamp.style.opacity=h.stamp;
        canvas.style.cursor='default';
        return h;
    }
    function startRoll(i=active,which=cut){
        stop();mode='throw';opened=0;face=active;cut=which;status();
        if(!reduced.matches)rollFrame(i,which,0);
    }
    function cast(repeat=false){
        if(field?.live||mode==='throw')return;
        const results=[2,3,1,0,2,2,1,3];
        const i=repeat?(lastResult??active):results[sequence++%results.length];
        lastResult=i;
        const which=cut;
        startRoll(i,which);
        const finish=()=>{
            if(!repeat){lit=turnResult(lit,i);active=i}
            setInstant('hud');
        };
        if(reduced.matches){finish();return;}
        const duration=M.duration(M.cuts[which]);
        animate(duration,u=>rollFrame(i,which,u*duration),finish);
    }
    function wake(){
        if(!frame&&!record)frame=requestAnimationFrame(step);
    }
    function step(now){
        frame=0;
        if(current){
            const a=current,p=clamp((now-a.at)/a.ms);
            a.sample(p);
            if(p===1){current=null;a.end?.();}
        }else if(homeAt&&now>=homeAt)view(active,false);
        else if(full()&&!reduced.matches)draw(now);
        if(current||homeAt||(full()&&!reduced.matches))wake();
    }
    function dragPose(start,x,y){
        const length=Math.hypot(x,y);
        return length<1e-6?start:mul(rot([y,x,.09*x],length*3.04),start);
    }
    stage.onpointerdown=e=>{
        if(e.target.closest('button')||mode==='throw'||!e.isPrimary||e.button!==0)return;
        const inside=e.target===(field?.hit??canvas);
        if(field&&!inside)return;
        if(!inside&&mode!=='hud'&&!(lastTap&&performance.now()-lastTap.time<370)){setInstant('hud');return}
        if(!inside&&mode==='hud')return;
        stage.setPointerCapture(e.pointerId);
        if(mode==='look'&&opened>.001)return;
        if(mode==='look'){current=null;homeAt=0}
        drag={x:e.clientX,y:e.clientY,start:orientation,moved:false,id:e.pointerId,initial:mode};
    };
    stage.onpointermove=e=>{
        if(!drag||e.pointerId!==drag.id)return;
        let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(!drag.moved&&Math.hypot(dx,dy)<4)return;
        if(!drag.moved&&drag.initial==='hud'){mode='look';status()}
        drag.moved=true;
        if(drag.initial==='net'||opened>.001)return;
        const r=stage.getBoundingClientRect(),radius=field?Math.max(78,r.width*.086):Math.max(115,r.width*.153);
        orientation=dragPose(drag.start,dx/radius,dy/radius);
        draw();
    };
    stage.onpointerup=e=>{
        if(!drag||e.pointerId!==drag.id)return;
        const was=drag;drag=null;
        if(was.moved){lastTap=null;if(was.initial!=='net')view(M.facing(orientation));return;}
        if(field){fold();return;}
        const now=performance.now();
        if(lastTap&&now-lastTap.time<365&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<34){
            lastTap=null;fold();return;
        }
        lastTap={time:now,x:e.clientX,y:e.clientY};
        if(mode==='hud')setInstant('look');
        else if(mode==='look'&&face!==active){homeAt=now+1750;wake()}
    };
    stage.onpointercancel=()=>{if(drag){drag=null;if(mode==='look')view(active,false)}};
    stage.oncontextmenu=e=>e.preventDefault();
    for(const [i,s] of symbols.entries()){
        const b=document.createElement('button');b.onclick=()=>view(i);$('faces').append(b);
    }
    function skin(i){
        material=i;status();
        if(mode!=='throw')draw(timeNow());
    }
    const timeNow=()=>record?0:performance.now();
    for(const b of document.querySelectorAll('[data-skin]'))b.onclick=()=>skin(+b.dataset.skin);
    $('hud').onclick=()=>{if(mode!=='throw')setInstant('hud')};
    $('look').onclick=()=>{if(mode!=='throw')view(active,false)};
    $('net').onclick=fold;
    $('all').onclick=()=>{
        if(mode==='throw')return;
        sampleAll=!sampleAll;status();draw();wake();
    };
    $('reset').onclick=()=>{
        sampleAll=false;
        if(!field?.live){active=defaults.active;lit=new Set(defaults.lit);lastResult=null;sequence=0}
        setInstant('look');
    };
    for(const button of document.querySelectorAll('[data-id]')){
        button.onclick=()=>{if(mode!=='throw'){cut=+button.dataset.id;status()}};
    }
    $('cast').onclick=()=>cast(false);$('again').onclick=()=>cast(true);
    document.addEventListener('keydown',e=>{
        if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
        if(e.key==='Escape')$('hud').click();
        else if(e.key===' '){e.preventDefault();cast(false)}
        else if(e.key.toLowerCase()==='f')fold();
        else if(e.key.toLowerCase()==='r')cast(true);
        else if(['1','2','3'].includes(e.key))document.querySelector('[data-id="'+(+e.key-1)+'"]').click();
        else if(e.key.startsWith('Arrow')&&mode!=='throw'){e.preventDefault();view((face+(['ArrowLeft','ArrowUp'].includes(e.key)?3:1))%4)}
    });
    setInstant('look');
    field?.attach((suit,lights)=>{
        const index=symbols.indexOf(suit);
        if(index<0)return;
        active=index;lit=new Set(lights.map(s=>symbols.indexOf(s)));
        setInstant(mode==='net'?'net':'look');
    });
    if(record)window.recordDie={
        skin,
        charged(on,time=0){sampleAll=on;status();draw(time)},
        model(){return canvas.toDataURL('image/png')},
        fresh(){active=defaults.active;lit=new Set(defaults.lit);sampleAll=false;setInstant('hud')},
        commit(i){if(mode==='throw'){lit=turnResult(lit,i);active=i;setInstant('hud')}},
        booth(which,i,compact=false,light=0){
            mode='look';opened=0;
            orientation=M.front(i);material=which;
            const emissions=symbols.map((_,index)=>compact&&i!==index?0:light);
            studio.draw(2,'♠',{matrix:orientation,material,compact,emissions,lights:[0,0,0,0]});
            return canvas.toDataURL('image/png');
        },
        angle(i){
            setInstant('look');face=i;
            orientation=mul(rot([0,1,0],-.67),mul(rot([1,0,0],.05),M.transpose(M.bases[i])));
            draw()
        },
        inspect(i){setInstant('look');face=i;orientation=M.front(i);draw()},
        unfold(t){mode='net';status();opened=smooth((t-.33)/.67);orientation=slerp(M.front(active),M.flat(active),smooth(t/.58));draw()},
        turn(x,y){mode='look';status();opened=0;orientation=dragPose(M.front(active),x,y);draw()},
        face(){return M.facing(orientation)},
        roll(t,which,i=2){if(mode!=='throw'||cut!==which)startRoll(i,which);return rollFrame(i,which,t)},
        hud(){setInstant('hud')},
        duration:which=>M.duration(M.cuts[which])
    };
    window.readyDie=true;
})().catch(e=>{const panel=document.getElementById('failure');panel.hidden=false;panel.textContent=e.message;console.error(e)});
