if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// 00 reproduces the approved first-round trio, not the production atlas.
const {capture}=require('../card-pilot/capture.cjs');
const versions=process.argv.length>2?process.argv.slice(2):['00','01','02','03','mix'];
const mix={B1:'02',B2:'02','56':'03'};
capture(__dirname,versions,(card,version)=>card+'-'+(version==='mix'?mix[card]:version),
    {mipmaps:true,folder:'filtered'})
    .catch(e=>{console.error(e);process.exitCode=1});
