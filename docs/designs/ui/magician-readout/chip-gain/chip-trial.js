// Cocos-only review pass. The real battle owns cards, effects, counters and input.
(() => {
    const query=new URLSearchParams(location.search);
    const config=window.chipProfiles;
    const api=window.chipReview={variant:query.get('variant')||'B',ready:false,observed:[]};
    const clamp=v=>Math.max(0,Math.min(1,v));
    const smooth=v=>{const t=clamp(v);return t*t*(3-2*t)};
    const lerp=(a,b,t)=>a+(b-a)*t;
    const load=s=>new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src='/'+s;
        script.onload=resolve;script.onerror=()=>reject(Error(s));
        document.head.appendChild(script);
    });
    function motion(age, earned, c, crowded) {
        const count=Math.min(earned,c.count);
        const duration=c.flight+(count-1)*c.gap+c.tap;
        const chips=[];
        let press=0,kick=0;
        for(let i=0;i<count;i++){
            const elapsed=age-i*c.gap, impact=elapsed-c.flight;
            const p=clamp(elapsed/c.flight),q=clamp(impact/c.tap);
            const contact=impact>=0?Math.sin(q*Math.PI*2.3)*((1-q)**1.7):0;
            press+=contact;
            kick=Math.max(kick,impact>=0?Math.sin(Math.PI*q)**1.25:0);
            if(elapsed<=0 || impact>.069)continue;
            if (c.fall) {
                // One vertical path, constant acceleration. Only the printed face rocks a few degrees.
                const descend=p*(.18+.82*p);
                const grow=.92+.08*smooth(p/.56);
                chips.push({x:-.99,y:3.88+c.height*(1-descend),
                    angle:(i%2?1:-1)*c.turn*(1-smooth(p)),sx:grow,sy:grow,
                    alpha:smooth(elapsed/.054)*(1-smooth(impact/.058))});
                continue;
            }
            const slide=smooth(p);
            const reach=crowded?Math.min(c.drift,8):c.drift;
            const start=-reach*(i%2?.68:1);
            const arc=4*p*(1-p);
            const x=lerp(start,-1,slide);
            const y=lerp(i%2?2:-3,3.88,p)+(c.height+(i%2?0:1.5))*arc;
            const angle=(i%2?1:-1)*c.turn*(1-smooth(p)) + 5*arc;
            const scale=.68+.32*smooth(p/.65);
            const flip=1-c.flip*(1-Math.abs(Math.cos(Math.PI*p)))*.79;
            const alpha=smooth(elapsed/.044)*(1-smooth(impact/.069));
            chips.push({x,y,angle,sx:scale,sy:scale*flip,alpha});
        }
        return {chips,press:clamp(press)-clamp(-press),kick,duration};
    }
    function install(d) {
        const strip=d.renderer.combatMeter(-1).statuses;
        const canvas=statusBadgeArt(null,1,-1,true);
        const tex=new cc.Texture2D();tex.image=new cc.ImageAsset(canvas);
        const frame=new cc.SpriteFrame();frame.texture=tex;frame.packable=false;
        const parts=[];
        const make=(slot,i)=>{
            const root=slot.root;
            const n=new cc.Node('ChipArrival'+i);n.layer=root.layer;n.parent=root;
            const box=n.addComponent(root.getComponent('cc.UITransform').constructor);
            const image=n.addComponent(slot.sprite.constructor);image.sizeMode=slot.sprite.constructor.SizeMode.CUSTOM;
            image.spriteFrame=frame;box.setContentSize(44,44);
            return {n,alpha:n.addComponent(slot.alpha.constructor)};
        };
        const quiet=()=>parts.forEach(({n})=>{if(n.isValid)n.active=false});
        const track=()=>strip.tracks.find(r=>r.icon==='chips');
        const oldArrange=strip.arrange.bind(strip),oldDraw=strip.draw.bind(strip);
        let stroke, manualTime, latest;
        strip.arrange=function(effects,x,step,instant,...rest) {
            const previous=track()?.amount||0,prevTicket=strip.tracks.some(r=>r.icon==='stake');
            const initializing=instant||!strip.initialized;
            oldArrange(effects,x,step,instant,...rest);
            const row=track(),settling=prevTicket&&!effects.some(r=>r.icon==='stake');
            if(initializing||!row||row.amount<previous||settling){stroke=undefined;quiet();return}
            if(row.amount===previous)return;
            stroke={from:previous,to:row.amount,at:row.at};
            latest=stroke;
            api.observed.push({from:previous,to:row.amount});
        };
        strip.draw=function() {
            const row=track(),forced=manualTime!==undefined;
            const active=forced?latest:stroke;
            if(!row||!active||row.amount!==active.to||d.ui.reduced){
                quiet();stroke=undefined;return oldDraw();
            }
            const age=forced?manualTime:strip.now-active.at;
            const keep=row.at;
            if(forced)row.at=strip.now-age;
            oldDraw();row.at=keep;
            const c=config[api.variant];
            if(!c?.count||age<0){quiet();return}
            const crowded=row.index>0&&strip.tracks[row.index-1].y===row.y;
            const slot=strip.cells[row.index],g=motion(age,active.to-active.from,c,crowded);
            if(age>=g.duration){quiet();stroke=undefined;return}
            const dx=slot.sprite.node.position.x-slot.art.x;
            const fresh=active.from===0&&row.change==='gain';
            const arrive=fresh?smooth(age/.115):1;
            const base=1.01*(.80+.2*arrive),pressure=g.press;
            slot.sprite.node.setPosition(slot.art.x+dx,slot.art.y-3*(1-arrive)-pressure*c.press);
            slot.sprite.node.setScale(base*(1+.09*pressure),base*(1-.17*pressure),1);
            slot.sprite.node.angle=-3.5*pressure;
            slot.alpha.opacity=Math.round(255*(.28+.72*arrive));
            const zoom=1+g.kick*c.bounce;
            slot.amount.node.setScale(slot.digitScale*zoom,slot.digitScale*zoom,1);
            slot.amount.node.setPosition(slot.digit.x+dx+1.5*g.kick,slot.digit.y+2.25*g.kick);
            for(let i=0;i<g.chips.length;i++){
                const k=g.chips[i],part=parts[i]??=make(slot,i);
                // Let the HP bar, numbers and any higher status row occlude the chip during the fall.
                const under=c.fall && k.y>14;
                const parent=under?strip.root:slot.root;
                if(part.n.parent!==parent){
                    part.n.parent=parent;
                    if (under) part.n.setSiblingIndex(1);
                }
                const ratio=under?slot.root.scale.x:1;
                const x=slot.art.x+dx+k.x,y=slot.art.y+k.y-pressure*c.press;
                part.n.active=true;
                part.n.setPosition(under?slot.root.position.x+x*ratio:x,under?slot.root.position.y+y*ratio:y);
                part.n.angle=k.angle;part.n.setScale(k.sx*ratio,k.sy*ratio,1);
                part.alpha.opacity=Math.round(255*k.alpha);
            }
            for(let i=g.chips.length;i<parts.length;i++)parts[i].n.active=false;
            if(!forced)strip.running=true;
        };
        const settle=strip.settle.bind(strip);
        strip.settle=()=>{stroke=undefined;manualTime=undefined;quiet();settle()};
        api.seek=(variant,t)=>{api.variant=variant;manualTime=t;strip.draw()};
        api.resume=()=>{manualTime=undefined;strip.draw()};
        api.play=(index=0)=>{
            const card=d.game.battle.hand[index];
            d.playCard(card.id,0);
        };
        api.status=()=>{
            const row=track(),cell=row&&strip.cells[row.index];
            return {mode:api.variant,ready:true,balance:d.game.battle.suit.pot,
                count:cell?.amount.string,chipX:cell?.sprite.node.worldPosition.x,
                chipY:cell?.sprite.node.worldPosition.y,
                iconAngle:cell?.sprite.node.angle,iconScale:cell?.sprite.node.scale.x,
                at:row?.at,now:strip.now,gain:latest,drops:parts.filter(p=>p.n.activeInHierarchy).length,
                selected:strip.tracks.map(t=>t.icon),observed:api.observed};
        };
        window.addEventListener('keydown',e=>{const k=e.key.toUpperCase();if(config[k]){api.variant=k;api.resume()}});
        api.ready=true;
    }
    async function ready() {
        for(const lib of ['settings.js','paint.js','status-badges.js'])await load(lib);
        const wait=()=>{
            const d=window.cc?.director?.getScene?.()?.getComponentInChildren('GameDirector');
            if(!d?.renderer?.combatMeter?.(-1)?.statuses?.initialized||d.game?.phase!=='battle'||d.ui?.busy)
                return requestAnimationFrame(wait);
            install(d);
        };
        wait();
    }
    ready().catch(e=>{api.error=e.message;console.error(e.message)});
})();
