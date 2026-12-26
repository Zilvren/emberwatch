// Independent paintings and pivoted Cocos sprites. No masks or synthetic edge fill.
class Canopy {
    static async load(spec=pineArt){
        const loaded=await Promise.all(spec.files.map(async key=>{
            const image=new Image();
            image.src='/paint/'+key+'.png';
            await image.decode();
            const texture=new cc.Texture2D();
            if(cc.game.canvas.getContext('webgl2'))texture.setMipFilter(2);
            texture.image=new cc.ImageAsset(image);
            texture.addRef();
            return [key,texture];
        }));
        const sheets=Object.fromEntries(loaded);
        function tile(name,box){
            const texture=sheets[name], frame=new cc.SpriteFrame();
            const [x,y,w,h]=box||[0,0,texture.width,texture.height];
            frame.reset({texture,rect:new cc.Rect(x,y,w,h),originalSize:new cc.Size(w,h),offset:new cc.Vec2(0,0),isRotate:false});
            frame.name=name;frame.packable=false;
            return frame.addRef();
        }
        const atlas=spec.atlas??'pine-sprays';
        const planes=spec.files.filter(id=>id!==atlas).map(name=>tile(name));
        const sprays=spec.sprays.map((box,i)=>{
            const [x,y,w,h,,,polygon]=box;
            if(!polygon)return tile(atlas,box);
            // A seed head and the adjacent blades share a bounding rectangle,
            // so constrain this frame to its authored outline.
            const canvas=document.createElement('canvas');
            canvas.width=w;canvas.height=h;
            const ctx=canvas.getContext('2d');
            ctx.beginPath();
            for(let j=0;j<polygon.length;j+=2)ctx.lineTo(polygon[j],polygon[j+1]);
            ctx.closePath();ctx.clip();
            ctx.drawImage(sheets[atlas].image.data,x,y,w,h,0,0,w,h);
            const local=new cc.Texture2D();
            if(cc.game.canvas.getContext('webgl2'))local.setMipFilter(2);
            local.image=new cc.ImageAsset(canvas);
            const key=atlas+'-'+i;
            sheets[key]=local.addRef();
            return tile(key);
        });
        return {spec,planes,sprays};
    }
    constructor(room,material,art,effect){
        this.spec=art.spec;
        this.root=new cc.Node((art.spec.label??'A01')+' Paintings');
        this.root.layer=room.node.layer;
        room.node.addChild(this.root);
        this.root.addComponent('cc.UITransform');
        this.parts=[];
        this.leaves=new cc.Material();
        this.leaves.initialize({effectAsset:effect,defines:{SPRIG:true}});
        const {width,height}=this.spec;
        const paint=(name,frame,w,h)=>{
            const node=new cc.Node(name);
            node.layer=this.root.layer;
            this.root.addChild(node);
            const rect=node.addComponent('cc.UITransform');
            const s=node.addComponent('cc.Sprite');
            s.sizeMode=0;s.spriteFrame=frame;
            rect.setContentSize(w,h);
            return s;
        };
        const forest=art.planes.length===5;
        for(const frame of art.planes.slice(0,forest?3:1))
            paint(frame.name,frame,width,height).customMaterial=material;
        if(forest)paint('Pine',art.planes[3],width,height);
        for(const [id,tile,x,y,span,angle,phase,response=1] of this.spec.boughs){
            const [,,w,h,px,py]=this.spec.sprays[tile];
            const sprite=paint(id,art.sprays[tile],Math.abs(span),h*Math.abs(span)/w);
            sprite.customMaterial=this.leaves;
            const n=sprite.node;
            n.getComponent('cc.UITransform').setAnchorPoint(px/w,1-py/h);
            n.setScale(Math.sign(span),1,1);
            n.setPosition(x-width/2,height/2-y);
            n.angle=-angle;
            this.parts.push({node:n,x,span,angle,phase,response});
        }
        if(forest)paint('Ferns',art.planes[4],width,height);
    }
    update(t,p,front,gust,w,h){
        this.root.active=true;
        this.root.setScale(w/this.spec.width,h/this.spec.height,1);
        for(const {node,x,span,angle,phase,response} of this.parts){
            const u=t-x*.0011;
            const burst=Math.max(0,1-Math.abs((x+span*.68)/this.spec.width-front)*2.73);
            const drift=Math.sin(u*1.51+phase)+.39*Math.sin(u*3.12+phase*1.27);
            node.angle=-angle+(.74*drift*p.sway+1.15*burst*gust)*Math.sign(span)*response;
        }
    }
    dispose(){if(this.root.isValid)this.root.destroy();this.leaves.destroy()}
}
