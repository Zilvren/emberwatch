const path = require('node:path');
const fs = require('node:fs');
const { ts } = require('../load-ts.cjs');
const { tableNames, files, gameplay, appearanceFiles } = require('../config-paths.cjs');

const game = path.resolve(__dirname, '../../assets/game');
const content = path.join(game, 'core/content');
const modules = {
    professions: 'Professions',
    'map-state': '../systems/ExtractionMapState',
    'map-queries': '../queries/ExplorationQueries',
    'suit-expedition-rules': 'SuitExpedition',
    'entry-tiers': 'EntryTiers',
    'terrace-model': '../../presentation/map/ExtractionMapViewModel',
    'terrace-layout': '../../presentation/map/TerraceLayout',
    'terrace-canopy': '../../presentation/map/TerraceCanopy',
    'portrait-layout': '../../presentation/map/PortraitMapLayout',
    'illustration-catalog': '../../presentation/IllustrationCatalog',
    'battle-window': '../../presentation/ui/BattleWindowLayout',
    'magician-readout': '../../presentation/ui/MagicianReadoutModel',
    'shoulder-poses': '../../presentation/actors/ShoulderComposition',
    catalog: 'CardCatalog',
    'suit-cards': 'SuitCards',
    'suit-face': '../../presentation/cards/SuitFace',
    'tooltip-layout': '../../presentation/cards/CardTooltipLayout',
    'interface-text': '../../presentation/InterfaceText',
    'game-text': 'GameText',
    'card-text': 'CardText',
    'world-text': 'WorldText',
    'rule-text': 'RuleText',
    'encounter-patterns': 'EncounterPatterns',
    'encounter-orders': 'EncounterOrders',
    'encounter-readout': 'EncounterReadout',
    'card-motion': '../../presentation/cards/CardMotionCurves',
    'card-dye': '../../presentation/effects/CardDyeMotion',
    'dye-paper': '../../presentation/effects/DyePaper',
    'vital-timeline': '../../presentation/effects/VitalTimeline',
    'damage-number-motion': '../../presentation/effects/DamageNumberMotion',
    'status-motion': '../../presentation/effects/StatusMotion',
    'guard-motion': '../../presentation/effects/GuardMotion',
    'intent-motion': '../../presentation/effects/IntentMotion',
    'turn-banner-motion': '../../presentation/effects/TurnBannerMotion',
    'title-motion': '../../presentation/effects/TitleMotion',
    'title-dust-atlas': '../../presentation/effects/TitleDust',
    'victory-motion': '../../presentation/effects/VictoryMotion',
    'reward-art': '../../presentation/effects/RewardArt',
    'reward-glow': '../../presentation/effects/RewardGlow',
    'light-brush': '../../presentation/effects/LightBrush',
    'gold-trails': '../../presentation/effects/GoldTrails',
    'scarlet-veil': '../../presentation/effects/ScarletVeil',
    'branch-wind': '../../presentation/effects/BranchWind',
    'defeat-motion': '../../presentation/effects/DefeatMotion',
    'healing-motion': '../../presentation/effects/HealingMotion',
    'strike-motion': '../../presentation/effects/StrikeMotion',
    'breakthrough-motion': '../../presentation/effects/BreakthroughMotion',
    'strike-series': '../../presentation/effects/StrikeSeries',
    'card-types': 'CardTypes',
    'immutable-data': 'ImmutableData',
    recipes: 'RecipeCatalog',
    'fist-cards': 'FistCards',
    'labyrinth-enemies': 'LabyrinthEnemies',
    'enemy-catalog': 'EnemyCatalog',
    'extraction-map': 'ExtractionMap',
    'expedition-relics': 'ExpeditionRelics',
    'gate-camp': 'GateCamp',
    'inner-passages': 'InnerPassages',
    'relic-chest-placement': 'RelicChestPlacement',
    'rules-types': '../RulesTypes',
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
for (const [name, group] of Object.entries({
    'suit-expedition': 'gameplay',
    'suit-enemies': 'gameplay',
    terrace: 'presentation',
    'shoulder-composition': 'presentation',
    'battle-hud': 'presentation',
    'battle-breeze': 'presentation',
    'actor-atlases': 'catalogs',
    'title-dust': 'catalogs',
    'media-directories': 'catalogs',
})) {
    const url = '/shared/' + name + '.js';
    urls.set(path.resolve(game, '../config', group, name + '.json'), url);
    tables.set(url, name);
}

const appearances = new Map();
for (const file of Object.values(appearanceFiles)) {
    const url = '/shared/' + path.basename(file) + '.js';
    appearances.set(url, file);
    urls.set(file, url);
}

// Use the same working copy as the editor, including in isolated test projects.
const suitTable = path.resolve(gameplay, 'four-suit-cards.json');
const suitUrl = '/shared/four-suit-cards.js';
urls.set(suitTable, suitUrl);

// Transpile only explicitly shared sources. Resolve relative imports after type erasure.
function sharedSource(url, resources) {
    if (url === '/shared/title-window-shader.js') {
        // Reuse the native fragment functions, leaving Cocos inputs and uniforms to the host.
        const effect = fs.readFileSync(path.resolve(game, '../resources/art/title-window.effect'), 'utf8');
        const code = effect.match(/float skySeed\([\s\S]+?(?=vec4 frag\(\))/);
        if (!code || !code[0].includes('vec3 titleWindow(')) throw Error('缺少标题窗景着色器');
        return 'export default ' + JSON.stringify(code[0]) + ';';
    }
    if (appearances.has(url))
        return (
            'export default ' +
            JSON.stringify(JSON.parse(fs.readFileSync(appearances.get(url), 'utf8'))) +
            ';'
        );
    if (url === suitUrl)
        return (
            'export default ' +
            JSON.stringify(
                JSON.parse(fs.readFileSync(resources['four-suit-cards']?.file ?? suitTable, 'utf8'))
            ) +
            ';'
        );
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
