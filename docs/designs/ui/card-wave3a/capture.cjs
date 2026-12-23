if (require.main === module) require("../../../../tools/stage-art-review.cjs").runReview(__filename);
// Run from repo root after build:web. No texture, hand or choice is written back to the game.
const { capture } = require('../card-pilot/capture.cjs');
const sets = require('./sets.js');
const versions = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(sets);

function illustration(code, version) {
    const key = sets[version]?.[code];
    return key ? code + '-' + key : null;
}

// Mix Wave 3A with approved cards (B1, B2, B4, 02, 59, 48, 56, 35) for real side-by-side silhouette & palette check.
const mixed = ['B1', 'B3', '01', '03', '04', 'B4', 'B2', '59', '48'];
const full = ['B1', 'B3', '01', '03', '04', '02', 'B2', '59', '56', '35'];
const main = {
    atk1: ['B3', '01', '03'],
    atk2: ['04', 'B1', '59'],
    mixed,
    full,
    focusB3: full,
    focus01: full,
    focus03: full,
    focus04: full,
    repeat: ['01', '03', '03', '03', '03', '59'],
};
const mobile = { full, focus01: full, focus03: full, focus04: full };
const options = {
    mipmaps: true,
    desk: ['atk1', 'atk2'],
    hover: { focusB3: 1, focus01: 2, focus03: 3, focus04: 4 },
};

async function run() {
    await capture(__dirname, versions, illustration, { ...options, hands: main });
    await capture(__dirname, versions, illustration, {
        ...options,
        hands: mobile,
        folder: 'landscape',
        mobile: true,
        viewport: { width: 844, height: 390 },
    });
}

run().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
