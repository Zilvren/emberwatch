if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Reference shots use the shipped atlas. Only the six candidates override their own sprite frames.
const {capture}=require('../card-pilot/capture.cjs');
const first=['02','16','59'], second=['B4','48','35'];
const six=[...first,...second];
const nine=['B1','02','B4','B2','59','48','56','16','35'];
const full=[...nine,'02'];
const variants=process.argv.length>2?process.argv.slice(2):['00','A','B','mix'];
const mix={'02':'B','16':'B','59':'B',B4:'A','48':'B','35':'A'};
const art=(code,v)=>v==='00'||!six.includes(code)?null:code+'-'+(v==='mix'?mix[code]:v);
const shared={mipmaps:true,hover:{focus:5}};
async function run(){
    await capture(__dirname,variants,art,{...shared,desk:['first','second'],
        hands:{first,second,six,nine,full,focus:full,repeat:['02','16','16','16','16','35']}});
    await capture(__dirname,variants,art,{...shared,mobile:true,viewport:{width:844,height:390},
        folder:'landscape',hands:{full,focus:full}});
}
run().catch(e=>{console.error(e);process.exitCode=1});
