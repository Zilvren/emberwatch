// Matrices use the same column-major basis as the R3 master and the WebGL vertex shader.
const dieMath=(()=>{
    const dot=(a,b)=>a.reduce((v,n,i)=>v+n*b[i],0);
    const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
    const norm=a=>{const r=Math.hypot(...a)||1;return a.map(n=>n/r)};
    const apply=(m,p)=>[0,1,2].map(i=>m[i]*p[0]+m[i+3]*p[1]+m[i+6]*p[2]);
    const mul=(m,n)=>[0,3,6].flatMap(i=>apply(m,n.slice(i,i+3)));
    const transpose=m=>[0,3,6,1,4,7,2,5,8].map(i=>m[i]);
    const clamp=x=>Math.max(0,Math.min(1,x));
    const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};
    const easeOut=x=>1-Math.pow(1-clamp(x),3);
    const mix=(x,y,t)=>x+(y-x)*t;
    const rad=Math.PI/180;
    const axis=(v,a)=>{const s=Math.sin(a/2);return [...norm(v).map(x=>x*s),Math.cos(a/2)]};
    function spin([x,y,z,w]){
        return [1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),
            2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),
            2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)];
    }
    const rot=(v,a)=>spin(axis(v,a));
    function quaternion(m){
        const candidates=[1+2*m[0]-m[0]-m[4]-m[8],1+m[4]-m[0]-m[8],1+m[8]-m[0]-m[4],1+m[0]+m[4]+m[8]];
        const k=candidates.indexOf(Math.max(...candidates)),s=candidates[k];
        return norm([[s,m[1]+m[3],m[2]+m[6],m[5]-m[7]],
            [m[1]+m[3],s,m[5]+m[7],m[6]-m[2]],
            [m[2]+m[6],m[5]+m[7],s,m[1]-m[3]],
            [m[5]-m[7],m[6]-m[2],m[1]-m[3],s]][k]);
    }
    function slerp(a,b,t){
        const x=quaternion(a),y=quaternion(b);
        if(dot(x,y)<0)for(let i=0;i<4;i++)y[i]*=-1;
        const angle=Math.acos(clamp(dot(x,y)));
        if(angle<.00001)return b;
        return spin(norm(x.map((u,i)=>u*Math.sin(angle*(1-t))+y[i]*Math.sin(angle*t))));
    }
    const symbols=['♠','♦','♣','♥'];
    const bases=symbols.map(s=>D4Mesh.faceBasis(s));
    const normals=bases.map(m=>m.slice(6));
    const reference=BronzeStudio.rotate(BronzeStudio.poses[BronzeStudio.defaultPose]);
    const front=i=>mul(reference,transpose(bases[i]));
    const flat=i=>mul(rot([0,0,1],Math.PI),transpose(bases[i]));
    function facing(m){
        const depths=normals.map(n=>apply(m,n)[2]);
        return depths.indexOf(Math.max(...depths));
    }
    function unfold(i,progress,matrix){
        const core=normals[i];
        return normals.map((n,j)=>{
            if(i===j)return {m:matrix,offset:[0,0,0]};
            // Midpoint of the common edge. Both corners remain on its axis throughout the turn.
            const mid=core.map((a,k)=>(a+n[k])/(Math.sqrt(6)*(1+dot(core,n))));
            const hinge=rot(cross(n,core),progress*Math.acos(dot(n,core)));
            const turned=apply(hinge,mid);
            return {m:mul(matrix,hinge),offset:apply(matrix,mid.map((v,k)=>v-turned[k]))};
        });
    }
    // In a deployed game the final face comes from the rules, never from inspection input.
    const cuts=[
        {shake:180,air:[525,225,98],turns:1.72,axis:[.83,.39,-.46],side:.46,height:1.18,tail:325},
        {shake:340,air:[620,310,168,91],turns:2.54,axis:[.76,.56,.34],side:.77,height:1.56,tail:442},
        {shake:490,air:[725,355,190,105],turns:3.24,axis:[-.6,.48,.59],side:1.07,height:1.86,tail:542}
    ];
    const duration=spec=>spec.shake+spec.air.reduce((n,v)=>n+v,0)+spec.tail+890;
    function toss(i,which,time,support){
        const spec=cuts[which],air=spec.air.reduce((n,v)=>n+v,0);
        const t=time-spec.shake, e=clamp(t/air), w=clamp(time/spec.shake);
        const landing=mul(rot([0,.93,.368],-.61),mul(rot([1,0,0],.038),transpose(bases[i])));
        const airborne=p=>{
            const travel=(1-p)*(.5+.5*(1-p));
            return mul(rot(spec.axis,Math.PI*2*spec.turns*travel),
                mul(rot([.12,1,.38],Math.sin(p*5.2)*1.6*(1-p)),landing));
        };
        const start=airborne(0);
        let m=airborne(e),height=0,x=0;
        if(t<0){
            const amp=Math.sin(Math.PI*w);
            const beat=Math.sin(w*Math.PI*4);
            m=mul(rot([.18,.83,1],amp*beat*.43),start);
            x=.24*amp*beat;
            height=.13*amp*(1+beat*.6);
        }else if(t<air){
            let beginning=0;
            for(const flight of spec.air){
                const end=beginning+flight;
                if(t<=end){
                    const u=(t-beginning)/flight;
                    const h=spec.height*(flight/spec.air[0])**2;
                    const startY=support(airborne(beginning/air));
                    const endY=support(airborne(end/air));
                    height=Math.max(0,mix(startY,endY,u)+4*h*u*(1-u)-support(m));
                    break;
                }
                beginning=end;
            }
            x=spec.side*Math.sin(Math.PI*e*2)*(1-e);
        }else{
            const settle=clamp((t-air)/spec.tail);
            const wobble=.245*Math.sin(3.7*Math.PI*settle)*Math.pow(1-settle,2);
            m=mul(rot([.44,.1,1],wobble),landing);
        }
        const rest=t-air-spec.tail, reveal=smooth((rest+90)/315);
        const floor=support(landing);
        const y=(floor-support(m)-height)*(1-reveal);
        return {matrix:slerp(m,front(i),reveal),x,y,height,rest,reveal,
          appear:smooth(time/118)*(1-smooth((rest-388)/170)),stamp:smooth((rest-553)/106)*(1-smooth((rest-774)/116))};
    }
    return {symbols,bases,apply,mul,transpose,normals,front,flat,facing,unfold,rot,rad,slerp,smooth,easeOut,clamp,mix,toss,cuts,duration};
})();
