// Local no-save study. Reuse the project's actual strike geometry, colors and size limits.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const { ts } = require('../../../../tools/load-ts.cjs');
const fs = require('node:fs'),
    path = require('node:path'),
    { once } = require('node:events'),
    study = require('./study.json');
const motion = require('../../../../assets/config/presentation/motion.json');
const theme = require('../../../../assets/config/presentation/theme.json');
async function serve(port = 0, live = false) {
    const file = (n) => path.join(__dirname, n),
        root = path.resolve(__dirname, '../../../..');
    const here = file('review-export'),
        directory = live
            ? path.resolve(process.env.BREAKTHROUGH_RELEASE_DIR || 'build/web-desktop')
            : path.resolve(
                  process.env.BREAKTHROUGH_WEB_DIR ||
                      (fs.existsSync(path.join(here, 'index.html')) ? here : 'build/web-desktop')
              );
    if (!live) {
        const strike = fs.readFileSync(
            path.resolve(root, 'assets/game/presentation/effects/StrikeMotion.ts'),
            'utf8'
        );
        const compiled = ts.transpileModule(strike, {
            compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
        }).outputText;
        fs.writeFileSync(
            file('shared.js'),
            '(()=>{const exports={};\n' + compiled + '\nwindow.cutGeometry=exports;})();'
        );
    }
    const ink = Object.fromEntries(
        Object.entries(theme.layers.BattleControls).filter(([name]) => name.startsWith('strike'))
    );
    const config = live
        ? { ...study, native: true, modes: { live: { title: 'B＋C · 轻重交叉' } } }
        : { ...study, ink, blade: motion.strike, normalGap: motion.vitals.hitGap };
    const boot =
        '<script>window.breakthrough=' +
        JSON.stringify(config) +
        ';(' +
        function () {
            const cfg = window.breakthrough,
                q = new URLSearchParams(location.search);
            const scene = Object.hasOwn(cfg.scenes, q.get('scene')) ? q.get('scene') : 'forge';
            const mode = cfg.native
                ? 'live'
                : Object.hasOwn(cfg.modes, q.get('mode'))
                  ? q.get('mode')
                  : 'A';
            const plan = cfg.scenes[scene];
            const args = new URLSearchParams({
                mode,
                scene,
                enemy: plan.enemy,
                seed: cfg.seed,
                preview: 'encounter',
                save: 'off',
            });
            if (plan.partner) args.set('partner', plan.partner);
            for (const key of ['auto', 'capture']) if (q.has(key)) args.set(key, '1');
            history.replaceState(null, '', location.pathname + '?' + args);
        }.toString() +
        ')();</script>';
    const html = fs
        .readFileSync(path.join(directory, 'index.html'), 'utf8')
        .replace('</head>', boot + '</head>')
        .replace(
            '</body>',
            (live ? '' : '<script src="/shared.js"></script><script src="/slashes.js"></script>') +
                '<script src="/trial.js"></script></body>'
        );
    const entry = file(live ? 'native.html' : 'trial.html');
    fs.writeFileSync(entry, html);
    const files = new Map([
        ['/', live ? entry : file('index.html')],
        ['/play.html', entry],
    ]);
    for (const n of [
        'index.html',
        'review.js',
        'review.css',
        'study.json',
        'shared.js',
        'trial.js',
        'slashes.js',
        'timing.json',
        'compare.mp4',
        'slow.mp4',
        'preview.gif',
        'beats.jpg',
    ])
        files.set('/' + n, file(n));
    for (const scene of Object.keys(study.scenes))
        for (const k of ['grid', ...Object.keys(study.modes)])
            for (const ext of ['mp4', 'jpg']) {
                const n = scene + '-' + k + '.' + ext;
                files.set('/' + n, file(n));
            }
    const server = servePreview({ directory, port, files, label: 'The End · 破局双斩' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module)
    serve(Number(process.argv[2] || 7495), process.argv.includes('--live')).then(({ url }) =>
        console.log(url)
    );
