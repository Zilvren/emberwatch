// Historical EF3 comparisons need the archived painting as well as its wall lighting.
const path = require('node:path');
const fs = require('node:fs');
const surface = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../../assets/resources/art/shoulder/surface.png.meta'), 'utf8'));

module.exports = async function useWallReference(page) {
    await page.route('**/' + surface.uuid + '.png', route => route.fulfill({
        path: path.join(__dirname, 'room-EF3.png'),
        contentType: 'image/png'
    }));
};
