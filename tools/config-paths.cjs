// Logical table names are stable in HTTP, drafts and SystemJS previews.
const path = require('node:path');
const root = path.resolve(__dirname, '../assets');
const gameplay = path.join(root, 'config/gameplay');
const suitNames = ['four-suit-cards', 'suit-expedition', 'suit-enemies', 'suit-traits'];
const groups = {
    gameplay: ['camp', 'chapter', 'encounters', 'extraction', 'limits', 'rewards'],
    presentation: ['motion', 'sound', 'artwork', 'theme'],
    text: ['texts'],
};
const files = {};
for (const [group, names] of Object.entries(groups))
    for (const name of names) files[name] = path.join(root, 'config', group, name + '.json');
const tableNames = Object.keys(files);
const bundled = require('../assets/config/loading/bundled-tables.json');
for (const [name, resource] of Object.entries(bundled))
    files[name] = path.join(root, 'resources', resource + '.json');
const appearanceFiles = {
    cards: path.join(root, 'config/presentation/classic-card-art.json'),
    rewards: path.join(root, 'config/presentation/spare-parts-art.json'),
};
module.exports = { files, tableNames, gameplay, suitNames, appearanceFiles };
