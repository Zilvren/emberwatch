// An independent Pink build keeps candidate shaders out of the shipped resource collection.
if (require.main===module) require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path=require('node:path');
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const {once}=require('node:events');
const {servePreview}=require('../../../../tools/serve-preview.cjs');
const root=path.resolve(__dirname,'../../../..'), project=path.join(__dirname,'project');
const directory=path.join(project,'build/web-desktop');
function build(project,source){
    for(const dir of ['.pink','assets','build-templates','tsconfig.json','package.json','build-config.json'])
        fs.cpSync(path.join(root,dir),path.join(project,dir),{recursive:true});
    const shader=path.join(project,'assets/resources/art/shoulder',path.basename(source));
    fs.copyFileSync(source,shader);
    const result=spawnSync(process.execPath,['tools/pink.cjs','build','--project',project,
        '--platform','web-desktop','--build-config',path.join(project,'build-config.json')],{cwd:root,stdio:'inherit'});
    if (result.error) throw result.error;
    if(result.status)throw Error('Pink failed: '+result.status);
    const settings=path.join(project,'build/web-desktop/src/settings.json');
    const config=JSON.parse(fs.readFileSync(settings,'utf8'));
    config.screen.exactFitScreen=true;
    fs.writeFileSync(settings,JSON.stringify(config));
}
async function main(){
    if(process.argv.includes('--build'))build(project,path.join(__dirname,'pine-wind.effect'));
    if(process.argv.includes('--build-only'))return;
    const page=path.join(__dirname,'play.html');
    const template=fs.readFileSync(path.join(directory,'index.html'),'utf8');
    if(!template.includes('</canvas>'))throw Error('No game canvas');
    const files=new Map([['/',page],['/play.html',page]]);
    for (const id of require('./paint.js').files){
        const file=path.join(__dirname,'../pine-layers/paint',id+'.png');
        if(!fs.existsSync(file))throw Error('Missing A01 layer '+file);
        files.set('/paint/'+id+'.png',file);
    }
    const hooks=['paint.js','presets.js','canopy.js','woodland.js','live.js'].map(name=>{
        files.set('/'+name,path.join(__dirname,name));
        return '<script src="/'+name+'"></script>';
    }).join('');
    fs.writeFileSync(page,template.replace('</canvas>','</canvas>'+hooks));
    const capture=process.argv.includes('--capture');
    const server=servePreview({directory,files,port:capture?0:7465,label:'A01'});
    await once(server,'listening');
    const url='http://127.0.0.1:'+server.address().port+'/play.html';
    console.log(url);
    if(capture){
        try{await require('./capture.cjs')(url)}
        finally{server.close()}
    }
}
module.exports={build};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
