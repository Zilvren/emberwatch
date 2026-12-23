if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Review only. Keep the player's existing hand and all rules out of the fixture.
const {capture}=require('../card-pilot/capture.cjs');
const versions=process.argv.length>2?process.argv.slice(2):['00','01','02','03'];
// 03 is installed. Use the archived violet painting for the historical 00 comparison.
const cardKey=(code,v)=>code==='35'&&v!=='03'?'35-'+v:null;
const trio=['B1','35','56'];
const full=['B1','B2','56','B1','35','B2','B1','56','B2','B1'];
const common={mipmaps:true,hover:{focus:4}};
async function run(){
    await capture(__dirname,versions,cardKey,{...common,hands:{sheet:trio,locked:trio,full,focus:full}});
    await capture(__dirname,versions,cardKey,{...common,folder:'landscape',mobile:true,viewport:{width:844,height:390},hands:{full,focus:full}});
}
run().catch(e=>{console.error(e);process.exitCode=1});
