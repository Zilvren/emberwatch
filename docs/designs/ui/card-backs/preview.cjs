// Isolated review. Serve the actual Web Desktop build and inject only a texture selector.
if (require.main === module) require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const {study,media,gallery}=require('./review-set.cjs');
const urlBase = '/output/designs/ui/card-backs/' + media;
async function main() {
    const directory = path.resolve(__dirname, '../../../../build/web-desktop');
    const html = fs.readFileSync(path.join(directory,'index.html'),'utf8');
    if (!html.includes('</canvas>')) throw Error('Build the Web Desktop game first');
    const files = new Map();
    const expose = (url, file) => files.set(url,path.join(__dirname,file));
    fs.mkdirSync(path.join(__dirname,media),{recursive:true});
    fs.writeFileSync(path.join(__dirname,media,'study.js'),'window.cardBackStudy='+JSON.stringify(study)+';');
    fs.writeFileSync(path.join(__dirname,media,'play.html'),html.replace('</canvas>',
        '</canvas><script src="/study.js"></script><script src="/live.js"></script>'));
    for (const name of ['study.js','play.html']) expose('/'+name,media+name);
    expose('/live.js','live.js');
    expose('/',media+'play.html');
    expose('/compare',gallery);
    expose(urlBase+'study.js',media+'study.js');
    for (const key of Object.keys(study.choices)) {
        if (key !== 'original' && !study.choices[key].art){
            const name = key+'.png';
            if (!fs.existsSync(path.join(__dirname,media,name))) throw Error('Missing print '+name);
            expose('/'+name,media+name);
            expose(urlBase+name,media+name);
        }
        const views=['card','start','spent','next','phone','phoneSpent','stack'];
        if(study.wholeBack&&key!=='original')views.push('insetStack','insetnext','insetphoneSpent');
        for(const mode of views){
            const file=key+'-'+mode+'.png';
            expose(urlBase+file,media+file);
        }
    }
    const boards = study.boards || ['proof','piles','spacing','readability','simplified','sizes','paired'];
    for(const file of [...boards.map(k=>k+'.png'),'checks.json'])
        expose(urlBase+file,media+file);
    expose(urlBase+gallery,gallery);
    if (media==='curtains/') expose(urlBase+'fronts.png',media+'fronts.png');
    if (media==='imprints/') {
        for(const key of Object.keys(study.choices).slice(1)){
            for(const part of ['block','void']){
                const name=key+'-'+part+'.png';
                expose(urlBase+name,media+name);
            }
        }
        for(const name of ['paper.png','registration.json'])expose(urlBase+name,media+name);
    }
    const capture=process.argv.includes('--capture') || process.argv.includes('--boards');
    const server=servePreview({directory,files,port:capture?0:Number(process.env.PORT||study.port||7469),label:'卡背试配'});
    await once(server,'listening');
    const url='http://127.0.0.1:'+server.address().port+'/';
    console.log(url+'play.html',url+'compare');
    if(capture){
        try{await require('./capture.cjs')(url);}
        finally{server.close();}
    }
}
main().catch(e=>{console.error(e);process.exitCode=1});
