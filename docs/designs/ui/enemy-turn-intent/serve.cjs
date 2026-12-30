// Expose only the game export and this review's public files, with a separate, save-off origin.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const path = require('node:path'),
    fs = require('node:fs'),
    { once } = require('node:events');
const { file, study } = require('./edition.cjs');
async function serve(port = 0) {
    const directory = path.resolve('build/web-desktop');
    const boot = `<script>
    window.intentStudy = ${JSON.stringify(study)};
    const requested = new URLSearchParams(location.search);
    const current = Object.hasOwn(intentStudy.options, requested.get('mode')) ? requested.get('mode') : 'base';
    const query = new URLSearchParams({seed:intentStudy.seed, preview:'encounter',
        enemy:intentStudy.enemy, partner:intentStudy.partner, save:'off', mode:current});
    if (requested.has('capture')) query.set('capture','1');
    history.replaceState(null,'',location.pathname+'?'+query);
    </script>`;
    const html = fs
        .readFileSync(path.join(directory, 'index.html'), 'utf8')
        .replace('</head>', boot + '</head>')
        .replace(
            '</body>',
            (study.clash
                ? '<script src="/metal.js"></script><script src="/swords.js"></script>'
                : '') + '<script src="/trial.js"></script></body>'
        );
    fs.writeFileSync(file('play.html'), html);
    const files = new Map([['/', path.join(__dirname, 'index.html')]]);
    for (const name of ['index.html', 'trial.js', 'review.js', 'review.css'])
        files.set('/' + name, path.join(__dirname, name));
    if (study.clash) {
        files.set('/metal.js', path.resolve(__dirname, '../battle-hud/metal.js'));
        files.set('/swords.js', file('swords.js'));
    }
    for (const name of [
        'play.html',
        'study.json',
        'timing.json',
        'slow.mp4',
        'comparison.mp4',
        'board.jpg',
        ...Object.keys(study.options).map((k) => k + '.mp4'),
    ])
        files.set('/' + name, file(name));
    const server = servePreview({ directory, port, files, label: 'The End · 敌方行动试演' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module)
    serve(Number(process.argv[2] || (study.clash ? 7499 : 7498))).then((s) => console.log(s.url));
