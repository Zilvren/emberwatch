// Editable canvas masters. Used only by the explicit atlas baker and isolated studies.
function terraceCanvases(stone) {
    const cache = new Map();
    function texture(key, w, h, paint, density = 2) {
        if (cache.has(key)) return cache.get(key);
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(w * density);
        canvas.height = Math.ceil(h * density);
        const c = canvas.getContext('2d');
        c.scale(canvas.width / w, canvas.height / h);
        c.lineJoin='round';
        c.lineCap='round';
        paint(c);
        cache.set(key, canvas);
        return canvas;
    }
    const ramp = (c, coords, colors) => {
        const g = c.createLinearGradient(...coords);
        colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
        return g;
    };
    function icon(kind) {
        return texture(kind, 100, 100, c => {
            const dark = '#161624', edge = '#462922';
            const gold = ramp(c,[14,14,64,86],['#fff1bb','#ecbc72','#8f5327']);
            const paper = ramp(c,[26,20,52,86],['#ffefc1','#eec78a','#c98a4f']);
            function shape(d,color,stroke=null,width=3.2){
                const p=new Path2D(d);
                if(color){c.fillStyle=color;c.fill(p);}
                if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p);}
            }
            if(kind==='Health'){
                shape('M50 91 Q33 77 17 60 C-6 35 15 4 38 14 Q45 16 50 22 Q59 11 72 13 C95 16 100 43 82 61 Z',
                  ramp(c,[32,12,52,84],['#ffac78','#e54d43','#992939','#5c2034']),dark,5);
                shape('M49 80 L18 52 Q8 37 18 25 C26 14 42 18 50 31 C67 9 93 23 84 45 L74 58 Z',
                  ramp(c,[30,18,36,71],['#ff8d63','#e74338','#be2832']));
                shape('M19 36 Q21 21 35 23 L41 27 Q29 26 25 39 Z','#ffe3ac');
                shape('M55 32 Q65 17 78 25 L72 28 Q64 26 55 32','#ffa37a');
                shape('M18 53 L38 63 L50 82 Z','#fa805d');
                shape('M50 81 L78 52 L62 62 Z','#ad2031');
            } else if(kind==='Supplies'){
                shape('M7 28 L53 10 L93 26 L91 75 L49 93 L9 77 Z','#4f3026',dark,6);
                shape('M8 27 L52 10 L93 25 L49 44 Z',paper,edge);
                shape('M9 30 L49 45 L49 90 L9 75 Z',ramp(c,[11,34,42,82],['#df9752','#8c4427']),edge);
                shape('M50 45 L92 27 L90 73 L50 91 Z',ramp(c,[56,36,82,80],['#ae6030','#562c25']),edge);
                shape('M13 40 L45 51 M54 51 L88 37 M15 65 L44 76 M55 78 L86 65',null,'#472220',3.5);
                shape('M11 29 L49 44 L92 26 L91 35 L49 53 L12 39 Z',gold,edge,2);
                shape('M24 21 L67 39 L67 81 L77 77 L78 34 L35 17 Z','#4a4841','#281f25',2.6);
                shape('M23 80 L22 32 L66 15 L77 19 L34 37 L34 85 Z','#544c41','#261c23',2.6);
                shape('M24 32 L66 15 L76 19 L34 37 Z M35 17 L45 21 L35 25 L24 21 Z M57 28 L66 32 L77 34 L67 39 L48 31 Z','#888379');
                shape('M23 48 L35 52 L35 64 L23 60 Z',gold,edge,2);
                shape('M11 31 L21 35 M36 41 L48 45 L65 38 M78 34 L91 29',null,'#ffde94',3);
            } else if(kind==='Area'){
                for(const [i,r] of [[0,41],[1,34],[2,27]]){
                    c.save(); c.translate(50,67-17*i); c.scale(r/41,1);
                    shape('M-41 -1 L0 -18 L41 -1 L41 8 L0 26 L-41 8 Z','#38465a',dark,5);
                    shape('M-40 -1 L0 16 L40 -1 L40 7 L0 23 L-40 7 Z',i===2?'#a46130':'#3f5871');
                    shape('M-41 -2 L0 -20 L41 -2 L0 16 Z',i===2?gold:'#8198a9',dark,2.6);
                    shape('M-39 -2 L0 15 L39 -2',null,i===2?'#ffedb4':'#c8d8dc',4);
                    c.restore();
                }
            } else if(kind==='legend'){
                shape('M6 22 Q24 11 50 24 Q70 12 94 22 L95 80 Q73 74 54 86 L46 86 Q27 75 5 80 Z','#91432a',dark,6);
                shape('M11 17 Q31 12 50 24 Q71 12 89 17 L89 72 Q70 69 50 82 Q28 69 11 72 Z',paper,edge,3);
                shape('M16 22 Q28 15 46 26 L46 71 Q30 62 16 64 Z','#ffeac0');
                shape('M54 26 Q70 16 84 21 L82 62 Q65 62 54 71 Z','#ffdf9d');
                shape('M49 25 L50 79 M22 33 L39 37 M22 43 L39 47 M22 53 L35 56 M61 37 L77 32 M60 47 L74 42 M61 56 L76 51',null,'#986849',3.5);
                shape('M63 21 L71 18 L71 48 L67 44 L63 51 Z','#b7352f');
            } else if(kind==='overview'){
                c.translate(50,50);c.rotate(-.19);c.translate(-50,-50);
                shape('M18 12 L84 12 Q96 19 87 30 L86 69 Q97 85 81 89 L14 89 Q4 80 15 66 L14 31 Q4 17 18 12 Z',paper,dark,5);
                shape('M17 12 Q29 19 22 28 L84 26 Q93 22 85 13 Z M15 73 L78 71 Q90 80 80 88 L17 88 Q7 82 15 73',paper,edge,2.7);
                shape('M17 66 L8 31 L25 24 L30 68 Z','#57392135');
                shape('M19 53 L35 35 L41 44 L50 38 L57 48 Z M52 68 L63 55 L75 67 Z','#387080');
                shape('M31 66 Q32 55 50 55 T69 40 M63 34 L75 46 M63 46 L75 34',null,'#94242a',5.4);
                shape('M18 14 L81 14 M17 75 L74 73',null,'#fff3c8',3);
            } else if(kind==='mistPin'){
                c.beginPath();c.arc(50,50,40,0,Math.PI*2);
                c.fillStyle='#172839';c.fill();
                c.strokeStyle='#081324';c.lineWidth=9;c.stroke();
                c.beginPath();c.arc(50,49,31,0,Math.PI*2);
                c.strokeStyle=ramp(c,[22,24,65,82],['#e8f4ed','#9cbcd3','#6087a9']);
                c.lineWidth=13;c.stroke();
            } else {
                const cross = kind==='plus'?' M50 18 L50 82':'';
                shape('M18 50 L82 50'+cross,null,dark,18);
                shape('M18 50 L82 50'+cross,null,gold,11);
            }
        });
    }
    function plate(kind, width, height) {
        const w=Math.round(width), h=Math.round(height);
        return texture([kind,w,h].join('-'),w,h,c=>{
            if (kind==='rail'){
                c.globalAlpha=.60;
                c.drawImage(stone,0,0,w,h);
                return;
            }
            if (kind==='air' || kind==='foot'){
                if(kind==='foot'){c.translate(0,h);c.scale(1,-1);}
                c.fillStyle=ramp(c,[0,0,0,h],['#050c1aeb','#081325a8','#07122049','#07122012','#07122000']);
                c.fillRect(0,0,w,h);
                return;
            }
            const wing=['left','right','crest'].includes(kind);
            const path = new Path2D(wing ?
                kind==='crest' ? 'M0 0H'+w+'L'+(w-11)+' '+(h-15)+'L'+(w-21)+' '+(h-7)+'H21L11 '+(h-15)+'Z'
                : 'M-5 0H'+(w-4)+'L'+(w-21)+' '+(h-18)+'L'+(w-36)+' '+(h-7)+'H-5Z'
                : 'M12 5 H'+(w-12)+' L'+(w-4)+' 13 V'+(h-14)+' L'+(w-13)+' '+(h-5)+' H13 L4 '+(h-14)+' V13Z');
            if(kind==='right'){c.translate(w,0);c.scale(-1,1);}
            c.save();c.shadowColor='#040911';c.shadowBlur=10;c.shadowOffsetY=4;
            c.fillStyle='#0b1522b0';c.fill(path);c.restore();
            c.save();c.clip(path);
            c.globalAlpha=.76;
            if(kind==='key'){
                c.fillStyle=ramp(c,[0,0,w,h],['#172f41','#101d2d','#122130']);
                c.fillRect(0,0,w,h);
                c.globalAlpha=.47;
                c.drawImage(stone,0,0,w,77);
            }else{
                const sourceW=Math.min(stone.width,stone.height*w/(h*1.17));
                c.drawImage(stone,0,0,sourceW,stone.height,0,0,w,h*1.17);
            }
            c.globalAlpha=1;
            c.fillStyle=ramp(c,[0,0,0,h],['#6488a133','#151d2d13','#060e1d63']);
            c.fillRect(0,0,w,h);
            c.strokeStyle='#090f1e';c.lineWidth=5;c.stroke(path);
            c.strokeStyle=ramp(c,[0,h/2,w,h],['#b89a65','#6a665e','#dec899','#8b7053']);
            c.lineWidth=2.1;c.stroke(path);
            c.restore();
        });
    }
    // Coordinates in the 192 px lock cell. Two cut cloth tails are still
    // distinct from a plain lock when the map is viewed without colour.
    function dangerTie(c, side) {
        c.save();
        c.scale(side / 192, side / 192);
        c.lineJoin = 'round';
        function paint(d, color, width = 0) {
            const p = new Path2D(d);
            if (width) {
                c.strokeStyle = '#211927';
                c.lineWidth = width;
                c.stroke(p);
            }
            c.fillStyle = color;
            c.fill(p);
        }
        const cloth = ramp(c,[58,72,43,149],['#ff9562','#d94631','#812333']);
        paint('M67 83 Q48 102 35 116 L15 144 L43 136 L50 149 L70 101 Z', cloth, 6);
        paint('M65 90 Q57 123 57 144 L42 168 L35 146 L22 150 L46 109 Z', cloth, 5);
        paint('M63 88 Q44 123 28 144 L48 127 Z M51 151 L58 117 L38 145 Z','#a6292f');
        paint('M48 82 Q80 68 106 78 L132 88 L125 106 Q91 98 60 110 Z',cloth,6);
        paint('M54 83 Q87 73 121 86 L88 84 L60 94 Z','#ffac72');
        paint('M62 100 L102 91 L126 95 L124 102 L93 99 Z','#a32232');
        paint('M46 83 L62 76 L76 90 L65 108 L48 103 Z',cloth,5);
        paint('M49 85 L62 80 L69 89 L54 92 Z','#ff9161');
        c.restore();
    }
    // The grip, guard and tuft come from the original cut. Build the two
    // facets in grip coordinates so the ridge cannot wander in the middle.
    function fieldSword(sheet, [sx, sy, w, h]) {
        return texture('field-sword', w, h, c => {
            const original = () => c.drawImage(sheet, sx, sy, w, h, 0, 0, w, h);
            const axis = 23 * Math.PI / 180;
            const length = 309;
            const pommel = [196, 24];
            const tipX = pommel[0] - length * Math.sin(axis);
            const tipY = pommel[1] + length * Math.cos(axis);
            // The ground stays level. Move the tuft with the point.
            c.save();
            c.translate(tipX-58,tipY-309);
            c.clip(new Path2D('M0 264 H54 L55 296 L58 310 L77 299 L100 279 H150 V318 H0 Z'));
            original();
            c.restore();
            c.save();
            c.translate(...pommel);
            c.rotate(axis);
            const facet = (path, stops) => {
                c.fillStyle = ramp(c, [0,95,0,length], stops);
                c.fill(new Path2D(path));
            };
            // Shared endpoints and symmetric shoulders; no skew or x-stretch.
            facet('M-25 94 H25 L22 249 L17 274 L0 314 L-17 274 L-22 249 Z', ['#161727','#151826','#101323']);
            facet('M-18.5 97 H18.5 L16 249 L11 274 L0 309 L-11 274 L-16 249 Z',
                ['#666075','#9692a2','#c2bbc1','#a49dac','#857f94']);
            facet('M-18.5 97 H0 V309 L-11 274 L-16 249 Z',
                ['#948079','#ffdfb3','#ffefd3','#fffbef','#ffdda7']);
            facet('M-18.5 97 L-16 249 L-11 274 L0 309 L-12 248 Z',
                ['#aa9390','#eed4b9','#fffdf3','#f9ede0']);
            facet('M18.5 97 L16 249 L11 274 L0 309 L10 248 Z',
                ['#51495c','#77768e','#b4aebe','#837f90']);
            facet('M-18 137 L0 109 V142 L-16 203 Z M-16 212 L0 185 V220 L-13 258Z',
                ['#fffde973','#fff8e437','#fffdf1ae','#fff7e300']);
            facet('M0 174 L17 135 L16 219 L0 238 Z M0 245 L12 237 L0 280Z',
                ['#e1d4cb0a','#e7d6be35','#fffbeb44','#fff3d506']);
            facet('M-1 106 H0 V302 L-1 254 Z',['#ffd595','#fff8e8','#fff3d5']);
            c.fillStyle = '#21182550';
            c.fill(new Path2D('M-20 94 H20 V110 L0 104 L-20 110Z'));
            // The guard overlaps the tang, including its dark lower bevel.
            c.clip(new Path2D('M-63 -25 H62 V116 H30 L26 101 Q0 91 -27 101 L-30 116 H-63Z'));
            c.rotate(-axis);
            c.translate(-pommel[0],-pommel[1]);
            original();
            c.restore();
        });
    }
    return {icon,plate,dangerTie,fieldSword};
}
