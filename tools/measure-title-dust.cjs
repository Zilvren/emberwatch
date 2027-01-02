// Record the painted motes on the final plate. This never writes to the painting.
// Coordinates are on the 2560 x 1440 title artwork, not on a resized screen capture.
const { PNG } = require('playwright-core/lib/utilsBundle');
const fs = require('node:fs');
const path = require('node:path');
const assets = path.resolve(__dirname, '../assets');
const output = path.join(assets, 'config/catalogs/title-dust.json');

// Only distinct brush marks along the two light beams. Do not include stars,
// the window bevel, the edges of the parchment or the stitches on the journal.
const marks = {
    wall: [
        [1291, 288],
        [1241, 390],
        [1257, 401],
        [1179, 415],
        [1142, 408],
        [1126, 430],
        [1076, 440],
        [1083, 453],
        [1262, 456],
        [1049, 418],
        [1053, 417],
        [1050, 461],
        [1015, 472],
        [1007, 495],
        [977, 496],
        [941, 499],
        [878, 521],
        [882, 537],
        [1007, 530],
        [925, 554],
        [794, 628],
        [930, 622],
    ],
    sill: [
        [1380, 592],
        [1414, 571],
        [1444, 529],
        [1435, 657],
        [1530, 686],
        [1611, 607],
        [1629, 599],
        [1643, 618],
        [1693, 633],
        [1730, 669],
        [1743, 732],
        [1780, 557],
        [1822, 580],
        [1824, 530],
        [1829, 637],
        [1834, 733],
        [1843, 688],
        [1847, 715],
        [1853, 739],
        [1859, 756],
        [1878, 736],
        [1885, 698],
        [1886, 712],
        [1888, 671],
        [1897, 747],
        [1900, 536],
        [1901, 725],
        [1908, 691],
        [1914, 690],
        [1910, 580],
        [1936, 745],
        [1944, 703],
        [1970, 733],
        [2004, 523],
        [2087, 637],
        [2100, 561],
    ],
};
const hex = (values) =>
    Buffer.from(values.map((n) => Math.round(Math.min(255, Math.max(0, n))))).toString('hex');
const luminance = ([r, g, b]) => 0.35 * r + 0.55 * g + 0.1 * b;

function measure() {
    const { width, height, data } = PNG.sync.read(
        fs.readFileSync(path.join(assets, 'ashen-labyrinth/interface/行者桌案.png'))
    );
    if (width !== 2560 || height !== 1440) throw Error('请按行者桌案原画重新定位光尘。');
    const sample = (x, y) => {
        const index = (y * width + x) * 4;
        return [data[index], data[index + 1], data[index + 2]];
    };
    const radius = 6;
    const points = Object.entries(marks).flatMap(([beam, group]) =>
        group.map(([x, y]) => ({ beam, x, y }))
    );
    const motes = points.map(({ beam, x, y }, index) => {
        const nearby = points.filter((p, j) => j !== index && Math.hypot(p.x - x, p.y - y) < 13);
        // Sample both edges on each scanline. A close pair must share the same
        // background estimate, otherwise one light would be baked into the other.
        const left = Math.min(x, ...nearby.map((p) => p.x)) - radius;
        const right = Math.max(x, ...nearby.map((p) => p.x)) + radius;
        const edges = [],
            strengths = [];
        let ink;
        for (let j = -radius; j <= radius; j++) {
            const a = sample(left, y + j),
                b = sample(right, y + j);
            const surface = (i) =>
                a.map((v, k) => v + ((b[k] - v) * (x + i - left)) / (right - left));
            edges.push(...surface(-radius), ...surface(radius));
            if (j === 0) {
                const base = surface(0),
                    peak = sample(x, y);
                const opacity = Math.max(
                    0.12,
                    ...peak.map((v, k) => (v - base[k]) / Math.max(1, 255 - base[k]))
                );
                ink = peak.map((v, k) =>
                    Math.min(255, Math.max(0, base[k] + (v - base[k]) / opacity))
                );
            }
            for (let i = -radius; i <= radius; i++) {
                const distance = Math.hypot(i, j);
                const own = !nearby.some((p) => {
                    const d = Math.hypot(p.x - x - i, p.y - y - j);
                    return d < distance || (d === distance && p.x < x);
                });
                const base = luminance(surface(i));
                const lift = luminance(sample(x + i, y + j)) - base;
                // Preserve the measured silhouette, including soft and asymmetric edges.
                const limit = x === 1780 ? 5 : 3.9;
                strengths.push(own && distance <= limit && lift > 5 ? [lift, base] : null);
            }
        }
        const alpha = strengths.map((row) =>
            row ? (255 * row[0]) / Math.max(1, luminance(ink) - row[1]) : 0
        );
        if (Math.max(...alpha) < 25) throw Error('光尘不在标定位置 ' + x + ',' + y);
        return { beam, x, y, ink: hex(ink), edges: hex(edges), alpha: hex(alpha) };
    });
    return { width, height, radius, motes };
}
if (require.main === module) {
    const result = measure();
    fs.writeFileSync(output, JSON.stringify(result, null, 4) + '\n');
    console.log('已测量光尘', result.motes.length);
}
module.exports = { measure };
