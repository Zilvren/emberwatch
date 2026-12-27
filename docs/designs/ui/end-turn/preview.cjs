// Launch a disposable view over the existing Web Desktop build, never the player's save.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path = require('node:path'),
    fs = require('node:fs');
const { once } = require('node:events');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
async function preview(port = 0, native = false) {
    const directory = path.resolve('build/web-desktop');
    if (native) {
        const server = servePreview({ directory, port, label: '结束回合实机' });
        await once(server, 'listening');
        return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
    }
    const html = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
    const file = (name) => path.join(__dirname, name);
    const sheet = file('end-turn-surfaces.png');
    if (!fs.existsSync(sheet))
        throw Error('缺少结束回合评审图集。请先将归档图集放在 output/designs/ui/end-turn/。');
    const launch = `<script>
 const options=new URLSearchParams(location.search);
 const args=new URLSearchParams({seed:'17',save:'off',preview:'encounter',enemy:'s04',partner:'s05'});
 for (const key of ['variant','capture']) if (options.has(key)) args.set(key,options.get(key));
 history.replaceState(null,'',location.pathname+'?'+args);
 </script>`;
    fs.writeFileSync(
        file('play.html'),
        html
            .replace('</head>', launch + '</head>')
            .replace('</body>', '<script src="/review-turn.js"></script></body>')
    );
    const files = new Map([
        ['/', file('play.html')],
        ['/index.html', file('play.html')],
        ['/review-turn.js', file('turn.js')],
        ['/turn-sheet.png', sheet],
    ]);
    const hybrid = file('hybrid/double-edge.png');
    if (fs.existsSync(hybrid)) {
        files.set('/edge.html', file('play.html'));
        files.set('/edge-sheet.png', hybrid);
    }
    const server = servePreview({ directory, port, files, label: '结束回合试用' });
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    return { server, url };
}
module.exports = preview;
if (require.main === module)
    preview(Number(process.argv[2] || 7476)).then(({ url }) => console.log(url));
