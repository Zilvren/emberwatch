// Master paths in a 480 × 720 plate. (0,0) is the card's center.
// Only the top block is authored. One half-turn completes the design.
function render({spec,key}){
    const {width:W,height:H}=spec,S=W/480;
    const [ink,navy,slate,blue,mist,ivory,ochre]=spec.stock;
    const make=()=>{
        const c=document.createElement('canvas');c.width=W;c.height=H;
        return c.getContext('2d',{willReadFrequently:true});
    };
    const upper=make(),paper=make(),face=make();
    const path=d=>typeof d==='string'?new Path2D(d):d;
    const t=upper;
    function area(d,color,edge,line=3){
        const p=path(d);
        if(color){t.fillStyle=color;t.fill(p)}
        if(edge){t.lineWidth=line;t.strokeStyle=edge;t.stroke(p)}
    }
    const cut=d=>t.clip(path(d));
    function grade(x,y,u,v,...colors){
        const g=t.createLinearGradient(x,y,u,v);
        colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
        return g;
    }
    function pivot(x,y,a,f){
        t.save();t.translate(x,y);t.rotate(a*Math.PI/180);t.translate(-x,-y);f();t.restore();
    }
    const windowD={
        fan:'M-56 -98H56Q67 -98 67 -87V87Q67 98 56 98H-56Q-67 98 -67 87V-87Q-67 -98 -56 -98Z',
        pinion:'M0 -152C20 -48 37 -24 152 0C37 24 20 48 0 152C-20 48 -37 24 -152 0C-37 -24 -20 -48 0 -152Z',
        arch:'M-84 -118H84C84 -51 15 -30 15 0C15 30 84 51 84 118H-84C-84 51 -15 30 -15 0C-15 -30 -84 -51 -84 -118Z'
    }[key];
    const angle={fan:13,pinion:0,arch:0}[key];
    function fan(){
        // The sides of the center card are negative space, not an outlined inset.
        t.rotate(-angle*Math.PI/180);
        cut('M-300 -365H300V-4H-300Z');
        function leaf(a,tone,rim,offset){
            pivot(0,-8,a,()=>{
                const x=-90,y=-258-offset;
                const outline=new Path2D();outline.roundRect(x,y,180,276,16);
                area(outline,tone,ink,8);
                t.save();cut(outline);
                area('M-90 '+y+'h180v16l-180 57Z',rim);
                const inner=new Path2D();inner.roundRect(x+13,y+13,154,249,9);
                area(inner,null,rim,6);
                // Diagonal inking follows the arc made by the paper edges.
                area('M-92 -72L91 -162V28H-92Z',ink+'36');
                t.restore();
            });
        }
        leaf(-32,navy,blue,-29);
        leaf(32,navy,blue,-29);
        leaf(-17,slate,mist,8);
        leaf(17,slate,mist,8);
        pivot(0,-8,0,()=>{
            const top=new Path2D();
            top.roundRect(-110,-288,220,325,15);
            area(top,grade(-76,-260,65,-38,ivory,'#b9b4a1','#879aae'),ink,8);
            t.save();cut(top);
            area('M-112 -96V-189L112 -241V-189Z',ivory);
            area('M-112 -184L112 -236V-223L-112 -161Z',ochre);
            area('M-112 -41L111 -125V22H-112Z',mist);
            // A doubled paper corner in each card, no independent center medallion.
            const emboss=new Path2D();emboss.roundRect(-95,-273,190,310,10);
            area(emboss,null,'#37435a',5);
            for(const dx of [-1,1]){
                t.save();t.scale(dx,1);
                area('M55 -272H84Q95 -272 95 -260V-231Q83 -262 55 -272Z',navy);
                t.restore();
            }
            t.restore();
        });
    }
    function pinion(){
        // Wing feathers share the inward curve that cuts the four-point light.
        function wing(){
            const main='M0 -152C28 -191 122 -189 201 -300C194 -239 178 -197 153 -169Q183 -187 212 -218Q201 -145 165 -120Q197 -132 210 -151Q207 -109 186 -79Q164 -48 182 -43L153 0L0 0Z';
            area(main,grade(10,-70,205,-292,'#455779',blue,mist,ivory));
            t.save();cut(main);
            area('M-16 -125Q116 -173 206 -311L198 -238Q118 -143 9 -104Z',ivory);
            area('M0 -124C94 -148 158 -198 200 -255C158 -166 66 -124 0 -104Z',slate);
            area('M5 -82Q116 -118 153 -169Q185 -193 215 -222Q159 -129 14 -70Z',mist);
            area('M14 -73Q170 -130 207 -197Q174 -123 158 -111Q89 -70 15 -62Z',slate);
            area('M25 -51Q124 -79 205 -146C156 -73 83 -50 39 -39Z',blue);
            area('M0 -162C35 -88 63 -68 155 -35L170 -17L144 13L-5 12Z',grade(0,-151,113,-20,ivory,mist,ivory));
            area('M19 -120C38 -95 75 -65 155 -42L174 -36C88 -55 31 -86 19 -120Z',ochre);
            area('M153 -169Q108 -121 32 -98Q148 -141 192 -227Z',ink);
            area('M165 -120Q123 -87 51 -69Q148 -104 189 -153Z',ink);
            t.restore();
        }
        wing();t.save();t.scale(-1,1);wing();t.restore();
    }
    function arch(){
        // Voussoirs, dark passage, stone sill and two flights of steps.
        const shell='M-180 -148V-170A180 155 0 0 1 180 -170V-148Z';
        area(shell,grade(0,-318,0,-121,blue,slate));
        t.save();cut(shell);
        area('M-145 -130V-167A145 125 0 0 1 145 -167V-130Z',ink);
        area('M-132 -130V-162A132 115 0 0 1 132 -162V-130Z',grade(0,-265,0,-130,slate,mist));
        area('M-96 -125V-160A96 82 0 0 1 96 -160V-125Z',ink);
        for(const dir of [1,-1]){
            t.save();t.scale(dir,1);
            area('M85 -153V-161Q85 -224 18 -238Q91 -238 109 -183L109 -146Z',mist);
            area('M78 -330L50 -280L58 -277L91 -322Z',ink);
            area('M145 -283L102 -233L109 -228L159 -267Z',ink);
            area('M210 -218L140 -200L144 -195L206 -206Z',ink);
            t.restore();
        }
        t.restore();
        area('M-19 -323L-10 -284H10L19 -323Z',ochre);
        area('M-202 -158H202L177 -131H-177Z',grade(-190,-121,175,-163,slate,mist,ivory));
        area('M-181 -138H181L171 -117H-171Z',ochre);
        for(const dir of [1,-1]){
            t.save();t.scale(dir,1);
            area('M-1 -117H174V-95H149V-76H123V-57H97V-38H71V-19H45V0H-1Z',
                grade(75,-110,25,-4,ivory,mist,blue));
            t.save();
            cut('M-1 -117H174V-95H149V-76H123V-57H97V-38H71V-19H45V0H-1Z');
            for(let i=0;i<6;i++){
                const x=174-26*i,y=-114+19*i;
                area('M'+x+' '+y+'h-74l-11 7h85Z',mist);
                area('M'+x+' '+(y+7)+'h-40v12h40Z',dir===1?slate:navy);
            }
            t.restore();
            area('M-1 -118H103C103 -56 46 -34 45 0H-1Z',grade(0,-105,40,0,ivory,'#e8cfa2'));
            t.restore();
        }
    }
    t.translate(W/2,H/2);t.scale(S,S);t.rotate(angle*Math.PI/180);
    t.lineJoin='round';
    t.save();
    const mask=new Path2D();mask.rect(-360,-420,720,840);mask.addPath(path(windowD));
    t.clip(mask,'evenodd');
    ({fan,pinion,arch})[key]();
    t.restore();
    // Generate dry, matte, two-sided print stock. The center window is just the ground showing through.
    const g=paper.createRadialGradient(W/2,H/2,0,W/2,H/2,H*.61);
    spec.paper.forEach((c,i)=>g.addColorStop(i/2,c));
    paper.fillStyle=g;paper.fillRect(0,0,W,H);
    const pixels=paper.getImageData(0,0,W,H),p=pixels.data;
    const pattern=t.getImageData(0,0,W,H),src=pattern.data;
    const gap=make();
    gap.translate(W/2,H/2);gap.scale(S,S);gap.rotate(angle*Math.PI/180);
    gap.fillStyle='#ffe09c';gap.fill(path(windowD));
    const m=gap.getImageData(0,0,W,H).data;
    let state=73;
    function random(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296-.5}
    function pigments(step){
        const w=Math.ceil(W/step)+2;
        const samples=Float32Array.from({length:w*(Math.ceil(H/step)+2)},random);
        return (x,y)=>{
            const u=x/step,v=y/step,i=Math.floor(u),j=Math.floor(v),k=j*w+i;
            return ((1-u+i)*samples[k]+(u-i)*samples[k+1])*(1-v+j)+((1-u+i)*samples[k+w]+(u-i)*samples[k+w+1])*(v-j);
        };
    }
    const grain=pigments(3),pulp=pigments(14),brush=pigments(53);
    const composite=face.createImageData(W,H),data=composite.data;
    let overlap=0;
    for(let i=0;i<W*H/2;i++){
        const x=i%W,y=Math.floor(i/W),j=i*4,k=(W*H-i-1)*4;
        const fiber=grain(x,y)*6+pulp(x,y)*5+brush(x,y)*5+random()*6;
        if(src[j+3]>127&&src[k+3]>127)overlap++;
        for(let c=0;c<3;c++){
            p[j+c]=p[k+c]=p[j+c]+fiber*.6;
            const a=src[j+3]/255,b=src[k+3]/255;
            const paint=src[j+c]*a+src[k+c]*b*(1-a);
            const hatch=Math.abs(Math.sin((x*.68+y)*.30+brush(x,y)))<.22 ? 11 : 0;
            const inkValue=paint*.94+(fiber*1.35-hatch)*(a+b);
            data[j+c]=data[k+c]=m[j+3]===255||m[k+3]===255?p[j+c]:p[j+c]*(1-a)*(1-b)+inkValue;
        }
        data[j+3]=data[k+3]=255;
    }
    paper.putImageData(pixels,0,0);
    face.putImageData(composite,0,0);
    let asymmetry=0;
    for(let i=0;i<W*H/2;i++)for(let c=0;c<4;c++)if(data[4*i+c]!==data[(W*H-1-i)*4+c])asymmetry++;
    const files={};
    const save=(k,ctx)=>files[k]=ctx.canvas.toDataURL().split(',')[1];
    save(key,face);save(key+'-block',upper);save(key+'-void',gap);
    if(key==='fan')save('paper',paper);
    let centerOverlap=0;
    for(let i=0;i<W*H;i++){
        const j=i*4;
        if(m[j+3]===255&&data[j]!==p[j])centerOverlap++;
    }
    return {files,stats:{width:W,height:H,asymmetry,centerOverlap,overlap}};
}
module.exports={render};
