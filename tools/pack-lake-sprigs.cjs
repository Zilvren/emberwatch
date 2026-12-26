// Authoring only. Keep intersecting reed silhouettes in separate native atlas cells.
const path = require('node:path');
const fs = require('node:fs');
const { PNG } = require('./spine/bestiary-assets.cjs');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'art-source/ashen-labyrinth/lake-sprigs');
const cells = require(path.join(source, 'frames.json'));

function inside(poly, x, y) {
    if (!poly) return true;
    let hit = false;
    for (let a = 0, b = poly.length - 2; a < poly.length; b = a, a += 2) {
        if (
            poly[a + 1] > y !== poly[b + 1] > y &&
            x < poly[a] + ((y - poly[a + 1]) * (poly[b] - poly[a])) / (poly[b + 1] - poly[a + 1])
        )
            hit = !hit;
    }
    return hit;
}

function pack() {
    const src = PNG.sync.read(fs.readFileSync(path.join(source, 'lake-sprigs.png')));
    const dest = new PNG({ width: 1600, height: 960 });
    dest.data.fill(0);
    const frames = [];
    for (const {
        from: [x, y, w, h, px, py, clip],
        to: [u, v],
    } of cells) {
        if (
            x < 0 ||
            y < 0 ||
            x + w > src.width ||
            y + h > src.height ||
            u < 0 ||
            v < 0 ||
            u + w > dest.width ||
            v + h > dest.height
        )
            throw Error('Atlas bounds');
        for (let j = 0; j < h; j++)
            for (let i = 0; i < w; i++) {
                if (!inside(clip, i + 0.5, j + 0.5)) continue;
                const a = 4 * ((y + j) * src.width + x + i),
                    b = 4 * ((v + j) * dest.width + u + i);
                dest.data.writeUInt32LE(src.data.readUInt32LE(a), b);
            }
        frames.push([u, v, w, h, px, py]);
    }
    return { frames, bytes: PNG.sync.write(dest) };
}

if (require.main === module) {
    const { frames, bytes } = pack();
    const { scenes, sheets } = require('../assets/config/presentation/battle-breeze.json');
    const expected = sheets[scenes['reed-bank'].atlas];
    require('node:assert/strict').deepEqual(frames, expected);
    fs.writeFileSync(path.join(root, 'assets/resources/art/battle-breeze/lake-sprigs.png'), bytes);
}
module.exports = { pack };
