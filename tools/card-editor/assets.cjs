// Only expose art that has a native binding. The editor never accepts paths from a browser.
const fs = require('node:fs');
const path = require('node:path');
const directories = require('../../assets/config/catalogs/media-directories.json');
const assets = path.resolve(__dirname, '../../assets');
const art = path.join(assets, 'ashen-labyrinth/interface');
const read = (file) => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
const json = (file) => JSON.parse(read(file));

function atlasFrames(file, prefix = '') {
    const plist = read(path.join(art, file + '.plist'));
    const rect =
        /<key>([a-z0-9_-]+)<\/key>\s*<dict><key>frame<\/key><string>\{\{(\d+),(\d+)\},\{(\d+),(\d+)\}\}<\/string>/g;
    const frames = {};
    for (const [, key, ...bounds] of plist.matchAll(rect)) {
        if (key.startsWith(prefix)) frames[key.slice(prefix.length)] = bounds.map(Number);
    }
    const [, w, h] = plist.match(/<key>size<\/key><string>\{(\d+),(\d+)\}<\/string>/) ?? [];
    if (!Number(w) || !Number(h) || !Object.keys(frames).length)
        throw new Error('无法读取图集 ' + file);
    return { width: Number(w), height: Number(h), frames };
}

function workshopAssets() {
    const battle = read(path.join(assets, 'prefabs/screens/BattleScreen.prefab'));
    const actors = path.join(assets, 'prefabs/actors');
    const actorIds = [];
    for (const name of fs.readdirSync(actors)) {
        if (!name.endsWith('.prefab')) continue;
        const file = path.join(actors, name);
        if (!battle.includes(json(file + '.meta').uuid)) continue;
        const id = json(file).find((row) => row.actorId)?.actorId;
        if (id && fs.existsSync(path.join(assets, 'ashen-labyrinth', id, id + '.json')))
            actorIds.push(id);
    }
    const paintings = json(path.join(art, 'illustrations.json'));
    const curtainHeader = fs.readFileSync(path.join(art, 'card-curtains.png')).subarray(0, 24);
    const frames = {};
    const plist = read(path.join(art, 'craft-items.plist'));
    const re =
        /<key>([a-z0-9_]+)<\/key>\s*<dict><key>frame<\/key><string>\{\{(\d+),(\d+)\},\{(\d+),(\d+)\}\}<\/string>/g;
    for (const [, name, ...rect] of plist.matchAll(re)) frames[name] = rect.map(Number);
    const library = (subdir, pattern) =>
        fs
            .readdirSync(path.join(assets, 'resources', subdir), { withFileTypes: true })
            .filter((item) => item.isFile() && pattern.test(item.name))
            .map((item) => item.name)
            .sort();
    const media = {
        sound: library(directories.sound, /^[a-z0-9-]+\.(wav|ogg)$/),
        rooms: library(directories.rooms, /^[a-z0-9-]+\.jpg$/),
        icons: library(directories.icons, /^[a-z0-9-]+\.png$/),
    };
    return {
        atlas: {
            controls: atlasFrames('control-icons', 'ic-'),
            relics: atlasFrames('relic-objects'),
        },
        curtainTexture: { width: curtainHeader.readUInt32BE(16), height: curtainHeader.readUInt32BE(20) },
        nativeIcons: ['settings', 'bag', 'map', 'supply-bag', 'painted-recipe', 'painted-close'],
        media,
        actorIds,
        paintings,
        craft: { width: 1024, height: 1024, cards: frames },
        frames: new Set([...Object.keys(paintings.cards), ...Object.keys(frames)]),
    };
}
module.exports = { workshopAssets };
