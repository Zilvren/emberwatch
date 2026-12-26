// Run with node docs/designs/ui/terrace-battleground/preview.cjs [--close] [--capture].
if (require.main === module) require('../../../../tools/stage-art-review.cjs').runReview(__filename);
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { servePreview } = require('../../../../tools/serve-preview.cjs');
const close = process.argv.includes('--close');
const output = close ? path.resolve(__dirname, '../terrace-close') : __dirname;
const review = close ? require('../terrace-close/shots.json') : undefined;

function start(port) {
    const directory = path.resolve(__dirname, '../../../../build/web-desktop');
    const index = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
    const page = path.join(output, 'play.html');
    const settings = review ? '<script type="application/json" id="scenes">' +
        JSON.stringify(review).replaceAll('<', '\\u003c') + '</script>' : '';
    const hook = settings + '<script src="/landscape.js"></script>';
    if (!index.includes('</canvas>')) throw Error('Missing game canvas');
    fs.writeFileSync(page, index.replace('</canvas>', '</canvas>' + hook));
    const files = new Map([['/play.html', page], ['/', page], ['/landscape.js', path.join(__dirname, 'landscape.js')]]);
    if (!review) files.set('/wall.png', path.resolve(__dirname, '../battle-slate-fusion/room-EF3.png'));
    const plates = review ? Object.keys(review.themes).filter(id => !review.native[id])
        : ['ledge', 'lakeshore', 'cove', 'highpass', 'overlook'];
    for (const id of plates) {
        const file = id + '.png';
        const source = path.join(id === 'cove' ? __dirname : output, file);
        if (!fs.existsSync(source)) throw Error('Missing review input ' + source);
        files.set('/' + file, source);
    }
    return servePreview({ directory, port, files, label: '星辉高台 · 战斗预览' });
}

async function main() {
    const capture = process.argv.includes('--capture');
    const server = start(capture ? 0 : close ? 7463 : 7462);
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/play.html';
    console.log(url);
    if (capture) {
        try { await require('./capture.cjs')(url, output); }
        finally { server.close(); }
    }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
