// Use the official renderer. The isolated page only sets up a no-save encounter.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs'),
    path = require('node:path'),
    { once } = require('node:events');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const study = require('./study.json');
const messages = require('../../../../assets/config/text/texts.json').groups.GameDirector;
async function serve(port = 0) {
    const directory = path.resolve('build/web-desktop');
    const game = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
    const file = (n) => path.join(__dirname, n);
    const files = new Map();
    const prefix = 'game-';
    const input = { study, words: messages };
    const boot =
        '<script>window.studyStart=' +
        JSON.stringify(input) +
        ';(' +
        function () {
            const q = new URLSearchParams(location.search);
            const { study } = window.studyStart;
            const scene = Object.hasOwn(study.scenes, q.get('scene')) ? q.get('scene') : 'split';
            const row = study.scenes[scene];
            const version = 'B';
            const a = new URLSearchParams({
                seed: '17',
                save: 'off',
                preview: 'encounter',
                enemy: row.enemy,
                scene,
                v: version,
            });
            if (row.other) a.set('partner', row.other);
            if (q.has('record')) a.set('record', '1');
            if (q.has('auto')) a.set('auto', '1');
            history.replaceState(null, '', location.pathname + '?' + a);
        }.toString() +
        ')();</script>';
    const html = game
        .replace('</head>', boot + '</head>')
        .replace('</body>', '<script src="/number/trial.js"></script></body>');
    fs.writeFileSync(file(prefix + 'study.html'), html);
    files.set('/play.html', file(prefix + 'study.html'));
    files.set('/number/trial.js', file('trial.js'));
    for (const front of ['/', '/index.html']) files.set(front, file('index.html'));
    for (const item of ['study.json', 'review.js', 'review.css']) {
        files.set('/' + item, file(item));
    }
    const media = (name) => files.set('/' + name, file('current/' + name));
    for (const item of ['compare.mp4', 'preview.gif', 'readings.json', 'split.png', 'fast.png'])
        media(item);
    for (const id of Object.keys(study.scenes)) {
        for (const k of ['strip', 'official', ...Object.keys(study.variants)]) {
            for (const ext of ['mp4', 'jpg']) media(id + '-' + k + '.' + ext);
        }
    }
    const server = servePreview({ directory, port, files, label: '战斗反馈 · 伤害数字' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module)
    serve(Number(process.argv[2] || 7487)).then(({ url }) => console.log(url));
