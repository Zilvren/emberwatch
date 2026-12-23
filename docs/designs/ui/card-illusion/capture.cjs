if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Run after build:web. No texture, hand or choice is written back to the game.
const {capture}=require('../card-pilot/capture.cjs');
const sets=require('./sets.js');
const versions=process.argv.length>2 ? process.argv.slice(2) : Object.keys(sets);
function illustration(code,version){
    const key=sets[version][code];
    return key ? code+'-'+key : null;
}
const nine=['B1','02','B4','B2','59','48','56','16','35'];
const full=[...nine,'02'];
const main={trio:['48','59','16'],base:['02','B4','35'],nine,full,
    wheel:full,bet:full,cut:full,repeat:['02','16','16','16','16','35']};
const mobile={full,wheel:full,bet:full,cut:full};
const options={mipmaps:true,desk:['trio','base'],hover:{wheel:5,bet:4,cut:7}};
async function run(){
    await capture(__dirname,versions,illustration,{...options,hands:main});
    await capture(__dirname,versions,illustration,{...options,hands:mobile,
        folder:'landscape',mobile:true,viewport:{width:844,height:390}});
}
run().catch(e=>{console.error(e);process.exitCode=1});
