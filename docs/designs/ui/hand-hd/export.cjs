if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Run after make-layers.cjs. Exports an offline review and full PNG masters.
// No web server or access to game storage is needed in the exported file.
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../../../..');
const folder=path.join(root,'output/releases/The-end-hand-HD');
fs.mkdirSync(folder,{recursive:true});
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const asPng=file=>'data:image/png;base64,'+fs.readFileSync(file).toString('base64');
const js=code=>'<script>'+code+'</script>';
const data={};
const dir=path.join(__dirname,'layers');
for(const file of fs.readdirSync(dir)) {
    if(file.endsWith('.png') && !['drapes.png','neutral.png'].includes(file))data[path.basename(file,'.png')]=asPng(path.join(dir,file));
}
const ui='assets/ashen-labyrinth/interface/';
const cardLayout=JSON.parse(fs.readFileSync(path.join(root,'assets/config/presentation/theme.json'),'utf8')).layout;
data.curtainScale=[cardLayout.curtainWidth/68,cardLayout.curtainHeight/126];
data.reference=asPng(path.join(root,ui,'card-rarity.png'));
data.curtains=asPng(path.join(root,ui,'card-curtains.png'));
for(const sheet of ['foundation','alchemy','bastion'])
    data['art-'+sheet]=asPng(path.join(root,'assets/resources/art/suit-paintings/'+sheet+'.png'));
const html=read('index.html')
    .replace('<link rel="stylesheet" href="review.css">',()=>'<style>'+read('review.css')+'</style>')
    .replace('<script src="template.js"></script>',()=>js('window.MASTER_PACK='+JSON.stringify(data))+js(read('template.js')))
    .replace('<script src="review.js"></script>',()=>js(read('review.js')))
    .replace('<a href="../hand-template.html#selected">← 定稿参照</a>','<strong class="mark">THE END</strong>')
    .replace('href="d4/solid/index.html"','href="D4/solid/D4-model.html"')
    .replace('<a href="layers/">查看分层源文件</a>','<span>本地离线版</span>');
const entry=path.join(folder,'Hand-HD.html');
fs.writeFileSync(entry,html);
const studyData={};
studyData.curtainScale=data.curtainScale;
for(const key of ['slate','rim-2','wire-2','plain-2','spade','diamond','club','heart','cross','seals'])
    studyData[key]=data[key];
for(const sheet of ['foundation','movement','bastion','alchemy'])
    studyData['art-'+sheet]=asPng(path.join(root,'assets/resources/art/suit-paintings/'+sheet+'.png'));
const study=read('d4/index.html')
    .replace('<base href="../">','')
    .replace('href="index.html"','href="Hand-HD.html"')
    .replace('href="d4/solid/index.html"','href="D4/solid/D4-model.html"')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>'+read(file)+'</style>')
    .replace('<script src="copper.js"></script>',()=>js('window.MASTER_PACK='+JSON.stringify(studyData))+js(read('copper.js')))
    .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>js(read(file)));
const studyPath=path.join(folder,'D4.html');
fs.writeFileSync(studyPath,study);
const solidDir=path.join(folder,'D4/solid');
fs.mkdirSync(solidDir,{recursive:true});
const viewer=read('d4/solid/index.html')
    .replace('<link rel="stylesheet" href="viewer.css">',()=>'<style>'+read('d4/solid/viewer.css')+'</style>')
    .replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>js(read('d4/solid/'+name)));
fs.writeFileSync(path.join(solidDir,'D4-model.html'),viewer);
if(process.argv.includes('--html-only'))process.exit(0);
async function main(){
    const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const browser=await chromium.launch(fs.existsSync(chrome)?{executablePath:chrome}:{});
    try {
        const page=await browser.newPage({viewport:{width:1600,height:980}});
        await page.goto(pathToFileURL(entry).href);
        await page.waitForSelector('body[data-ready="1"]');
        const png=async(name,options)=>{
            const bitmap=await page.evaluate(async opts=>{
                const canvas=await HandHD.make({...opts,scale:8});
                const ctx=canvas.getContext('2d');
                const color=ctx.getImageData(Math.floor(canvas.width/2),Math.floor(canvas.height/3),1,1).data;
                if(opts.transparentArt && color[3]!==0)throw Error('Artwork window is not open');
                if(!opts.transparentArt && color[3]!==255)throw Error('Unexpected hole in the face');
                if(ctx.getImageData(0,0,1,1).data[3]!==0)throw Error('Bleed should be transparent');
                return canvas.toDataURL('image/png').split(',')[1];
            },options);
            const buffer=Buffer.from(bitmap,'base64');
            const width=buffer.readUInt32BE(16),height=buffer.readUInt32BE(20);
            if(width!==1920||height!==2848||buffer[25]!==6)throw Error('Bad RGBA dimensions');
            fs.writeFileSync(path.join(folder,name+'.png'),buffer);
            console.log(name,width,height);
        };
        for(const v of [1,2,3]){
            const version='0'+v;
            fs.mkdirSync(path.join(folder,version),{recursive:true});
            await png(version+'/spade',{id:'spade',version:v});
            for(const [i,name] of ['attack','skill','weapon','supply'].entries())
                await png(version+'/'+name+'-template',{id:i,version:v,transparentArt:true,text:false});
        }
        await page.goto(pathToFileURL(studyPath).href);
        await page.waitForSelector('body[data-ready="1"]');
        const location=path.join(folder,'D4');
        fs.mkdirSync(location,{recursive:true});
        for(const key of ['A','B','C'])for(const ready of [false,true]) {
            const {icon,card}=await page.evaluate(async ({key,ready})=>{
                const example=DieSamples.b3[Number(ready)];
                const face=await HandHD.make({
                    id:'spade',version:2,scale:8,example,history:true,condition:example.condition,conditionMount:FourSuitDie.mount(key)
                });
                return {icon:FourSuitDie.stamp(key,ready).toDataURL(),card:face.toDataURL()};
            },{key,ready});
            const name=key+(ready?'-ready':'-unmet');
            for (const [suffix,value] of [['-icon',icon],['-card',card]]) {
                const raw=Buffer.from(value.split(',')[1],'base64');
                if(raw[25]!==6)throw Error('Expected RGBA');
                fs.writeFileSync(path.join(location,name+suffix+'.png'),raw);
            }
            console.log('D4',name);
        }
    } finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
