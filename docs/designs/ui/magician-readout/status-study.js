
// The live game lays out and animates all badges. The review may swap only the two icon frames.
function mountStatusStudy(d) {
    const {cc}=window;
    const meter=d.renderer.combatMeter(-1);
    const row=d.renderer.battleLayout.magician;
    const frames=new Map();
    const hand=d.hand;
    const root=d.scene.screens.battle;
    const paint=meter.paint.bind(meter);
    let index=-1;
    function art(colors){
        const key=index+'-'+(colors?.join('')||'chips');
        if(!frames.has(key))frames.set(key,statusBadge(cc,colors,index));
        return frames.get(key);
    }
    meter.paint=(view,snap,absorbed)=>{
        paint(view,snap,absorbed);
        if(index<0)return;
        const ticket=d.game.battle?.suit?.ticket;
        view.effects.forEach((fx,i)=>{
            if(fx.icon!=='chips'&&fx.icon!=='stake')return;
            const sprite=meter.badges[i].sprite;
            if(fx.icon==='stake'&&!ticket)return;
            sprite.spriteFrame=art(fx.icon==='chips'?null:ticket.colors);
            sprite.node.getComponent('cc.UITransform').setContentSize(44,44);
        });
    };
    function change(n){index=n;meter.paint(meter.state,true,0)}
    function preview(count){
        const game=d.game,battle=game.battle,all=[...battle.hand,...battle.draw,...battle.discard];
        hand.refresh(Object.create(game,{battle:{value:{...battle,hand:all.slice(0,count),draw:all.slice(count)}}}),'',false,true,true);
        d.renderer.text(root,{'drawPile/text0':all.length-count});
        root.getChildByName('drawPile').getComponentInChildren('DeckStackGraphic')?.setCount(all.length-count);
    }
    function report(){
        const cards=hand.entries();
        const rects=cards.map(c=>{
            const box=c.visualRoot.getComponent('cc.UITransform').getBoundingBoxToWorld();
            return [box.xMin,box.xMax,box.yMax,c.inspect().hovered];
        });
        const tracks=meter.statuses.tracks;
        const positions=tracks.map(t=>({row:t.y===tracks[0].y?0:1}));
        return {layout:index,coords:row.root.worldPosition.clone(),number:cards.length,rects,positions,
            statuses:tracks.map(t=>[t.icon,t.amount]),light:row.lamps.map(l=>l.alpha.opacity)};
    }
    window.statusStudy={change,preview,report,resume:()=>preview(d.game.battle.hand.length)};
    window.addEventListener('keydown',e=>{
        const code=e.key.toLowerCase();
        if(['a','b','c','m'].includes(code))change('abc'.indexOf(code));
    });
}
