// Shared by the final hand template and the independent design study.
// 224 × 340 face. CardTitleDivider occupies (6,195) to (218,350).
// The pointed arch stays intact. Only the original central lozenge is removed.
(() => {
    const profiles = {
        '♠': {
            name: '黑桃',
            d: 'M0 -49 C-9 -32 -43 -16 -43 9 C-43 29 -20 37 -6 21 C-7 32 -11 40 -19 45 Q0 41 19 45 C11 40 7 32 6 21 C20 37 43 29 43 9 C43 -16 9 -32 0 -49Z',

        },
        '♦': {
            name: '方片',
            d: 'M0 -47 Q14 -22 38 0 Q14 22 0 47 Q-14 22 -38 0 Q-14 -22 0 -47Z',

        },
        '♣': {
            name: '梅花',
            d: 'M-12 -9 C-29 -21 -22 -46 0 -46 C22 -46 29 -21 12 -9 C31 -19 47 -6 47 10 C47 31 22 38 7 21 Q8 36 19 45 Q0 40 -19 45 Q-8 36 -7 21 C-22 38 -47 31 -47 10 C-47 -6 -31 -19 -12 -9Z',

        },
        '♥': {
            name: '红桃',
            d: 'M0 -27 C-16 -55 -46 -44 -46 -17 C-46 5 -18 22 0 46 C18 22 46 5 46 -17 C46 -44 16 -55 0 -27Z',

        },
    };
    const sizes = { A: 12, B: 15, C: 18 };
    const finishes = { 1:'镂空铜线', 2:'下沉刻面', 3:'起脊浮雕' };
    // The four symbols share one weathered brass ramp and one light. The stamp is
    // drawn at high resolution so the same model can be inspected up close.
    const cache = new Map();
    const N = 192, px = N / 112;
    const clamp = x => Math.max(0, Math.min(1, x));
    const sat = (a,b,x) => {
        const v = clamp((x-a)/(b-a));
        return v*v*(3-2*v);
    };
    const source = (i,j) => {
        let s = (Math.imul(i, 1597334677) ^ Math.imul(j, 3812015801)) | 0;
        s = Math.imul(s ^ (s >>> 15), 2246822519);
        s = Math.imul(s ^ (s >>> 13), 3266489917);
        return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
    };
    function noise(x,y) {
        const a=Math.floor(x), b=Math.floor(y), u=sat(0,1,x-a), v=sat(0,1,y-b);
        return ((1-u)*source(a,b)+u*source(a+1,b))*(1-v) +
            ((1-u)*source(a,b+1)+u*source(a+1,b+1))*v - 0.5;
    }
    // Signed distance to the die. All bevels follow the actual contour, even
    // at a concave spade tip or where two of the club lobes meet.
    function shape(suit) {
        if (cache.has(suit)) return cache.get(suit);
        const stamp=document.createElement('canvas');
        stamp.width=stamp.height=N;
        const context=stamp.getContext('2d');
        context.translate(N/2,N/2);
        context.scale(px,px);
        context.fill(new Path2D(profiles[suit].d));
        const mask=context.getImageData(0,0,N,N).data;
        const distance=new Float32Array(N*N);
        const knots=[];
        const coverage=i=>mask[i*4+3]/255;
        for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++) {
            const k=j*N+i, m=coverage(k);
            const dx=coverage(k+1)-coverage(k-1),dy=coverage(k+N)-coverage(k-N);
            const l=Math.hypot(dx,dy);
            if(l>.12 && (m>0 && m<1 || l>=1)) {
                knots.push(i+(.5-m)*dx/l,j+(.5-m)*dy/l);
            }
        }
        for(let j=0;j<N;j++)for(let i=0;i<N;i++){
            const k=j*N+i;
            let near=N*N;
            for(let r=0;r<knots.length;r+=2) {
                const x=i-knots[r], y=j-knots[r+1];
                near=Math.min(near,x*x+y*y);
            }
            distance[k]=Math.sqrt(near)/px*(coverage(k)>.5?1:-1);
        }
        cache.set(suit,distance);
        return distance;
    }
    // The patina, midtones and rubbed edges all come from the original wire.
    const bronze=[[17,15,17],[43,38,34],[73,62,51],[109,93,74],[150,129,100],[191,167,132],[225,205,172],[245,232,207]];
    function cast(suit, finish) {
        const key=suit+finish;
        if(cache.has(key))return cache.get(key);
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=N;
        const ctx=canvas.getContext('2d'), output=ctx.createImageData(N,N);
        const relief=new Float32Array(N*N);
        const mask=shape(suit);
        const rim=finish==='1',cut=finish==='2';
        for(let k=0;k<N*N;k++) {
            const x=(k%N-N/2)/px,y=(Math.floor(k/N)-N/2)/px;
            const d=mask[k]+.32*noise(x*.65,y*.65)+.45*noise(x*.17,y*.17);
            const fine=.09*noise(x*.62,y*.65)+.18*noise(x*.26,y*.29)+.024*noise(x,y*1.9);
            const ridge=3.5*sat(-3,.5,d)+.9*sat(.5,2,d);
            if(rim) {
                relief[k]=ridge-4.8*sat(3,8.2,d)+fine;
            } else if(cut) {
                relief[k]=ridge-6*sat(2.2,9,d)+1.4*sat(9,15,d)+fine;
            } else {
                // Break the edge before raising the center. A narrow chased
                // groove separates the broad facets from the wire-thin rim.
                const crown=Math.max(0,1-Math.abs(x*.91+y*.08)/44);
                relief[k]=2.5*sat(-3,-.4,d)-1.78*sat(0,2.4,d)+5.6*sat(2.6,9,d)+
                    3.3*sat(8,23,d)+6.7*crown*sat(5,17,d)+fine;
            }
        }
        for(let k=0;k<N*N;k++) {
            const d=mask[k];
            if(d < -6.5 || k<2*N || k>=(N-2)*N)continue;
            const x=(k%N-N/2)/px, y=(Math.floor(k/N)-N/2)/px;
            const dx=(relief[k-2]-relief[k+2])*px/4;
            const dy=(relief[k-2*N]-relief[k+2*N])*px/4;
            const inv=1/Math.sqrt(1+dx*dx+dy*dy);
            const light=clamp((.66-.37*dx-.65*dy)*inv);
            const spec=clamp((.902-.24*dx-.36*dy)*inv);
            const bounce=clamp((.76+.35*dx+.54*dy)*inv);
            const wear=noise(x*.17+7,y*.17)+.6*noise(.58*x,.58*y);
            const grain=noise(x*.93+11,y*.97)+.6*noise(.22*x,1.8*y+.3*x);
            const stroke=noise(.052*x,.8*y+.27*x);
            const pitting=sat(.30,.55,grain*.66+wear*.4);
            const shine=2.1*Math.pow(spec,15)+1.16*Math.pow(spec,45)+1.42*Math.pow(bounce,26);
            let l=1.3+3.1*light+shine-.024*y-.008*x;
            if(rim) {
                l+=.22;
                l*=1-.92*sat(5,8,d);
            } else if(cut) {
                l-=sat(3,8,d)*1.05;
                l-=1.1*sat(7,9,d)*(1-sat(10,14,d));
                l+=sat(8,15,d)*(.52-.027*y);
            } else {
                l-=1.8*sat(-.4,1.8,d)*(1-sat(2.4,4.1,d));
                l+=.4*sat(4,8,d);
                l+=.9*sat(8,16,d)*(x<-.1*y?.48:-.59);
            }
            l+=.67*wear+.33*grain+.21*stroke-.62*pitting;
            l*=sat(-3.75,-1.8,d);
            l=clamp(l/7)*6.9999;
            const a=Math.floor(l), t=l-a;
            for(let c=0;c<3;c++)output.data[k*4+c]=bronze[a][c]*(1-t)+bronze[a+1][c]*t;
            output.data[k*4+3]=255*sat(-6.5,-4,d);
        }
        ctx.putImageData(output,0,0);
        const texture=canvas.toDataURL();
        cache.set(key,texture);
        return texture;
    }
    function motif(suit,finish) {
        // A decoded image lets the browser minify the engraved edges smoothly.
        const image=new Image();
        image.alt='';
        image.src=cast(suit,finish);
        return image;
    }
    // The old diamond spans ±6.4 px about (112, 215.2). Cut a local window in
    // the divider texture, restore the short ends of the wire and seat the suit.
    function set(divider, suit, choice) {
        const profile = profiles[suit];
        const size = sizes[choice?.[0]];
        divider.querySelector('.hs-pip')?.remove();
        divider.classList.remove('hs-cut');
        if (!profile || !size || !finishes[choice[1]]) return;
        const pip = document.createElement('span');
        pip.className = 'hs-pip';
        pip.style.setProperty('--hs-diameter', size + 'px');
        pip.setAttribute('role','img');
        pip.setAttribute('aria-label',profile.name);
        pip.append(motif(suit,choice[1]));
        divider.classList.add('hs-cut');
        divider.append(pip);
    }
    window.HandSuitDivider = Object.freeze({set, profiles, sizes, finishes});
})();
