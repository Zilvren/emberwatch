// Run only from the local project. The probe consumes the official Cocos export; no other game is bundled.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    { once } = require('node:events');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const study = require('./study.json');
async function serve(port = 0) {
    const directory = path.resolve('build/web-desktop');
    const file = (n) => path.join(__dirname, n);
    const files = new Map();
    const boot =
        '<script>window.statusConfig=' +
        JSON.stringify(study) +
        ';(' +
        function () {
            const p = new URLSearchParams(location.search),
                cfg = window.statusConfig;
            const scene = Object.hasOwn(cfg.scenes, p.get('scene')) ? p.get('scene') : 'enemy';
            const v = 'live';
            const args = new URLSearchParams({ seed: cfg.seed, save: 'off', v, scene });
            if (p.has('capture')) args.set('capture', '1');
            if (p.has('auto')) args.set('auto', '1');
            history.replaceState(null, '', location.pathname + '?' + args);
        }.toString() +
        ')();</script>';
    const html = fs
        .readFileSync(path.join(directory, 'index.html'), 'utf8')
        .replace('</head>', boot + '</head>')
        .replace(
            '</body>',
            '<script src="/study/motion.js"></script><script src="/study/trial.js"></script></body>'
        );
    fs.writeFileSync(file('encounter.html'), html);
    files.set('/play.html', file('encounter.html'));
    for (const name of ['motion.js', 'trial.js']) files.set('/study/' + name, file(name));
    for (const n of ['/', '/index.html']) files.set(n, file('index.html'));
    for (const n of [
        'study.json',
        'review.css',
        'review.js',
        'timing.json',
        'compare.mp4',
        'preview.gif',
        'moments.mp4',
        'focus.jpg',
        'side.mp4',
        'approved.mp4',
        'approved.gif',
        'close.mp4',
    ])
        files.set('/' + n, file(n));
    for (const scene of Object.keys(study.scenes))
        for (const k of ['grid', 'live', 'focus', ...Object.keys(study.variants)])
            for (const ext of ['mp4', 'jpg']) {
                const n = scene + '-' + k + '.' + ext;
                files.set('/' + n, file(n));
            }
    const server = servePreview({ directory, files, port, label: '战斗状态 · 同步试演' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module)
    serve(Number(process.argv[2] || 7488)).then(({ url }) => console.log(url));
