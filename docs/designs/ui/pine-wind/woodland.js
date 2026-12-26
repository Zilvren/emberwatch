// A01 review layer. A native Cocos room material handles light and the rooted
// crown. Blades, glints and fluttering leaves have their own geometry in world space.
class PineWind {
    constructor(battle, effect, art) {
        this.battle=battle;
        this.room=battle.backdrop;
        this.frame=this.room.spriteFrame;
        this.originalEnabled=this.room.enabled;
        this.material=new cc.Material();
        this.material.initialize({effectAsset:effect});
        const [u,v2,u2,,,v]=this.frame.uv;
        this.material.setProperty('frameRect',new cc.Vec4(u,v,u2-u,v2-v));
        this.spec=art.spec;
        this.climate={...groveLooks.breeze,...art.spec.climate};
        if(art.spec.terrain)this.material.setProperty('terrain',new cc.Vec4(...art.spec.terrain));
        this.canopy=new Canopy(this.room,this.material,art,effect);
        const node=this.layer=new cc.Node('PineWind');
        node.layer=this.room.node.layer;
        this.room.node.addChild(node);
        node.addComponent('cc.UITransform');
        this.surface=this.room.node.getComponent('cc.UITransform');
        this.ink=node.addComponent('cc.Graphics');
        this.ink.lineWidth=1;
        this.time=0;
        this.hit={x:0,y:0,time:-10};
        this.strikes=0;
        this.lastMotion=new Map();
        this.air=new cc.Vec4();
        this.wind=new cc.Vec4();
        this.impact=new cc.Vec4();
        this.color=new cc.Color();
        let seed=701;
        const r=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
        this.dust=Array.from({length:48},()=>({
            x:370+r()*850,y:248+r()*421,d:.45+r()*.66,period:4+r()*5,phase:r()*6.283
        }));
        this.beds=[];
        for(const [lo,hi,y,dy,size,n] of this.spec.beds??groveLayout.beds){
            for(let i=0;i<n;i++){
                const x=lo+(hi-lo)*r();
                const h=y+dy*(r()*2-1)-.066*(x-(lo+hi)*.5);
                const strokes=[];
                for(let j=0;j<4;j++){
                    const length=(.58+r()*.72)*size;
                    strokes.push({offset:r()*size*.84,length,width:.57+length*.063,angle:.36+r()*.82});
                }
                this.beds.push({x,h,phase:r()*2.0,strokes,lit:r()>.54});
            }
        }
    }
    static async load(name='pine-wind'){
        const asset=await new Promise((resolve,reject)=>{
            cc.resources.load('art/shoulder/'+name,cc.EffectAsset,(err,e)=>err?reject(err):resolve(e));
        });
        return asset.addRef();
    }
    drawColor(r,g,b,a) {
        this.color.set(r,g,b,Math.max(0,Math.min(255,Math.round(a))));
        this.ink.fillColor=this.color;
    }
    point(x,y,r,alpha,bright) {
        if(alpha<.04)return;
        const g=this.ink;
        const green=bright?219:227,blue=bright?169:255,red=bright?239:163;
        this.drawColor(red,green,blue,alpha*23);
        g.circle(x,y,r*3.55);g.fill();
        this.drawColor(red,green,blue,alpha*81);
        g.circle(x,y,r*1.58);g.fill();
        this.drawColor(red,green,blue,alpha*212);
        g.circle(x,y,r*.8);g.fill();
    }
    sparks(t,p) {
        (this.spec.stars??groveLayout.stars).forEach(([x,y],i)=>{
            const blink=.5+.5*Math.sin(t*(1.29+i*.127)+i*2.87);
            this.point(x,y,1.25+.22*(i%3),blink**4*.86,false);
        });
        for(let i=0;i<p.motes;i++){
            const m=this.dust[i];
            const age=(t/m.period+m.phase)%1;
            const x=m.x+(age-.5)*(67+p.gust*71)+13*Math.sin(t*.92+m.phase);
            const y=m.y-age*(18+36*m.d)+11*Math.cos(t*1.17+m.phase);
            const inLight=Math.max(0,1-Math.abs((x-y*.79)-384)/450);
            const opacity=Math.sin(age*Math.PI)**2*(.40+.68*inLight)*(.75+.23*Math.sin(t*2.76+i));
            this.point(x,y,m.d*1.95,opacity,y>444);
        }
    }
    // A clump waves together. Individual blades have a fixed root and bend
    // about a second joint. Their length stays constant as the angle changes.
    meadow(t,p,front,gust,hitAge){
        const g=this.ink;
        for(const bed of this.beds){
            const {x,h,phase,strokes,lit}=bed;
            const push=Math.max(0,1-Math.abs(x/groveLayout.width-front)*3);
            const breeze=Math.sin(t*2.55-x*.016-h*.014+phase*.37);
            let bend=p.grass*(.21*breeze+.097*Math.sin(t*4.2+phase-x*.019))+.47*push*gust;
            if(p.wake && hitAge<.95){
                const dx=x-this.hit.x,dy=h-this.hit.y;
                const distance=Math.hypot(dx,dy*1.95);
                const local=hitAge-distance/430;
                if(local>0 && distance<255)
                    bend+=Math.sign(dx)*Math.sin(local*11.4)*Math.exp(-4*local)*1.28*(1-distance/255);
            }
            const foreground=h>685;
            const brightness=lit?(.77+.15*breeze+.21*gust*push):.82;
            const alpha=(foreground?155:91)*brightness*(p.bladeOpacity??1);
            if(lit){
                if(foreground)this.drawColor(77,114,100,alpha);
                else this.drawColor(178,194,128,alpha);
            } else this.drawColor(9,45,61,alpha);
            for(const s of strokes){
                const root=x+s.offset,L=s.length;
                const m=s.angle+bend*.58,end=s.angle+.23+bend;
                const mx=root+L*.49*Math.sin(m),my=h-L*.49*Math.cos(m);
                const ex=mx+L*.51*Math.sin(end),ey=my-L*.51*Math.cos(end);
                const w=s.width;
                g.moveTo(root,h);g.lineTo(mx-w*.6,my-w*.6);g.lineTo(ex,ey);
                g.lineTo(mx+w*.56,my+w*.48);g.lineTo(root+w*.45,h);g.close();
            }
            g.fill();
        }
    }
    // Two folded planes meet along the midrib. Changing the projected face
    // and back widths gives each loose leaf its own rolling motion.
    leaf(x,y,length,pitch,roll,alpha) {
        const g=this.ink;
        const ax=Math.cos(pitch)*length*.5,ay=Math.sin(pitch)*length*.5;
        const width=.42*Math.cos(roll),curl=.12*Math.sin(roll);
        for(const side of [-1,1]){
            const sideWidth=side*width+curl;
            const facing=Math.cos(roll+side*.75);
            if(facing>.42)this.drawColor(166,185,117,alpha*226);
            else if(facing>-.24)this.drawColor(94,149,116,alpha*240);
            else this.drawColor(27,79,83,alpha*240);
            g.moveTo(x-ax,y-ay);
            g.lineTo(x-ax*.26-ay*sideWidth,y-ay*.26+ax*sideWidth);
            g.lineTo(x+ax*.43-ay*sideWidth*.82,y+ay*.43+ax*sideWidth*.82);
            g.lineTo(x+ax,y+ay);
            g.lineTo(x-ay*curl,y+ax*curl);
            g.close();g.fill();
        }
    }
    falling(t,p){
        for(let i=0;i<p.leaves;i++){
            const [sx,sy,span,drift,size,release,period]=groveLayout.fall[i];
            const age=t-release;
            if(age<0)continue;
            const d=age%period;
            if(d>span)continue;
            const u=d/span;
            const phi=d*(2.79+i*.154)+i*3.7+Math.floor(age/period)*.83;
            const flutter=.42+.58*Math.sin(u*Math.PI);
            const x=sx+drift*u+flutter*31*Math.sin(phi)+p.gust*36*u;
            const y=sy+(593-sy)*(u-.057*(1-Math.exp(-u*16)))+flutter*9*Math.sin(phi*2);
            const alpha=Math.min(1,u*10,(1-u)*8);
            this.leaf(x,y,size,.54+.91*Math.cos(phi)+.35*Math.cos(phi*1.96),phi*1.25,alpha);
        }
    }
    observeHits(enabled){
        for(const actor of this.battle.figures.values()){
            const motion=actor.motion;
            if(enabled && this.lastMotion.get(actor)!==motion && (motion==='hurt'||motion==='death')){
                const pos=actor.node.position;
                const base=this.room.node.position;
                this.hit={time:this.time,
                    x:groveLayout.width*(.5+(pos.x-base.x)/this.surface.width),
                    y:groveLayout.height*(.5-(pos.y-base.y)/this.surface.height)};
                this.strikes++;
            }
            this.lastMotion.set(actor,motion);
        }
    }
    flecks(age){
        if(age>.83)return;
        for(let i=0;i<9;i++){
            const u=age*(1.22+(i%3)*.16);
            if(u>1)continue;
            const dir=i%2?1:-1, v=dir*(55+13*i);
            const x=this.hit.x+dir*30+v*u;
            const y=this.hit.y+6+(i%3)*5-(28+8*(i%4))*4*u*(1-u);
            this.leaf(x,y,5+i*.48,i+age*(i+5)*dir,i+u*9,Math.min(1,(1-u)*3));
        }
    }
    update(t,id) {
        const p=id==='breeze'?this.climate:groveLooks[id];
        const active=!!p.light && this.room.spriteFrame===this.frame;
        this.layer.active=active;
        if(!active){
            this.canopy.root.active=false;
            this.room.enabled=this.originalEnabled;
            this.hit.time=-10;
            this.observeHits(false);
            return;
        }
        this.room.enabled=false;
        this.time=t;
        this.observeHits(p.wake);
        if(!p.wake)this.hit.time=-10;
        const age=t-this.hit.time;
        const {width:w,height:h}=this.surface;
        this.layer.setPosition(-w*.5,h*.5);
        this.layer.setScale(w/groveLayout.width,-h/groveLayout.height,1);
        const start=(t+.35)%9.54,front=(start-1.1)/3.15;
        const gust=p.gust*Math.sin(Math.min(1,start/5.54)*Math.PI)**2;
        this.canopy.update(t,p,front,gust,w,h);
        const strength=p.wake*Math.max(0,1-age*1.25);
        this.material.setProperty('air',this.air.set(t,p.light,p.mist,p.glint));
        this.material.setProperty('wind',this.wind.set(p.sway,gust,front,p.grass));
        this.material.setProperty('impact',this.impact.set(this.hit.x/groveLayout.width,this.hit.y/groveLayout.height,age,strength));
        this.ink.clear();
        this.sparks(t,p);
        if(p.grass){
            this.meadow(t,p,front,gust,age);
        }
        if(p.leaves)this.falling(t,p);
        if(strength>0)this.flecks(age);
    }
    dispose(){
        if(this.room.isValid)this.room.enabled=this.originalEnabled;
        if(this.layer.isValid)this.layer.destroy();
        this.material.destroy();
        this.canopy.dispose();
    }
}
