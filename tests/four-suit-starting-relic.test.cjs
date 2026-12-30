const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const fs = require('node:fs');
const load = require('../tools/load-ts.cjs').createGameLoader();
const from = file => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
const { SurvivalGame } = from('core/SurvivalGame');
const { FOUR_SUIT_SCENARIO } = from('core/content/GameScenario');
const { campRelic } = from('core/content/GateCamp');
const { SUITS } = from('core/content/SuitCards');
const relicArt = require('../assets/config/presentation/starting-relic-art.json');

const ids = game => game.startingRelics.map(relic => relic.id);
const ok = result => assert.ok(result.ok, result.message);

test('the starting relic atlas contains a padded view for each real suit', () => {
    const art = relicArt.four_suit_die;
    assert.deepEqual(art.faces, SUITS);
    const image = fs.readFileSync(path.join(__dirname, '../assets/resources', art.resource + '.png'));
    assert.equal(image.readUInt32BE(16), art.columns * art.tileSize);
    assert.equal(image.readUInt32BE(20), Math.ceil(art.faces.length / art.columns) * art.tileSize);
    assert.ok(art.inset > 0 && art.inset * 2 < art.tileSize);
});

test('the HUD and card faces share the warrior emblem and can switch back to any die face', async () => {
    const { ts } = require('../tools/load-ts.cjs');
    const Module = require('node:module');
    const filename = path.resolve(__dirname, '../assets/game/presentation/ui/StartingRelicArt.ts');
    const renderer = new Module(filename, module);
    const requests = [];
    const sheet = { addRef() {} };
    const heart = { addRef() {} };
    const heartPath = relicArt.arsenal_heart.resource + '/spriteFrame';
    renderer.require = (id) => {
        if (id === 'cc') return { SpriteFrame: class {}, resources: {
            load(resource, type, done) { requests.push(resource); done(null, resource === heartPath ? heart : sheet); },
        } };
        if (id.endsWith('/CardFaceAssets')) return {
            sliceAtlasFrame(source, x, y, width, height) {
                assert.equal(source, sheet);
                return { x, y, width, height };
            },
        };
        if (id.endsWith('/SuitCards')) return { SUITS };
        if (id.endsWith('/Palette')) return {};
        if (id.endsWith('/starting-relic-art.json')) return relicArt;
        throw Error(id);
    };
    renderer._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
        compilerOptions: {module: ts.ModuleKind.CommonJS, esModuleInterop:true},
    }).outputText, filename);
    const { prepareStartingRelicArt, startingRelicFrame, showStartingRelic } = renderer.exports;
    await Promise.all([prepareStartingRelicArt(), prepareStartingRelicArt()]);
    const spec = relicArt.four_suit_die;
    assert.deepEqual(requests, [spec.resource + '/spriteFrame', heartPath]);
    const icon = {};
    showStartingRelic(icon, 'arsenal_heart');
    assert.equal(icon.spriteFrame, heart);
    assert.equal(startingRelicFrame('arsenal_heart'), heart);
    for (const [i, suit] of SUITS.entries()) {
        const frame = startingRelicFrame('four_suit_die', suit);
        assert.equal(frame.name, 'four_suit_die_' + suit);
        assert.equal(frame.x, (i % spec.columns) * spec.tileSize + spec.inset);
        assert.equal(frame.y, Math.floor(i / spec.columns) * spec.tileSize + spec.inset);
        assert.equal(frame.width, spec.tileSize - 2 * spec.inset);
        assert.equal(frame.height, frame.width);
        assert.equal(startingRelicFrame('four_suit_die', suit), frame);
        showStartingRelic(icon, 'four_suit_die', suit);
        assert.equal(icon.spriteFrame, frame);
    }
});

test('turn results and save restoration do not depend on a presentation clock', () => {
    const game = new SurvivalGame(17, FOUR_SUIT_SCENARIO);
    ok(game.start('standard'));
    ok(game.startPreviewEncounter('s01'));
    for (let turn = 1; turn <= 3; turn++) {
        assert.equal(game.battle.turn, turn);
        const suit = game.battle.suit;
        assert.ok(SUITS.includes(suit.face));
        assert.ok(suit.lit.includes(suit.face));
        const loaded = SurvivalGame.fromState(game.exportState());
        assert.deepEqual(loaded.battle.suit, suit);
        if (turn < 3) {
            ok(game.endTurn());
            ok(loaded.endTurn());
            assert.deepEqual(loaded.battle.suit, game.battle.suit);
        }
    }
});

test('a legacy empty wager wheel resumes on its saved face without replaying the roll or bet', () => {
    const game = new SurvivalGame(17, FOUR_SUIT_SCENARIO);
    ok(game.start('standard'));
    ok(game.startPreviewEncounter('s01'));
    const save = game.exportState();
    const s = save.battle.suit;
    Object.assign(s, { gamble: true, lit: [], powers: ['suit_67'], pot: 9, wagerSerial: 1,
        ticket: { id: 1, colors: ['♠'], entries: [{kind: 'manual', amount: 3}], riders: [], rescues: 0 } });
    const restored = SurvivalGame.fromState(save).exportState();
    assert.deepEqual(s.lit, []);
    const expected = structuredClone(save);
    expected.battle.suit.lit = [s.face];
    assert.deepEqual(restored,expected);
    assert.deepEqual(SurvivalGame.fromState(restored).exportState(),restored);
    s.gamble = false;
    assert.throws(()=>SurvivalGame.fromState(save));
});

test('an old 封盘 choice survives save and restore, then expires without another grant', () => {
    const g = new SurvivalGame(17, FOUR_SUIT_SCENARIO);
    ok(g.start('standard'));
    ok(g.startPreviewEncounter('s01'));
    const before = g.exportState();
    before.battle.suit.nextExtra = 1;
    const restored = SurvivalGame.fromState(before);
    ok(restored.endTurn());
    const offered = restored.battle.suit.choice;
    assert.equal(offered.options.length, 3);
    assert.equal(restored.battle.suit.nextExtra, 0);
    const resumed = SurvivalGame.fromState(restored.exportState());
    const selected = offered.options[0].id;
    ok(resumed.resolveCombatChoice(selected));
    assert.deepEqual(resumed.battle.suit.turn.extra, [selected]);
    ok(resumed.endTurn());
    assert.deepEqual(resumed.battle.suit.turn.extra, []);
    assert.ok(!resumed.battle.suit.choice);
});

test('wager powers apply immediately, serialize once and keep all active suit state', () => {
    const game = new SurvivalGame(17, FOUR_SUIT_SCENARIO);
    ok(game.start('standard'));
    game.cards[0].kind='suit_67';
    ok(game.startPreviewEncounter('s01'));
    const {hand,draw,suit:s}=game.battle;
    const i=draw.findIndex(c=>c.kind==='suit_67');
    if(i>=0)[hand[0],draw[i]]=[draw[i],hand[0]];
    s.lit=[...SUITS];
    s.turn.credit=2;
    s.turn.wheels=['suit_54'];
    s.turn.extra=[SUITS.find(suit=>suit!==s.face)];
    ok(game.play(hand.find(c=>c.kind==='suit_67').id));
    assert.equal(s.choice,undefined);
    assert.deepEqual(s.powers,['suit_67']);
    const restored=SurvivalGame.fromState(game.exportState());
    assert.equal(restored.resolveCombatChoice('enter').ok,false);
    const resumed=SurvivalGame.fromState(restored.exportState()).battle.suit;
    assert.equal(resumed.gamble,true);
    assert.deepEqual(resumed.powers,['suit_67']);
    assert.deepEqual(resumed.lit,SUITS);
    assert.equal(resumed.turn.credit,2);
    assert.deepEqual(resumed.turn.extra,s.turn.extra);
    assert.deepEqual(resumed.turn.wheels,s.turn.wheels);
});

test('the four-suit profession owns its die from creation and after loading or restarting a save', () => {
    const game = new SurvivalGame(17, FOUR_SUIT_SCENARIO);
    assert.deepEqual(ids(game), ['four_suit_die']);
    assert.equal(game.phase, 'shelter');
    assert.equal(campRelic('four_suit_die'), undefined);
    assert.equal(game.buyCampRelic('four_suit_die').ok, false);
    const loaded = SurvivalGame.fromState(game.exportState());
    assert.deepEqual(ids(loaded), ['four_suit_die']);
    loaded.reset();
    assert.deepEqual(ids(loaded), ['four_suit_die']);
    ok(loaded.start('standard'));
    ok(loaded.startPreviewEncounter('s01'));
    assert.ok(loaded.battle.suit);
    assert.deepEqual(ids(new SurvivalGame(17)), ['four_suit_die']);
});

test('a carried camp relic can be consumed at return while the intrinsic die remains owned', () => {
    const game = new SurvivalGame(17, FOUR_SUIT_SCENARIO);
    game.supplies = 30;
    game.storedRelics = { keeper_watch: 1 };
    ok(game.start('standard', 'keeper_watch'));
    assert.deepEqual(ids(game), ['four_suit_die']);
    assert.deepEqual(game.carriedRelics, ['keeper_watch']);

    // A validated post-boss checkpoint exercises the normal return boundary.
    const save = game.exportState();
    const ext = save.extractionMap;
    const boss = ext.map.bossNodeId;
    ext.currentNodeId = boss;
    ext.activeNode = null;
    ext.bossDefeated = true;
    if (!ext.revealedSectors.includes(ext.map.coreSectorId)) ext.revealedSectors.push(ext.map.coreSectorId);
    if (!ext.exploredNodeIds.includes(boss)) ext.exploredNodeIds.push(boss);
    if (!ext.clearedNodeIds.includes(boss)) ext.clearedNodeIds.push(boss);
    save.fixedDone = true;
    const loaded = SurvivalGame.fromState(save);
    ok(loaded.chooseMapExit('camp'));
    assert.equal(loaded.phase, 'shelter');
    assert.deepEqual(loaded.carriedRelics, []);
    assert.equal(loaded.storedRelics?.keeper_watch, undefined);
    assert.deepEqual(ids(loaded), ['four_suit_die']);
    assert.deepEqual(ids(SurvivalGame.fromState(loaded.exportState())), ['four_suit_die']);
});
