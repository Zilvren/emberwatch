if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// From the project root, after build:web. This fixture never modifies the deck or an atlas.
const fs=require('node:fs');
const path=require('node:path');
const {capture}=require('../card-pilot/capture.cjs');
const {reviewSets}=require('./sets.js');
const versions=process.argv.length>2?process.argv.slice(2):['00','A'];
function painting(id,version){
    const k=reviewSets[version]?.[id];
    if(!k || k==='00')return null;
    const key=id+'-'+k;
    return fs.existsSync(path.join(__dirname,'art',key+'.png'))?key:null;
}
const nine=['B2','19','20','21','59','37','38','40','41'];
const full=['B1','19','20','21','37','38','40','41','48','56'];
const defense=['B2','19','20','21','59','35'];
const repeat=['19','20','20','20','20','59'];
const lifted={keep:full,glaze:full,cloud:full,flick:full,dye:full,flow:full};
const hands={first:['20','21','37'],second:['38','40','41'],nine,full,defense,repeat,...lifted};
const common={mipmaps:true,desk:['first','second'],hover:{keep:2,glaze:3,cloud:4,flick:5,dye:6,flow:7}};
async function run(){
    await capture(__dirname,versions,painting,{...common,hands});
    await capture(__dirname,versions,painting,{...common,folder:'landscape',mobile:true,
        viewport:{width:844,height:390},hands:{full,keep:full}});
}
run().catch(e=>{console.error(e);process.exitCode=1});
