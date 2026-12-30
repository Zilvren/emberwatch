// The review entry point only serves a no-save copy of the original game shell.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path = require('node:path'),
    fs = require('node:fs'),
    { once } = require('node:events');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const config = require('./study.json');
async function serve(port = 0, native = process.env.GUARD_OFFICIAL === '1') {
    const directory = path.resolve(process.env.GUARD_WEB_DIR || 'build/web-desktop'),
        file = (name) => path.join(__dirname, name);
    const init =
        '<script>window.guardStudy=' +
        JSON.stringify(
            native ? { ...config, native: true, modes: { B: config.modes.B } } : config
        ) +
        ';(' +
        function () {
            const opts = new URLSearchParams(location.search),
                cfg = window.guardStudy;
            const mode = Object.hasOwn(cfg.modes, opts.get('mode')) ? opts.get('mode') : 'B';
            const q = new URLSearchParams({
                seed: cfg.seed,
                preview: 'encounter',
                enemy: cfg.enemy,
                save: 'off',
                mode,
            });
            for (const key of ['capture', 'auto']) if (opts.has(key)) q.set(key, '1');
            history.replaceState(null, '', location.pathname + '?' + q);
        }.toString() +
        ')();</script>';
    const html = fs
        .readFileSync(path.join(directory, 'index.html'), 'utf8')
        .replace('</head>', init + '</head>')
        .replace(
            '</body>',
            (native ? '' : '<script src="/guard.js"></script>') +
                '<script src="/trial.js"></script></body>'
        );
    const target = file(native ? 'native.html' : 'trial.html');
    fs.writeFileSync(target, html);
    const files = new Map([
        ['/', native ? target : file('index.html')],
        ['/play.html', target],
    ]);
    for (const n of [
        'index.html',
        'review.js',
        'review.css',
        'study.json',
        'guard.js',
        'trial.js',
        'timing.json',
        'compare.mp4',
        'details.mp4',
        'moments.jpg',
        'preview.gif',
    ])
        files.set('/' + n, file(n));
    for (const id of ['grid', ...Object.keys(config.modes)])
        for (const ext of ['.mp4', '.jpg']) files.set('/' + id + ext, file(id + ext));
    const server = servePreview({ directory, port, label: 'The End · 防御试演', files });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module)
    serve(Number(process.argv[2] || 7490)).then(({ url }) => console.log(url));
