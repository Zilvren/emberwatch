// Serve the actual Pink bundle with only a temporary in-memory run. Never substitute sprites here.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const { servePreview } = require(path.join(root, 'tools/serve-preview.cjs'));
const { from, sample, seed } = require(path.join(root, 'tools/qa/magician-choices-fixture.cjs'));
const { GameSession } = from('application/GameSession');
const { decide } = require(path.join(root, 'tools/balance/four-suit.cjs'));
const directory = path.resolve(
    process.env.THE_END_QA_WEB_DIR || path.join(root, 'build/web-desktop')
);
const here = path.join(__dirname, 'native');
fs.mkdirSync(here, { recursive: true });
const source = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
const files = new Map();
function install(key, game) {
    assert.equal(game.phase, key);
    const storage = JSON.stringify(seed(game)).replace(/</g, '\\u003c');
    const prelude =
        '<script>(()=>{const db=new Map(' +
        storage +
        ');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),clear:()=>db.clear(),key:i=>Array.from(db.keys())[i]??null}});})();</script>';
    const filename = path.join(here, key + '.html');
    fs.writeFileSync(
        filename,
        source.replace('<head>', () => '<head>' + prelude)
    );
    files.set('/' + key + '.html', filename);
}
const g = new GameSession(17).game;
assert(g.start('standard', undefined, 'magician').ok);
install('map', g);
const run = sample('start');
install('battle', run);
for (let n = 0; n < 80 && run.phase === 'battle'; n++) {
    const [action, ...args] = decide(run, 'balanced');
    const result = run[action](...args);
    assert(result.ok, result.message);
}
install('rewards', run);
const server = servePreview({ directory, files, port: 0, label: 'Battle HUD' });
server.on('listening', () => {
    const origin = 'http://127.0.0.1:' + server.address().port;
    fs.writeFileSync(path.join(here, 'origin.txt'), origin);
    console.log(origin + '/battle.html?save=on');
});
