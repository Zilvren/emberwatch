// Prepare an isolated copy of the review sources alongside local review media.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'docs/designs/ui');
const output = path.join(root, 'output/designs/ui');

function prepare() {
    fs.mkdirSync(output, { recursive: true });
    fs.cpSync(source, output, { recursive: true });
    // Historical review pages use their original sample labels.
    for (const [named, historical] of [
        ['joker-noir/art/双面王牌-黑白暗红.png', 'joker-noir/art/35-03.png'],
        ['card-polish/filtered/卡面原稿对照.png', 'card-polish/filtered/00-sheet.png'],
    ]) {
        fs.copyFileSync(path.join(source, named), path.join(output, historical));
    }
    const master = path.join(root, 'art-source/ashen-labyrinth/route-map/terrace-m3-4k.png');
    if (fs.existsSync(master)) {
        const folder = path.join(output, 'terrace-4k');
        fs.mkdirSync(folder, { recursive: true });
        fs.copyFileSync(master, path.join(folder, 'm3-4k.png'));
    }
}

function runReview(filename) {
    const relative = path.relative(source, filename);
    if (relative.startsWith('..') || path.isAbsolute(relative)) return;
    prepare();
    const result = spawnSync(process.execPath, [path.join(output, relative), ...process.argv.slice(2)], {
        cwd: root,
        stdio: 'inherit',
    });
    if (result.error) throw result.error;
    process.exit(result.status ?? 1);
}

if (require.main === module) {
    prepare();
    console.log(path.relative(root, output));
}

module.exports = { runReview };
