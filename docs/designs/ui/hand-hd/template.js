// The end — artwork-independent 224 × 340 front. The outer 8 units are bleed,
// so the highest point of the flame is never clipped in a transparent export.
(() => {
    const width=224, height=340, pad=8;
    const names=['spade','diamond','club','heart','neutral'];
    const seals={
        flame:['seals',102,33,677,883,1.94,-4.33,61.83,76.66],
        weight:['seals',889,124,714,736,9.02,10.28,47.96,48.21],
    };
    // Slices are metadata, the transparent originals stay intact in the atlas.
    // [sheet, sourceX, sourceY, sourceW, sourceH, faceX, faceY, faceW, faceH]
    const cloth={
        attack:['cross',24,28,547,1378,10.74,52.43,47.18,109.48],
        skill:['cross',579,28,469,1335,13.62,52.40,38.63,104.96],
        weapon:['lift',29,45,525,1313,7.58,52.32,51.50,115.60],
        supply:['lift',556,46,501,1337,9.28,50.48,46.10,117.07],
    };
    const samples={
        spade: {cloth:'attack',cost:'1',title:'顺风一击',type:'攻击',effect:'造成 6 点伤害',extra:'当令时改为 11 点',art:['foundation',2,2]},
        diamond: {cloth:'skill',cost:'1',title:'定盘盾',type:'技能',effect:'获得 5 格挡',extra:'本牌染色时 +6 格挡',art:['bastion',3,2]},
        club: {cloth:'attack',cost:'1',title:'起手拨骰',type:'攻击',effect:'造成 4 点伤害',extra:'指定前进一次',art:['foundation',2,3]},
        heart: {cloth:'skill',cost:'1',title:'墨染',type:'技能',effect:'施加 1 层虚弱',extra:'染 2 张，当令染整手',art:['alchemy',3,1]},
        neutral: {cloth:'attack',cost:'1',title:'打击',type:'攻击',effect:'造成 6 点伤害',extra:'',art:['foundation',2,0]},
    };
    const types=['attack','skill','weapon','supply'];
    const labels=['攻击','技能','武器','物资'];
    const fabric=types.map((kind,i)=>({
        cloth:kind,cost:i===3?'4':'1',title:'卡牌名称',type:labels[i],
        effect:i===3?'物资价值':'效果说明',extra:'',pip:['spade','diamond','club','neutral'][i]
    }));
    const inks={title:'#f4ebd9',type:'#bcb4ab',effect:'#e4dcd0',extra:'#b2aaa2'};
    const font='"Noto Serif SC","Source Han Serif SC","STSong","SimSun",serif';
    const cache=new Map();
    const root='../../../../assets/';
    const artRoot=root+'resources/art/suit-paintings/';
    const pathFor=name=>name==='reference'?root+'ashen-labyrinth/interface/card-rarity.png':
        name==='curtains'?root+'ashen-labyrinth/interface/card-curtains.png':
        name.startsWith('art-')?artRoot+name.slice(4)+'.png':'layers/'+name+'.png';
    async function load(name) {
        if (!cache.has(name)) {
            const img=new Image();
            img.src=window.MASTER_PACK?.[name] || pathFor(name);
            cache.set(name,img.decode().then(()=>img));
        }
        return cache.get(name);
    }
    async function make(options={}) {
        const {version=2, id='spade', blank=false, painting=false, scale=2, region=null, text=true,
            paper=true, showCloth=true, showSeal=true, showPip=true, transparentArt=false,
            curtainScale=window.MASTER_PACK?.curtainScale??[56/68,103/126]} = options;
        const example=options.example || (Number.isInteger(id)?fabric[id]:samples[id]);
        const supply=example.cloth==='supply';
        const pip=supply?'neutral':(options.suit ?? example.pip ?? id);
        const die=version!==0 && showPip && !supply && !options.history;
        const hasPip=showPip && pip!=='neutral';
        const rail=(hasPip?'wire-':'plain-')+version;
        const slot=seals[supply?'weight':'flame'], drape=cloth[example.cloth];
        const art=painting && !blank && example.art;
        const required=version===0?['reference','curtains']:['slate','rim-'+version,rail,drape[0],slot[0]];
        if (die)required.push('R3');
        else if (version && hasPip)required.push(pip);
        if(art)required.push('art-'+art[0]);
        const images=new Map(await Promise.all(required.map(async key=>[key,await load(key)])));
        const box=region||[-pad,-pad,width+2*pad,height+2*pad];
        const c=document.createElement('canvas');
        c.width=Math.round(box[2]*scale);
        c.height=Math.round(box[3]*scale);
        const g=c.getContext('2d');
        g.scale(scale,scale);
        g.translate(-box[0],-box[1]);
        g.imageSmoothingEnabled=true;
        g.imageSmoothingQuality='high';
        const shadow=(blur,y,alpha=.8,x=0)=>{
            g.shadowColor='rgba(8,6,10,'+alpha+')';
            g.shadowBlur=blur*scale;
            g.shadowOffsetX=x*scale;
            g.shadowOffsetY=y*scale;
        };
        const reset=()=>shadow(0,0,0);
        const draw=(name,...args)=>g.drawImage(images.get(name),...args);
        const sprite=rect=>draw(rect[0],...rect.slice(1));
        if (paper){
            if(transparentArt) {
                g.save();
                g.beginPath();
                g.rect(0,213,width,height-213);
                g.clip();
            }
            if (version===0) {
                draw('reference',32,888,448,680,0,0,224,340);
                g.save();
                g.beginPath();g.roundRect(4,3,216,209,7);g.clip();
                const grad=g.createLinearGradient(0,3,20,212);
                grad.addColorStop(0,'#35323a');grad.addColorStop(1,'#1e1c23');
                g.fillStyle=grad;g.fillRect(4,3,216,209);g.restore();
            } else draw('slate',0,0,width,height);
            if(transparentArt)g.restore();
        }
        if(art){
            const [name,n,i]=art;
            const key='art-'+name;
            const side=images.get(key).naturalWidth/n;
            g.save();
            g.beginPath();
            g.roundRect(3,3,218,216,[8,8,0,0]);
            g.clip();
            draw(key,(i%n)*side+5,Math.floor(i/n)*side+5,side-10,side-10,-2,-2,228,228);
            const shade=g.createLinearGradient(0,185,0,219);
            shade.addColorStop(0,'#211f2400');shade.addColorStop(.76,'#211f2433');shade.addColorStop(1,'#201e23');
            g.fillStyle=shade;g.fillRect(0,185,width,34);
            g.restore();
        }
        if (version===0){
            draw('reference',32,88,448,680,0,0,224,340);
            draw('reference',1280,1312,256,188,6,195,212,155);
        }else{
            shadow(2.5,1.6,.7);
            draw('rim-'+version,0,0,width,height);
            shadow(3.2,2.45,.95);
            if (die) {
                const mark=pip==='neutral'?0:names.indexOf(pip)+1;
                const cell=mark+(options.condition==='ready'?5:0);
                const sx=(cell%3)*1696,sy=Math.floor(cell/3)*384;
                // Crop the two straight leads without changing the R3 die outline.
                if(version!==2) {
                    draw(rail,0,0,616,192,6,200,77,24);
                    draw(rail,1080,0,616,192,141,200,77,24);
                }
                const lead=version===2?0:77;
                draw('R3',sx+lead*8,sy,(212-2*lead)*8,384,6+lead,179,212-2*lead,48);
            } else draw(rail,6,200,212,24);
            reset();
        }
        // The family of a prerequisite is a separate layer from the printed suit.
        const mount=version && !supply && options.condition && options.condition!=='none'
            ? options.conditionMount : null;
        if(mount)mount(g,{scale,state:options.condition,hasPip});
        if(hasPip && !die && version!==0){
            shadow(1.45,1.02,.92);
            const size=15;
            draw(pip,112-size/2,215.2-size/2,size,size);
            reset();
        }
        if(showCloth){
            if (version===0) {
                const y=462*types.indexOf(example.cloth);
                if(supply||example.cloth==='weapon')draw('curtains',864,y,288,462,-15,35,96,154);
                draw('curtains',0,y,288,462,-15,35,96,154);
            }
            else {
                shadow(2.6,3.25,.79,1);
                const [sheet,sx,sy,sw,sh,x,y,w,h]=drape;
                const [widthScale,heightScale]=curtainScale;
                draw(sheet,sx,sy,sw,sh,33+(x-33)*widthScale,y,w*widthScale,h*heightScale);
                reset();
            }
        }
        if(showSeal){
            if(version===0) {
                if(supply)draw('reference',1024,1312,256,256,0,1,66,66);
                else draw('reference',1024,1024,256,288,-8,-12,82,92);
            }else{
                shadow(3.1,2.2,.94,.3);
                sprite(slot);
                reset();
            }
        }
        if(text){
            g.textAlign='center';
            g.textBaseline='middle';
            if(showSeal) {
                shadow(2,1,.94);
                g.font='bold 28px Arial,sans-serif';
                g.lineWidth=.85;g.lineJoin='round';
                g.strokeStyle='#221711a0';
                g.fillStyle='#f8eed9';
                g.strokeText(example.cost,33,supply?34.5:41);
                g.fillText(example.cost,33,supply?34.5:41);
            }
            const line=(key,size,x,y,bold=false)=>{
                const s=example[key];
                if(!s)return;
                g.font=(bold?'bold ':'')+size+'px '+font;
                g.fillStyle=inks[key];
                shadow(bold?2.4:1.6,bold?1.65:1.05,.91);
                g.fillText(s,x,y,196);
            };
            line('title',20.5,112,236,true);
            line('type',11.4,112,254.5);
            line('effect',14.5,112,279.48);
            line('extra',13.2,112,304.47);
            reset();
        }
        return c;
    }
    window.HandHD=Object.freeze({make,labels,types,fabric,samples,cloth,seals,names,inks});
})();
