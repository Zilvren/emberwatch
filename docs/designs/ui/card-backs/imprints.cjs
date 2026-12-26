// A two-ended printing plate. Every shape is drawn only once, then turned, never mirrored.
// The paper between the two silhouettes is reserved. No symbol is painted there.
require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const spec=require('./imprints.json');
const out=path.join(__dirname,'imprints');
const {render}=require('./plates.cjs');
async function print(){
    fs.mkdirSync(out,{recursive:true});
    const browser=await chromium.launch({channel:'chrome'});
    try{
        const page=await browser.newPage();
        const test=[];
        for(const key of Object.keys(spec.choices).slice(1)){
            const {files,stats}=await page.evaluate(render,{spec,key});
            for(const [name,data] of Object.entries(files)) fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data,'base64'));
            if(stats.asymmetry||stats.centerOverlap)throw Error(key+' registration '+JSON.stringify(stats));
            console.log(key,stats);test.push({key,...stats});
        }
        fs.writeFileSync(path.join(out,'registration.json'),JSON.stringify(test,null,2));
        // A compact preflight proof in the local workspace.
        const html=Object.keys(spec.choices).slice(1).map(key=>'<img width="360" height="540" src="'+key+'.png">').join('');
        fs.writeFileSync(path.join(out,'ink.html'),'<body style="display:flex;gap:14px;background:#13161e">'+html+'</body>');
        await page.setViewportSize({width:1124,height:556});
        await page.goto(require('node:url').pathToFileURL(path.join(out,'ink.html')).href);
        await page.screenshot({path:path.join(out,'ink.png')});
    }finally{await browser.close()}
}
print().catch(error=>{console.error(error);process.exitCode=1;});
