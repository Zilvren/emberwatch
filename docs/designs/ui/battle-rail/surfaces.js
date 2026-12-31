// Only the support behind the original Cocos controls changes. No text, relics or numbers painted here.
(() => {
const image = async file => { const m=new Image(); m.src=file; await m.decode(); return m; };
async function prepare(stoneSource){
    const [rock,blue] = await Promise.all([image(stoneSource||'blue-lintel.png'),stoneSource?null:image('pile.svg')]);
    function render(mode, w, height, end, marker) {
        const canvas=document.createElement('canvas');
        const density=Math.min(2.5,3840/w);
        canvas.width=Math.ceil(w*density);
        canvas.height=Math.ceil(height*density);
        const g=canvas.getContext('2d');
        g.scale(canvas.width/w,canvas.height/height);
        g.imageSmoothingEnabled=true;
        g.imageSmoothingQuality='high';
        g.lineJoin='round';
        const gradient=(x0,y0,x1,y1,stops)=>{
            const f=g.createLinearGradient(x0,y0,x1,y1);
            for (const [at,ink] of stops)f.addColorStop(at,ink);
            return f;
        };
        const across=(stops,start=0,finish=w)=>gradient(start,0,finish,0,stops);
        const vertical=(stops,top=0,bottom=76)=>gradient(0,top,0,bottom,stops);
        const stroke=(shape,color,size=1)=>{
            g.strokeStyle=color;g.lineWidth=size;
            g.stroke(typeof shape==='string'?new Path2D(shape):shape);
        };
        const shade=(alpha,blur,dy) => {
            g.shadowBlur=blur*density;g.shadowOffsetY=dy*density;g.shadowColor='rgba(3,6,12,'+alpha+')';
        };
        const split=(x,y=37,h=46) => {
            const l=vertical([[0,'#d1b08400'],[.22,'#cfb3816e'],[.53,'#f4deb29b'],[1,'#92776200']],y-h/2,y+h/2);
            stroke('M'+(x+.5)+' '+(y-h/2)+'v'+h,'#0a111870',2.5);
            stroke('M'+(x-.1)+' '+(y-h/2)+'v'+h,l,1);
        };
        const stoneFace=(x,y,width,h,sy=.11,sh=.3)=>{
            g.drawImage(rock,0,rock.height*sy,rock.width,rock.height*sh,x,y,width,h);
        };
        if(mode==='A'){
            // Continuous painted slate with a single narrow, directional brass bevel.
            const h=76;
            g.save();
            shade(.64,5,2);
            g.fillStyle='#121926';g.fillRect(-4,-4,w+8,h+4);
            g.restore();
            stoneFace(-2,-1,w+4,h+1,.08,.35);
            g.fillStyle=vertical([[0,'#28344b8f'],[.36,'#1c253b8c'],[1,'#0f172adc']]);
            g.fillRect(-2,0,w+4,h);
            g.fillStyle=across([[0,'#17152330'],[.23,'#15172300'],[.5,'#0c10292b'],[.76,'#181d2900'],[1,'#15111e38']]);
            g.fillRect(0,0,w,h);
            g.fillStyle=vertical([[0,'#0f152300'],[.78,'#08121e70'],[1,'#090f1ace']],h-8,h);
            g.fillRect(0,h-8,w,9);
            const edge=across([[0,'#997854'],[.08,'#dcbc87'],[.24,'#937859'],[.47,'#524d48'],[.62,'#65574b'],[.92,'#cdb084'],[1,'#937551']]);
            g.fillStyle=edge;g.fillRect(-1,h-1.55,w+2,1.17);
            g.fillStyle='#d2c39e29';g.fillRect(0,h-3.4,w,.65);
            split(253);
            split(marker);
        } else if(mode==='B'){
            // The transparent chip silhouette is part of the source art.
            // Use its lower lip in full, without stretching a square object into a toolbar.
            const rim=rock.height*.505;
            const cropH=rock.height*.255;
            g.save();
            shade(.68,5.5,3.5);
            stoneFace(-2,-1,w+4,94,(rim-cropH)/rock.height,cropH/rock.height+.043);
            g.restore();
            g.fillStyle=vertical([[0,'#060c1a61'],[.52,'#12223a14'],[1,'#03101c00']],0,70);
            g.fillRect(0,0,w,70);
            g.fillStyle=across([[0,'#26435320'],[.13,'#1936400a'],[.26,'#19364000']]);
            g.fillRect(0,1,w,67);
            if(Number.isFinite(marker))split(marker,39,44);
        } else if(mode==='C'){
            // Asymmetric corners taper towards the open sky. No closed panels around each action.
            function wing(span,mirror) {
                g.save();
                if(mirror){g.translate(w,0);g.scale(-1,1)}
                const tail=mirror?70:78;
                const side=span-tail;
                const bottom=mirror?69:77;
                const edge=new Path2D();
                edge.moveTo(-5,-5);
                edge.lineTo(span+3,-5);
                edge.bezierCurveTo(span-14,9,span-20,37,span-33,bottom-17);
                edge.quadraticCurveTo(span-37,bottom-12,span-44,bottom-10);
                edge.lineTo(side-7,bottom-2);
                edge.quadraticCurveTo(side-14,bottom,side-24,bottom);
                edge.lineTo(-5,bottom);
                g.save();shade(.7,6,2.1);
                g.fillStyle='#121e28';g.fill(edge);g.restore();
                g.save();g.clip(edge);
                g.fillStyle=vertical([[0,'#182032'],[.37,'#182336'],[1,'#0e1827']]);
                g.fillRect(0,0,span,bottom);
                g.globalAlpha=.24;
                g.drawImage(blue,0,0,blue.width,blue.height*.54,-2,-12,span+4,bottom+15);
                g.globalAlpha=.92;
                g.fillStyle=vertical([[0,'#14172070'],[.45,'#0b121f82'],[1,'#0a1019c0']]);
                g.fillRect(0,0,span,bottom);
                g.restore();
                const metal=across([[0,'#8a6d51'],[.36,'#705c4b'],[.63,'#9f825d'],[.82,'#e0bf91'],[.87,'#a68051'],[1,'#7966508c']],0,span);
                stroke(edge,'#070d15',3.4);
                stroke(edge,metal,1.05);
                const cut = new Path2D();
                cut.moveTo(span-6,-4);
                cut.bezierCurveTo(span-25,21,span-26,41,span-39,bottom-18);
                cut.quadraticCurveTo(span-42,bottom-14,span-49,bottom-13);
                cut.lineTo(side-9,bottom-6);
                cut.quadraticCurveTo(side-15,bottom-4.7,side-22,bottom-4.7);
                cut.lineTo(8,bottom-4.7);
                stroke(cut,across([[.1,'#d0b38800'],[.68,'#c5a47437'],[.90,'#dec39d5d'],[1,'#b098681a']],0,span),.8);
                g.restore();
            }
            wing(end+80,false);
            wing(385,true);
            split(253);
            split(marker,34,40);
        }
        g.globalCompositeOperation='destination-in';
        g.fillStyle=vertical([[0,'#000'],[.83,'#0000'],[1,'#0000']],height-10,height);
        g.fillRect(0,0,w,height);
        g.globalCompositeOperation='source-over';
        return canvas;
    }
    return render;
}
window.prepareRailSurface=prepare;
})();
