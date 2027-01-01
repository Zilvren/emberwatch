'use strict';
// Local-only design review. No files in the Web Desktop export are replaced.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const { servePreview } = require(path.join(root, 'tools/serve-preview.cjs'));
const dir = process.env.THE_END_QA_WEB_DIR || path.join(root, 'build/web-desktop');
const file = name => path.join(__dirname, name);
// Only archived, pre-A exports need the experimental overlay. Never draw it
// on top of the integrated M3 scene, including a restored narrow window.
const historical = !fs.readFileSync(path.join(dir,'assets/main/index.js'),'utf8').includes('TerraceStoneRail');
const scripts = historical ? ['surfaces.js','preview.js'] : [];
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const isolated = `<script>
const store = new Map();
Object.defineProperty(window,'localStorage',{ value: {
 get length(){return store.size},getItem(k){return store.get(String(k))??null},
 setItem(k,v){store.set(String(k),String(v))},removeItem(k){store.delete(String(k))},
 clear(){store.clear()},key(i){return [...store.keys()][i]??null}
}});
</script>`;
fs.writeFileSync(file('play.html'), html.replace('<head>', '<head>'+isolated)
    .replace('</body>', (historical?['masters.js',...scripts]:[]).map(s=>'<script src="/study/'+s+'"></script>').join('')+'</body>'));
if(process.argv.includes('--refresh'))process.exit(0);
const files = new Map(scripts.map(s=>['/study/'+s,file(s)]));
files.set('/study/masters.js',path.join(root,'art-source/ashen-labyrinth/route-map/terrace-interface.js'));
files.set('/play.html',file('play.html'));
files.set('/review.html',file('index.html'));
files.set('/stone.png',path.join(root,'assets/resources/art/battle-stone-rail.png'));
files.set('/study/design.json',file('design.json'));
files.set('/study/terrace.json',path.join(root,'assets/config/presentation/terrace.json'));
for(const id of ['original','A','B','C'])for(const view of ['field','overview','close','phone','legend'])
    files.set('/still/'+id+'-'+view+'.png',file(id+'-'+view+'.png'));
const server=servePreview({directory:dir,files,label:'星辉高台 · 界面试配',port:0});
server.once('listening',()=>fs.writeFileSync(file('origin.txt'),'http://127.0.0.1:'+server.address().port));
