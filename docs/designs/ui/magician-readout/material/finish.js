// Shared L2 master and review variants. Use the actual R3 relief, compact die, engraved
// suit distance and the studio's common light pass. All brush marks use local
// coordinates, so they belong to the prop when the four panels fold.
(() => {
    const shader = `
    uniform float openFill;
    vec3 bands(vec3 dark, vec3 mid, vec3 lit, float value){
        return mix(mix(dark,mid,smoothstep(.00,.58,value)),lit,smoothstep(.55,.99,value));
    }
    // Group long strokes into facets, with a small amount of dry paper grain.
    float gouache(vec3 p){
        vec3 s=vec3(p.x*.71+p.y*.7,p.y*.71-p.x*.7,p.z);
        float warp=noise(s*3.15);
        float mass=noise(s*vec3(1.9,6.2,3.7)+.33*warp);
        float wash=noise(s*vec3(4.,12.,6.5)+.38*warp);
        float plane=mass*.55+wash*.19+.35*warp;
        return .5*plane+.28*(smoothstep(.027,.054,plane)-.5)+.14*wash
          +.038*noise(s*vec3(42.,235.,95.))+.047*noise(s*176.);
    }
    vec3 reviewSurface(vec3 n, float stamp, float edge, float cap){
        float ivoryRatio=material==22?0.:(material>=26?.35:material==25?.5:1.);
        bool teal=material==24;
        float d=edge;
        vec3 N0=vec3(0.,0.,1.);
        vec3 sides[4]=vec3[4](N0,vec3(.816497,.471405,-.333333),
            vec3(-.816497,.471405,-.333333),vec3(0.,-.942809,-.333333));
        float closest=dot(local,N0);
        for(int k=1;k<4;k++) {
            float p=dot(local,sides[k]);
            if(p>closest){closest=p;N0=sides[k];}
        }
        vec3 L=normalize(vec3(-.55,.83,.66));
        vec3 face=normalize(mix(pose*N0,n,cap));
        vec3 outward=normalize(local-N0*dot(local,N0)+.0001);
        float near=clamp(face.z,0.,1.);
        float up=dot(face,L);
        float sideLight=dot(pose*outward,L);
        float brush=gouache(local);
        float pool=dot(P,vec3(-.24,.34,.02));
        float block=pool+brush*.16;
        float light=.28+.28*near+.18*up+block*.40
             +.054*smoothstep(.04,.075,block)-.062*(1.-smoothstep(-.19,-.15,block));
        light+=.124*brush;
        float rim=(1.-smoothstep(.064,.087,d))*(1.-cap)+cap;
        float seam=smoothstep(.070,.087,d)*(1.-smoothstep(.105,.123,d))*(1.-cap);
        float returnEdge=smoothstep(.107,.127,d)*(1.-smoothstep(.13,.158,d))*(1.-cap);
        float inset=smoothstep(.108,.151,d)*(1.-cap);
        // Ink at the silhouette, an asymmetrical lip on top-left, a cool shadow below.
        // Only ink a physical crease. The decorated seat also has a curved end,
        // which is not a seam between the face and the rounded corner.
        float crease=1.;
        for(int j=0;j<4;j++)
            if(dot(N0,sides[j])<.5)crease=min(crease,.408248-dot(local,sides[j]));
        float line=mix(1.-smoothstep(.009,.030,crease),1.-smoothstep(.09,.36,n.z),cap);
        float l=.18+.43*near+.21*up+.23*sideLight+.18*brush;
        float kick=smoothstep(.16,.46,sideLight);
        vec3 contour=vec3(.046,.052,.091);
        vec3 honey=bands(vec3(.24,.138,.125),vec3(.819,.555,.273),vec3(1.,.899,.656),l);
        vec3 rimColour=teal?bands(vec3(.031,.098,.154),vec3(.054,.323,.393),vec3(.29,.673,.698),l):honey;
        vec3 warmFace=bands(vec3(.295,.18,.185),vec3(.86,.634,.349),vec3(1.,.915,.679),light);
        vec3 ivoryFace=bands(vec3(.30,.277,.36),vec3(.832,.74,.602),vec3(1.,.955,.798),light);
        vec3 field=mix(warmFace,ivoryFace,ivoryRatio);
        // The flat layout keeps its calibrated opening fill.
        field+=openFill*vec3(.73,.84,.97);
        float reflection=(1.-smoothstep(.127,.215,d))*(.52+.48*sideLight);
        field*=1.-.23*reflection;
        field+=returnEdge*(1.-kick)*vec3(.24,.205,.146);
        rimColour+=vec3(.136,.104,.063)*kick*(1.-smoothstep(.04,.07,d));
        vec3 body=mix(field,rimColour,rim);
        body=mix(body,teal?vec3(.042,.105,.139):vec3(.27,.157,.109),seam*.87);
        if(teal)body=mix(body,honey,.88*returnEdge);
        float relief=clamp(dot(n,L),0.,1.);
        float wall=smoothstep(.018,.26,stamp)*(1.-smoothstep(.43,.77,stamp));
        float cut=smoothstep(.44,.74,stamp);
        float hollow=inspect*(1.-step(.01,lamp))*(1.-smoothstep(-.055,-.025,groove));
        float around=(1.-smoothstep(.037,.092,groove))*(1.-cut);
        body*=1.-.25*around;
        vec3 under=mix(vec3(.114,.063,.077),vec3(.944,.736,.441),smoothstep(.2,.83,relief));
        body=mix(body,under,wall*.88);
        // A65 exposure ladder. Roll off the reduction on the shadowed side so
        // the rim stays visible. Pigment and both light passes are applied later.
        if(material>=27){
            float amount=.06*float(material-26);
            float value=dot(body,vec3(.2126,.7152,.0722));
            body*=1.-amount*smoothstep(.09,.60,value);
        }
        vec3 ink=suitPigment(clamp(light+.14*brush,0.,1.));
        ink*=.93+.13*smoothstep(-.08,.06,pool)+.10*brush+.17*(1.-near);
        body=mix(body,ink,cut*(1.-hollow));
        #ifdef FULL_SET
            // Warm reflected light before the normal cutout-emission pass.
            float bounce=.20+.12*inset+.34*rim;
            body=mix(body,vec3(1.,.724,.315),bounce*(1.-cut));
            body+=vec3(.113,.082,.026)*(1.-cut);
            body*=1.-.32*around;
        #endif
        // A fine dark cut just outside the existing emission mask keeps an
        // ivory glyph readable on pale ceramic, including half-pulse frames.
        float collar=smoothstep(.021,.041,groove)*(1.-smoothstep(.064,.088,groove));
        float recess=max(1.-inspect,step(.5,lamp));
        body=mix(body,vec3(.122,.077,.093),collar*recess*.93);
        return mix(body,contour,line*.99);
    }
    `;
    window.DieAlloy={...window.DieAlloy,first:22,shader};
})();
