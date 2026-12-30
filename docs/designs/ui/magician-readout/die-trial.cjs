// Isolate the live game in a same-origin frame. The native build on disk is never patched.
const {runReview}=require('../../../../tools/stage-art-review.cjs');
runReview(__filename);
const {servePreview}=require('../../../../tools/serve-preview.cjs');
const path=require('node:path'),fs=require('node:fs');
const {matched,initial,dir,alloys}=require('./die-study.cjs');
const id=alloys&&process.argv.includes('--bronze')?21:initial;
const review=matched?dir:path.join(__dirname,'die-metal');
const html=path.join(review,alloys?'live-'+id+'.html':'index.html');
if(!fs.existsSync(html))throw Error('Generate the trial page with die-table.cjs first.');
const files=matched?require('./die-atlas.cjs').routes(id):new Map();
files.set('/trial.html',html);
const server=servePreview({directory:'build/web-desktop',port:0,label:'Battle die',
    files});
server.on('listening',()=>{
    const address='http://127.0.0.1:'+server.address().port+'/trial.html?live=1';
    fs.writeFileSync(path.join(review,alloys?'address-'+id+'.txt':'address.txt'),address);
    console.log(address);
});
