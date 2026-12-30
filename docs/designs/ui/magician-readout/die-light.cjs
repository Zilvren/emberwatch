const {runReview}=require('../../../../tools/stage-art-review.cjs');
runReview(__filename);
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {dir,initial,matched}=require('./die-study.cjs');
const {file,divider}=require('./die-atlas.cjs');
const src=f=>'data:image/png;base64,'+fs.readFileSync(f,'base64');
async function check(){
    assert(matched,'Use --unified');
    const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
    try{
        const p=await b.newPage({viewport:{width:1296,height:412}});
        await p.goto(pathToFileURL(path.join(dir,'index.html')).href+'#record');
        await p.waitForFunction(()=>window.readyDie);
        const colours=await p.evaluate(async({divider,old,mini,material})=>{
            const picture=async uri=>{const im=new Image();im.src=uri;await im.decode();return im};
            const hand=await Promise.all([old,mini].map(picture));
            const c=document.createElement('canvas');c.width=1296;c.height=412;
            const g=c.getContext('2d'),bg=g.createLinearGradient(0,0,0,412);
            bg.addColorStop(0,'#0e1725');bg.addColorStop(.47,'#172336');bg.addColorStop(1,'#111b2b');
            g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';
            g.textAlign='center';g.font='22px Georgia,SimSun,serif';
            const line=(x,y,w,h)=>{g.fillStyle='rgba(181,176,158,.23)';g.fillRect(x,y,w,h)};
            line(27,73,1242,1);line(27,232,1242,1);
            const xs=[324,716,1108];
            ['现有手牌','统一后手牌','战斗骰'].forEach((s,i)=>{
                g.fillStyle='#efe0c2';g.fillText(s,xs[i],48);
            });
            const {columns,inset,strideX,strideY,width,height}=divider;
            for(let i=0;i<2;i++){
                const frame=4+5*i,y=149+i*162;
                g.fillStyle='#c9d2df';g.fillText(i?'亮起':'常态',74,y+7);
                hand.forEach((im,j)=>g.drawImage(im,inset+frame%columns*strideX,inset+Math.floor(frame/columns)*strideY,
                    width,height,xs[j]-width*.44,y-height*.44,width*.88,height*.88));
                const die=await picture(recordDie.booth(material,3,false,i));
                g.drawImage(die,xs[2]-39,y-36,78,78);
            }
            const result=xs.map(x=>{
                const rgb=[0,0,0],data=g.getImageData(x-12,311,9,9).data;
                for(let i=0;i<data.length;i+=4)for(let j=0;j<3;j++)rgb[j]+=data[i+j];
                return rgb.map(t=>Math.round(t/81));
            });
            document.body.replaceChildren(c);return result;
        },{divider,old:src('assets/resources/'+divider.resource+'.png'),mini:src(file(initial,divider)),material:initial});
        await p.locator('canvas').screenshot({path:path.join(dir,'light.png')});
        console.log('Heart centre RGB',JSON.stringify(colours));
    }finally{await b.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
