// Each pair has an original 480 × 360 design. The lower plate is the upper plate turned 180°.
// Keep the unprinted ground separately addressable so the viewer can read both shapes.
function engrave(id) {
    const spec=window.deckPrints;
    const [ground,deep,dusk,tide,pale,bone,brass]=spec.colors;
    const W=960,H=1440,n=W*H;
    function create(w=W,h=H) {
        const el=document.createElement('canvas');
        el.width=w;el.height=h;
        return el.getContext('2d',{willReadFrequently:true});
    }
    const c=create(), key=create(), back=create();
    for(const ctx of [c,key]){ctx.scale(2,2);ctx.lineJoin='round';ctx.lineCap='round'}
    const shape=p=>typeof p==='string'?new Path2D(p):p;
    function paint(p,color,edge=null,weight=3) {
        if(color){c.fillStyle=color;c.fill(shape(p))}
        if(edge){c.strokeStyle=edge;c.lineWidth=weight;c.stroke(shape(p))}
    }
    function reserve(p,clear=true) {
        key.fillStyle='#f8c06f';key.fill(shape(p));
        if(clear){c.save();c.globalCompositeOperation='destination-out';paint(p,'black');c.restore()}
    }
    function disc(x,y,r,color) { const d=new Path2D();d.arc(x,y,r,0,Math.PI*2);paint(d,color) }
    function wash(x,y,u,v,...colors){
        const g=c.createLinearGradient(x,y,u,v);colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
    }
    function shoal(){
        // The break in the crest is the fish. The raised foam determines its outer contour.
        const wave='M26 316C58 305 86 260 101 192C121 98 195 38 294 46C382 51 447 130 432 209C420 279 340 313 291 279C260 258 263 218 290 206C310 196 325 214 343 207C377 190 362 132 313 121C243 105 199 165 190 220C179 280 137 339 40 348Z';
        paint(wave,wash(140,42,175,330,bone,pale,tide,dusk));
        paint('M38 308C106 212 116 33 263 37C170 33 95 78 67 143C51 183 63 209 29 250C57 249 87 216 97 177C100 242 57 283 38 308Z',dusk);
        paint('M25 196Q24 65 167 47Q91 69 68 123Q92 92 118 88Q66 137 25 196Z',deep);
        paint('M69 337C180 325 211 217 227 160Q261 63 343 108C445 164 361 312 291 233C296 290 396 305 423 200C412 330 290 347 244 279C211 320 142 350 69 337Z',dusk);
        paint('M101 322C201 275 163 110 290 89C385 72 443 173 390 229C423 173 374 100 309 120C225 149 257 304 101 322Z',wash(187,95,273,289,bone,pale,tide));
        paint('M103 218C127 50 274 2 376 82C290 36 166 62 103 218Z',bone);
        paint('M431 229Q444 188 427 141Q443 165 448 184Q446 110 366 62Q467 108 448 235Q429 314 304 340Q405 299 431 229Z',deep);
        paint('M30 335C150 306 114 147 226 93C126 164 173 314 30 335Z',pale);
        paint('M31 281C70 245 91 150 154 105Q79 159 31 258Z',brass);
        // The open tail melds into the outside of the contour.
        const fish='M105 244C139 189 190 151 227 143Q216 125 197 119Q242 110 278 141C310 144 329 166 350 175Q353 150 392 125Q393 163 375 187Q403 211 396 254Q357 233 346 200C318 199 269 221 237 230Q210 255 173 260L191 236Q146 251 105 244Z';
        reserve(fish);
        disc(157,218,7,bone);
        paint('M195 183Q210 198 199 229Q219 209 195 183Z',tide);
        paint('M241 238C200 288 184 313 66 345C157 339 201 327 253 287Q231 340 125 361L194 361Q299 333 392 355Q241 318 278 298C230 277 235 260 254 231Z',deep);
        paint('M271 236C235 298 331 318 401 275Q327 341 214 322Q275 308 266 298Q236 266 271 236Z',tide);
        paint('M65 310Q132 266 154 250Q135 275 111 292Z',bone);
        paint('M220 202Q247 179 292 182L233 192Z',dusk);
        paint('M371 104Q413 119 410 178Q404 126 371 104Z',bone);
    }
    function eclipse(){
        // A side profile is cut into the inner edge of the crescent.
        const hair='M408 296C395 213 375 177 340 118C329 102 320 91 297 70C362 78 429 150 438 216Q422 193 404 185Q432 231 408 296Z';
        paint(hair,deep);
        paint('M56 236C26 144 94 30 217 28C316 26 369 116 380 190Q336 120 281 117Q225 96 190 170C154 253 270 302 402 283Q357 352 228 352C141 351 73 309 56 236Z',wash(94,50,235,334,bone,'#b2b7ae',dusk));
        paint('M57 248C75 318 126 333 158 346Q74 344 36 284L65 301Q43 276 35 215Z',brass);
        paint('M254 36C142 40 74 116 86 214Q83 113 223 59Q137 123 153 183Q194 255 301 273Q236 318 156 267C67 205 109 71 254 36Z',dusk);
        paint('M83 152C123 38 236 9 320 95C222 42 142 70 103 175L88 254Q69 208 83 152Z',pale);
        paint('M102 245Q177 349 363 297C280 344 142 352 102 245Z',tide);
        const mask='M346 85C279 49 190 84 175 142Q172 152 181 161Q178 177 150 202Q143 211 167 214L163 225Q164 231 179 231L169 237Q164 242 177 246L180 259Q182 272 206 267L241 258Q253 287 223 315C303 306 414 262 415 203Z';
        reserve(mask);
        paint('M174 157C205 134 229 146 251 161Q213 146 174 157Z',brass);
        paint('M179 169Q209 175 225 162Q206 190 179 169Z',bone);
        paint('M259 100Q353 97 384 208Q386 164 354 127Q381 136 410 181C399 96 312 57 227 51Q275 64 305 83Q261 78 226 101Z',dusk);
        paint('M213 107C278 64 366 136 371 206C350 155 307 104 213 107Z',tide);
        paint('M267 291Q375 277 419 245Q372 327 206 340Z',deep);
        paint('M51 101C20 154 13 247 110 319Q180 376 285 330C220 343 129 336 90 290Q17 204 51 101Z',tide);
        paint('M407 207Q418 121 330 78C389 130 381 162 407 207Z',brass);
    }
    function ways(){
        // The two banks of the same canal. The unprinted channel exits at both short edges.
        const face=new Path2D();face.roundRect(36,42,408,655,78);
        paint(face,wash(42,340,417,50,deep,dusk,tide,pale));
        c.save();c.clip(face);
        paint('M16 225V8H463L357 118H143V225Z',wash(40,100,407,140,bone,pale,tide));
        paint('M28 239L85 293H250V207L131 209L161 166H226V48L147 117H36Z',dusk);
        paint('M203 150H365V239H309L278 191H207Z',brass);
        paint('M276 238H466V359H299L351 307H278Z',wash(334,227,411,347,pale,tide));
        paint('M124 190L174 138H218V192Z',tide);
        paint('M34 359V275L101 342V359Z',tide);
        paint('M214 359L113 268H270L275 359Z',bone);
        const road='M213 34V113Q213 155 255 155H327Q350 155 350 177Q350 201 327 201H141Q75 201 75 264Q75 330 141 330H199Q213 330 213 346V365H267V337Q267 280 211 280H143Q125 280 125 266Q125 251 143 251H331Q403 251 403 178Q403 103 331 103H284Q267 103 267 87V34Z';
        reserve(road);
        reserve('M20 137H111Q149 137 149 176V210H102V180H20Z',true);
        reserve('M336 297Q336 275 358 275H460V318H390Q377 318 377 332V348H336Z',true);
        c.restore();
    }
    function forest(){
        const peaks='M24 140L77 110L118 126L190 70L225 85L277 39L319 65L342 61L383 107L455 62V321L296 344L129 333L24 312Z';
        paint(peaks,wash(159,41,214,328,'#a5b1b2',tide,dusk));
        paint('M24 140L77 110L118 126L190 70L225 85L277 39L319 65L342 61L383 107L455 62V119L392 161L341 93L294 139L275 71L236 121L188 95L105 179L71 131L24 178Z',bone);
        paint('M24 140L77 110L118 126L190 70L174 108L80 198L75 135L24 197Z',pale);
        paint('M262 161L277 39L319 65L342 61L317 99L303 87Z',tide);
        paint('M45 286L162 145L209 183L284 115L352 158L455 101V267L356 298L266 322Z',deep);
        paint('M24 288L115 179L174 209L229 154L354 210L455 145V205L262 298L138 246L24 311Z',dusk);
        paint('M25 341V211L69 182L122 229L186 199L287 269L367 225L407 256L455 185V303L368 342L209 360L95 341Z',pale);
        paint('M25 287V241L86 211L121 239L218 199L343 267L394 248L455 201V246L375 306L260 317L117 291L44 302Z',tide);
        paint('M25 314L87 270L153 248L204 302L277 320L447 246L455 262L335 345L249 357L118 353Z',dusk);
        paint('M25 320Q109 286 219 303Q301 319 392 294L455 313Q301 373 119 333Z',wash(18,310,445,328,brass,bone,tide));
        const fir='M240 64Q226 121 180 156L207 153Q183 195 135 217L181 211Q152 253 93 277Q172 279 221 255L222 302L200 313H277L258 301V259Q309 276 382 276Q316 246 299 214L339 220Q287 187 276 151L303 156Q258 120 240 64Z';
        reserve(fir);
        paint('M53 353L257 342L378 352Z',tide);
    }
    ({shoal,eclipse,ways,forest})[id]();
    const part=c.getImageData(0,0,W,H/2).data,shadow=key.getImageData(0,0,W,H/2).data;
    const data=back.createImageData(W,H),dst=data.data,aux=key.createImageData(W,H);
    let state=3871;
    const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296-.5;};
    const noise=step=>{
        const size=Math.ceil(W/step)+1;
        const base=Float32Array.from({length:size*(Math.ceil(H/step)+2)},random);
        return (x,y)=>{
            x/=step;y/=step;
            const i=Math.floor(x),j=Math.floor(y),k=j*size+i,a=x-i,b=y-j;
            return (1-a)*((1-b)*base[k]+b*base[k+size])+a*((1-b)*base[k+1]+b*base[k+1+size]);
        }
    };
    const small=noise(3),big=noise(31),stain=noise(88);
    const bg=spec.paper.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)));
    let printed=0;
    for(let i=0;i<n/2;i++){
        const x=i%W,y=Math.floor(i/W),j=4*i,k=(n-i-1)*4;
        const a=part[j+3]/255;
        if(a>.5)printed++;
        const fade=Math.min(1,Math.hypot(x/W-.5,y/H-.5)*1.53);
        const ink=small(x,y)*9+big(x,y)*6+stain(x,y)*6+random()*7;
        const hatching=Math.sin(x*.38+y*.77+big(x,y)*.8)>.87?-6:1;
        const light=0.93+.045*Math.cos((x*.47-y)*.013);
        for(let channel=0;channel<3;channel++){
            const stock=bg[0][channel]*(1-fade)+bg[2][channel]*fade;
            dst[j+channel]=dst[k+channel]=stock*(1-a)+a*(part[j+channel]*light+hatching)+ink*(.63+a*.5);
        }
        dst[j+3]=dst[k+3]=255;
        aux.data[j]=aux.data[k]=236;aux.data[j+1]=aux.data[k+1]=179;aux.data[j+2]=aux.data[k+2]=82;
        aux.data[j+3]=aux.data[k+3]=shadow[j+3]*(1-a);
    }
    back.putImageData(data,0,0);key.putImageData(aux,0,0);
    const card=create(912,1376);
    card.imageSmoothingQuality='high';
    card.drawImage(back.canvas,22,29,868,1318);
    card.drawImage(window.cardRim,28,84,456,688,0,0,912,1376);
    const png=ctx=>ctx.canvas.toDataURL().split(',')[1];
    let rotationErrors=0;
    const a=back.getImageData(0,0,W,H).data;
    for(let i=0;i<n/2;i++)for(let j=0;j<4;j++)if(a[i*4+j]!==a[(n-i-1)*4+j])rotationErrors++;
    return {files:{print:png(back),key:png(key),card:png(card)},check:{id,width:W,height:H,rotationErrors,coverage:Math.round(printed*2000/n)/10}};
}
module.exports={engrave};
