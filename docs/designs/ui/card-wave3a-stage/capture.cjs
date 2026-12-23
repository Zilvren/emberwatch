if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// From the project root, after build:web. This fixture never modifies the deck or an atlas.
const {capture}=require('../card-pilot/capture.cjs');
const sets=require('./sets.js');
const versions=process.argv.length>2?process.argv.slice(2):Object.keys(sets);
function painting(id,version){
    const k=sets[version][id];
    return k && k!=='00'?id+'-'+k:null;
}
const nine=['B1','B3','01','59','03','04','05','19','B2'];
const full=['B1','B3','01','03','04','05','19','59','16','35'];
const lifted={wind:full,ambush:full,flick:full,echo:full,strike:full,guard:full};
const hands={first:['B3','01','03'],second:['04','05','19'],nine,full,
    repeat:['59','03','03','03','03','01'],
    contrast:['B1','B3','04','05','B4','16'],
    ...lifted};
const common={mipmaps:true,desk:['first','second'],hover:{wind:1,ambush:2,flick:3,echo:4,strike:5,guard:6}};
async function run(){
    await capture(__dirname,versions,painting,{...common,hands});
    await capture(__dirname,versions,painting,{...common,folder:'landscape',mobile:true,
        viewport:{width:844,height:390},hands:{full,...lifted}});
}
run().catch(e=>{console.error(e);process.exitCode=1});
