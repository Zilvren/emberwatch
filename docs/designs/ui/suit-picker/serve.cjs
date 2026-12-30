const fs = require('node:fs'),
    path = require('node:path');
const { base, setup, actions } = require('./fixture.cjs');
const file = (n) => path.join(__dirname, n);
const { servePreview } = require(path.join(base, 'tools/serve-preview.cjs'));
const web = process.env.THE_END_QA_WEB_DIR || file('web');
function serve() {
    if (!fs.existsSync(path.join(web, 'index.html')))
        fs.cpSync(path.join(base, 'build/web-desktop'), web, { recursive: true });
    const fixtures = Object.fromEntries(Object.keys(actions).map((key) => [key, setup(key)]));
    const doc = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
    const src = `<script>
    (() => {
      const q = new URLSearchParams(location.search);
      const fixtures = ${JSON.stringify(fixtures).replace(/</g, '\\u003c')};
      const name = q.get('task') || 'wager';
      const {entries,action} = fixtures[name] || fixtures.wager;
      const db = new Map(entries);
      Object.defineProperty(window,'localStorage',{value:{
        get length(){return db.size}, getItem(k){return db.get(String(k))??null},
        setItem(k,v){db.set(String(k),String(v))},removeItem(k){db.delete(String(k))},
        key(i){return Array.from(db.keys())[i]??null},clear(){db.clear()}
      }});
      window.suitStudy={action,name,layout:q.get('v')||'B',cfg:${JSON.stringify(require('./study.json'))},
         hud:${JSON.stringify(require(path.join(base, 'assets/config/presentation/battle-hud.json')).magician)}};
    })();
    </script>`;
    fs.writeFileSync(
        file('battle.html'),
        doc
            .replace('<head>', () => '<head>' + src)
            .replace(
                '</body>',
                '<script src="/ink.js"></script><script src="/selection.js"></script><script src="/picker.js"></script></body>'
            )
    );
    const files = new Map(
        [
            'battle.html',
            'ink.js',
            'selection.js',
            'picker.js',
            'review.html',
            'board.png',
            'advance.png',
            'wager.png',
            'demo.mp4',
        ].map((n) => ['/' + n, file(n)])
    );
    const server = servePreview({ directory: web, port: 0, label: 'Suit review', files });
    server.on('listening', () => {
        const origin = 'http://127.0.0.1:' + server.address().port;
        fs.writeFileSync(file('origin.txt'), origin);
        console.log(origin + '/battle.html?qa=1&save=on&task=wager&v=B');
    });
    return server;
}
if (require.main === module) {
    require(path.join(base, 'tools/stage-art-review.cjs')).runReview(__filename);
    serve();
}
module.exports = { serve };
