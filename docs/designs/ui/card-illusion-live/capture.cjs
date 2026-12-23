if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Fixed review hands. No per-card texture substitutions.
const {capture}=require('../card-pilot/capture.cjs');
const nine=['B1','02','B4','B2','59','48','56','16','35'];
const full=[...nine,'02'];
const hands={base:['02','B4','35'],trio:['48','59','16'],nine,full,
    wheel:full,bet:full,cut:full,repeat:['02','16','16','16','16','35']};
const options={folder:'.',desk:['base','trio'],hover:{wheel:5,bet:4,cut:7}};
async function run(){
    await capture(__dirname,['live'],()=>null,{...options,hands});
    await capture(__dirname,['phone'],()=>null,{...options,mobile:true,
        viewport:{width:844,height:390},hands:{full,wheel:full,bet:full,cut:full}});
}
run().catch(error=>{console.error(error);process.exitCode=1});
