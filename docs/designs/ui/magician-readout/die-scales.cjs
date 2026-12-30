const {runReview}=require('../../../../tools/stage-art-review.cjs');
runReview(__filename);
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {dir,ink,metal,initial,samples,matched}=require('./die-study.cjs');
const file=name=>path.join(dir,name);

async function proof(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
    try{
        const p=await browser.newPage({viewport:{width:1432,height:604}});
        await p.goto(pathToFileURL(file('index.html')).href+'#record');
        await p.waitForFunction(()=>window.readyDie);
        await p.addScriptTag({path:path.resolve(__dirname,'../hand-hd/copper.js')});
        await p.evaluate(async({ink,metal,initial,samples,matched})=>{
            const c=document.createElement('canvas');
            c.width=1432;c.height=604;
            const g=c.getContext('2d');
            const bg=g.createLinearGradient(0,0,0,c.height);
            bg.addColorStop(0,'#0b1423');bg.addColorStop(.51,'#19273a');
            bg.addColorStop(1,'#0d1523');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
            g.imageSmoothingQuality='high';
            const label=(s,x,y,size,col='#e9dbc0')=>{
                g.font=size+'px Georgia, "SimSun",serif';g.fillStyle=col;
                g.fillText(s,x,y);
            };
            label('THE END',32,46,21);
            label('四面骰   /   '+(samples.length===3?'低反光金属':matched?'反光对照':metal?'金属嵌面':ink?'填色':'白色塑料'),183,46,23);
            const line=(x,y,w,h)=>{g.fillStyle='rgba(200,193,167,.24)';g.fillRect(x,y,w,h)};
            line(32,72,1368,1);
            line(32,412,1368,1);
            g.textAlign='right';
            label(ink?'魔术师     /     材质试配':'红桃、方片　03 深红　　　　黑桃、梅花　深黑',1396,46,18,'#b3c1d1');
            g.textAlign='left';
            label('遗物',36,472,19,'#c8d2db');
            label('手牌',36,556,19,'#c8d2db');
            g.textAlign='center';
            const tile=(im,x,y,w)=>{
                g.save();g.shadowColor='#0008149c';g.shadowBlur=w*.064;g.shadowOffsetY=w*.042;
                g.drawImage(im,x-w/2,y-w/2,w,w);g.restore();
            };
            const rail=CardMaster.surface('wire',2,8);
            const swatches=[];
            for(const [j,[m,name]] of samples.entries()){
                const step=960/(samples.length-1),x=270+j*step;
                const sides=await Promise.all([0,1,2,3].map(async i=>{
                    const img=new Image();img.src=recordDie.booth(m,i,matched);await img.decode();return img;
                }));
                if(m===initial && !ink){
                    const proof=document.createElement('canvas');
                    proof.width=1280;proof.height=340;
                    const ctx=proof.getContext('2d');
                    ctx.fillStyle=bg;ctx.fillRect(0,0,proof.width,proof.height);
                    ctx.imageSmoothingQuality='high';
                    ctx.save();ctx.shadowColor='#010812aa';ctx.shadowBlur=17;ctx.shadowOffsetY=10;
                    sides.forEach((im,k)=>ctx.drawImage(im,8+k*320,10,304,304));
                    ctx.restore();swatches.push(proof);
                }
                label(name,x,116,23);
                if(matched){
                    const big=new Image();big.src=recordDie.booth(m,3);await big.decode();tile(big,x,265,270);
                }else tile(sides[3],x,265,270);
                for(let k=0;k<4;k++)tile(sides[k],x+(k-1.5)*67,465,58);
                for(let k=0;k<2;k++){
                    const cx=x+(k-.5)*146,scale=136/212;
                    g.drawImage(rail,cx-68,540,136,24*scale);
                    tile(sides[k?2:3],cx,540+(48-44.5/2-21)*scale,44.5*scale);
                }
                if(j<samples.length-1)line(x+step/2,96,1,478);
            }
            document.body.style.display='block';
            document.body.replaceChildren(c,...swatches);
        },{ink,metal,initial,samples,matched});
        const boards=p.locator('canvas');
        await boards.first().screenshot({path:file('scales.png')});
        if(!ink)await boards.last().screenshot({path:file('faces.png')});
    }finally{await browser.close()}
}
proof().catch(e=>{console.error(e);process.exitCode=1});
