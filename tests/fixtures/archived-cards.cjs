// These historical card, replay and migration tests require the former roster. It is registered
// explicitly in an isolated test graph only. Neither Pink nor the production Node loader imports it.
const path = require('node:path');
const engine = require('../../tools/load-ts.cjs');
const { files } = require('../../tools/config-paths.cjs');
const game = path.resolve(__dirname, '../../assets/game');
const styles = require('../../assets/config/compatibility/classic-v1.json');
const oldStock = require('./retired-supplies.json');
const oldRewards = () => ({ ...require(files.rewards), supplyChoices: { battle: 1, field: 1 } });

// Rebuild the archived chapter only for its regression scenarios. The old reader
// also depends on the original ordering of the published card definitions.
function archivedCatalog(current = require(files.cards)) {
    const catalog = structuredClone(current);
    const stockStart = catalog.cards.findIndex(c => c.role === 'supply');
    if (stockStart >= 0 && !catalog.cards.some(c => c.id === oldStock[0].id)) {
        catalog.cards = catalog.cards.filter(c => c.role !== 'supply');
        catalog.cards.splice(stockStart, 0, ...structuredClone(oldStock));
    }
    const retired = [
        ...require('./retired-chapter-cards.json'),
        ...require('../../assets/config/gameplay/previous-warrior-cards.json'),
    ];
    const order = ['attack', 'dodge', ...Object.keys(styles), 'card_1'];
    order.splice(order.indexOf('slash'), 0, 'cash');
    const originals = new Map(catalog.cards.map((c) => [c.id, c]));
    for (const row of retired)
        originals.set(row.id, { ...structuredClone(row), ...styles[row.id] });
    catalog.cards = [
        ...order.map((id) => originals.get(id)),
        ...catalog.cards.filter((c) => !order.includes(c.id)),
    ];
    catalog.fixedReward = 'heavy';
    catalog.labyrinth.starter = { lab_throw_stone: 4, lab_guard_vitals: 4 };
    catalog.labyrinth.warriorSharedStarter = false;
    catalog.labyrinth.warriorExtras = { ...catalog.labyrinth.starter, lab_blood_erosion: 1 };
    return catalog;
}
function archivedTables() {
    const tables = require('../../tools/check-content.cjs').readTables();
    tables.cards = archivedCatalog(tables.cards);
    tables.rewards.supplyChoices = oldRewards().supplyChoices;
    return tables;
}

function archive(load, chapter) {
    const core = (name) => load(path.join(game, name + '.ts'));
    const scenarios = core('core/content/GameScenario');
    const { surfaceTitles, ...definition } = chapter;
    const fixture = scenarios.registerScenario({
        ...definition,
        routeDescriptions: scenarios.FOUR_SUIT_SCENARIO.routeDescriptions,
        enemies: core('core/content/LabyrinthEnemies').LABYRINTH_ENEMIES,
    });
    const { GameSession } = core('application/GameSession');
    const { SurvivalGame } = core('core/SurvivalGame');
    class ArchivedSession extends GameSession {
        constructor(seed, store, scenario = fixture, ...rest) {
            super(seed, store, scenario, ...rest);
        }
    }
    class ArchivedRun extends SurvivalGame {
        constructor(seed, scenario = fixture, ...rest) {
            super(seed, scenario, ...rest);
        }
    }
    const fixtures = new Map([
        [
            path.join(game, 'presentation/dev/EncounterPreview.ts'),
            load(path.join(__dirname, 'archived-encounter.ts')),
        ],
        [
            path.join(game, 'core/content/GameScenario.ts'),
            { ...scenarios, ASHEN_LABYRINTH_SCENARIO: fixture },
        ],
        [
            path.join(game, 'application/GameSession.ts'),
            { ...core('application/GameSession'), GameSession: ArchivedSession },
        ],
        [
            path.join(game, 'core/SurvivalGame.ts'),
            { ...core('core/SurvivalGame'), SurvivalGame: ArchivedRun },
        ],
    ]);
    return (file) => fixtures.get(path.resolve(file)) ?? load(file);
}
function createLoader(input = new Map()) {
    return archive(engine.createLoader(input), input.get(files.chapter) ?? require(files.chapter));
}
function createGameLoader(options = {}) {
    const load = engine.createLoader(new Map([[files.rewards, oldRewards()]]));
    load(path.join(game, 'core/content/ContentRegistry.ts')).installGameContent(
        archivedCatalog(options.cards), options.enemies ?? require(files.enemies)
    );
    return archive(load, require(files.chapter));
}
module.exports = { archivedCatalog, archivedTables, createLoader, createGameLoader };
