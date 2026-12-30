// Isolated, save-off fixture. The exported game draws every effect itself.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const fs = require('node:fs'),
    path = require('node:path'),
    { once } = require('node:events'),
    cfg = require('./study.json');
async function serve(port = 0) {
    const file = (name) => path.join(__dirname, name),
        directory = path.resolve(process.env.SERIES_WEB_DIR || 'build/web-desktop');
    const boot =
        '<script>window.seriesStudy=' +
        JSON.stringify(cfg) +
        ';(' +
        function () {
            const cfg = window.seriesStudy,
                p = new URLSearchParams(location.search);
            const mode = Object.hasOwn(cfg.options, p.get('mode')) ? p.get('mode') : 'ramp';
            const args = new URLSearchParams({
                mode,
                x: String(Math.min(cfg.max, Math.max(1, Math.round(+p.get('x') || 8)))),
                seed: String(cfg.seed),
                save: 'off',
            });
            for (const flag of ['capture', 'auto']) if (p.has(flag)) args.set(flag, '1');
            history.replaceState(null, '', location.pathname + '?' + args);
        }.toString() +
        ')();</script>';
    const html = fs
        .readFileSync(path.join(directory, 'index.html'), 'utf8')
        .replace('</head>', boot + '</head>')
        .replace('</body>', '<script src="/trial.js"></script></body>');
    fs.writeFileSync(file('play.html'), html);
    const files = new Map([['/', file('index.html')]]);
    for (const n of [
        'index.html',
        'play.html',
        'review.js',
        'review.css',
        'trial.js',
        'timing.json',
        'study.json',
        'compare.mp4',
        'slow.mp4',
        'series.gif',
        'grid.mp4',
        'grid.jpg',
        'moments.jpg',
    ])
        files.set('/' + n, file(n));
    for (const k of [...cfg.samples.map((n) => 'x' + n), 'fist', 'all', 'dyed'])
        for (const ext of ['mp4', 'jpg']) files.set('/' + k + '.' + ext, file(k + '.' + ext));
    const server = servePreview({ directory, port, files, label: 'The End · 连斩试演' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module) serve(Number(process.argv[2] || 7497)).then((s) => console.log(s.url));
