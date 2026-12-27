// This wrapper only selects no-save encounters in the exported game.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path = require('node:path'),
    fs = require('node:fs');
const { once } = require('node:events');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
async function serve(port = 0) {
    const gameRoot = path.resolve('build/web-desktop');
    const html = fs.readFileSync(path.join(gameRoot, 'index.html'), 'utf8');
    const file = (name) => path.join(__dirname, name);
    const launch = `<script>
   (function(){
    const query=new URLSearchParams(location.search);
    const params=new URLSearchParams({seed:'17',save:'off',preview:'encounter'});
    if(query.get('case')==='repeat'){
       params.set('enemy','s07');
       params.set('case','repeat');
    } else if(query.get('case')==='boss') {
       params.set('enemy','b07');params.set('case','boss');
    } else if(query.get('case')==='pair') {
       params.set('enemy','s04');params.set('partner','s05');params.set('case','pair');
    } else {
       params.set('enemy','s02');
    }
    if(query.has('capture')) params.set('capture','1');
    history.replaceState(null,'',location.pathname+'?'+params);
   })();
 </script>`;
    const dest = file('encounter.html');
    fs.writeFileSync(
        dest,
        html
            .replace('</head>', launch + '</head>')
            .replace('</body>', '<script src="/review/intent.js"></script></body>')
    );
    const files = new Map([
        ['/', dest],
        ['/index.html', dest],
        ['/review/intent.js', file('intent.js')],
    ]);
    const server = servePreview({ directory: gameRoot, port, files, label: '怪物意图试配' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module)
    serve(Number(process.argv[2] || 7481)).then(({ url }) => console.log(url));
