// Original studio view. The surface is lit from three broad panels with a
// finer reflection along the straight arrises. Position and normal stay 3D.
(() => {
    const vertex = "#version 300 es\n" + `
        layout(location=0) in vec3 position;
        layout(location=1) in vec3 normal;
        layout(location=2) in vec3 finish;
        layout(location=3) in float suitDistance;
        uniform mat3 pose;
        uniform vec3 framing;
        out vec3 N;
        out vec3 P;
        out vec3 local;
        out vec3 detail;
        out float groove;
        void main(){
            N=pose*normal; local=position; P=pose*position;
            detail=finish;
            groove=suitDistance;
            gl_Position=vec4((P.xy-framing.xy)*framing.z,-P.z*.38,1.);
        }
    `;
    const fragment = "#version 300 es\n" + `
        precision highp float;
        in vec3 N;in vec3 P;in vec3 local;in vec3 detail;
        in float groove;
        uniform float lit;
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
        void main(){
            vec3 n=normalize(N);
            float stamp=detail.x, edge=detail.y, cap=detail.z;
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
            // The engraving distance can represent an outline or a recessed face.
            // Keep the warm emission and its narrow falloff within the marking.
            float channel=1.-smoothstep(glowWidth*.52,glowWidth,groove);
            float spill=1.-smoothstep(glowWidth*.72,glowWidth+.014,groove);
            vec3 light=vec3(1.,.958,.795);
            // Keep a little of the metal grain visible across a filled luminous floor.
            float interior=1.-smoothstep(-.05,-.005,groove);
            float luminousGrain=clamp(.955+.10*low+.065*grainBody-.045*pits,.88,1.);
            light*=mix(1.,luminousGrain,interior);
            base+=lit*spill*vec3(.26,.15,.04);
            base=mix(base,light,lit*channel);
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
    function create(canvas){
        const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
        if(!gl)throw Error('本机浏览器需要启用 WebGL 2 才能旋转模型。');
        const p=gl.createProgram();
        for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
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
        const rot=gl.getUniformLocation(p,'pose'),frame=gl.getUniformLocation(p,'framing'),active=gl.getUniformLocation(p,'lit');
        let geometry,key;
        function draw(tier,suit,pose,lit=false,zoom=1,brightness,questionStroke=D4Mesh.defaultQuestionStroke,glowWidth=defaultGlowWidth,suitFinish=D4Mesh.defaultSuitFinish,topLight=defaultTopLight){
            const next=tier+'-'+suit+'-'+(suit?suitFinish:questionStroke);
            if(key!==next){
                geometry=D4Mesh.geometry(tier,suit,questionStroke,suitFinish);key=next;
                gl.bindBuffer(gl.ARRAY_BUFFER,model);
                gl.bufferData(gl.ARRAY_BUFFER,geometry.packed,gl.STATIC_DRAW);
                gl.bindBuffer(gl.ARRAY_BUFFER,engraving);
                gl.bufferData(gl.ARRAY_BUFFER,geometry.engraving,gl.STATIC_DRAW);
                gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geometry.indices,gl.STATIC_DRAW);
            }
            const mat=pose.matrix ?? rotate(pose);
            let x0=10,y0=10,x1=-10,y1=-10;
            const pos=geometry.packed;
            for(let i=0;i<pos.length;i+=9){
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
            gl.uniform3f(frame,cx,cy,factor);
            const glowing=lit && Boolean(suit);
            gl.uniform1f(active,glowing ? 1 : 0);
            // The bronze material has the same exposure in both states.
            gl.uniform1f(lift,brightness ?? 0);
            gl.uniform1f(glow,glowWidth);
            gl.uniform1f(overhead,topLight);
            gl.drawElements(gl.TRIANGLES,geometry.indices.length,gl.UNSIGNED_INT,0);
            return {geometry,mat,factor,cx,cy,x0,x1,y0,y1};
        }
        return {draw};
    }
    window.BronzeStudio={create,rotate,poses,defaultPose,glowWidths,defaultGlowWidth,topLights,defaultTopLight};
})();
