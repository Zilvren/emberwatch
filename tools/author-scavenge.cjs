// Explicit art production tool. Neither the build nor the player runs this.
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { chromium } = require('playwright');
const { rewardClips, rewardImages } = require('../assets/game/presentation/effects/RewardArt.ts');
const source = path.resolve(__dirname, '../art-source/ashen-labyrinth/scavenge');
const dest = path.resolve(__dirname, '../assets/resources/art/scavenge');
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

function metadata(file, template, size) {
    const target = file + '.meta';
    if (fs.existsSync(target) && !size) return;
    const uuid = fs.existsSync(target) ? read(target).uuid : randomUUID();
    const original = read(template + '.meta');
    const data = JSON.parse(JSON.stringify(original).replaceAll(original.uuid, uuid));
    if (size) {
        const [w, h] = size;
        for (const sub of Object.values(data.subMetas)) sub.displayName = path.basename(file, '.png');
        data.userData.hasAlpha = !file.endsWith(rewardImages.meadow + '.png');
        const fr = data.subMetas.f9941.userData;
        Object.assign(fr, { width: w, height: h, rawWidth: w, rawHeight: h });
        Object.assign(fr.vertices, {
            rawPosition: [-w/2,-h/2,0,w/2,-h/2,0,-w/2,h/2,0,w/2,h/2,0],
            uv: [0,h,w,h,0,0,w,0], minPos: [-w/2,-h/2,0], maxPos: [w/2,h/2,0],
        });
    }
    fs.writeFileSync(target, JSON.stringify(data, null, 2) + '\n');
}

function bakeBlooms() {
    const { scavenge } = require('../assets/config/presentation/battle-breeze.json');
    const { pack } = require('./pack-meadow-blooms.cjs');
    const { PNG } = require('./spine/bestiary-assets.cjs');
    const { atlas, catalog } = pack(fs.readFileSync(path.join(source, rewardImages.meadow + '.png')));
    const file = path.resolve(__dirname, '../assets/resources', scavenge.atlas + '.png');
    fs.writeFileSync(file, PNG.sync.write(atlas));
    metadata(file, path.resolve(dest, '../shoulder/surface.png'), [atlas.width, atlas.height]);
    const table = path.resolve(__dirname, '../assets/config/catalogs/meadow-blooms.json');
    const rows = catalog.clusters.map(c => '        ' + JSON.stringify(c)).join(',\n');
    const json = JSON.stringify({ ...catalog, clusters: [] }, null, 4);
    fs.writeFileSync(table, json.replace('[]', `[\n${rows}\n    ]`) + '\n');
    metadata(table, path.resolve(__dirname, '../assets/config/catalogs/title-dust.json'));
    console.log(scavenge.atlas, atlas.width, atlas.height, catalog.clusters.length, 'clusters');
}

async function run() {
    fs.mkdirSync(dest, { recursive: true });
    metadata(dest, path.resolve(dest, '../shoulder'));
    if (process.argv.length === 2 || process.argv.includes('blooms') || process.argv.includes('meadow')) bakeBlooms();
    if (process.argv.length === 3 && process.argv[2] === 'blooms') return;
    const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    try {
        const page = await browser.newPage();
        await page.route('**/*', route => {
            const name = decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
            if (!name) return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
            const file = path.resolve(source, name);
            if (!file.startsWith(source + path.sep) || !fs.existsSync(file)) return route.abort();
            return route.fulfill({ path: file });
        });
        await page.goto('http://art.local/');
        for (const [id, spec] of Object.entries({ ...rewardImages, ...rewardClips })) {
            if (spec.halo && (process.argv.length === 2 || process.argv.includes('halos'))) {
                const file = path.join(dest, spec.halo + '.png');
                const bytes = Buffer.from(await page.evaluate(async id => {
                    const { halo } = await import('./bake.js');
                    return halo(id).toDataURL().split(',')[1];
                }, id), 'base64');
                const size = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
                if (size[0] !== spec.haloWidth || size[1] !== spec.height) throw Error(spec.halo);
                fs.writeFileSync(file, bytes);
                metadata(file, path.resolve(dest, '../shoulder/surface.png'), size);
                console.log(spec.halo, size.join('x'), bytes.length);
            }
            if (process.argv.length > 2 && !process.argv.includes(id)) continue;
            const name = (spec.name || spec) + '.png';
            const file = path.join(dest, name);
            const bytes = id === 'meadow' ? fs.readFileSync(path.join(source, name))
                : Buffer.from(await page.evaluate(async ([id, clip]) => {
                    const { bake } = await import('./bake.js');
                    return (await bake(id, clip)).toDataURL().split(',')[1];
                }, [id, ['closed', 'opened'].includes(id) ? rewardClips.pack : rewardClips[id]]), 'base64');
            const size = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
            fs.writeFileSync(file, bytes);
            metadata(file, path.resolve(dest, '../shoulder/surface.png'), size);
            console.log(name, size.join('x'), bytes.length);
        }
    } finally {
        await browser.close();
    }
}
run().catch(e => { console.error(e); process.exitCode = 1; });
