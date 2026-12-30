// A review entry mounted separately from the release. Only the copied HTML shell has review scripts.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const path = require('node:path'),
    fs = require('node:fs'),
    { once } = require('node:events');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const cfg = require('./study.json');
async function serve(port = 0, live = false) {
    const file = (n) => path.join(__dirname, n),
        directory = live
            ? path.resolve(process.env.HEAL_RELEASE_DIR || 'build/web-desktop')
            : path.resolve(
                  process.env.HEAL_WEB_DIR ||
                      (fs.existsSync(file('review-export/index.html'))
                          ? file('review-export')
                          : 'build/web-desktop')
              );
    const boot =
        '<script>window.healStudy=' +
        JSON.stringify(
            live ? { ...cfg, native: true, modes: { live: { name: '血色回流 · 轻脉动' } } } : cfg
        ) +
        ';(' +
        function () {
            const args = new URLSearchParams(location.search),
                c = window.healStudy,
                entry = new URLSearchParams({
                    seed: c.seed,
                    save: 'off',
                    mode: c.native
                        ? 'live'
                        : Object.hasOwn(c.modes, args.get('mode'))
                          ? args.get('mode')
                          : 'A',
                    scene: Object.hasOwn(c.scenes, args.get('scene')) ? args.get('scene') : 'pair',
                });
            for (const flag of ['capture', 'auto']) if (args.has(flag)) entry.set(flag, '1');
            history.replaceState(null, '', location.pathname + '?' + entry);
        }.toString() +
        ')();</script>';
    const html = fs
        .readFileSync(path.join(directory, 'index.html'), 'utf8')
        .replace('</head>', boot + '</head>')
        .replace(
            '</body>',
            (live ? '' : '<script src="/healing.js"></script>') +
                '<script src="/trial.js"></script></body>'
        );
    const trial = file(live ? 'native.html' : 'trial.html');
    fs.writeFileSync(trial, html);
    const files = new Map([
        ['/', live ? trial : file('index.html')],
        ['/play.html', trial],
    ]);
    for (const n of [
        'index.html',
        'study.json',
        'review.js',
        'review.css',
        'healing.js',
        'trial.js',
        'timing.json',
        'compare.mp4',
        'details.mp4',
        'moments.jpg',
        'preview.gif',
    ])
        files.set('/' + n, file(n));
    for (const k of ['grid', ...Object.keys(cfg.modes)])
        for (const ext of ['.mp4', '.jpg']) files.set('/' + k + ext, file(k + ext));
    const server = servePreview({ directory, port, files, label: 'The End · 生命回复试演' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module)
    serve(Number(process.argv[2] || 7493), process.argv.includes('--live')).then((s) =>
        console.log(s.url)
    );
