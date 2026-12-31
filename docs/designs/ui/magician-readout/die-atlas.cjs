// The relic and hand share one render. Reviews default to the local study folder.
// A production authoring job passes the approved finish and its own destination.
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'../../../..');
const {divider}=require(path.join(root,'assets/config/catalogs/card-atlases.json'));
const {four_suit_die:relic}=require(path.join(root,'assets/config/presentation/starting-relic-art.json'));
const {dir,samples}=require('./die-study.cjs');

const file=(id,asset)=>path.join(dir,'sample-'+id,path.basename(asset.resource)+'.png');
function nativeName(asset){
    const meta=JSON.parse(fs.readFileSync(path.join(root,'assets/resources',asset.resource+'.png.meta'),'utf8'));
    return '/assets/resources/native/'+meta.uuid.slice(0,2)+'/'+meta.uuid+'.png';
}
function routes(id){
    return new Map([divider,relic].map(spec=>[nativeName(spec),file(id,spec)]));
}
async function bake(browser,finishes=samples,destination=file,{separateDie=false,finishScript}={}){
    for(const [id] of finishes){
        const p=await browser.newPage();
        try{
            for(const script of ['../hand-suit/suit-divider.js','../hand-hd/copper.js','../hand-hd/d4/solid/mesh.js','../hand-hd/d4/solid/studio.js','../hand-hd/d4/solid/divider.js','die-alloy.js'])
                await p.addScriptTag({path:path.resolve(__dirname,script)});
            if(finishScript)await p.addScriptTag({path:finishScript});
            const data=await p.evaluate(async({id,divider,relic,separateDie})=>{
                window.dividerLayout=divider;
                const {tileSize,inset,columns,faces}=relic;
                const icons=document.createElement('canvas');
                icons.width=tileSize*columns;
                icons.height=Math.ceil(faces.length/columns)*tileSize;
                const context=icons.getContext('2d');
                context.imageSmoothingQuality='high';
                const view={
                    surface:DieAlloy,
                    separateDie,
                    pose:(angles,on)=>({
                        matrix:BronzeStudio.rotate(angles),compact:true,material:id,
                        emissions:on?[1,0,0,0]:[0,0,0,0]
                    }),
                    relic(suit,canvas){
                        const i=faces.indexOf(suit),s=tileSize-2*inset;
                        context.drawImage(canvas,(i%columns)*tileSize+inset,Math.floor(i/columns)*tileSize+inset,s,s);
                    }
                };
                const hand=await d4Divider.sheet(2,undefined,undefined,undefined,undefined,undefined,undefined,undefined,view);
                return [hand,icons].map(c=>c.toDataURL().split(',')[1]);
            },{id,divider,relic,separateDie});
            for(const [i,spec] of [divider,relic].entries()){
                const dest=destination(id,spec);
                fs.mkdirSync(path.dirname(dest),{recursive:true});
                fs.writeFileSync(dest,Buffer.from(data[i],'base64'));
            }
        }finally{await p.close()}
    }
}
module.exports={bake,routes,divider,relic,file};
