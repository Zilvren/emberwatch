if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const path = require('node:path'),
    fs = require('node:fs'),
    { once } = require('node:events');
const cfg = require('./study.json'),
    file = (n) => path.join(__dirname, n);
async function serve(port = 0) {
    const directory = path.resolve(process.env.THE_END_QA_WEB_DIR || 'build/web-desktop');
    const boot = `<script>
 (()=>{const cfg=window.defeatReview=${JSON.stringify(cfg)},q=new URLSearchParams(location.search);
 const mode=Object.hasOwn(cfg.options,q.get("mode"))?q.get("mode"):cfg.defaultMode;
 const args=new URLSearchParams({seed:cfg.seed,preview:'map',save:'off',mode});
 for(const k of ['manual','capture','empty','full','single','stack'])if(q.has(k))args.set(k,'1');
 history.replaceState(null,'',location.pathname+'?'+args);})();
 </script>`;
    const game = fs
        .readFileSync(path.join(directory, 'index.html'), 'utf8')
        .replace('</head>', boot + '</head>')
        .replace(
            '</body>',
            '<script src="/focus.js"></script><script src="/results.js"></script><script src="/trial.js"></script></body>'
        );
    fs.writeFileSync(file('play.html'), game);
    const shared = '../enemy-turn-intent/';
    const shell = fs
        .readFileSync(file(shared + 'index.html'), 'utf8')
        .replaceAll('敌方行动', cfg.title)
        .replace('偷灰鸦　／　埋砂蜥', '林间空地　·　同一场战斗')
        .replace(
            '试打不存档。点击「结束回合」查看双方行动。',
            '试打不写存档。最后一击自动开始，结算时可点「返回营地」。'
        )
        .replace(
            '</head>',
            '<style>@media(min-width:940px){.stage{height:min(41vw,calc(100dvh - 168px))}h1{font-size:30px} .desk{padding-top:12px}}h1{letter-spacing:.06em}.controls{border-bottom:1px solid var(--line)}</style></head>'
        );
    fs.writeFileSync(file('index.html'), shell);
    const files = new Map([
        ['/native-game.html', path.join(directory,'index.html')],
        ['/', file('index.html')],
        ['/review.css', file(shared + 'review.css')],
        ['/review.js', file(shared + 'review.js')],
        ['/focus.js', file('../victory-rewards/focus/focus.js')],
    ]);
    for (const n of [
        'play.html',
        'index.html',
        'study.json',
        'trial.js',
        'results.js',
        'timing.json',
        'board.jpg',
        'comparison.mp4',
        ...Object.keys(cfg.options).map((k) => k + '.mp4'),
    ])
        files.set('/' + n, file(n));
    const server = servePreview({ directory, port, files, label: 'The End · 战败与返营' });
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port + '/' };
}
module.exports = serve;
if (require.main === module) serve(Number(process.argv[2] || 7505));
