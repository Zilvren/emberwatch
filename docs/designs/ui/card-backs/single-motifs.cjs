// Standalone silhouette proof. No in-game references or card counts are changed.
require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {atlas,pattern,render}=require('./single-mark.cjs');
const out=path.join(__dirname,'single-motifs');
const variants=[
    {key:'obelisk',name:'双头方尖碑',source:'营地石碑',silhouette:pattern.silhouette},
    {key:'portal',name:'双向门',source:'迷宫圆拱',silhouette:
        'M138 318 V191 A102 102 0 0 1 342 191 V289 H285 V192 A45 45 0 0 0 195 192 V274 Q195 289 210 298 '+
        'L342 402 V529 A102 102 0 0 1 138 529 V431 H195 V528 A45 45 0 0 0 285 528 V446 Q285 431 270 422Z'},
    {key:'crystal',name:'裂晶',source:'折光裂隙',silhouette:
        'M262 89 L348 308 L218 631 L132 412Z '+
        'M270 196 L190 402 L242 372 L210 524 L290 318 L238 348Z'}
];
async function write(){
    fs.mkdirSync(out,{recursive:true});
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const page=await browser.newPage({viewport:{width:1032,height:660}});
        const uri='data:image/png;base64,'+fs.readFileSync(atlas,'base64');
        const samples=[];
        for(const {key,name,source,silhouette} of variants){
            const data=await page.evaluate(render,{uri,pattern:{...pattern,silhouette}});
            const buffer=Buffer.from(data,'base64');
            if(key==='obelisk'&&!buffer.equals(fs.readFileSync(path.join(__dirname,'single/keystone.png'))))
                throw new Error('The reference print has drifted');
            fs.writeFileSync(path.join(out,key+'.png'),buffer);
            samples.push({key,name,source,uri:'data:image/png;base64,'+data});
        }
        await page.setContent(`<!doctype html><meta charset=utf-8>
<style>
*{box-sizing:border-box}body{margin:0;background:#101723;color:#f0e6d1;font:16px "Microsoft YaHei",sans-serif}
#plate{padding:0 30px 19px}
header{display:flex;justify-content:space-between;align-items:center;height:67px;border-bottom:1px solid #60564a}
header b{font:17px Georgia;letter-spacing:.18em;color:#dfc594}header span{font-size:14px;color:#b6bcc6}
section{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;text-align:center;margin-top:21px}
h2{font:600 21px "Source Han Serif SC",SimSun,serif;letter-spacing:.06em;margin:0 0 14px}
h2 b{font:19px Georgia;color:#dfc594;margin-right:12px}
article+article{border-left:1px solid #304050}
img{display:block;width:264px;margin:auto}
footer{margin-top:16px;display:flex;gap:24px;align-items:center;justify-content:center}
</style><div id="plate"><header><b>THE END　 /　 通用卡背</b><span>轮廓讨论　·　未定稿</span></header><section></section></div>`);
        await page.evaluate(async samples=>{
            for(const [i,item] of samples.entries()){
                const el=document.createElement('article');
                const code=String.fromCharCode(65+i);
                el.innerHTML='<h2><b>'+code+'</b>'+item.name+'</h2>';
                const im=new Image();im.src=item.uri;im.alt=item.name;
                await im.decode();el.append(im);
                const small=document.createElement('footer');
                for(const width of [54,23]){
                    const c=document.createElement('canvas');
                    c.width=width;c.height=Math.round(width*im.naturalHeight/im.naturalWidth);
                    const g=c.getContext('2d');g.imageSmoothingQuality='high';
                    g.drawImage(im,0,0,width,c.height);small.append(c);
                }
                el.append(small);document.querySelector('section').append(el);
            }
            await document.fonts.ready;
        },samples);
        await page.locator('#plate').screenshot({path:path.join(out,'comparison.png')});
    }finally{await browser.close()}
}
write().catch(e=>{console.error(e);process.exitCode=1});
