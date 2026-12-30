// Original vector masters in logical HUD units. Render in isolation at 4x.
// The study uses the live game's label nodes, so no number or word is baked into an icon.
function makeKit(level) {
    const bevel = level >= 2, crest = level === 3;
    const gradient = (key, colors, axis='x2="0" y2="1"') =>
        '<linearGradient id="'+key+'" '+axis+'>'+colors.map((v,i) =>
            '<stop offset="'+i/(colors.length-1)+'" stop-color="'+v+'"/>').join('')+'</linearGradient>';
    const palette = gradient('edge', ['#d2b48b','#b29369','#705333','#d3b085','#66462c','#412e20','#99704b']) +
        gradient('metal',['#6a5035','#f4dbab','#a48355','#715036','#d8b980','#57432e'],'x1="0" x2="1" y1=".4" y2=".6"') +
        gradient('iron',['#a9b5c2','#65717e','#333d4b','#1a1e28','#29272d']) +
        gradient('black',['#10131d','#252835','#181a25','#0b0d14']) +
        gradient('blood',bevel ? ['#481424','#a53442','#932330','#782132','#5a1424','#350f1c'] : ['#a63640','#842431','#611b2b']) +
        gradient('steel',['#fff6da','#e2dbcd','#7e8b9f','#53576b','#9b8a70']) +
        gradient('ember',['#ffe5a0','#e59c45','#c06b29','#704022','#381f1d']) +
        '<radialGradient id="shade"><stop stop-color="#080911" stop-opacity=".97"/><stop offset=".67" stop-color="#0d0d18" stop-opacity=".72"/><stop offset="1" stop-color="#0d1019" stop-opacity="0"/></radialGradient>'+
        '<radialGradient id="glow"><stop stop-color="#fac567" stop-opacity=".32"/><stop offset="1" stop-color="#f5942b" stop-opacity="0"/></radialGradient>';
    const c = x => x.startsWith('@') ? 'url(#'+x.slice(1)+')' : x;
    const path = (d, fill, stroke='none',w=1,alpha=1) =>
        '<path d="'+d+'" fill="'+c(fill)+'" stroke="'+c(stroke)+'" stroke-width="'+w+'" opacity="'+alpha+'" stroke-linejoin="round"/>';
    const line = (d,color,w=1,alpha=1) => path(d,'none',color,w,alpha);
    const wrap = (transform,body) => '<g transform="'+transform+'">'+body+'</g>';
    const both = body => body+wrap('scale(-1 1)',body);
    const tile = (x,y,r) => 'M'+(-x+r)+' '+(-y)+' H'+(x-r)+' l'+r+' '+r+' V'+(y-r)+' l-'+r+' '+r+' H'+(-x+r)+' l-'+r+' -'+r+' V'+(-y+r)+' Z';
    const oval = (x,y,rx,ry,col) => '<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+c(col)+'"/>';
    const diamond = (x,y,r) => wrap('translate('+x+' '+y+') scale('+r+')',
        path('M0 -1L1 0 0 1 -1 0Z','@edge','#18171a',.22)+path('M0 -1L0 0 -1 0Z','#ffebbf'));
    function svg(w,h,body) {
        return {w,h,source:'<svg xmlns="http://www.w3.org/2000/svg" width="'+(4*w)+'" height="'+(4*h)+'" viewBox="'+[-w/2,-h/2,w,h].join(' ')+'"><defs>'+palette+'</defs>'+body+'</svg>'};
    }
    function meter(ratio, fillOnly=false) {
        const h = [0,10,11,11][level], r=bevel?6:4;
        const inner=tile(78,h,r), edge = tile(82,h+3,r+1);
        const width = 156*Math.min(1,Math.max(0,ratio));
        let art=oval(0,2,99,21,'@shade')+wrap('translate(0 2)',path(edge,'#090b12','#0a0b12',2,.82))+
            path(edge,'#10121a',bevel?'@edge':'#b5976c',bevel?1.75:1.2)+
            path(inner,'#191924','#080910',2);
        if(fillOnly)art='';
        art+='<clipPath id="track"><path d="'+inner+'"/></clipPath><clipPath id="hp"><rect x="-78" y="-12" height="24" width="'+width+'"/></clipPath>';
        art+='<g clip-path="url(#track)"><g clip-path="url(#hp)">'+
            path(inner,'@blood')+line('M-78 '+(1-h)+' H78','#fd9b75',1,.65)+
            line('M-78 '+(h-1)+' H78','#d66551',.7,.55)+
            (bevel?path('M-80 -10 H80 L72 -6 Q-15 -3 -75 -5Z','#ffd6a4','none',0,.087):'')+
            (ratio>0&&ratio<1?line('M'+(width-78.75)+' -11v22','#ffbb92',1.6):'')+
            '</g></g>'+line(inner,'#00030b',.7,.84);
        if(fillOnly)return svg(156,20,art);
        if(bevel)art+=both(path('M75 -14L86 -5 90 0 86 5 75 14 82 0Z','@metal','#211c19',.9)+
            line('M75 -13L87 0 75 13','#efd196',.65)+diamond(85,0,2.4));
        if(crest)art+=both(path('M63 -14L78 -16 96 -1 92 0 78 11 84 0 76 -10Z','@edge','#16131a',1)+
            line('M30 -16H63L70 -13','#c9a86f',.9)+diamond(76,-12,2.3));
        return svg(200,44,art);
    }
    function guard() {
        const shape='M0 -26 L21 -17 L19 3 Q18 16 0 27 Q-18 16 -19 3 L-21 -17 Z';
        let art=oval(0,1,31,34,'@shade')+path(shape,'@black','#100f15',4)+
            line(shape,'@edge',bevel?3:1.5)+wrap('scale(.82)',path(shape,'@iron','#0e1019',1.5));
        art+=path('M0 -20 L-16 -13 -14 5 Q-12 14 0 21Z','#bbd4ed','none',0,.13)+
            line('M-15 -12L0 -19 15 -12','#d8dccc',.85,.7);
        if(bevel)art+=both(line('M0 22 Q14 12 15 2L16 -12','@steel',1.15)+diamond(17,-14,1.9));
        if(crest)art+=both(path('M0 -24L23 -20 15 -11 16 -16 0 -17Z','@metal','#18131a',1))+diamond(0,-21,5);
        return svg(62,68,art);
    }
    function swords(single=false){
        const blade='M0 -27 L3.8 -19 2.9 7H-2.9L-3.8 -19Z';
        const sword=path('M-2.2 7H2.2V21H-2.2Z','#6c3f28','#100f16',1.4)+
            line('M-2 12L2 10 M-2 15L2 13 M-2 18L2 16','#ddba81',1.25)+
            diamond(0,22,3.5)+path(blade,'@steel','#10121b',1.7)+
            path('M0 -26L0 6H-2.7L-3.5 -19Z','#f8edce')+
            path('M0 -26L3.5 -19 2.6 6 0 4Z',bevel?'@steel':'#b0b3b4')+
            line('M0 -19V4','#efcf93',.55)+
            path('M-10 5 L-7 4 -5 6 -1 6 0 4 1 6 5 6 7 4 10 5 7 9 3 9 0 11 -3 9 -7 9Z','@edge','#100f16',1.2)+
            line('M-9 5L-6 7H6L9 5','#ffe4a7',1.1)+diamond(0,7.6,2.8);
        if(single)return svg(54,54,wrap('scale(.96)',sword));
        return svg(54,54,wrap(bevel?'translate(0 .5) scale(.84)':'scale(.96)',wrap('rotate(-43)',sword)+wrap('rotate(43)',sword))+
            (crest?diamond(0,0,3.8):''));
    }
    function intent(){
        let art='<g opacity="'+(bevel ? .75 : .38)+'">'+oval(0,1,60,31,'@shade')+'</g>';
        if(bevel)art+=path(tile(46,22,8),'#161922','@metal',1.2,.86)+
            line('M-34 -19H22','#c5d1d6',.65,.37)+line('M4 -11V11','#c4a87b',.9,.51);
        if(crest)art+=both(path('M32 -21H42L54 0 42 21H32L44 10V-10Z','@metal','#16141a',1)+
            line('M39 -14L48 0 39 14','#ffdf9a',1.25))+
            path('M-9 20L0 26 9 20Z','@edge','#100f16',1);
        return svg(122,64,art);
    }
    function button() {
        let art=wrap('translate(0 3)',path(tile(92,28,9),'#080a11','#070912',4,.84))+
            path(tile(92,28,9),'@black','@edge',bevel?2.6:1.2)+
            path(tile(88.5,24.5,7),'@black',bevel?'@metal':'#5f5245',.95)+
            line('M-77 -22H77','#cad5de',.6,.32);
        art+=both(line('M61 -8L69 0 61 8','@edge',2.1)+line('M68 -6 L74 0 68 6','#d2b179',.9,.85));
        if(bevel) art+=both(line('M52 -24H67Q88 -24 88 -4 M52 24H67Q88 24 88 4','@edge',1.35)+
            line('M58 -19H73L82 -10 V10L73 19H58','#a48961',.9,.72)+diamond(83,0,2.6));
        if(crest)art+=both(path('M44 -28H84L94 -17V-3L89 -9L81 -22H57Z','@metal','#17141a',1)+
            path('M44 28H84L94 17V3L89 9L81 22H57Z','@edge','#17141a',1)+
            line('M19 -24H42L48 -20H55 M19 24H42L48 20H55','#966c44',.9)+diamond(83,0,4));
        return svg(198,72,art);
    }
    function energy(amount,limit) {
        // The card atlas still draws the central flame. Its cradle shows available charges.
        let art = '';
        const side='M-44 2Q-43 29 -4 42L-3 47 Q-50 36 -44 2Z';
        art+=both(path(side,bevel?'@edge':'#846642','#100e14',1.4)+line('M-44 2Q-42 30 -4 42','#e6c99f',.85));
        if(!bevel) return svg(120,135,art);
        if(crest)art+=both(path('M-51 -7L-43 1 -35 6Q-31 26 -10 35L-24 33 -40 25Z','@iron','#15151c',2)+
            line('M-50 -5L-38 20 -22 33','@edge',2)+diamond(-41,12,3));
        art+=path('M-34 31 Q0 49 34 31 L26 48 0 59 -26 48Z','@black','@edge',1.8);
        for(let i=0;i<limit;i++){
            const t=(i-(limit-1)/2)*Math.min(15,55/limit);
            const center=49-.015*t*t;
            const active=i<amount;
            art+=wrap('translate('+t+' '+center+')',path('M-5 0L0 -6 5 0 0 6Z','#0e1018','#11131c',2)+
                path('M-4 0L0 -4.6 4 0 0 4.6Z',active?'#efa74d':'#141621',active?'#ffdf97':'#ae987b',1.35)+
                (active?path('M-3 0L0 -3 2 0Z','#ffe8af'):''));
        }
        return svg(120,135,art);
    }
    function utility(id) {
        const shapes={
            bag:'M-14 -5L0 -12 14 -5 0 2Z M-14 0L0 7 14 0 M-14 5L0 12 14 5',
            'supply-bag':'M-5 -8V-11Q0 -15 5 -11V-8 M-10 -4Q-10 -8 -5 -8H5Q10 -8 10 -4V9Q10 12 7 12H-7Q-10 12 -10 9Z M-10 -1L-3 2H3L10 -1 M0 1V5 M-6 11V7H6V11',
            map:'M-13 -8L-5 -12 5 -8 13 -12V8L5 12 -5 8 -13 12Z M-5 -11V8 M5 -8V11',
        };
        let d=shapes[id];
        if(id==='settings'){
            d='';
            for(let i=0;i<8;i++)for(const [offset,r] of [[-.23,10],[-.15,13],[.15,13],[.23,10]]){
                const a=Math.PI*i/4+offset;d+=(d?'L':'M')+r*Math.sin(a)+' '+r*Math.cos(a);
            }
            d+='Z M4 0 A4 4 0 1 1 -4 0 A4 4 0 1 1 4 0Z';
        }
        const body = line(d,'#0a0d14',4.2)+line(d,bevel?'@edge':'#ecd4ac',2.4)+line(d,'#f6e3bf',.8);
        return svg(42,42,(crest?path(tile(19,19,6),'#1c202b','@metal',1.4):'')+wrap(crest?'scale(1.02)':'scale(1.19)',body));
    }
    return {meter,guard,swords,intent,button,energy,utility};
}
// Replace only the display artwork of this paused Web Desktop instance.
async function applyStudy(level) {
    const director=cc.director.getScene().getComponentInChildren('GameDirector');
    const screen=director.scene.screens.battle;
    const kit=makeKit(level==='recommended'?2:level);
    const controlsKit=level==='recommended'?makeKit(1):kit;
    const sub=(n,id)=>n.getChildByName(id);
    const review=window.hudSprites??=new Map();
    async function put(parent,name,item,x=0,y=0,index=0){
        const img=new Image();
        img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(item.source);
        await img.decode();
        const canvas=document.createElement('canvas');
        // Resolve the 4x vector artwork to the actual pixel footprint before
        // upload. Web Desktop samples small dynamic sprites without mipmaps.
        const pixels = n => Math.max(2,Math.round(n/2)*2);
        canvas.width=pixels(item.w*parent.worldScale.x);
        canvas.height=pixels(item.h*parent.worldScale.y);
        const drawing=canvas.getContext('2d');
        drawing.imageSmoothingQuality='high';
        drawing.drawImage(img,0,0,canvas.width,canvas.height);
        const tex=new cc.Texture2D();
        tex.image=new cc.ImageAsset(canvas);
        const frame=new cc.SpriteFrame();
        frame.texture=tex;
        let sprite=review.get(parent.uuid+name);
        if(!sprite){
            const n=new cc.Node(name);
            n.layer=parent.layer;
            n.parent=parent;
            n.addComponent('cc.UITransform');
            sprite=n.addComponent('cc.Sprite');
            sprite.sizeMode=0;
            n.setSiblingIndex(index);
            review.set(parent.uuid+name,sprite);
        }
        sprite.spriteFrame=frame;
        sprite.node.setPosition(x,y);
        sprite.node.getComponent('cc.UITransform').setContentSize(item.w,item.h);
    }
    const pending=[];
    function health(group,kind){
        const size=key=>sub(group,kind+key).getComponent('cc.UITransform').width;
        const ratio=sub(group,kind+'Fill').active?size('Fill')/size('Track'):0;
        for(const suffix of ['Bezel','Recess','Track','Fill'])sub(group,kind+suffix).getComponent('cc.Graphics').enabled=false;
        sub(group,'GaugeLight').active=false;
        pending.push(put(group,'StudyHealth',kit.meter(ratio)));
        if(kind==='health'){
            const shield=sub(group,'ArmorShield');
            sub(shield,'GuardMetal').active=false;
            pending.push(put(shield,'StudyArmor',kit.guard()));
        }
    }
    health(sub(screen,'PlayerVitals'),'health');
    for(const ctrl of director.renderer.battleLayout.enemyControls){
        if(!ctrl.vitals.activeInHierarchy)continue;
        health(ctrl.vitals,'enemy');
        const intent=ctrl.intent;
        if(intent.attackGlyph.active){
            intent.attackGlyph.getComponent('cc.Sprite').enabled=false;
            const label=intent.amount.node;
            const number=label.getComponent('cc.Label');
            label.setPosition(number.string.length>1?18:22,-1);
            pending.push(put(intent.node,'IntentSurface',kit.intent()));
            pending.push(put(intent.node,'TwinBlades',kit.swords(),-18,0,1));
        }
    }
    const controls=screen.getComponent('BattleControls');
    const turn=controls.endTurn.surface;
    for(const key of ['TurnPlaque','TurnShadow','TurnInlay'])sub(turn,key).active=false;
    pending.push(put(turn,'StudyTurn',controlsKit.button()));
    const amt=Number(controls.stamina.string), limit=Number(controls.maximum.string.replace(/[^0-9]/g,''));
    pending.push(put(sub(screen,'StaminaGauge'),'StudyEmber',kit.energy(amt,limit),0,0,3));
    const bar=director.scene.hud;
    for(const id of ['bag','supply-bag','map','settings']){
        const button=id==='bag'?sub(sub(bar,'Carrying'),id):sub(bar,id);
        const parent=sub(button,'ButtonSurface');
        const icon=sub(parent,'ControlGlyph');
        icon.getComponent('cc.Sprite').enabled=false;
        pending.push(put(icon,'StudyIcon',controlsKit.utility(id)));
    }
    await Promise.all(pending);
    cc.director.tick(0);
    cc.director.tick(0);
    return {amount:amt,limit,items:review.size};
}
