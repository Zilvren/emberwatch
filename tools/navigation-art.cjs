// Offline sources shared by the battle rail, rewards and the expedition bar.
// Each square master includes its approved transparent gutter.
const fs = require('node:fs');
const path = require('node:path');

function navigationArt() {
    const read = name => fs.readFileSync(
        path.join(__dirname, '../art-source/ashen-labyrinth/interface/navigation', name + '.png'),
        'base64'
    );
    return {
        cards: read('sword-deck'),
        bag: read('traveler-pack'),
        map: read('parchment-map'),
        settings: read('settings-gear'),
    };
}

// Regenerate only commissioned cells when the rest of a sheet already has approved artwork.
function replaceCells(target, baked, boxes) {
    const { PNG } = require('playwright-core/lib/utilsBundle');
    const before = PNG.sync.read(fs.readFileSync(target));
    const after = PNG.sync.read(baked);
    if (before.width !== after.width || before.height !== after.height)
        throw Error('Sheet dimensions changed. A full bake is required for ' + target);
    for (const [x, y, w, h] of boxes) PNG.bitblt(after, before, x, y, w, h, x, y);
    fs.writeFileSync(target, PNG.sync.write(before));
}

module.exports = { navigationArt, replaceCells };
