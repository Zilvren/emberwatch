if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Run from the repository root after npm run build:web.
const {capture} = require('../card-pilot/capture.cjs');
const full = ['B1','B3','01','03','04','05','19','59','16','35'];
async function run() {
    for (const mobile of [false, true]) {
        const viewport = mobile ? {width:844, height:390} : {width:1440, height:900};
        await capture(__dirname, [mobile ? 'phone' : 'desktop'], () => null, {
            folder:'.', hands:{full}, desk:[], hover:{}, mobile, viewport
        });
    }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
