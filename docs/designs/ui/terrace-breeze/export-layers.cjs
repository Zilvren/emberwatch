if(require.main===module)require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const pack=require('../pine-wind/export-layers.cjs');
async function main(){
    for(const spec of Object.values(require('./landscapes.js')))await pack(spec,__dirname);
}
main().catch(e=>{console.error(e);process.exitCode=1});
