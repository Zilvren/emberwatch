// Run against the staged review folder alongside its local paintings.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const source = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const inline = {};
for (const [, asset, ext] of source.matchAll(/art\('(art\/[\w-]+\.(jpg|png))'\)/g)) {
    const type = ext === 'jpg' ? 'jpeg' : ext;
    inline[asset] = 'data:image/' + type + ';base64,' + fs.readFileSync(path.join(__dirname, asset), 'base64');
}
const marker = 'const embeddedArt = null;';
assert.ok(source.includes(marker), 'Missing review artwork loader');
assert.ok(Object.keys(inline).length, 'No paintings found');
const packed = source.replace(marker, () => 'const embeddedArt = ' + JSON.stringify(inline) + ';');
fs.writeFileSync(path.join(__dirname, 'standalone.html'), packed);
console.log('standalone.html', Object.keys(inline), Buffer.byteLength(packed));
