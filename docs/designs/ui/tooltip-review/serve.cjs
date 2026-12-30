// Serve a copy of the exported game. The only persistent data here is an isolated save fixture.
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const { servePreview } = require(path.join(root, 'tools/serve-preview.cjs'));
const { sample, seed, from } = require(path.join(root, 'tools/qa/magician-choices-fixture.cjs'));
const { suitCard } = from('core/content/SuitCards');
const directory = path.resolve(
    process.env.THE_END_QA_WEB_DIR || path.join(root, 'build/web-desktop')
);
const native = process.argv.includes('--native');
const dest = native ? path.join(__dirname, 'native') : __dirname;
fs.mkdirSync(dest, { recursive: true });
function setup(mode) {
    const g = sample('start'),
        b = g.battle,
        s = b.suit;
    function set(index, code) {
        const c = b.hand[index];
        c.kind = g.cards.find((o) => o.id === c.id).kind = 'suit_' + code;
        return c;
    }
    const m = set(0, '70_plus');
    set(1, 'b3');
    set(2, 'b3');
    s.pot = 6;
    // Let the real mirror supply the extra keyword, with the correct suit for the selected attack.
    const attack = mode === 'long' ? set(5, '57') : b.hand[1];
    s.face = suitCard(attack.kind).suit;
    s.lit = [s.face];
    if (mode === 'single') {
        set(2, 'b2');
    } else if (mode === 'edges') {
        set(5, 'b3');
        b.hand.push(...b.draw.splice(0, 4));
    }
    if (mode !== 'single') assert(g.play(m.id).ok);
    if (mode === 'edges') b.hand.push(...b.draw.splice(0, 10 - b.hand.length));
    return seed(g);
}
const html = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
const files = new Map();
for (const key of ['hand', 'long', 'single', 'edges']) {
    const records = JSON.stringify(setup(key)).replace(/</g, '\\u003c');
    const init =
        '<script>(()=>{const db=new Map(' +
        records +
        ');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),clear:()=>db.clear(),key:i=>Array.from(db.keys())[i]??null}});})();</script>';
    let body = html.replace('<head>', () => '<head>' + init);
    if (!native) body = body.replace('</body>', () => '<script src="/trial.js"></script></body>');
    const name = key + '.html',
        p = path.join(dest, name);
    fs.writeFileSync(p, body);
    files.set('/' + name, p);
}
if (!native) {
    files.set('/trial.js', path.join(__dirname, 'trial.js'));
}
if (process.argv.includes('--fixtures-only')) process.exit(0);
const server = servePreview({ directory, files, port: 0, label: 'Hover' });
server.on('listening', () => {
    const url = 'http://127.0.0.1:' + server.address().port;
    fs.writeFileSync(path.join(dest, 'origin.txt'), url);
    console.log(url + '/hand.html?save=on');
});
