if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const path = require('node:path'),
    fs = require('node:fs'),
    { once } = require('node:events');
const { study, file } = require('./edition.cjs'),
    fixture = require('./fixture.cjs');
const source = (n) => path.join(__dirname, n);
async function serve(port = 0) {
    const directory = path.resolve(process.env.THE_END_QA_WEB_DIR || 'build/web-desktop');
    const sample = fixture(study.seed, study.node);
    if (study.focus) fs.writeFileSync(file('settings.json'), JSON.stringify(study));
    const boot = `<script>
 window.victoryReview=${JSON.stringify({ study, sample })};
 (()=>{
 const q=new URLSearchParams(location.search);
 const mode=Object.hasOwn(victoryReview.study.options,q.get('mode'))?q.get('mode'):victoryReview.study.defaultMode;
 const args=new URLSearchParams({seed:victoryReview.study.seed,preview:'map',save:'off',mode});
 for (const n of ['capture','manual','auto'])if(q.has(n))args.set(n,'1');
 history.replaceState(null,'',location.pathname+'?'+args);
 })();
 </script>`;
    const html = fs
        .readFileSync(path.join(directory, 'index.html'), 'utf8')
        .replace('</head>', boot + '</head>')
        .replace(
            '</body>',
            (study.claim
                ? '<script src="/claim.js"></script>'
                : '<script src="/ornaments.js"></script>') +
                (study.focus ? '<script src="/focus.js"></script>' : '') +
                '<script src="/trial.js"></script></body>'
        );
    fs.writeFileSync(file('play.html'), html);
    const shell = fs
        .readFileSync(source('../enemy-turn-intent/index.html'), 'utf8')
        .replaceAll('敌方行动', study.title)
        .replace(
            '偷灰鸦　／　埋砂蜥',
            study.claim ? '林间空地　·　战后领取' : '林间空地　·　战后选牌'
        )
        .replace('试打不存档。点击「结束回合」查看双方行动。', '试打自动打出最后一击，不写入存档。')
        .replace(
            '</head>',
            '<style>@media(min-width:940px){.stage{height:min(41vw,calc(100dvh - 168px))}h1{font-size:30px} .desk{padding-top:12px}} h1{letter-spacing:.06em} .controls{border-bottom:1px solid var(--line)}</style></head>'
        );
    fs.writeFileSync(file('index.html'), shell);
    const files = new Map([
        ['/', file('index.html')],
        ['/review.css', source('../enemy-turn-intent/review.css')],
        ['/review.js', source('../enemy-turn-intent/review.js')],
    ]);
    for (const k of [
        'index.html',
        'play.html',

        'timing.json',
        'board.jpg',
        'comparison.mp4',
        ...Object.keys(study.options).map((k) => k + '.mp4'),
    ])
        files.set('/' + k, file(k));
    for (const n of ['ornaments.js', 'trial.js']) files.set('/' + n, source(n));
    files.set('/study.json', file(study.focus ? 'settings.json' : 'study.json'));
    if (study.focus) files.set('/focus.js', source('focus/focus.js'));
    if (study.claim) files.set('/claim.js', file('claim.js'));
    const server = servePreview({ port, directory, files, label: 'The End · 胜利与战利品' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module)
    serve(Number(process.argv[2] || (study.claim ? 7504 : study.hover ? 7503 : study.focus ? 7502 : 7501))).then((s) =>
        console.log(s.url)
    );
