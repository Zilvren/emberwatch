// Launch the isolated action bar study against the last native Web Desktop build.
if (require.main === module) require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { servePreview } = require('../../../../tools/serve-preview.cjs');

async function main() {
    const directory = path.resolve(__dirname, '../../../../build/web-desktop');
    const html = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
    if (!html.includes('</canvas>')) throw Error('Missing Pink game canvas');
    const page = path.join(__dirname,'play.html');
    const hook = '<script src="/art.js"></script><script src="/live.js"></script>';
    fs.writeFileSync(page,html.replace('</canvas>','</canvas>'+hook));
    const files = new Map([['/',page], ['/play.html',page]]);
    for (const script of ['art.js','live.js']) files.set('/'+script,path.join(__dirname,script));
    for (const key of Object.keys(require('./art.js'))) {
        const file = path.join(__dirname, key+'.png');
        if (!fs.existsSync(file)) throw Error('Missing review sheet: '+file);
        files.set('/'+key+'.png',file);
    }
    files.set('/compare',path.join(__dirname,'index.html'));
    for(const key of ['original', ...Object.keys(require('./art.js'))]){
        for(const view of ['detail','full','spent','empty','next','phone']){
            const image = key+'-'+view+'.png';
            files.set('/output/designs/ui/battle-actions/'+image,path.join(__dirname,image));
        }
    }
    const capture = process.argv.includes('--capture');
    const server=servePreview({directory,files,port:capture?0:7464,label:'战斗操作区'});
    await once(server,'listening');
    const url='http://127.0.0.1:'+server.address().port+'/play.html';
    console.log(url);
    if (capture) {
        try { await require('./capture.cjs')(url); }
        finally { server.close(); }
    }
}
main().catch(e=>{console.error(e);process.exitCode=1});
