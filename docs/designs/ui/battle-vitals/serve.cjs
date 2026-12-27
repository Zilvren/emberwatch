// Launch the built Pink/Cocos game on loopback. The review cannot load or save a player's run.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path = require('node:path'),
    fs = require('node:fs');
const { once } = require('node:events');
const { servePreview } = require('../../../../tools/serve-preview.cjs');

async function serve(port = 0) {
    const directory = path.resolve(process.env.VITALS_WEB_DIR || 'build/web-desktop');
    const html = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
    const local = (name) => path.join(__dirname, name);
    const boot = `<script>
 (()=>{const p=new URLSearchParams(location.search);
 const test=p.get('case');
 const e=test==='opening'?['s02']:test==='boss'?['b07']:['s04','s05'];
 const q=new URLSearchParams({save:'off',seed:'17',preview:'encounter',enemy:e[0]});
 if(e[1])q.set('partner',e[1]);
 for(const key of ['v','case','capture']) if (p.has(key)) q.set(key,p.get(key));
 history.replaceState(null,'',location.pathname+'?'+q)})();
 </script>`;
    const scripts = ['settings.js', 'paint.js', 'display.js', 'review.js'];
    const imports = scripts.map((n) => '<script src="/vitals/' + n + '"></script>').join('\n');
    const file = local('game.html');
    fs.writeFileSync(
        file,
        html.replace('</head>', boot + '</head>').replace('</body>', imports + '</body>')
    );
    const files = new Map([
        ['/', file],
        ['/index.html', file],
        ...scripts.map((n) => ['/vitals/' + n, local(n)]),
    ]);
    const server = servePreview({ directory, port, files, label: '生命条与状态图标 · 实机试配' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module)
    serve(Number(process.argv[2] || 7483)).then(({ url }) => console.log(url));
