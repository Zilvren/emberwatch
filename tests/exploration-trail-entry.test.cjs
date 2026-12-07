const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createLoader();
const from = name => load(path.join(__dirname, '../assets/game', name + '.ts'));
from('core/content/CardCatalog').installCatalog(require('../assets/resources/data/cards.json'));
const { GameSession } = from('application/GameSession');
const { SurvivalGame } = from('core/SurvivalGame');
const { generateAshenLabyrinthMap, nextMapNodes } = from('core/content/ExpeditionMap');
const { ASHEN_LABYRINTH_SCENARIO: scenario } = from('core/content/GameScenario');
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
        assert.ok(map.choices.length >= 3, 'a pre-generated fork can have up to three legal exits');
    }
    const point = asset('prefabs/ui/RoutePoint.prefab').find(component => component.labyrinthFrames);
    assert.deepEqual(point.labyrinthFrames.map(f => f.__uuid__),
        ['blades.png', 'guardian.png', 'fire.png', 'lens.png'].map(frame));
});

test('a normal departure pre-generates a branching map and renders fog-of-war category choices', () => {
    const session = new GameSession(17);
    assert.ok(session.execute({ type: 'start', tier: 'standard' }).ok);
    const fresh = session.game.exportState();
    assert.equal(fresh.expeditionMap.mode, undefined);
    assert.equal(fresh.expeditionMap.stage, 1);
    assert.deepEqual(fresh.expeditionMap, generateAshenLabyrinthMap(17, 1, scenario.nodes, 1));
    const game = SurvivalGame.fromState(fresh);
    const frame = visibleRouteMap(game);
    assert.deepEqual(frame.choices.map(c => c.action), ['enter-threshold']);
    assert.equal(frame.choices[0].icon, 'scavenge');
    assert.equal(frame.choices[0].title, '搜刮');
    assert.equal(frame.choices[0].detail, '');
    assert.equal(frame.choices[0].emblem, undefined);
    assert.equal(frame.edges.length, 0);
    assert.ok(frame.points.every(p => ['threshold', 'lampCourt'].includes(p.id) || p.icon === 'rest'));
    assert.deepEqual(game.exportState(), fresh);
    assert.ok(game.enterNode('threshold').ok);
    assert.ok(game.discover(null).ok);
    const reward = structuredClone(game.expeditionMap.deferredRewards);
    const resumed = SurvivalGame.fromState(game.exportState());
    const next = visibleRouteMap(resumed);
    const byId = new Map(resumed.expeditionMap.points.map(p => [p.id, p]));
    const expectedExits = [...resumed.expeditionMap.points[0].next].sort((a, b) => byId.get(a).lane - byId.get(b).lane);
    assert.deepEqual(next.choices.map(c => c.action), expectedExits.map(id => 'enter-' + id));
    assert.ok(next.choices.length >= 2 && next.choices.length <= 3);
    assert.ok(next.choices.every(c => c.emblem === undefined && c.detail === '' && ['战斗', '精英', '首领', '休息', '搜刮'].includes(c.title)));
    assert.ok(next.points.find(p => p.id === 'threshold').resumeRewards);
    assert.ok(resumed.enterNode('threshold').ok);
    assert.deepEqual(resumed.rewards, reward);
});

test('pre-generated branching maps produce 1 to 3 legal exits and lane-ordered category choices', () => {
    const exitCounts = new Set();
    for (let seed = 1; seed <= 64; seed++) {
        const session = new GameSession(seed);
        assert.ok(session.execute({ type: 'start', tier: 'standard' }).ok);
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
