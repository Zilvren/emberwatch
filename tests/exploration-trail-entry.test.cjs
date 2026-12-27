const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const load = require('./fixtures/archived-cards.cjs').createGameLoader();
const from = name => load(path.join(__dirname, '../assets/game', name + '.ts'));
from('core/content/CardCatalog').installCatalog(require('../assets/resources/data/cards.json'));
const { GameSession } = from('application/GameSession');
const { SurvivalGame } = from('core/SurvivalGame');
const { generateAshenLabyrinthMap, nextMapNodes } = from('core/content/ExpeditionMap');
const { ASHEN_LABYRINTH_SCENARIO: scenario } = from('core/content/GameScenario');
const { visibleRouteMap } = from('presentation/map/RouteMapModel');
const { buildParchmentMapView } = from('presentation/map/ExtractionMapViewModel');

test('both shipped map prefabs bind the painted map and the shared native choice glyphs', () => {
    const asset = file => JSON.parse(fs.readFileSync(path.join(__dirname, '../assets', file), 'utf8'));
    const frame = file => asset('ashen-labyrinth/interface/trail-' + file + '.meta').subMetas.f9941.uuid;
    for (const name of ['RouteMapPanel', 'RouteMapPopup']) {
        const prefab = asset('prefabs/ui/' + name + '.prefab');
        const map = prefab.find(component => component.chooser && component.atlas);
        assert.ok(map, name + ' must bind the central chooser');
        assert.equal(prefab[map.atlas.__id__]._spriteFrame.__uuid__, frame('court.jpg'));
        assert.equal(prefab[map.chooser.__id__]._name, 'TrailChoices');
        assert.equal(map.choices.length, map.choiceIcons.length);
        assert.ok(map.choices.length >= 3, 'a pre-generated fork can have up to three legal exits');
    }
    const point = asset('prefabs/ui/RoutePoint.prefab').find(component => component.labyrinthFrames);
    assert.deepEqual(point.labyrinthFrames.map(f => f.__uuid__),
        ['blades.png', 'guardian.png', 'fire.png', 'lens.png'].map(frame));
});

test('a normal departure generates the 70-node extraction map with inner passages and projects parchment view state', () => {
    const session = new GameSession(17);
    assert.ok(session.execute({ type: 'start', tier: 'standard' }).ok);
    const fresh = session.game.exportState();
    assert.equal(fresh.expeditionMap, null);
    assert.ok(fresh.extractionMap);
    assert.equal(fresh.extractionMap.stage, 1);
    assert.equal(fresh.extractionMap.map.version, 4);
    assert.equal(fresh.extractionMap.map.nodes.length, 70);

    const game = SurvivalGame.fromState(fresh);
    assert.deepEqual(game.exportState(), fresh);

    const view = buildParchmentMapView(game, '', 1440, 900, false);
    assert.ok(view);
    assert.equal(view.nodes.length, fresh.extractionMap.map.nodes.length);
    const expectedFogCount = fresh.extractionMap.map.bossDegree === 3 ? 9 : 8;
    assert.equal(view.fogClouds.length, expectedFogCount);
    assert.ok(view.fogClouds.some((c) => c.rifts.length === 1));
    assert.ok(view.nodes.some((n) => n.reachable && n.actionId.startsWith('enter-')));
    assert.equal(view.gates.length, 1);
});

test('legacy pre-generated branching maps still load and project 1 to 3 lane-ordered choices', () => {
    const exitCounts = new Set();
    for (let seed = 1; seed <= 16; seed++) {
        const session = new GameSession(seed);
        assert.ok(session.execute({ type: 'start', tier: 'standard' }).ok);
        session.game.extractionMap = null;
        session.game.expeditionMap = generateAshenLabyrinthMap(seed, 1, scenario.nodes, 1);
        const map = session.view.expeditionMap;
        for (const point of map.points) {
            if (point.id === 'lampCourt') assert.equal(point.next.length, 0);
            else {
                assert.ok(point.next.length >= 1 && point.next.length <= 3);
                exitCounts.add(point.next.length);
            }
        }
        assert.ok(session.execute({ type: 'enter-node', id: 'threshold' }).ok);
        assert.ok(session.execute({ type: 'discover', kind: null }).ok);
        const view = visibleRouteMap(session.view);
        const byId = new Map(map.points.map(p => [p.id, p]));
        const lanes = view.choices.map(c => byId.get(c.action.slice(6)).lane);
        assert.deepEqual(lanes, [...lanes].sort((a, b) => a - b));
        assert.deepEqual(new Set(view.choices.map(c => c.action.slice(6))), new Set(nextMapNodes(map, 'threshold')));
    }
    assert.deepEqual([...exitCounts].sort((a, b) => a - b), [1, 2, 3]);
});
