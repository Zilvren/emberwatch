// The preview uses the same game export, choice ids and game save as the production checks.
const fs = require('node:fs'), path=require('node:path');
const base=path.resolve(__dirname,'../../../..');
require(path.join(base,'tools/stage-art-review.cjs')).runReview(__filename);
const {serve}=require(path.join(base,'tools/qa/magician-choices-fixture.cjs'));
const file=n=>path.join(__dirname,n);
const files=new Map(['review.html','motion.js','trial.js','compare.mp4','compare.png','A.mp4','B.mp4','C.mp4'].map(n=>['/'+n,file(n)]));
const data=JSON.stringify(require('./study.json')).replace(/</g,'\\u003c');
const extra='<script>window.dyeReview={config:'+data+'}</script><script src="/motion.js"></script><script src="/trial.js"></script>';
const server=serve({files,out:__dirname,extra});
server.on('listening',()=>console.log('http://127.0.0.1:'+server.address().port+'/review.html'));
