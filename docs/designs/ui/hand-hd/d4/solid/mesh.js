// A regular tetrahedron. Each plane has its own normals, including the straight
// creases. Only the four ends are closed with rational triangular patches.
(() => {
    const root = Math.sqrt, h = 1/root(3), z = 1/root(6);
    const points = [[0,2*h,z],[-1,-h,z],[1,-h,z],[0,0,-3*z]];
    const faces = [[0,1,2],[0,2,3],[0,3,1],[1,3,2]];
    const sub = (a,b)=>a.map((v,i)=>v-b[i]);
    const cross = ([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
    const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const unit = a=>{const s=1/(Math.hypot(...a)||1);return a.map(k=>s*k)};
    const smooth=(l,r,t)=>{const x=Math.max(0,Math.min(1,(t-l)/(r-l)));return x*x*(3-2*x)};
    const frames = faces.map(ids=>{
        const [a,b,c]=ids.map(i=>points[i]);
        const normal=unit(cross(sub(b,a),sub(c,a)));
        const right=unit(sub(c,b)),up=unit(cross(normal,right));
        return {ids,a,b,c,normal,right,up};
    });
    const suits=['♠','♦','♣','♥'];
    const questionStrokes=[.046,.055,.064,.075,.082];
    const defaultQuestionStroke=questionStrokes[3];
    const questionAngles=[0,180,300,60];
    const questionHook='M-29 -29 C-29 -54 -3 -59 17 -49 C34 -41 36 -21 22 -9 C13 -2 0 5 0 19';
    const suitFinishes=[
        {id:'outline',filled:false},
        {id:'shallow',filled:true,depth:.026,oxide:.63},
        {id:'standard',filled:true,depth:.039,oxide:.77},
        {id:'deep',filled:true,depth:.052,oxide:.88}
    ];
    const defaultSuitFinish=3;
    const patterns = new Map();
    // Use the already approved B1 vector contour as a die to press the surface.
    // No label geometry or image is layered onto the metal.
    function contour(symbol) {
        if(patterns.has(symbol))return patterns.get(symbol);
        const path=document.createElementNS('http://www.w3.org/2000/svg','path');
        path.setAttribute('d',symbol==='?'?questionHook:HandSuitDivider.profiles[symbol].d);
        const size=path.getTotalLength(),samples=450;
        const curve=[];
        for(let i=0;i<=samples;i++){
            const p=path.getPointAtLength(i*size/samples);
            curve.push([p.x*.00945,-p.y*.00945-.054]);
        }
        const mapSize=440,range=1.14;
        const depth=new Float32Array(mapSize*mapSize).fill(.10);
        const k=mapSize/range;
        for(let i=1;i<curve.length;i++){
            const [x0,y0]=curve[i-1],dx=curve[i][0]-x0,dy=curve[i][1]-y0;
            const len=dx*dx+dy*dy;
            const u=Math.floor(k*x0+mapSize/2),v=Math.floor(k*y0+mapSize/2);
            for(let row=Math.max(0,v-34);row<=Math.min(mapSize-1,v+34);row++)
                for(let col=Math.max(0,u-34);col<=Math.min(mapSize-1,u+34);col++){
                    const x=(col-mapSize/2)/k-x0, y=(row-mapSize/2)/k-y0;
                    const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(len||1)));
                    const d=root((x-t*dx)**2+(y-t*dy)**2);
                    const j=row*mapSize+col;
                    if(d<depth[j])depth[j]=d;
                }
        }
        // The closed suit contour also defines a signed distance field. Its
        // negative interior displaces the whole floor of a filled indentation.
        const signed=symbol==='?'?null:depth.slice();
        if(signed){
            for(let row=0;row<mapSize;row++){
                const y=(row-mapSize/2)/k;
                const crossings=[];
                for(let i=1;i<curve.length;i++){
                    const [x0,y0]=curve[i-1], [x1,y1]=curve[i];
                    if((y0>y)!==(y1>y))crossings.push(x0+(x1-x0)*(y-y0)/(y1-y0));
                }
                crossings.sort((a,b)=>a-b);
                for(let i=0;i+1<crossings.length;i+=2){
                    const left=Math.max(0,Math.ceil(crossings[i]*k+mapSize/2));
                    const right=Math.min(mapSize-1,Math.floor(crossings[i+1]*k+mapSize/2));
                    for(let col=left;col<=right;col++)signed[row*mapSize+col]*=-1;
                }
            }
        }
        function distance(x,y,filled=false){
            const ux=x*k+mapSize/2,vy=y*k+mapSize/2;
            if(ux<0||vy<0||ux>=mapSize-1||vy>=mapSize-1)return .1;
            const i=Math.floor(ux),j=Math.floor(vy),dx=ux-i,dy=vy-j,n=i+mapSize*j;
            const field=filled&&signed?signed:depth;
            const curveDistance=(1-dy)*(field[n]*(1-dx)+field[n+1]*dx)+
                                dy*(field[n+mapSize]*(1-dx)+field[n+mapSize+1]*dx);
            if(symbol==='?'){
                const dotDistance=Math.max(0,Math.hypot(x,y+.451)-.018);
                return Math.min(curveDistance,dotDistance);
            }
            return curveDistance;
        }
        patterns.set(symbol,distance);
        return distance;
    }
    // Rotate the canonical four-suit tetrahedron so the requested face and its
    // upper vertex face forward. This keeps the other three markings on the
    // same physical planes, including their orientation around each face.
    function faceMarks(suit){
        if(!suit)return frames.map(({right,up},i)=>{
            const angle=questionAngles[i]*Math.PI/180;
            const c=Math.cos(angle),s=Math.sin(angle);
            return {symbol:'?',right:right.map((v,k)=>v*c+up[k]*s),
                up:up.map((v,k)=>v*c-right[k]*s)};
        });
        const selected=faces[suits.indexOf(suit)];
        const front=faces[0];
        const vertexMap=points.map((_,i)=>{
            const index=selected.indexOf(i);
            return index===-1?3:front[index];
        });
        const marks=[];
        for(const [i,face] of faces.entries()){
            const [a,b,c]=face.map(vertex=>vertexMap[vertex]);
            const target=faces.findIndex(ids=>ids.includes(a)&&ids.includes(b)&&ids.includes(c));
            const right=unit(sub(points[c],points[b]));
            marks[target]={symbol:suits[i],right,up:unit(cross(frames[target].normal,right))};
        }
        return marks;
    }
    const presets=[{id:'R1',cut:18},{id:'R2',cut:32},{id:'R3',cut:48}];
    const steps=240;
    function geometry(which=1,suit='♠',questionStroke=defaultQuestionStroke,suitFinish=defaultSuitFinish,live=false,relief=null) {
        const n=relief?.steps??(live?steps/2:steps),q=presets[which].cut*n/steps,t=q/n;
        const vertices=[],indices=[];
        const marks=faceMarks(suit).map(mark=>({...mark,imprint:contour(mark.symbol)}));
        // A planar triangle grid, excluding the three clipped corner regions.
        // Its last row follows exactly the same arc as the patch that closes it.
        for(const [fi,{a,b,c,normal}] of frames.entries()){
            const corner=[a,b,c], ids=new Int32Array((n+1)**2).fill(-1);
            const {symbol,right,up,imprint}=marks[fi];
            const radius=symbol==='?'?questionStroke:.046;
            const floorScale=symbol==='?'?Math.max(1,radius/.064):1;
            const finish=suitFinishes[symbol==='?'?0:suitFinish];
            for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){
                const k=n-i-j;
                if(Math.max(i,j,k)>n-q)continue;
                const bary=[i/n,j/n,k/n];
                const largest=i>=j&&i>=k?0:j>=k?1:2;
                const s=(largest+1)%3,u=(largest+2)%3;
                const sum=bary[s]+bary[u];
                if(sum<.5){
                    const p=bary[s]/sum,m=1-p,w=p*p+p*m+m*m;
                    const shift=t*smooth(.5,t,sum);
                    bary[s]+=shift*(p*p/w-p);
                    bary[u]+=shift*(m*m/w-m);
                    bary[largest]=1-bary[s]-bary[u];
                }
                const pos=[0,1,2].map(axis=>corner[0][axis]*bary[0]+corner[1][axis]*bary[1]+corner[2][axis]*bary[2]);
                const x=dot(pos,right),y=dot(pos,up);
                const size=relief?.markScale??1;
                const distance=imprint(x/size,y/size,finish.filled);
                const depth=finish.filled
                    ?finish.depth*smooth(.028,-.026,distance)
                    :.033*smooth(radius,.013*floorScale,distance);
                const oxide=finish.filled
                    ?finish.oxide*smooth(.025,-.030,distance)
                    :.9*smooth(radius,.021*floorScale,distance);
                const border=Math.min(...bary)*root(3);
                const bevel=relief?.profile(bary,largest,t,border);
                const displacement=depth*size+(bevel?.depth??0);
                for(let m=0;m<3;m++)pos[m]-=normal[m]*displacement;
                const edge=bevel?.distance??(1-smooth(.001,.019,border));
                ids[i*(n+1)+j]=vertices.length;
                // Baked single-face icons use only the front channel. A live die can turn to any face.
                const emissive=finish.filled?distance+.034:distance;
                vertices.push([pos,(live||fi===0)&&suit?emissive:1,oxide,edge,0]);
            }
            for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){
                const p=i*(n+1)+j;
                const a=ids[p],b=ids[p+n+1],c=ids[p+1],d=ids[p+n+2];
                if(a>=0&&b>=0&&c>=0)indices.push(a,b,c);
                if(d>=0&&b>=0&&c>=0)indices.push(c,b,d);
            }
        }
        const faceSize=vertices.length/4,faceIndices=indices.length/4;
        for(const [k,o] of points.entries()){
            const rays=points.filter((_,i)=>i!==k).map(v=>sub(v,o));
            const ids=new Int32Array((q+1)**2);
            for(let i=0;i<=q;i++)for(let j=0;j<=q-i;j++){
                const a=i/q,b=j/q,c=1-a-b;
                const denom=a*a+b*b+c*c+a*b+b*c+c*a;
                const p=o.map((v,axis)=>v+t*(a*a*rays[0][axis]+b*b*rays[1][axis]+c*c*rays[2][axis])/denom);
                ids[i*(q+1)+j]=vertices.length;
                // This patch has a curved normal. The planar edge ends at the patch.
                vertices.push([p,1,0,.22,1]);
            }
            const emit=(a,b,c)=>{
                const A=vertices[a][0],B=vertices[b][0],C=vertices[c][0];
                if(dot(cross(sub(B,A),sub(C,A)),o)>0)indices.push(a,b,c);
                else indices.push(a,c,b);
            };
            for(let i=0;i<q;i++)for(let j=0;j<q-i;j++){
                const p=i*(q+1)+j;
                emit(ids[p],ids[p+q+1],ids[p+1]);
                if(i+j<q-1)emit(ids[p+1],ids[p+q+1],ids[p+q+2]);
            }
        }
        const normals=new Float32Array(vertices.length*3);
        for(let i=0;i<indices.length;i+=3){
            const a=indices[i],b=indices[i+1],c=indices[i+2];
            const A=vertices[a][0],B=vertices[b][0],C=vertices[c][0];
            const f=cross(sub(B,A),sub(C,A));
            for(const idx of [a,b,c]){
                normals[idx*3]+=f[0];normals[idx*3+1]+=f[1];normals[idx*3+2]+=f[2];
            }
        }
        const packed=new Float32Array(vertices.length*9);
        const engraving=new Float32Array(vertices.length);
        const bounds=[[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
        vertices.forEach(([p,distance,oxide,edge,cap],i)=>{
            engraving[i]=distance;
            packed.set(p,i*9);
            const n=normals.subarray(3*i,3*i+3);
            packed.set(unit(n),9*i+3);
            packed.set([oxide,edge,cap],9*i+6);
            for(let k=0;k<3;k++){
                bounds[0][k]=Math.min(bounds[0][k],packed[9*i+k]);
                bounds[1][k]=Math.max(bounds[1][k],packed[9*i+k]);
            }
        });
        return {packed,engraving,indices:new Uint32Array(indices),bounds,faceSize,faceIndices,faceSymbols:marks.map(mark=>mark.symbol)};
    }
    // Orient the selected face back into the common tetrahedron's coordinates.
    function faceBasis(suit){
        const {right,up,normal}=frames[suits.indexOf(suit)];
        return [...right,...up,...normal];
    }
    window.D4Mesh={geometry,faceBasis,contour,presets,steps,questionStrokes,defaultQuestionStroke,questionAngles,suitFinishes,defaultSuitFinish};
})();
