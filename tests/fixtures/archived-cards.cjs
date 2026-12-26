// These historical card, replay and migration tests require the former roster. It is registered
// explicitly in an isolated test graph only. Neither Pink nor the production Node loader imports it.
const path = require('node:path');
const engine = require('../../tools/load-ts.cjs');
const { files } = require('../../tools/config-paths.cjs');
const game = path.resolve(__dirname, '../../assets/game');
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
function createGameLoader(options) {
    return archive(engine.createGameLoader(options), require(files.chapter));
}
module.exports = { createLoader, createGameLoader };
