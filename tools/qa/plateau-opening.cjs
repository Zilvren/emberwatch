'use strict';
// Both the browser and rule checks need a discoverable supply, a fight and a fire.
// Find that short route in the current generator instead of assuming fixed node IDs.
const path = require('node:path');
const load = require('../load-ts.cjs').createLoader();
const { generateExtractionMap, extractionStageSeed } = load(
    path.resolve(__dirname, '../../assets/game/core/content/ExtractionMap.ts')
);
const { initialDay } = require('../../assets/config/gameplay/chapter.json');

function findOpening(first = 1) {
    for (let seed = first; seed < first + 128; seed++) {
        const m = generateExtractionMap(extractionStageSeed(seed, initialDay, 1));
        const neighbors = (id, role) =>
            m.edges
                .filter((e) => !e.crossSector && (e.from === id || e.to === id))
                .map((e) => (e.from === id ? e.to : e.from))
                .filter((next) => m.nodes.some((n) => n.id === next && n.role === role));
        for (const discovery of neighbors(m.startNodeId, 'unknown')) {
            for (const battle of neighbors(discovery, 'monster')) {
                const [fire] = neighbors(battle, 'campfire');
                if (fire) return { seed, discovery, battle, fire };
            }
        }
    }
    throw Error('No starting sector with the discovery, battle, campfire test route');
}
module.exports = { ...findOpening(), findOpening };
