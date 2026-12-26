const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const fs = require('node:fs');
const load = require('../tools/load-ts.cjs').createGameLoader();
const from = file => load(path.resolve(__dirname, '../assets/game', file + '.ts'));
const { SurvivalGame } = from('core/SurvivalGame');
const { FOUR_SUIT_SCENARIO, ASHEN_LABYRINTH_SCENARIO } = from('core/content/GameScenario');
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

test('each die roll strip is padded and all four faces meet at the same silhouette', () => {
    const { PNG } = require('../tools/spine/bestiary-assets.cjs');
    const { resource, columns, tileSize, inset, framesPerFace, contacts, shadow } = relicArt.four_suit_die_roll;
    const image = PNG.sync.read(fs.readFileSync(path.join(__dirname, '../assets/resources', resource + '.png')));
    assert.equal(framesPerFace % 2, 0);
    assert.equal(contacts.length, 4);
    assert.ok(contacts.every((frame, i) => frame > (contacts[i - 1] ?? 0) && frame < framesPerFace));
    const mid = framesPerFace / 2;
    assert.ok(shadow.y >= Math.ceil(framesPerFace * SUITS.length / columns) * tileSize);
    assert.ok(shadow.x + shadow.width <= image.width && shadow.y + shadow.height <= image.height);
    const center = (shadow.y + shadow.height / 2) * image.width + shadow.x + shadow.width / 2;
    assert.ok(image.data[center * 4 + 3] > 0, 'missing contact shadow');
    const outline = new Uint8Array(tileSize * tileSize);
    for (let i = 0; i < framesPerFace * SUITS.length; i++) {
        const left = (i % columns) * tileSize;
        const top = Math.floor(i / columns) * tileSize;
        assert.ok(left + tileSize <= image.width && top + tileSize <= image.height);
        let visible = 0;
        for (let y = 0; y < tileSize; y++) {
            for (let x = 0; x < tileSize; x++) {
                const alpha = image.data[((top + y) * image.width + left + x) * 4 + 3];
                if (alpha > 4) {
                    visible++;
                    assert.ok(Math.min(x, y, tileSize - 1 - x, tileSize - 1 - y) > inset, 'clipped frame ' + i);
                }
                if (i % framesPerFace !== mid) continue;
                const pixel = y * tileSize + x;
                if (i === mid) outline[pixel] = alpha;
                else assert.ok(Math.abs(outline[pixel] - alpha) <= 1, 'discontinuous midpoint');
            }
        }
        assert.ok(visible > 0, 'missing frame ' + i);
    }
});

test('the four die impacts decay and leave the settled face silent before the deal', () => {
    const { dieClips } = from('presentation/audio/DieRollAudio');
    const { files, mix } = require('../assets/config/presentation/sound.json');
    const roll = relicArt.four_suit_die_roll;
    assert.equal(dieClips.length, roll.contacts.length);
    let lastEnergy = Infinity;
    for (const [index, key] of dieClips.entries()) {
        const wave = fs.readFileSync(path.join(__dirname, '../assets/resources/audio', files[key]));
        assert.equal(wave.toString('ascii', 8, 16), 'WAVEfmt ');
        assert.equal(wave.readUInt16LE(20), 1); // PCM
        assert.equal(wave.readUInt16LE(34), 16);
        const data = wave.indexOf('data', 36);
        assert.ok(data >= 36);
        const bytes = wave.readUInt32LE(data + 4);
        const next = roll.contacts[index + 1] ?? roll.framesPerFace;
        const gap = (next - roll.contacts[index]) / roll.fps;
        const tail = data + 8 + gap * wave.readUInt32LE(28);
        // A faint room reflection may overlap the next strike, never the reveal.
        if (next === roll.framesPerFace) assert.ok(data + 8 + bytes <= tail);
        let energy = 0;
        for (let i = data + 8; i < data + 8 + bytes; i += 2) {
            const sample = wave.readInt16LE(i) * mix[key] / 32768;
            if (i >= tail) assert.ok(Math.abs(sample) < 0.001, key + ' tail exceeds -60 dBFS');
            energy += sample ** 2;
        }
        assert.ok(energy > 0 && energy < lastEnergy, key);
        lastEnergy = energy;
    }
    assert.ok(roll.windupSeconds > 0 && roll.settleSeconds > 0);
    assert.ok(mix.dieFadeOut < (roll.framesPerFace - roll.contacts.at(-1)) / roll.fps);
    assert.ok(mix.dieFadeIn < roll.revealSeconds + roll.holdSeconds + roll.fadeSeconds);
});

test('every result is a solid black suit with transparent space around it', () => {
    const { PNG } = require('../tools/spine/bestiary-assets.cjs');
    const { resource, columns, tileSize, inset } = relicArt.four_suit_die_result;
    const { data, width } = PNG.sync.read(fs.readFileSync(path.join(__dirname, '../assets/resources', resource + '.png')));
    for (let i = 0; i < SUITS.length; i++) {
        const left = (i % columns) * tileSize;
        const top = Math.floor(i / columns) * tileSize;
        let filled = 0, black = 0;
        for (let y = 0; y < tileSize; y++) {
            for (let x = 0; x < tileSize; x++) {
                const pos = 4 * ((top + y) * width + left + x);
                if (!data[pos + 3]) continue;
                assert.equal(data[pos], data[pos + 1]);
                assert.equal(data[pos], data[pos + 2]);
                if (data[pos] === 0) black++;
                assert.ok(Math.min(x, y, tileSize - 1 - x, tileSize - 1 - y) >= inset);
                filled++;
            }
        }
        assert.ok(filled > tileSize * tileSize * .15, 'missing suit ' + SUITS[i]);
        assert.ok(black > filled * .8, 'the face must stay black under the bevel');
    }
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
    assert.deepEqual(ids(new SurvivalGame(17, ASHEN_LABYRINTH_SCENARIO)), []);
});

test('a carried camp relic can be consumed at return while the intrinsic die remains owned', () => {
    const game = new SurvivalGame(17, FOUR_SUIT_SCENARIO);
    game.supplies = 30;
    ok(game.buyCampRelic('keeper_watch'));
    ok(game.start('standard', 'keeper_watch'));
    assert.deepEqual(ids(game), ['four_suit_die']);
    assert.equal(game.carriedRelic, 'keeper_watch');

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
    assert.equal(loaded.carriedRelic, undefined);
    assert.equal(loaded.storedRelics?.keeper_watch, undefined);
    assert.deepEqual(ids(loaded), ['four_suit_die']);
    assert.deepEqual(ids(SurvivalGame.fromState(loaded.exportState())), ['four_suit_die']);
});
