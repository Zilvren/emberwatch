if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const { once } = require('node:events'),
    path = require('node:path'),
    fs = require('node:fs'),
    study = require('./study.json');
const file = (name) => path.join(__dirname, name);
async function serve(port = 0) {
    const directory = path.resolve('build/web-desktop');
    const { bannerFacets } = require('../../../../tools/load-ts.cjs').createLoader()(
        path.resolve(__dirname, '../../../../assets/game/presentation/effects/TurnBannerMotion.ts')
    );
    const boot = `<script>
    window.bannerStudy=${JSON.stringify({ ...study, strokes: bannerFacets(1) })};
    (()=>{
        const wanted=new URLSearchParams(location.search),cfg=window.bannerStudy;
        const mode=Object.hasOwn(cfg.options,wanted.get('mode'))?wanted.get('mode'):cfg.defaultMode;
        const args=new URLSearchParams({mode,save:'off',seed:cfg.seed,preview:'encounter',enemy:cfg.enemy,partner:cfg.partner});
        history.replaceState(null,'',location.pathname+'?'+args);
    })();
    </script>`;
    const html = fs
        .readFileSync(path.join(directory, 'index.html'), 'utf8')
        .replace('</head>', boot + '</head>')
        .replace('</body>', '<script src="/trial.js"></script></body>');
    fs.writeFileSync(file('play.html'), html);
    const view = fs
        .readFileSync(file('../enemy-turn-intent/index.html'), 'utf8')
        .replaceAll('敌方行动', '回合交替')
        .replace('偷灰鸦　／　埋砂蜥', '星辉高台　·　第 1 → 2 回合')
        .replace('查看双方行动', '查看回合交替')
        .replace(
            '</head>',
            '<style>@media(min-width:930px){.stage{height:min(calc(100dvh - 165px),39vw,765px)}header{margin-bottom:clamp(18px,4vh,52px)}}.controls{border-bottom:1px solid var(--line)} @media(max-height:820px){header{margin-bottom:12px}}</style></head>'
        );
    fs.writeFileSync(file('index.html'), view);
    const files = new Map([
        ['/', file('index.html')],
        ['/review.js', file('../enemy-turn-intent/review.js')],
        ['/review.css', file('../enemy-turn-intent/review.css')],
    ]);
    for (const n of [
        'index.html',
        'play.html',
        'trial.js',
        'study.json',
        'timing.json',
        'board.jpg',
        'comparison.mp4',
        ...Object.keys(study.options).map((k) => k + '.mp4'),
    ])
        files.set('/' + n, file(n));
    const server = servePreview({ port, directory, files, label: 'The End · 回合交替' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module) serve(Number(process.argv[2] || 7500)).then((s) => console.log(s.url));
