if (require.main === module) require('../../../../tools/stage-art-review.cjs').runReview(__filename);
// Run after build:web. Example: node docs/designs/ui/suit-completion/capture.cjs 3 4
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { capture } = require('../card-pilot/capture.cjs');
const { cards: studies } = require('./paintings.json');
const root = path.resolve(__dirname, '../../../..');
const cards = require(path.join(root, 'assets/config/gameplay/four-suit-cards.json'));
const plan = fs.readFileSync(path.join(root, 'docs/designs/card-illustration-plan.md'), 'utf8');
const rows = plan.split(/\r?\n/).filter(line => line.startsWith('| `')).map(line => line.split('|'));
const groups = {};
for (const row of rows) {
    const code = row[1].replaceAll('`', '').trim();
    if (!(code in studies)) continue;
    const { name, type, rarity } = cards.find(c => c.code === code);
    const batch = parseInt(row[9], 10);
    assert(batch >= 3 && batch <= 10);
    const { A, B, C } = studies[code];
    (groups[batch] ??= []).push({ code, name, type, rarity, A: A.title, B: B.title, C:C?.title });
}
const ids = Object.values(groups).flat().map(card => card.code);
assert.deepEqual([...ids].sort(), Object.keys(studies).sort());
const out = file => path.join(__dirname, file);
const variantsFor = number => groups[number].some(c=>c.C) ? ['00','A','B','C'] : ['00','A','B'];
const sceneFile = (number, view, version, scene) => number + '/' + view + '/' + version + '-' + scene +
    (scene.startsWith('desk') ? '.png' : '.jpg');

function layout(number) {
    const codes = groups[number].map(row => row.code);
    const ref = ['B2', '19', 'B3', '01', '03', '56'];
    const fill = (count, start = codes) => [...start, ...ref].slice(0, count);
    const nine = fill(9);
    const full = [ref[0], ...codes, ...ref.slice(1)].slice(0, 10);
    const repeat = [ref[1], ...Array(4).fill(codes[0]), ref[0]];
    const hands = {};
    for (let i = 0; i < codes.length; i += 3) hands['desk' + i/3] = fill(3, codes.slice(i,i+3));
    const desk = Object.keys(hands);
    const small = { nine, full, repeat, focus: full };
    return { hands: { ...hands, ...small }, small, desk, hover: { focus: 1 + Math.floor(codes.length / 2) } };
}

function inventory(number, version) {
    const seen = new Set();
    for (const {code} of groups[number]) {
        if (!studies[code][version]) continue;
        const file = out('art/' + code + '-' + version + '.png');
        const data = fs.readFileSync(file);
        assert.equal(data.subarray(1,4).toString(), 'PNG', file);
        assert(data.readUInt32BE(16) === data.readUInt32BE(20) && data.readUInt32BE(16) >= 1024, file);
        const key = crypto.createHash('sha256').update(data).digest('hex');
        assert(!seen.has(key), 'Duplicate painting: ' + file);
        seen.add(key);
    }
}

function publish() {
    const published = {};
    for (const [number, rows] of Object.entries(groups)) {
        const { hands, small } = layout(number);
        if (!variantsFor(number).every(v => Object.keys(hands).every(k => fs.existsSync(out(sceneFile(number,'view',v,k)))) &&
            Object.keys(small).every(k => fs.existsSync(out(sceneFile(number,'landscape',v,k)))))) continue;
        published[number] = rows;
    }
    fs.writeFileSync(out('catalog.js'), 'const catalog = ' + JSON.stringify(published,null,2) + ';\n');
    console.log('Ready:', Object.keys(published).join(', '));
}

// Expose the visible interior of each runtime tile at its original resolution.
async function currentArt(numbers) {
    const { paintings } = require(path.join(root,'assets/config/catalogs/card-atlases.json'));
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage({ viewport: { width:2048,height:2048 } });
        const codes = numbers.flatMap(n => groups[n].map(row => row.code));
        for (const {name, grid, codes: slots} of paintings.sheets) {
            const matches = codes.filter(c => slots.includes(c) && !fs.existsSync(out('art/'+c+'-00.png')));
            if (!matches.length) continue;
            const file = path.join(root, 'art-source/ashen-labyrinth/suit-paintings/_legacy-sheets', name + '.png');
            await page.goto(pathToFileURL(file).href);
            const width = await page.evaluate(async () => {
                const image = document.images[0];
                document.body.replaceChildren(image);
                document.body.style.cssText='margin:0';
                image.style.cssText='display:block;margin:0;max-width:none;max-height:none';
                await image.decode();
                image.width = image.height = image.naturalWidth;
                return image.naturalWidth;
            });
            const size = width / grid, gutter = paintings.gutter;
            for (const code of matches) {
                const i = slots.indexOf(code);
                const clip = { x: Math.round(i % grid * size) + gutter,
                    y: Math.round(Math.floor(i/grid) * size) + gutter,
                    width: Math.floor(size)-gutter*2, height: Math.floor(size)-gutter*2 };
                await page.screenshot({path:out('art/'+code+'-00.png'), clip});
            }
        }
    } finally { await browser.close(); }
}

async function render(number) {
    const variants = variantsFor(number);
    for (const v of variants.slice(1)) inventory(number, v);
    const directory = out(number);
    const codes = new Set(groups[number].map(row => row.code));
    const key = (code, v) => codes.has(code) ? code + '-' + (v==='00'||studies[code][v] ? v : 'B') : null;
    const { hands, desk, small, hover } = layout(number);
    const common = { mipmaps: true, desk, hover, artDirectory: out('art'), printedDesk: true };
    await capture(directory, variants, key, { ...common, hands });
    await capture(directory, variants, key, {
        ...common, hands: small, folder: 'landscape', mobile: true, viewport: {width:844, height:390},
    });
    publish();
}

async function run() {
    const argv = process.argv.slice(2).filter(a=>a!=='--current');
    const todo = argv.length ? argv : Object.keys(groups);
    for (const n of todo) assert(Object.hasOwn(groups,n),'Unknown batch '+n);
    fs.mkdirSync(out('art'), { recursive: true });
    await currentArt(todo);
    if (process.argv.includes('--current')) return;
    for (const number of todo) {
        assert(Object.hasOwn(groups, number), 'Expected a batch number from 3 to 10');
        await render(number);
    }
}
run().catch(err => { console.error(err);process.exitCode=1; });
