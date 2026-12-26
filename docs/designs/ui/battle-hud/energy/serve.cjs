// Serve an unmodified export on loopback. The review never writes a game save.
if (require.main === module)
    require('../../../../../tools/stage-art-review.cjs').runReview(__filename);
const { servePreview } = require('../../../../../tools/serve-preview.cjs');
const { once } = require('node:events');
async function openBattle(port = 0) {
    const server = servePreview({ directory: 'build/web-desktop', port, label: '青蓝圆槽' });
    await once(server, 'listening');
    const url =
        'http://127.0.0.1:' +
        server.address().port +
        '/?seed=17&save=off&preview=encounter&enemy=s01&partner=s02';
    return { server, url };
}
module.exports = openBattle;
if (require.main === module)
    openBattle(Number(process.argv[2] || 7474)).then(({ url }) => console.log(url));
