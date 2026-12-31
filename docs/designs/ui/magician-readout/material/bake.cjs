// The game authoring pipeline renders into a separate directory for each finish.
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'../../../../..');
require(path.join(root,'tools/stage-art-review.cjs')).runReview(__filename);
const {bake}=require(path.join(root,'tools/author-magician-readout.cjs'));
const {indices}=require('./finishes.json');
const finishes={0:20,...indices};

async function render(code){
    const target=path.join(__dirname,code);
    fs.mkdirSync(target,{recursive:true});
    const destination=(_,asset)=>path.join(target,path.basename(asset.resource)+'.png');
    const finishScript=code==='0'?null:path.join(__dirname,'finish.js');
    await bake({material:finishes[code],destination,finishScript,dieOnly:true});
}
(async()=>{for(const code of Object.keys(finishes))if(process.argv.length===2||process.argv.includes(code))await render(code)})()
.catch(e=>{console.error(e.stack);process.exitCode=1});
