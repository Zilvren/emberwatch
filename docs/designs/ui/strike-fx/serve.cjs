// Only the no-save fixture is injected. The Web Desktop game renders its own impact effect.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    { once } = require('node:events'),
    config = require('./study.json');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
async function serve(port = 0) {
    const directory = path.resolve(process.env.STRIKE_WEB_DIR || 'build/web-desktop'),
        file = (n) => path.join(__dirname, n),
        files = new Map();
    const boot =
        '<script>window.strikeConfig=' +
        JSON.stringify(config) +
        ';(' +
        function () {
            const q = new URLSearchParams(location.search),
                c = window.strikeConfig;
            const scene = Object.hasOwn(c.scenes, q.get('scene')) ? q.get('scene') : 'strike';
            const v = 'live';
            const args = new URLSearchParams({
                seed: String(c.seed),
                save: 'off',
                preview: 'encounter',
                enemy: c.scenes[scene].enemy || 's04',
                ...(c.scenes[scene].series ? {} : { partner: 's05' }),
                scene,
                v,
            });
            for (const k of ['capture', 'auto']) if (q.has(k)) args.set(k, '1');
            history.replaceState(null, '', location.pathname + '?' + args);
        }.toString() +
        ')();</script>';
    const native = fs
        .readFileSync(path.join(directory, 'index.html'), 'utf8')
        .replace('</head>', boot + '</head>')
        .replace('</body>', '<script src="/trial.js"></script></body>');
    fs.writeFileSync(file('battle.html'), native);
    files.set('/play.html', file('battle.html'));
    for (const n of ['/', '/index.html']) files.set(n, file('index.html'));
    for (const n of [
        'approved.mp4',
        'details.mp4',
        'summary.gif',
        'series.jpg',
        'release.json',
        'trial.js',
        'review.js',
        'review.css',
        'study.json',
        'compare.mp4',
        'preview.gif',
        'slow.mp4',
        'timing.json',
        'ivory.mp4',
    ])
        files.set('/' + n, file(n));
    for (const id of Object.keys(config.scenes))
        for (const k of ['grid', 'live', ...Object.keys(config.modes)])
            for (const ext of ['jpg', 'mp4']) {
                const name = id + '-' + k + '.' + ext;
                files.set('/' + name, file(name));
            }
    const server = servePreview({ directory, port, files, label: '打击 · 特效试演' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module)
    serve(Number(process.argv[2] || 7489)).then(({ url }) => console.log(url));
