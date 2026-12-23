(() => {
    const $=id=>document.getElementById(id);
    const canvas=$('model'), studio=BronzeStudio.create(canvas);
    const {poses,defaultPose}=BronzeStudio;
    const poseLabel=['微转正放','抬起右角','向右侧倾','反向露棱','用户参考角度 · 已选'];
    const sizeLabel=['小圆角','中圆角','大圆角 · 已选'];
    const suits=['','♠','♦','♣','♥'];
    const die={tier:2,pose:defaultPose,suit:'♠',angles:[...poses[defaultPose]],lit:false,zoom:.93,
        question:D4Mesh.questionStrokes.indexOf(D4Mesh.defaultQuestionStroke),
        glow:BronzeStudio.glowWidths.indexOf(BronzeStudio.defaultGlowWidth),finish:D4Mesh.defaultSuitFinish,
        top:BronzeStudio.topLights.indexOf(BronzeStudio.defaultTopLight)};
    const names=['blank','spade','diamond','club','heart'];
    let result;
    const copy=()=>({...die,angles:[...die.angles]});
    function view(){
        if (!die.suit) die.lit=false;
        $('lighting').children[1].disabled=!die.suit;
        $('neutral-options').hidden=!!die.suit;
        $('suit-options').hidden=!die.suit;
        $('glow-options').hidden=!die.suit||!die.lit;
        result=studio.draw(die.tier,die.suit,die.angles,die.lit,die.zoom,undefined,
            D4Mesh.questionStrokes[die.question],BronzeStudio.glowWidths[die.glow],die.finish,BronzeStudio.topLights[die.top]);
        for(const [id,index] of Object.entries({radii:die.tier,poses:die.pose,suits:suits.indexOf(die.suit),'question-stroke':die.question,'suit-finish':die.finish,'top-light':die.top,lighting:+die.lit,'glow-width':die.glow}))
            for (const [i,b] of [...$(id).children].entries())b.setAttribute('aria-pressed',String(i===index));
        $('indicator').textContent='R'+(die.tier+1)+'  ·  '+(die.pose<0?'自由视角':'P'+(die.pose+1))+'　/　'+(HandSuitDivider.profiles[die.suit]?.name||'无花色');
    }
    function reset(){
        die.pose=die.pose<0?defaultPose:die.pose;
        die.angles=[...poses[die.pose]];die.zoom=.93;
        view();
    }
    function group(id,labels,change){
        labels.forEach((label,i)=>{
            const b=document.createElement('button');b.textContent=label;b.onclick=()=>{change(i);view()};$(id).append(b);
        });
    }
    group('radii',sizeLabel.map((s,i)=>'R'+(i+1)+' '+s),i=>die.tier=i);
    group('poses',poses.map((_,i)=>'P'+(i+1)+(i===defaultPose?' · 已选':'')),i=>{die.pose=i;die.angles=[...poses[i]]});
    group('suits',['无花色',...suits.slice(1)],i=>die.suit=suits[i]);
    group('question-stroke',['01 细刻','02 标准','03 宽刻','04 加宽','05 更宽'],i=>die.question=i);
    group('suit-finish',['00 镂空','01 浅刻','02 标准','03 深刻'],i=>die.finish=i);
    group('top-light',['00 原顶光','01 减弱 8%','02 减弱 16%','03 减弱 24%'],i=>die.top=i);
    group('lighting',['常态 · 00 原稿','前置满足 · 花色亮起'],i=>die.lit=!!i);
    group('glow-width',['01 细光','02 标准','03 宽光'],i=>die.glow=i);
    $('reset').onclick=reset;canvas.ondblclick=reset;
    let down=null;
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);down={x:e.clientX,y:e.clientY,angles:die.angles}};
    canvas.onpointermove=e=>{
        if(!down)return;
        die.angles=[down.angles[0]+(e.clientX-down.x)*.46,down.angles[1]+(e.clientY-down.y)*.46,down.angles[2]];
        die.pose=-1;view();
    };
    canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=()=>down=null;
    canvas.onwheel=e=>{e.preventDefault();die.zoom=Math.max(.48,Math.min(1.85,die.zoom*Math.exp(-e.deltaY*.001)));view();};
    canvas.onkeydown=e=>{
        const d={ArrowRight:[6,0],ArrowLeft:[-6,0],ArrowUp:[0,-6],ArrowDown:[0,6]}[e.key];
        if(!d)return;
        e.preventDefault();die.angles[0]+=d[0];die.angles[1]+=d[1];die.pose=-1;view();
    };
    function download(){
        const name='D4-R'+(die.tier+1)+'-'+(die.suit?names[suits.indexOf(die.suit)]+'-'+D4Mesh.suitFinishes[die.finish].id:'neutral-question-'+(die.question+1));
        const blob=new Blob([dieBinary(result.geometry,name,result.mat)],{type:'model/gltf-binary'});
        const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    }
    $('download').onclick=download;
    async function sheet(kind){
        document.body.className='export';
        const group=document.createElement('div');group.className='strip';
        $('sheet').replaceChildren(group);
        const titles={
            radius:['顶角弧度','P'+(defaultPose+1)+'　 /　 黑桃','固定视角。四个顶角逐档变圆，六条棱保持平直。','R1　—　R3'],
            poses:['摆放姿势','R3　 /　 黑桃','固定 R3 圆角和压印。五幅使用同一颗骰子。','P1　—　P5'],
            faces:['骰面压印','R3　 /　 P'+(defaultPose+1),'无花色四面刻问号，有花色四面各刻一种花色。','03　深刻实心']
        }[kind];
        document.querySelector('h1').textContent='四面骰 · '+titles[0];
        $('indicator').textContent=titles[1];
        const n=kind==='radius'?3:kind==='poses'?poses.length:5;
        for(let i=0;i<n;i++){
            const r=kind==='radius'?i:2, p=kind==='poses'?i:defaultPose,s=kind==='faces'?suits[i]:'♠';
            studio.draw(r,s,poses[p],false,.95);
            const tile=document.createElement('figure'),img=document.createElement('img');
            img.src=canvas.toDataURL();await img.decode();
            const label=document.createElement('figcaption'),number=document.createElement('b');
            number.textContent=kind==='radius'?'R'+(i+1):kind==='poses'?'P'+(i+1):'';
            label.append(number,document.createTextNode(kind==='radius'?sizeLabel[r]:kind==='poses'?poseLabel[p]:HandSuitDivider.profiles[s]?.name||'无花色'));
            tile.append(img,label);group.append(tile);
        }
        const foot=document.createElement('footer'),key=document.createElement('strong');
        key.textContent=titles[3];foot.append(document.createTextNode(titles[2]),key);$('sheet').append(foot);
    }
    window.dieLab={copy,poses,suits,studio,sheet,model:()=>result};
    view();
    document.body.dataset.ready='1';
})();
