const path = require('node:path');
const fs = require('node:fs');
const { ts } = require('../load-ts.cjs');
const { tableNames, files, gameplay, appearanceFiles } = require('../config-paths.cjs');

const game = path.resolve(__dirname, '../../assets/game');
const content = path.join(game, 'core/content');
const modules = {
    catalog: 'CardCatalog',
    'suit-cards': 'SuitCards',
    'suit-face': '../../presentation/cards/SuitFace',
    'interface-text': '../../presentation/InterfaceText',
    'game-text': 'GameText',
    'card-text': 'CardText',
    'world-text': 'WorldText',
    'rule-text': 'RuleText',
    'card-motion': '../../presentation/cards/CardMotionCurves',
    'card-types': 'CardTypes',
    'immutable-data': 'ImmutableData',
    recipes: 'RecipeCatalog',
    'fist-cards': 'FistCards',
    'labyrinth-enemies': 'LabyrinthEnemies',
    'enemy-catalog': 'EnemyCatalog',
    'extraction-map': 'ExtractionMap',
    random: '../Random',
    'card-appearance': '../../presentation/cards/CardAppearance',
    'card-view': '../../presentation/cards/CardViewModel',
    'curtain-model': '../../presentation/cards/CurtainModel',
};
const paths = new Map(
    Object.entries(modules).map(([key, file]) => [
        '/shared/' + key + '.js',
        path.resolve(content, file + '.ts'),
    ])
);
const urls = new Map([...paths].map(([url, file]) => [file, url]));
const tables = new Map(tableNames.map((name) => ['/shared/' + name + '.js', name]));
for (const [url, name] of tables) urls.set(files[name], url);

const appearances = new Map();
for (const file of Object.values(appearanceFiles)) {
    const url = '/shared/' + path.basename(file) + '.js';
    appearances.set(url, file);
    urls.set(file, url);
}

// Read-only game data. The legacy workshop edits only the catalog it can validate.
const suitTable = path.resolve(gameplay, 'four-suit-cards.json');
const suitUrl = '/shared/four-suit-cards.js';
urls.set(suitTable, suitUrl);

// Transpile only explicitly shared sources. Resolve relative imports after type erasure.
function sharedSource(url, resources) {
    if (appearances.has(url)) return 'export default ' + JSON.stringify(JSON.parse(fs.readFileSync(appearances.get(url), 'utf8'))) + ';';
    if (url === suitUrl) return 'export default ' + JSON.stringify(JSON.parse(fs.readFileSync(suitTable, 'utf8'))) + ';';
    const table = tables.get(url);
    if (table)
        return (
            'export default ' +
            JSON.stringify(JSON.parse(fs.readFileSync(resources[table].file, 'utf8'))) +
            ';'
        );
    const file = paths.get(url);
    if (!file) return null;
    const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
        compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ES2020 },
    });
    return outputText.replace(/from ['"](\.[^'"]+)['"]/g, (_, relative) => {
        const target = path.resolve(
            path.dirname(file),
            relative + (relative.endsWith('.json') ? '' : '.ts')
        );
        if (!urls.has(target)) throw new Error('未开放的工坊依赖 ' + relative);
        return "from '" + urls.get(target) + "'";
    });
}
module.exports = { sharedSource };
