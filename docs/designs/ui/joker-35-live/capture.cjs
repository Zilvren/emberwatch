if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Use the built-in atlas for every frame. Only the preview hand is staged.
const {capture}=require('../card-pilot/capture.cjs');
const full=['B1','B2','56','B1','35','B2','B1','56','B2','B1'];
const preview={folder:'.',hover:{focus:4}};
async function run(){
    await capture(__dirname,['35'],()=>null,{...preview,hands:{
        sheet:['B1','35','56'],full,focus:full
    }});
    await capture(__dirname,['phone'],()=>null,{...preview,mobile:true,
        viewport:{width:844,height:390},hands:{full,focus:full}});
}
run().catch(e=>{console.error(e);process.exitCode=1});
