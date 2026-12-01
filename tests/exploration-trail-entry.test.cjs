const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createLoader();
const from = name => load(path.join(__dirname, '../assets/game', name + '.ts'));
from('core/content/CardCatalog').installCatalog(require('../assets/resources/data/cards.json'));
const { GameSession } = from('application/GameSession');
const { SurvivalGame } = from('core/SurvivalGame');
const { generateAshenLabyrinthMap } = from('core/content/ExpeditionMap');
const { ASHEN_LABYRINTH_SCENARIO: scenario } = from('core/content/GameScenario');
const { createExplorationTrail, enterMapRoom, TRAIL_LANDMARKS } = from('core/content/ExplorationTrail');
const { visibleRouteMap } = from('presentation/map/RouteMapModel');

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
        assert.ok(map.choices.length >= 3, 'a saved fork can have three legal exits');
    }
    const point = asset('prefabs/ui/RoutePoint.prefab').find(component => component.labyrinthFrames);
    assert.deepEqual(point.labyrinthFrames.map(f => f.__uuid__),
        ['blades.png', 'guardian.png', 'fire.png', 'lens.png'].map(frame));
});

test('a normal departure and a resumed coordinate map use the same painted entry and legal actions', () => {
    const session = new GameSession(17);
    assert.ok(session.execute({ type: 'start', tier: 'standard' }).ok);
    const fresh = session.game.exportState();
    assert.equal(fresh.expeditionMap.mode, 'trail-v1');
    const old = { ...fresh, expeditionMap: generateAshenLabyrinthMap(17, 1, scenario.nodes) };
    for (const state of [fresh, old]) {
        const game = SurvivalGame.fromState(state);
        const frame = visibleRouteMap(game);
        assert.deepEqual(frame.choices.map(c => c.action), ['enter-threshold']);
        assert.equal(frame.edges.length, 0);
        assert.ok(frame.points.every(p => ['threshold', 'lampCourt'].includes(p.id) || p.icon === 'rest'));
        assert.deepEqual(game.exportState(), state);
        assert.ok(game.enterNode('threshold').ok);
        assert.ok(game.discover(null).ok);
        const reward = structuredClone(game.expeditionMap.deferredRewards);
        const resumed = SurvivalGame.fromState(game.exportState());
        const next = visibleRouteMap(resumed);
        assert.deepEqual(next.choices.map(c => c.action), resumed.expeditionMap.points[0].next.map(id => 'enter-' + id));
        assert.ok(next.points.find(p => p.id === 'threshold').resumeRewards);
        assert.ok(resumed.enterNode('threshold').ok);
        assert.deepEqual(resumed.rewards, reward);
    }
});

test('trail choices stay deterministic, respect streaks across fires and ink only the chosen path', () => {
    for (let seed = 1; seed <= 64; seed++) {
        let map = createExplorationTrail(seed, 1, scenario.nodes);
        let lastOrdinary, searches = 0;
        for (let layer = 1; layer <= 16; layer++) {
            const here = map.points.at(-1), { next } = here;
            const landmark = TRAIL_LANDMARKS.find(p => p.layer === layer);
            if (landmark) assert.deepEqual(next, [landmark.id]);
            else {
                assert.equal(next.length, 2);
                assert.notEqual(next[0], next[1]);
                const types = next.map(id => scenario.nodes[id].type);
                if (layer === 14 || lastOrdinary === 'battle') assert.ok(types.includes('scavenge'));
                else if (searches >= 3) assert.deepEqual(types, ['battle', 'battle']);
            }
            const id = next[(seed + layer) % next.length], type = scenario.nodes[id].type;
            if (!landmark) {
                lastOrdinary = type;
                searches = type === 'scavenge' ? searches + 1 : 0;
            }
            const advanced = enterMapRoom(map, id, scenario.nodes);
            assert.deepEqual(advanced, enterMapRoom(structuredClone(map), id, scenario.nodes));
            assert.deepEqual(advanced.points.at(-2).next, [id]);
            assert.equal(advanced.points.at(-1).layer, layer);
            map = advanced;
        }
        assert.deepEqual(map.points.at(-1).next, []);
    }
});
