// Read the exported project. Every extra entry served here is scoped to the loopback study.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { servePreview } = require('../../../../tools/serve-preview.cjs');

async function serve(port = 0, historical = false) {
    const directory = path.resolve(
        historical
            ? process.env.MOTION_WEB_DIR || path.join(__dirname, 'native')
            : 'build/web-desktop'
    );
    const local = (name) => path.join(__dirname, name);
    const html = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
    const bootstrap = `<script>
 (()=>{const p=new URLSearchParams(location.search),args=new URLSearchParams({seed:'17',save:'off',preview:'encounter',enemy:'s04',partner:'s05'});
 for(const k of ['v','capture','auto']) if(p.has(k))args.set(k,p.get(k));
 history.replaceState(null,'',location.pathname+'?'+args);
 })();
 </script>`;
    fs.writeFileSync(
        local('encounter.html'),
        html
            .replace('</head>', bootstrap + '</head>')
            .replace(
                '</body>',
                '<script src="/trial/motion.js"></script><script src="/trial/play.js"></script></body>'
            )
    );
    const files = new Map([['/trial/scene.js', local('scene.js')]]);
    if (historical) {
        files.set('/play.html', local('encounter.html'));
        for (const script of ['motion.js', 'play.js']) files.set('/trial/' + script, local(script));
    }
    for (const sample of ['aim', 'strike']) {
        const scene = local(sample + '.html');
        const boot =
            '<script>history.replaceState(null,"",location.pathname+"?seed=17&save=off&preview=encounter&enemy=s04&partner=s05&sample=' +
            sample +
            '");</script>';
        fs.writeFileSync(
            scene,
            html
                .replace('</head>', boot + '</head>')
                .replace('</body>', '<script src="/trial/scene.js"></script></body>')
        );
        files.set('/' + sample + '.html', scene);
    }
    for (const route of ['/', '/index.html']) files.set(route, local('index.html'));
    for (const name of [
        'compare.mp4',
        'detail.gif',
        'overview.png',
        '00.mp4',
        'A.mp4',
        'B.mp4',
        'C.mp4',
        'detail.mp4',
        'official.mp4',
        'poster.png',
    ])
        files.set('/' + name, local(name));
    const server = servePreview({ directory, port, files, label: 'C2 · 受击反馈对照' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module)
    serve(Number(process.argv[2] || 7486)).then(({ url }) => console.log(url));
