// Original studio view. The surface is lit from three broad panels with a
// finer reflection along the straight arrises. Position and normal stay 3D.
(() => {
    const vertex = "#version 300 es\n" + `
        layout(location=0) in vec3 position;
        layout(location=1) in vec3 normal;
        layout(location=2) in vec3 finish;
        layout(location=3) in float suitDistance;
        uniform mat3 pose;
        uniform vec3 translation;
        uniform vec3 framing;
        uniform int faceSize;
        uniform vec4 faceLight;
        uniform vec4 blackSuits;
        uniform vec4 litEngravings;
        flat out float illumination;
        flat out float darkInk;
        out float lamp;
        out vec3 objectN;
        out vec3 N;
        out vec3 P;
        out vec3 local;
        out vec3 detail;
        out float groove;
        void main(){
            N=pose*normal; local=position; P=pose*position+translation;
            detail=finish;
            groove=suitDistance;
            int face=min(gl_VertexID/faceSize,3);
            lamp=faceLight[face];
            darkInk=blackSuits[face];
            illumination=litEngravings[face];
            objectN=normal;
            gl_Position=vec4((P.xy-framing.xy)*framing.z,-P.z*.38,1.);
        }
    `;
    const fragment = "#version 300 es\n" + `
        precision highp float;
        in vec3 N;in vec3 P;in vec3 local;in vec3 detail;
        in float groove;
        in float lamp;
        flat in float darkInk;
        flat in float illumination;
        in vec3 objectN;
        uniform int material;
        uniform bool engravingOnly;
        uniform mat3 pose;
        uniform float inspect;
        uniform float bronzeLift;
        uniform float glowWidth;
        uniform float topLight;
        out vec4 frag;
        float hash(vec3 q) {
            q=fract(q*vec3(0.1031,0.0992,0.0973));
            q+=dot(q,q.zyx+33.33);
            return fract((q.x+q.y)*q.z);
        }
        float noise(vec3 p) {
            vec3 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
            return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                           mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                           mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z)-.5;
        }
        float panel(vec3 r, vec3 dir, float sharp){
            return pow(max(0.,dot(r,normalize(dir))),sharp);
        }
        // A rectangular studio card in reflected space. A gloss change tightens
        // its penumbra, without changing the body colour or the engraving.
        float softBox(vec3 r, vec3 axis, vec3 up, vec2 wh, float soft){
            vec3 d=normalize(axis), x=normalize(cross(up,d)), y=cross(d,x);
            float f=dot(d,r);
            vec2 p=abs(vec2(dot(x,r),dot(y,r))/max(.001,f))-wh;
            float sdf=length(max(p,0.))+min(max(p.x,p.y),0.);
            return step(.0,f)*(1.-smoothstep(-soft,soft,sdf));
        }
        // Finite light panels seen through a moulded dielectric surface.
        // A small crown rolls the reflection while the silhouette stays straight.
        float strip(vec3 r, vec3 axis, vec3 vertical, vec2 size, float blur){
            vec3 d=normalize(axis), x=normalize(cross(vertical,d)), y=cross(d,x);
            float z=dot(d,r);
            vec2 uv=vec2(dot(r,x),dot(r,y))/max(.15,z);
            float rad=.965*min(size.x,size.y);
            vec2 q=abs(uv)-size+rad;
            float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-rad;
            float width=blur+.48*min(fwidth(sd),.14);
            return step(0.,z)*(1.-smoothstep(-width,width,sd));
        }
        vec3 polymer(vec3 n,float strength){
            vec3 v=normalize(vec3(0.,.12,4.6)-P);
            vec3 r=reflect(-v,n);
            float grazing=pow(1.-clamp(dot(n,v),0.,1.),3.);
            float diffuse=dot(n,normalize(vec3(-.52,.86,.72)))*.5+.5;
            float wrap=clamp(.71*diffuse+.1*n.y+.155*n.z+.143*P.y-.019*P.x,.0,1.);
            vec3 base=mix(vec3(.346,.397,.486),vec3(.974,.963,.938),wrap);
            float blur=mix(.058,.008,sqrt(strength));
            float sky=smoothstep(-.15,.68,r.y);
            float edge=smoothstep(.16-blur,.28+blur,r.y+.18*r.x-.09*r.z);
            vec3 room=mix(vec3(.19,.25,.36),vec3(.93,.97,1.),sky*.45+edge*.55);
            float floorBounce=panel(r,vec3(.66,-.74,-.43),9.);
            base+=vec3(.116,.094,.061)*floorBounce;
            base=mix(base,room,.089+.108*strength+.32*grazing);
            base+=vec3(.105,.102,.10)*panel(r,vec3(.43,-.63,.65),5.);
            base+=vec3(.095,.103,.127)*panel(r,vec3(-.97,.05,.11),28.);
            base-=vec3(.168,.151,.115)*panel(r,vec3(-.89,.49,.24),15.);
            // Warm upper panel, thin side strip and a cool return below.
            float key=strip(r,vec3(-.801,.595,-.034),vec3(.03,.54,-.83),vec2(.082,.025),blur);
            float fill=strip(r,vec3(.63,.50,.65),vec3(-.26,1.,0.),vec2(.065,.44),blur);
            float rim=strip(r,vec3(-.99,.114,.08),vec3(.21,1.,-.40),vec2(.017,.095),blur*.68);
            float low=strip(r,vec3(.26,-.86,-.43),vec3(0.,0.,1.),vec2(.57,.049),blur*.82);
            float high=strip(r,vec3(-.18,.8,.55),vec3(.11,.37,.9),vec2(.51,.074),blur);
            float hood=strip(r,vec3(.27,-.66,.69),vec3(.33,.78,.35),vec2(.146,.032),blur);
            float back=strip(r,vec3(.68,.09,-.71),vec3(-.05,1.,0.),vec2(.12,.69),blur);
            float flag=strip(r,vec3(.17,-.81,-.57),vec3(-.25,.1,1.),vec2(.68,.12),blur*3.);
            float sideLight=strip(r,vec3(.235,-.218,-.945),vec3(.49,.78,-.05),vec2(.041,.010),blur*.67);
            float stripe=key*(.39+.61*smoothstep(.51,.67,r.y))+.51*sideLight+.94*fill+.77*rim+.52*low+.8*high+.59*hood+.46*back;
            // Secondary environment changes with view angle, across the narrow face as well.
            base+=vec3(.18,.174,.162)*flag*(.54+strength*.46);
            base+=vec3(.026,.042,.075)*panel(r,vec3(.98,-.2,-.5),5.);
            base+=vec3(.051,.057,.081)*panel(r,vec3(.235,-.224,-.945),62.);
            base+=vec3(.075,.073,.061)*smoothstep(.51,.735,n.z)*(1.-strength*.45);
            base+=vec3(.16,.15,.137)*panel(r,vec3(-.54,.50,.67),46.);
            base-=vec3(.083,.079,.07)*panel(r,vec3(-.85,.34,-.48),10.)*strength;
            float glint=stripe*mix(.5,1.12,strength);
            base-=vec3(.082,.077,.064)*panel(r,vec3(-.795,.61,-.049),127.);
            base+=.051*panel(r,vec3(-.753,.66,-.16),168.);
            base+=vec3(.022,.024,.034)*smoothstep(-.32,.55,P.y);
            base+=.064*panel(r,vec3(-.27,.16,.95),8.);
            base=mix(base,vec3(1.16,1.16,1.155),clamp(glint,0.,1.));
            base+=vec3(.88,.95,1.)*(.275*grazing+.075*panel(r,vec3(.76,.30,.43),8.));
            base+=vec3(.24,.228,.197)*panel(r,vec3(-.76,-.135,-.65),41.);
            return base;
        }
        vec3 suitPigment(float t){
            if(material>=10 && darkInk>.5)
                return mix(vec3(.008,.009,.014),vec3(.042,.044,.055),t);
            if(material<7)return mix(vec3(.010,.013,.019),vec3(.053,.059,.071),t);
            vec3 pigment=material==7?vec3(.995,.226,.085):material==8?vec3(.91,.045,.052):vec3(.68,.025,.083);
            float pocket=1.-smoothstep(-.047,-.006,groove);
            return pigment*(.69+.21*t+.10*pocket)+vec3(.07,.022,.015)*max(P.y,0.);
        }
        vec3 moulded(vec3 n, float stamp, float cap){
            vec3 v=normalize(vec3(0.,.20,5.4)-P);
            vec3 m=normalize(objectN);
            vec3 sides[4]=vec3[4](vec3(0,0,1),vec3(.816497,.471405,-.333333),
                vec3(-.816497,.471405,-.333333),vec3(0,-.942809,-.333333));
            vec3 bevel=vec3(0.), roll=vec3(0.);
            for(int i=0;i<4;i++){
                vec3 a=sides[i];
                float w=smoothstep(.342,.40825,dot(local,a))*(1.-smoothstep(.42,.86,dot(m,a)));
                bevel+=w*a;
                float edge=1.-smoothstep(.0,.20,.40825-dot(local,a));
                roll+=edge*edge*(1.-smoothstep(.45,.81,dot(m,a)))*a;
            }
            vec3 bend=local-m*dot(m,local);
            vec3 shell=normalize(n+pose*((bevel*.54+roll*.155)*(1.-cap)+bend*.154));
            n=normalize(n+(1.-cap)*pose*(bevel*.59+bend*.065));
            float grade=material>=7?.5:clamp((float(material)-4.)/2.,0.,1.);
            float blur=mix(.145,.026,grade), intensity=mix(.38,1.,grade);
            vec3 r=reflect(-v,n);
            float rim=pow(1.-clamp(dot(v,n),.0,1.),3.);
            float key=softBox(r,vec3(-.88,.81,.43),vec3(.45,1.,0.),vec2(.47,.099),blur);
            float side=softBox(r,vec3(.68,.54,.66),vec3(-.23,1.,0.),vec2(.106,.52),blur*.83);
            float lip=softBox(r,vec3(.23,-.91,-.22),vec3(.1,.2,1.),vec2(.64,.066),blur*.9);
            float line=softBox(r,vec3(-1.,.15,-.12),vec3(.12,1.,0.),vec2(.051,.48),blur*.65);
            float diffuse=dot(n,normalize(vec3(-.47,.81,.91)))*.5+.5;
            float t=clamp(.815*diffuse+.15*n.y+.11*n.z+.093*P.y-.047*P.x,0.,1.);
            vec3 body=mix(vec3(.38,.44,.55),vec3(.922,.914,.897),t);
            body+=vec3(.046,.043,.042)*panel(r,vec3(-.78,.93,.23),5.);
            body+=vec3(.056,.072,.114)*panel(r,vec3(.77,-.16,-.49),7.);
            float mouth=smoothstep(.015,.25,stamp)*(1.-smoothstep(.50,.81,stamp));
            float empty=inspect*(1.-step(.01,lamp))*(1.-smoothstep(-.044,-.022,groove));
            float fill=smoothstep(.47,.75,stamp)*(1.-empty*.97);
            vec3 ink=suitPigment(t);
            body=mix(body*(1.-mouth*.45),ink,fill);
            float polished=(.27*key+.32*side+.22*lip+.40*line)*intensity;
            body+=vec3(1.,.991,.975)*(polished*(1.-.72*fill)+.18*rim);
            body+=mouth*(.11+.38*max(0.,n.y)+.23*lamp);
            body+=.16*panel(r,vec3(-.52,1.,-.6),28.)+.10*panel(r,vec3(.92,.83,-.5),25.);
            body+=.005*noise(local*180.);
            // Keep the recess and its pigment independent of the shell gloss.
            if(material>10){
                float strength=.5*(float(material)-11.);
                vec3 plastic=polymer(shell,strength);
                body=mix(plastic,body,smoothstep(.005,.15,stamp));
            }
            // Let the white plastic keep a visible shoulder below the glints.
            vec3 excess=max(body-.87,vec3(0.));
            return min(body,vec3(.87))+.13*(1.-exp(-excess/.13));
        }
        // One response for a playable hand mark and a completed set on the die.
        vec3 engravedLight(vec3 base,float amount,float low,float grainBody,float pits,float power){
            // The engraving distance can represent an outline or a recessed face.
            // Keep the warm emission and its narrow falloff within the marking.
            float channel=1.-smoothstep(glowWidth*.52,glowWidth,groove);
            float spill=1.-smoothstep(glowWidth*.72,glowWidth+.014,groove);
            vec3 light=vec3(1.,.958,.795);
            // Keep a little of the metal grain visible across a filled luminous floor.
            float interior=1.-smoothstep(-.05,-.005,groove);
            float luminousGrain=clamp(.955+.10*low+.065*grainBody-.045*pits,.88,1.);
            light*=mix(1.,luminousGrain,interior);
            base+=power*amount*spill*vec3(.26,.15,.04);
            base=mix(base,light*power,amount*channel);
            return base;
        }
        /* REVIEW_SURFACE */
        void main(){
            if(!gl_FrontFacing){frag=vec4(.135,.115,.115,1.);return;}
            vec3 n=normalize(N);
            float stamp=detail.x, edge=detail.y, cap=detail.z;
            #ifdef HAS_REVIEW_SURFACE
            if(material>=FIRST_REVIEW_MATERIAL){
                vec3 colour=reviewSurface(n,stamp,edge,cap);
                if(illumination>0. && groove<glowWidth+.014){
                    float low=noise(local*5.)+.46*noise(local*12.);
                    float grainBody=noise(local*46.)+.6*noise(local*103.);
                    float grain=noise(local*253.)+.52*noise(local*436.);
                    float pits=smoothstep(.24,.57,.52*grain+.34*grainBody+.32*low);
                    colour=engravedLight(colour,1.,low,grainBody,pits,illumination);
                }
                float coverage=engravingOnly ? 1.-smoothstep(glowWidth,glowWidth+.014,groove) : 1.;
                // The WebGL canvas is premultiplied when composited into the rail.
                frag=vec4(colour*coverage,coverage);return;
            }
            #endif
            if(material>=4){frag=vec4(moulded(n,stamp,cap),1.);return;}
            if(material!=0){
                // Two-shot moulded resin. Colour follows the part, highlights stay in studio space.
                vec3 m=normalize(objectN);
                float dark=max(m.z,dot(m,vec3(-.816497,.471405,-.333333)));
                float white=max(dot(m,vec3(.816497,.471405,-.333333)),dot(m,vec3(0.,-.942809,-.333333)));
                bool black=material==2||(material==3&&dark>white);
                float grain=noise(local*145.)*.015+noise(local*272.)*.009;
                vec3 v=normalize(vec3(0.,.28,5.)-P);
                vec3 r=reflect(-v,n);
                float diffuse=max(0.,dot(n,normalize(vec3(-.53,.9,.74))));
                float sky=.5+.5*n.y;
                float light=clamp(.48*diffuse+.26*sky+.19*max(n.z,0.)+.095*P.y-.04*P.x,.0,1.);
                float area=panel(r,vec3(-.95,1.15,.43),6.)*.44+panel(r,vec3(.82,1.,.1),13.)*.30;
                float kicker=panel(r,vec3(-.6,-1.3,.7),24.)*.47+panel(r,vec3(1.15,.32,-.7),15.)*.47;
                float fres=pow(1.-clamp(dot(v,n),0.,1.),3.);
                vec3 porcelain=mix(vec3(.42,.45,.52),vec3(.927,.915,.868),light);
                vec3 carbon=mix(vec3(.022,.026,.04),vec3(.143,.15,.172),light);
                vec3 enamel=black?carbon:porcelain;
                enamel+=grain+min(.44,.27*area+.28*kicker+.17*fres+.14*edge)*(black?1.:.64);
                enamel+=(.13*panel(r,vec3(-.94,1.13,.34),31.)+.09*panel(r,vec3(1.23,.64,-.12),19.))*(black?1.2:.75);
                enamel=mix(enamel,vec3(.93,.947,.974),edge*(.18+.32*sky));
                float wall=smoothstep(.03,.36,stamp)*(1.-smoothstep(.47,.8,stamp));
                float floorTone=smoothstep(.49,.8,stamp);
                enamel*=1.-.52*wall;
                enamel+=wall*.28*max(0.,n.y);
                vec3 opposite=black?mix(vec3(.70,.73,.79),vec3(.994,.988,.95),light)
                                   :mix(vec3(.021,.025,.037),vec3(.074,.074,.083),light);
                float empty=inspect*(1.-step(.01,lamp))*(1.-smoothstep(-.043,-.022,groove));
                enamel=mix(enamel,opposite+grain,floorTone*(1.-empty*.98));
                // Only the lip catches light, leaving the engraved face legible.
                enamel+=lamp*wall*.34;
                enamel+=inspect*step(.8,lamp)*edge*.22;
                frag=vec4(enamel,1.);
                return;
            }
            float low=noise(local*5.)+.46*noise(local*12.);
            float grainBody=noise(local*46.)+.6*noise(local*103.);
            float grain=noise(local*253.)+.52*noise(local*436.);
            float brushed=noise(vec3(local.x*48.+local.y*15.,local.y*346.+local.x*120.,local.z*230.));
            float pits=smoothstep(.24,.57,.52*grain+.34*grainBody+.32*low);
            vec3 view=normalize(vec3(0.,.54,5.)-P);
            vec3 worn=n+.038*vec3(grain+grainBody,brushed-grain,low+grainBody);
            vec3 r=reflect(-view,normalize(worn));
            float diff=max(dot(normalize(worn),normalize(vec3(-.65,.97,.72))),0.);
            float shift=.58*low+.46*grainBody+.36*grain+.24*brushed;
            float key=panel(r,vec3(-.86,1.0,.26),5.6);
            float soft=panel(r,vec3(-.85,.38,.86),4.);
            float strip=panel(r,vec3(.44,.93,-.6),15.);
            float under=panel(r,vec3(.88,-.95,.16),11.);
            float rim=panel(r,vec3(1.4,.2,-.7),8.);
            float face=.155+.092*P.y-.045*P.x+.207*diff+.30*key+.15*soft+.41*strip+.28*under+.16*rim;
            // Attenuate the overhead key and upper reflection independently of the fill lights.
            float topReduction=1.-topLight;
            face-=topReduction*(.092*max(0.,P.y)+.207*diff+.30*key+.41*strip);
            // A broad, offset light card grazes just one side of the satin metal.
            float box=panel(r,vec3(-.96,.11,.06),6.0)+panel(r,vec3(1.,.23,.35),9.);
            float reflection=smoothstep(.44,1.27,P.y-.47*P.x+.055*grain+.11*low);
            face+=topLight*(.135*reflection+.17*box*reflection);
            face*=1.+.37*shift-.28*pits;
            face+=.045*cap+topLight*.066*max(0.,n.y);
            float gloss=.48+.28*diff+.24*soft+.26*key+.26*strip+.18*rim+.16*max(0.,P.y)+.18*reflection;
            gloss-=topReduction*(.28*diff+.26*key+.26*strip+.16*max(0.,P.y)+.18*reflection);
            face=mix(face,gloss-.31*pits+.04*grain,edge*.9);
            // Lift the broad midtones and roll off at the polished edges.
            face+=bronzeLift*(1.-smoothstep(.40,.97,face))*(1.+.08*shift);
            // True grooves have a dark floor, a lit inner wall and opposite shadow.
            float carve=stamp*.91;
            face*=1.-carve;
            face+=.185*max(0.,n.y)*smoothstep(.02,.21,stamp)*(1.-smoothstep(.46,.75,stamp));
            vec3 shadow=vec3(.060,.052,.054), brass=vec3(.589,.472,.353), warm=vec3(.955,.874,.716);
            vec3 base=mix(shadow,brass,clamp(face*1.72,0.,1.));
            base=mix(base,warm,clamp((face-.57)*2.6,0.,1.));
            base=mix(base,vec3(dot(base,vec3(.28,.56,.16))),.18);
            base=engravedLight(base,lamp,low,grainBody,pits,1.);
            frag=vec4(base,1.);
        }
    `;
    const rad=Math.PI/180;
    const poses=[[-35,6,6],[-39,2,14],[-37,15,-10],[36,9,7],[-25.77,-29.33,14]];
    const defaultPose=4;
    const glowWidths=[.040,.050,.058];
    const defaultGlowWidth=glowWidths[1];
    const topLights=[1,.92,.84,.76];
    const defaultTopLight=topLights[2];
    function rotate([yaw,pitch,roll]){
        const c=Math.cos(yaw*rad),s=Math.sin(yaw*rad),a=Math.cos(pitch*rad),b=Math.sin(pitch*rad);
        const u=Math.cos(roll*rad),v=Math.sin(roll*rad);
        return [u*c-v*b*s, v*c+u*b*s,-a*s, -v*a,u*a,b, u*s+v*b*c,v*s-u*b*c,a*c];
    }
    function create(canvas,live=false,study=null){
        const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
        if(!gl)throw Error('本机浏览器需要启用 WebGL 2 才能旋转模型。');
        const p=gl.createProgram();
        const surface=study?fragment.replace('/* REVIEW_SURFACE */',
            '#define HAS_REVIEW_SURFACE\n#define FIRST_REVIEW_MATERIAL '+study.first+'\n'+study.shader):fragment;
        for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,surface]]){
            const s=gl.createShader(type);
            gl.shaderSource(s,src);gl.compileShader(s);
            if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
            gl.attachShader(p,s);
        }
        gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
        gl.useProgram(p);
        gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
        const model=gl.createBuffer(),faces=gl.createBuffer();
        const engraving=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,model);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,faces);
        for(let i=0;i<3;i++){
            gl.enableVertexAttribArray(i);
            gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,12*i);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER,engraving);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3,1,gl.FLOAT,false,0,0);
        const lift=gl.getUniformLocation(p,'bronzeLift');
        const glow=gl.getUniformLocation(p,'glowWidth');
        const overhead=gl.getUniformLocation(p,'topLight');
        const rot=gl.getUniformLocation(p,'pose'),frame=gl.getUniformLocation(p,'framing'),active=gl.getUniformLocation(p,'faceLight');
        const faceSize=gl.getUniformLocation(p,'faceSize');
        const blackSuits=gl.getUniformLocation(p,'blackSuits');
        const litEngravings=gl.getUniformLocation(p,'litEngravings');
        const translation=gl.getUniformLocation(p,'translation');
        const material=gl.getUniformLocation(p,'material');
        const openFill=gl.getUniformLocation(p,'openFill');
        const engravingOnly=gl.getUniformLocation(p,'engravingOnly');
        const inspect=gl.getUniformLocation(p,'inspect');
        const meshes=new Map();
        let geometry,key;
        function draw(tier,suit,pose,lit=false,zoom=1,brightness,questionStroke=D4Mesh.defaultQuestionStroke,glowWidth=defaultGlowWidth,suitFinish=D4Mesh.defaultSuitFinish,topLight=defaultTopLight){
            const compact=!!(study?.compact && pose.compact);
            const relief=study && pose.material>=study.first?(compact?study.compact:study.relief):null;
            const next=tier+'-'+suit+'-'+(suit?suitFinish:questionStroke)+(relief?(compact?'-compact':'-relief'):'');
            if(key!==next){
                geometry=meshes.get(next)??D4Mesh.geometry(tier,suit,questionStroke,suitFinish,live,relief);
                if(study)meshes.set(next,geometry);
                key=next;
                gl.uniform1i(faceSize,geometry.faceSize);
                gl.uniform4fv(blackSuits,geometry.faceSymbols.map(face=>face==='♠'||face==='♣'||face==='?'?1:0));
                gl.bindBuffer(gl.ARRAY_BUFFER,model);
                gl.bufferData(gl.ARRAY_BUFFER,geometry.packed,gl.STATIC_DRAW);
                gl.bindBuffer(gl.ARRAY_BUFFER,engraving);
                gl.bufferData(gl.ARRAY_BUFFER,geometry.engraving,gl.STATIC_DRAW);
                gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.indices,gl.STATIC_DRAW);
            }
            const mat=pose.matrix ?? rotate(pose);
            let x0=10,y0=10,x1=-10,y1=-10;
            const pos=geometry.packed;
            for(let i=live?geometry.faceSize*4*9:0;i<pos.length;i+=9){
                const x=mat[0]*pos[i]+mat[3]*pos[i+1]+mat[6]*pos[i+2];
                const y=mat[1]*pos[i]+mat[4]*pos[i+1]+mat[7]*pos[i+2];
                x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
            }
            const factor=1.81/Math.max(x1-x0,y1-y0)*zoom;
            const cx=(x0+x1)*.5,cy=(y0+y1)*.5;
            gl.viewport(0,0,canvas.width,canvas.height);
            gl.clearColor(0,0,0,0);
            gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
            gl.uniformMatrix3fv(rot,false,mat);
            gl.uniform1i(material,pose.material??0);
            gl.uniform1f(openFill,pose.openFill??0);
            gl.uniform1i(engravingOnly,pose.engravingOnly?1:0);
            gl.uniform1f(inspect,pose.inspect?1:0);
            if(pose.frame)gl.uniform3fv(frame,pose.frame);
            else gl.uniform3f(frame,cx,cy,factor);
            const glowing=lit && Boolean(suit);
            gl.uniform4fv(litEngravings,pose.emissions??[0,0,0,0]);
            gl.uniform4fv(active,pose.lights ?? [glowing?1:0,0,0,0]);
            // The bronze material has the same exposure in both states.
            gl.uniform1f(lift,brightness ?? 0);
            gl.uniform1f(glow,glowWidth);
            gl.uniform1f(overhead,topLight);
            if(pose.parts){
                gl.disable(gl.CULL_FACE);
                pose.parts.forEach(({m,offset},i)=>{
                    gl.uniformMatrix3fv(rot,false,m);
                    gl.uniform3fv(translation,offset);
                    gl.drawElements(gl.TRIANGLES,geometry.faceIndices,gl.UNSIGNED_INT,i*geometry.faceIndices*4);
                });
                gl.enable(gl.CULL_FACE);
            }else{
                gl.uniform3f(translation,0,0,0);
                gl.drawElements(gl.TRIANGLES,geometry.indices.length,gl.UNSIGNED_INT,0);
            }
            return {geometry,mat,factor,cx,cy,x0,x1,y0,y1};
        }
        return {draw};
    }
    window.BronzeStudio={create,rotate,poses,defaultPose,glowWidths,defaultGlowWidth,topLights,defaultTopLight};
})();
