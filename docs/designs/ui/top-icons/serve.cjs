// One isolated, in-memory save. Neither the game export nor the player's storage is edited.
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const { servePreview } = require(path.join(root, 'tools/serve-preview.cjs'));
const { sample, seed } = require(path.join(root, 'tools/qa/magician-choices-fixture.cjs'));
const sheet = require(path.join(root, 'assets/config/presentation/battle-hud.json'));
const directory = path.resolve(
    process.env.THE_END_QA_WEB_DIR || path.join(root, 'build/web-desktop')
);
const engraving = process.argv.includes('--engraving');
const bluestone = process.argv.includes('--bluestone');
const materials = process.argv.includes('--materials');
const style = bluestone || engraving || materials || process.argv.includes('--style');
const folder = materials ? 'materials' : bluestone ? 'bluestone' : engraving ? 'engraving' : style ? 'style' : '';
const here = (file) => path.join(__dirname, folder, file);
const sheets = engraving
    ? { A: 'quill', B: 'intaglio', C: 'woodcut' }
    : style
      ? {}
      : { A: 'field-kit', B: 'satchel', C: 'album' };
fs.mkdirSync(here('.'), { recursive: true });
const records = JSON.stringify(seed(sample('start'))).replace(/</g, '\\u003c');
const init =
    '<script>(()=>{const db=new Map(' +
    records +
    ');Object.defineProperty(window,"localStorage",{value:{get length(){return db.size},getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),clear:()=>db.clear(),key:i=>Array.from(db.keys())[i]??null}});})();</script>';
const config = {
    density: sheet.density,
    frames: sheet.frames,
    mix: engraving ? 'ACAC' : undefined,
    style,
    bluestone,
    materials,
    sheets,
    colors: require(path.join(root, 'assets/config/presentation/theme.json')).layers
        .StatusBarBattle,
};
const html = fs
    .readFileSync(path.join(directory, 'index.html'), 'utf8')
    .replace('<head>', () => '<head>' + init)
    .replace(
        '</body>',
        () =>
            '<script src="/spec.js"></script><script src="/sheets.js"></script><script src="/live.js"></script></body>'
    );
fs.writeFileSync(here('spec.js'), 'window.reviewSpec=' + JSON.stringify(config) + ';');
fs.writeFileSync(here('play.html'), html);
const files = new Map();
for (const f of ['play.html', 'index.html', 'compare.png', 'spec.js']) files.set('/' + f, here(f));
files.set('/live.js', path.join(__dirname, 'live.js'));
if (bluestone || materials) {
    for (const name of ['pile-swords', 'pile-bluestone']) {
        files.set(
            '/' + name + '.svg',
            path.join(root, 'art-source/ashen-labyrinth/interface', name + '.svg')
        );
    }
}
if (materials) files.set('/reference.png', here('reference.png'));
if (bluestone) {
    files.set('/rail.js', here('rail.js'));
    for (const v of ['0', 'A', 'B', 'C']) {
        for (const section of ['grass', 'grass-strip', 'region', 'detail', 'grass-context']) {
            files.set('/' + section + '-' + v + '.png', here(section + '-' + v + '.png'));
        }
    }
}
files.set(
    '/sheets.js',
    style && !engraving ? here('sheets.js') : path.join(__dirname, 'sheets.js')
);
for (const id of Object.values(sheets)) files.set('/' + id + '.png', here('paint/' + id + '.png'));
for (const id of ['0', 'A', 'B', 'C', ...(config.mix ? ['D'] : [])]) {
    for (const prefix of ['live', 'strip', 'hover', 'touch'])
        files.set('/' + prefix + '-' + id + '.png', here(prefix + '-' + id + '.png'));
    if (style)
        for (const size of [100, 115, 125]) {
            const file = 'strip-' + id + '-' + size + '.png';
            files.set('/' + file, here(file));
        }
}
files.set(
    '/hud.png',
    style
        ? path.resolve(
              process.env.TOP_ICONS_BASE ||
                  path.join(root, 'assets/resources', sheet.resource + '.png')
          )
        : here('paint/original-hud.png')
);
files.set('/', here('index.html'));
const port = Number(process.argv.slice(2).find((arg) => /^\d+$/.test(arg)) || 0);
const server = servePreview({ directory, files, port, label: 'Top icons' });
once(server, 'listening').then(() => {
    const origin = 'http://127.0.0.1:' + server.address().port;
    fs.writeFileSync(here('origin.txt'), origin);
    console.log(origin + (materials ? '/' : style ? '/play.html?icons=B&size=125&save=on' : '/play.html?icons=ABBA&save=on'));
});
