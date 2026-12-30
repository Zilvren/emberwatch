// Review layer only. Rebuild the approved ivory tickets from their C2 paths;
// the numeric readout and final result still belong to the live combat client.
function prepareLossStudy(d){
    const {cc}=window;
    const meter=d.renderer.combatMeter(-1);
    const strip=meter.statuses;
    const holder=strip.tracks.find(t=>t.icon==='stake');
    const original=strip.cells[holder.index];
    const ticket=d.game.battle.suit.ticket;
    const center=original.root.position;
    const origin={x:center.x+original.art.x,y:center.y+original.art.y};
    const value={x:center.x+original.digit.x,y:center.y+original.digit.y};
    const amount=original.amount.string;
    const root=original.root.parent;
    const createNode=(name,size=44)=>{
        const n=new cc.Node(name);
        n.layer=root.layer;
        root.addChild(n);
        n.addComponent(original.root.getComponent('cc.UITransform').constructor).setContentSize(size,size);
        const alpha=n.addComponent(original.alpha.constructor);
        n.active=false;
        return {n,alpha};
    };
    const label=cc.instantiate(original.amount.node);
    label.parent=root;label.active=false;
    const digit={n:label,alpha:label.getComponent('cc.UIOpacity')??label.addComponent(original.alpha.constructor)};
    const frames=[];
    function sheet(part){
        const canvas=part==='top'||part==='bottom'
            ? tornStatusArt(ticket.colors,part==='top')
            : statusBadgeArt(ticket.colors,0,part==='back'?0:1);
        const texture=new cc.Texture2D();texture.image=new cc.ImageAsset(canvas);
        const frame=new cc.SpriteFrame();frame.texture=texture;frame.packable=false;
        frames.push(frame);return frame;
    }
    function piece(name,frame){
        const part=createNode(name);
        part.icon=part.n.addComponent(original.sprite.constructor);
        part.icon.sizeMode=cc.Sprite.SizeMode.CUSTOM;
        part.icon.spriteFrame=frame;
        part.n.setPosition(origin.x,origin.y,0);
        return part;
    }
    const whole=piece('Paper',original.sprite.spriteFrame);
    whole.n.getComponent('cc.UITransform').setContentSize(48,48);
    const dual=ticket.colors.length===2;
    const back=piece('Back slip',sheet('back')),front=dual?piece('Front slip',sheet('front')):null;
    const top=piece('Upper half',sheet('top')),bottom=piece('Lower half',sheet('bottom'));
    const all=[whole,back,front,top,bottom,digit].filter(Boolean);
    const unit=n=>Math.max(0,Math.min(n,1));
    const ease=n=>unit(n)**2*(3-2*unit(n));
    const out=n=>1-(1-unit(n))**3;
    const arch=n=>Math.sin(Math.PI*unit(n));
    function pose(part,x,y,angle,scale,alpha,shade=0){
        part.n.active=alpha>0;
        if(!part.n.active)return;
        const p=part===digit?value:origin;
        part.alpha.opacity=Math.round(255*unit(alpha));
        part.n.setPosition(p.x+x,p.y+y,0);
        part.n.setScale(scale,scale,1);part.n.angle=angle;
        if(part.icon) {
            part.icon.grayscale=shade>.54;
            part.icon.color=new cc.Color(255-98*shade,255-82*shade,255-54*shade,255);
        }
    }
    function sink(t){
        const drop=unit((t-48)/344);
        pose(whole,1.8*drop,-14*drop*drop,-6*drop,1.01-.13*drop,
            1-ease((t-117)/275),ease((t-6)/123));
    }
    function slip(t){
        function leaf(part,ms,sign){
            const u=unit(ms/408),sweep=out(u),spin=sign*(6*sweep+29*u*u);
            const x=sign*(4.3*sweep+2*u);
            const y=2.4*arch(ms/174)-18*u*u;
            pose(part,x,y,-spin,1.01-.13*u,1-ease((ms-135)/273),.43*ease(ms/315));
        }
        leaf(back,t,-1);
        if(front)leaf(front,t-92,1);
    }
    function tear(t){
        if(t<76){
            const k=arch(t/76);
            pose(whole,0,-.85*k,-2*k,1.01-.08*k,1,.14*k);
            return;
        }
        const u=unit((t-76)/384),snap=out((t-76)/125);
        const lift=3.15*snap-15.5*u*u,drift=4*snap+1.3*u;
        pose(top,-drift,lift,13*snap+12*u,1-.14*u,1-ease((u-.29)/.71),ease((u-.09)/.75));
        pose(bottom,drift,-3*snap-18*u*u,-12*snap-24*u,1-.12*u,1-ease((u-.21)/.73),ease(u/.75));
    }
    function loss(){
        const s=d.game.battle?.suit;
        return s?.lastWager?.id===ticket.id&&s.lastWager.outcome==='loss'&&!s.ticket;
    }
    function draw(which,t){
        all.forEach(c=>c.n.active=false);
        if(!loss()||d.ui.reduced||t>=510)return;
        if(t<0){
            pose(whole,0,0,0,1.01,1);
            pose(digit,0,0,0,1,1);return;
        }
        const fade=ease((t-20)/150);
        pose(digit,0,-3.8*fade,0,1-.18*fade,1-fade);
        [sink,slip,tear][which](t);
    }
    window.lossReview={draw,loss,amount,origin,active:()=>all.filter(a=>a.n.active).map(a=>a.n.name),
        done:()=>all.forEach(a=>a.n.destroy())};
}
