// Same native Web Desktop build path as the A01 review, different sandbox.
if(require.main===module)require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path=require('node:path'),fs=require('node:fs');
const {once}=require('node:events');
const {servePreview}=require('../../../../tools/serve-preview.cjs');
const {build}=require('../pine-wind/preview.cjs');
const project=path.join(__dirname,'project');
const directory=path.join(project,'build/web-desktop');
async function main(){
    if(process.argv.includes('--build'))build(project,path.join(__dirname,'terrace-breeze.effect'));
    if(process.argv.includes('--build-only'))return;
    const page=path.join(__dirname,'play.html');
    const files=new Map([['/',page],['/play.html',page]]);
    const template=fs.readFileSync(path.join(directory,'index.html'),'utf8');
    const scripts=['../pine-wind/presets.js','../pine-wind/canopy.js','../pine-wind/woodland.js','landscapes.js','live.js'];
    const hooks=scripts.map(file=>{
        const url='/'+path.basename(file);
        files.set(url,path.join(__dirname,file));
        return '<script src="'+url+'"></script>';
    }).join('');
    for(const art of Object.values(require('./landscapes.js'))){
        for(const file of art.files)files.set('/paint/'+file+'.png',path.join(__dirname,'paint',file+'.png'));
    }
    fs.writeFileSync(page,template.replace('</canvas>','</canvas>'+hooks));
    const capture=process.argv.includes('--capture');
    const server=servePreview({directory,files,port:capture?0:7466,label:'星辉高台 · 微风'});
    await once(server,'listening');
    const url='http://127.0.0.1:'+server.address().port+'/play.html';
    console.log(url);
    if(capture){
        try{await require('./capture.cjs')(url)}
        finally{server.close()}
    }
}
main().catch(e=>{console.error(e);process.exitCode=1});
