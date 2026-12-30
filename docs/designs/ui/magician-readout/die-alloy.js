// Optional die-table study only. One recessed seat, one enamel cut, three alloys.
window.DieAlloy=(()=>{
    const smooth=(lo,hi,v)=>{
        const t=Math.max(0,Math.min(1,(v-lo)/(hi-lo)));
        return t*t*(3-2*t);
    };
    const relief={
        steps:180,
        markScale:.744,
        profile(bary,largest,cut,border){
            // Offset the straight sides and the circular ends by the same amount.
            // In each 120 degree sector the cap centre lies two radii from the tip.
            const radius=2*cut/Math.sqrt(3);
            const x=Math.abs(bary[(largest+1)%3]-bary[(largest+2)%3]);
            const y=2*radius-Math.sqrt(3)*(1-bary[largest]);
            const distance=y>x/Math.sqrt(3)?radius-Math.hypot(x,y):border;
            const depth=.042*smooth(.058,.088,distance)-.024*smooth(.106,.136,distance);
            return {distance,depth};
        }
    };
    // On the small relic and hand leave more area to the mark. The groove stays
    // at the same distance from the raised border as a fraction of its width.
    const compact={
        steps:240,markScale:.84,
        profile(bary,largest,cut,border){
            const p=relief.profile(bary,largest,cut,border),d=p.distance*1.45;
            return {distance:d,depth:.022*smooth(.058,.088,d)-.013*smooth(.106,.136,d)};
        }
    };
    const shader=`
        uniform float openFill;
        vec3 alloy(float t,float rim){
            float kind=material==20?0.:material==21?2.:material>=17?1.:float(material-FIRST_REVIEW_MATERIAL);
            vec3 shade=vec3(.103,.07,.052);
            vec3 middle=kind<.5?vec3(.77,.61,.367):kind<1.5?vec3(.724,.403,.23):vec3(.454,.279,.169);
            vec3 top=kind<.5?vec3(1.,.946,.762):kind<1.5?vec3(1.,.798,.557):vec3(.957,.737,.493);
            middle=mix(middle,vec3(.825,.548,.30),.26*rim);
            vec3 c=mix(shade,middle,smoothstep(.015,.63,t));
            c=mix(c,top,smoothstep(.57,.96,t));
            c=mix(c,vec3(1.,.99,.934),smoothstep(.90,1.23,t));
            // Muted copper from the hand template, common to all reflection samples.
            if(material>=17)c=mix(c,vec3(dot(c,vec3(.28,.56,.16))),material>=20?.16:.54);
            return c;
        }
        vec3 reviewSurface(vec3 n,float stamp,float border,float cap){
            float d=border*(1.-cap);
            float rim=1.-smoothstep(.072,.083,d);
            float seat=smoothstep(.108,.135,d);
            float bevel=1.-smoothstep(.003,.042,d);
            float wall=smoothstep(.011,.19,stamp)*(1.-smoothstep(.47,.78,stamp));
            float cut=smoothstep(.46,.75,stamp);
            float hollow=inspect*(1.-step(.01,lamp))*(1.-smoothstep(-.053,-.021,groove));
            // The punched groove has a metal lip, a dark recess and a pigment floor.
            vec3 v=normalize(vec3(.0,.16,4.)-P);
            vec3 sides[4]=vec3[4](vec3(0,0,1),vec3(.816497,.471405,-.333333),
                vec3(-.816497,.471405,-.333333),vec3(0,-.942809,-.333333));
            vec3 m=normalize(objectN), shoulder=vec3(0.);
            for(int i=0;i<4;i++){
                vec3 a=sides[i];
                float x=.40825-dot(local,a);
                shoulder+=a*(1.-smoothstep(.001,.043,x))*(1.-smoothstep(.45,.80,dot(m,a)));
            }
            vec3 bend=local-m*dot(m,local);
            vec3 brushed=vec3(1.,.6,-.4)*noise(local*109.)+vec3(.2,-.82,.51)*noise(local*53.);
            float radial=.052*seat+.147*rim;
            vec3 normal=normalize(n+pose*(.68*shoulder*(1.-cap)+bend*radial+.013*brushed));
            vec3 r=reflect(-v,normal);
            float f=pow(1.-clamp(dot(normal,v),0.,1.),3.);
            float diffuse=max(0.,dot(normal,normalize(vec3(-.61,.87,.64))));
            float ambient=.31+.091*P.y-.036*P.x+.164*diffuse+.064*normal.y;
            float upper=panel(r,vec3(-.78,.74,.13),9.);
            float sky=panel(r,vec3(.22,.61,.85),5.);
            float low=panel(r,vec3(.77,-.79,-.22),8.);
            float sweep=smoothstep(.38,.68,r.y+.19*r.z+.095*r.x);
            float flag=panel(r,vec3(-.80,.18,.6),19.);
            float soft=mix(.08,.016,rim);
            float mainStrip=strip(r,vec3(-.792,.594,.108),vec3(.14,.66,-.79),vec2(.48,.046),soft);
            float bounce=strip(r,vec3(.26,-.76,-.58),vec3(0.,.1,1.),vec2(.68,.072),soft);
            float windowLight=strip(r,vec3(.62,.54,.57),vec3(-.31,1.,0.),vec2(.14,.56),soft);
            float side=strip(r,vec3(-.17,-.3,-.94),vec3(-.1,1.,0.),vec2(.12,.54),soft);
            float silver=strip(r,vec3(.88,-.27,.22),vec3(.14,1.,0.),vec2(.072,.63),soft);
            float spec=.48*mainStrip+.37*bounce+.41*windowLight+.23*side+.46*silver;
            float lustre=ambient+.19*upper+.166*sky+.136*low+.157*sweep-.127*flag;
            float value=lustre+spec*(.39+.58*rim+.21*wall)+.12*f;
            value+=rim*(.082+.09*bevel+.093*max(normal.y,0.));
            value+=.12*panel(r,vec3(.24,-.15,-.9),12.)+.09*panel(r,vec3(.87,.08,.53),9.);
            float lips=smoothstep(.048,.060,d)*(1.-smoothstep(.061,.072,d));
            float inside=smoothstep(.117,.126,d)*(1.-smoothstep(.128,.145,d));
            value+=.167*lips+.13*inside;
            if(material>=17){
                float gloss=material==17?.58:material==19?.09:.29;
                float satinBase=ambient+.052+.043*upper+.048*sky+.034*low+.054*rim+.055*lips;
                value=mix(satinBase,value,gloss);
                spec*=gloss;
            }
            float grain=noise(local*182.)+.5*noise(local*69.);
            float satin=noise(vec3(12.*local.x,317.*local.y+31.*local.x,73.*local.z));
            value+=.043*grain+.017*satin;
            vec3 shell=alloy(value,rim);
            // Leave the groove shadow and the reflected rim distinct from the raised midtones.
            float guard=mix(.16,1.,smoothstep(.045,.128,groove));
            shell+=vec3(.985,.965,.835)*openFill*guard*(1.-smoothstep(.695,.97,shell.r)*.85);
            float channel=smoothstep(.070,.09,d)*(1.-smoothstep(.107,.127,d));
            vec3 seam=vec3(.06,.033,.022)+vec3(.09,.065,.045)*(ambient+grain*.24);
            shell=mix(shell,seam,channel);
            shell*=.87+.13*smoothstep(.112,.175,d)+.13*rim;
            vec3 metal=mix(shell,alloy(.16+.38*max(normal.y,0.)+.25*spec,.8),wall*.86);
            float lip=material>=17?.46:1.;
            metal+=lip*vec3(.35,.265,.15)*wall*max(0.,normal.y);
            if(material<17)metal+=vec3(.23,.185,.106)*lamp*wall;
            float tint=clamp(.815*(.5+.5*dot(n,normalize(vec3(-.47,.81,.91))))+.15*n.y+.11*n.z+.093*P.y-.047*P.x,0.,1.);
            vec3 pigment=suitPigment(tint);
            #ifdef FULL_SET
            // Soft light on the metal. The shared engravedLight pass still supplies the marks.
            float strength=.47;
            float edgeLight=1.-smoothstep(.014,.079,d);
            float insideLight=1.-smoothstep(.060,.25,d);
            float coreLight=smoothstep(.105,.127,d)*(1.-smoothstep(.133,.19,d));
            float centreShade=smoothstep(.035,.164,groove);
            vec3 honey=vec3(1.,.724,.295);
            vec3 ivory=vec3(1.,.966,.76);
            vec3 warm=mix(metal,honey,strength*(.41+.19*seat));
            warm+=strength*vec3(.19,.107,.022)*(.52+.48*centreShade);
            warm=mix(warm,ivory,strength*clamp(.48*edgeLight+.45*rim+.11*coreLight+.15*insideLight,0.,1.));
            warm=mix(warm,vec3(.56,.27,.066),channel*.67);
            warm*=1.-.295*(1.-centreShade)*seat;
            metal=mix(warm,metal,.32*wall);
            #endif
            return mix(metal,pigment,cut*(1.-hollow));
        }`;
    return {first:14,relief,compact,shader};
})();
