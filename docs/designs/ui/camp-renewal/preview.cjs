// Use the current Web Desktop export verbatim. Only this isolated entry loads the study.
if(require.main===module)require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path=require('node:path'),fs=require('node:fs');
const {once}=require('node:events');
const {servePreview}=require('../../../../tools/serve-preview.cjs');
async function main(){
    const directory=path.resolve(__dirname,'../../../../build/web-desktop');
    const page=path.join(__dirname,'play.html');
    const files=new Map([['/',page],['/play.html',page]]);
    const template=fs.readFileSync(path.join(directory,'index.html'),'utf8');
    const scripts=['registration.js','live.js'];
    const hooks=scripts.map(file=>{
        files.set('/'+file,path.join(__dirname,file));
        return '<script src="/'+file+'"></script>';
    }).join('');
    const {variants}=require('./registration.js');
    const art=new Set(Object.values(variants).map(v=>v.plate).filter(Boolean));
    for(const id of art){
        const file=path.join(__dirname,'art',id+'.png');
        if(!fs.existsSync(file))throw Error('Missing review plate '+file);
        files.set('/art/'+id+'.png',file);
    }
    if(!template.includes('</canvas>'))throw Error('Pink game canvas missing');
    fs.writeFileSync(page,template.replace('</canvas>','</canvas>'+hooks));
    const capture=process.argv.includes('--capture');
    const server=servePreview({directory,files,port:capture?0:7468,label:'门外营地 · 改造试配'});
    await once(server,'listening');
    const url='http://127.0.0.1:'+server.address().port+'/play.html';
    console.log(url);
    if(capture){
        try{await require('./capture.cjs')(url)}
        finally{server.close()}
    }
}
main().catch(e=>{console.error(e);process.exitCode=1});
