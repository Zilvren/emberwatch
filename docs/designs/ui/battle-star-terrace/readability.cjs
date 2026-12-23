if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Run from the repository root. Reads the archived 1440 x 900 frames and current masks.
const { PNG } = require('../../../../tools/spine/bestiary-assets.cjs');
const fs = require('node:fs');
const load = require('../../../../tools/load-ts.cjs').createGameLoader();
const { sculptTiles, shoulderHero, shoulderOpponent } = load('assets/game/presentation/actors/ShoulderComposition.ts');
const frame = load('assets/game/presentation/ui/BattleWindowLayout.ts').battleWindowLayout(1440, 900);
const read = path => PNG.sync.read(fs.readFileSync(path));
const scouts = read('assets/resources/art/shoulder/scouts.png');
const hero = read('assets/resources/art/shoulder/hero.png');
const linear = Array.from({length: 256}, (_, n) => {
    const c = n / 255;
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
});
function lightness(image, x, y) {
    const offset = (y * image.width + x) * 4;
    const [r,g,b] = image.data.subarray(offset, offset + 3);
    const L = .2126 * linear[r] + .7152 * linear[g] + .0722 * linear[b];
    return L > .008856 ? 116 * Math.cbrt(L) - 16 : 903.3 * L;
}
function contour(id, pose, atlas, [,u,v,w,h]) {
    const ox = 720 + pose.x - pose.width / 2;
    const oy = 450 - pose.ground - pose.height;
    const alpha = (x, y) => {
        const a = Math.floor((x + .5 - ox) * w / pose.width);
        const b = Math.floor((y + .5 - oy) * h / pose.height);
        if (a < 0 || a >= w || b < 0 || b >= h) return 0;
        return atlas.data[((b + v) * atlas.width + a + u) * 4 + 3];
    };
    const points = [];
    for (let y = Math.ceil(oy)+1; y < Math.min(oy + .94 * pose.height, id === 'hero' ? 592 : 900); y++) {
        const xs = [];
        for (let x = Math.max(0, Math.floor(ox)); x <= Math.ceil(ox + pose.width); x++)
            if (alpha(x,y) >= 128) xs.push(x);
        if (!xs.length) continue;
        for (const side of id === 'hero' ? [1] : [-1,1]) {
            const x = side > 0 ? xs.at(-1) : xs[0];
            const inner = x - side * 4, outer = x + side * 4;
            if (outer < 0 || outer >= 1440 || alpha(inner,y) < 245 || alpha(outer,y) > 10) continue;
            points.push({inner, outer, y});
        }
    }
    return points;
}
const masks = [
    contour('hero', shoulderHero(frame), hero, ['hero',0,0,hero.width,hero.height]),
    ...['s01','s02'].map((id,i) => contour(id, shoulderOpponent(frame,id,i,true), scouts, sculptTiles[id])),
];
console.log('samples', masks.map(m=>m.length));
for (const name of ['EF3','M3A','M3B','M3C','M3D']) {
    const image = read(__dirname + '/' + name + '-battle.png');
    if (image.width !== 1440 || image.height !== 900) throw Error('Unexpected viewport');
    const values = masks.map(points => {
        const v = points.map(({inner,outer,y}) => Math.abs(lightness(image,inner,y) - lightness(image,outer,y))).sort((a,b)=>a-b);
        return ((v[Math.floor(v.length/2)] + v[Math.floor((v.length-1)/2)]) / 2).toFixed(1);
    });
    console.log(name,...values);
}
