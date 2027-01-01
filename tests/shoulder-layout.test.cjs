const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { createLoader } = require('../tools/load-ts.cjs');
const { PNG } = require('../tools/spine/bestiary-assets.cjs');
const { enemies, pairs } = require('../assets/config/gameplay/suit-enemies.json');
const { cards } = require('../assets/config/presentation/motion.json');

const asset = (file) => resolve(__dirname, '../assets', file);
const load = createLoader();
const { EXPEDITION_PAINTINGS } = load(asset('game/presentation/IllustrationCatalog.ts'));
const { battleWindowLayout } = load(asset('game/presentation/ui/BattleWindowLayout.ts'));
const { dieDock } = load(asset('game/presentation/ui/MagicianReadoutModel.ts'));
const { battleStatusLayout, battleDeckReadout, stoneRelicLayout } = load(asset('game/presentation/ui/StatusBarLayout.ts'));
const { battleRelicBarLayout, shoulderHero, shoulderOpponent, sculptTiles } = load(
    asset('game/presentation/actors/ShoulderComposition.ts')
);
const hand = JSON.parse(readFileSync(asset('prefabs/cards/HandCard.prefab'), 'utf8'));
const cardHeight = hand[hand[0].data.__id__]._components
    .map((ref) => hand[ref.__id__])
    .find((c) => c.__type__ === 'cc.UITransform')._contentSize.height;

test('all authored enemies have their own complete transparent silhouette and a native frame', () => {
    assert.deepEqual(Object.keys(sculptTiles).sort(), Object.keys(enemies).sort());
    const tiles = Object.values(sculptTiles);
    for (const name of new Set([...EXPEDITION_PAINTINGS, 'hero', ...tiles.map((tile) => tile[0])])) {
        const path = asset('resources/art/shoulder/' + name + '.png');
        const { width, height, data } = PNG.sync.read(readFileSync(path));
        const meta = JSON.parse(readFileSync(path + '.meta', 'utf8'));
        const frame = meta.subMetas.f9941;
        assert.equal(frame.name, 'spriteFrame');
        assert.equal(frame.userData.width, width);
        assert.equal(frame.userData.height, height);
        assert.equal(frame.userData.trimType, 'none');
        if (name === 'hero') {
            assert.equal(width / height, 2 / 3);
            assert.ok(data[3] < 10);
            assert.ok(data[4 * (width * 550 + 480) + 3] > 210);
        }
        const sheet = tiles.filter((tile) => tile[0] === name);
        if (!sheet.length) continue;
        const owners = new Uint8Array(width * height);
        for (const [, left, top, w, h] of sheet) {
            assert.ok(left >= 0 && top >= 0 && left + w <= width && top + h <= height);
            let opaque = 0,
                opaqueEdge = 0;
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const pixel = (top + y) * width + left + x;
                    owners[pixel]++;
                    if (data[pixel * 4 + 3] < 120) continue;
                    opaque++;
                    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) opaqueEdge++;
                }
            }
            assert.ok(opaque > (w * h) / 4, name + ' empty tile');
            assert.equal(opaqueEdge, 0, name + ' cuts a visible edge');
        }
        let missed = 0;
        for (let i = 0; i < owners.length; i++) {
            if (data[i * 4 + 3] > 120 && owners[i] !== 1) missed++;
        }
        assert.equal(missed, 0, name + ' has opaque fragments outside its unique tiles');
    }
});

const windows = [
    [1344, 756],
    [1920, 1080],
    [1440, 900],
    [1024, 768],
    [960, 900],
    [800, 800],
    [768, 1024],
    [412, 732],
    [360, 800],
    [390, 844],
];
test('the battle rail hides save, day, supplies and round while keeping deck and the three utilities clear', () => {
    for (const [width, height] of windows) {
        const f = battleWindowLayout(width, height);
        const grid = battleStatusLayout(f.width);
        assert.equal(grid.round.width, 0);
        assert.equal(grid.utilities.length, 3);
        const [save, day, supplies, hp, deck] = grid.sections;
        assert.equal(save.width, 0);
        assert.equal(day.width, 0);
        assert.equal(supplies.width, 0);
        assert.equal(hp.width, 0);
        const items = [deck, ...grid.utilities];
        for (const [i, item] of items.entries()) {
            const left = item.x - item.width / 2;
            assert.ok(left >= -grid.width / 2 + grid.padding - 0.001);
            assert.ok(item.x + item.width / 2 <= grid.width / 2 - grid.padding + 0.001);
            assert.ok(grid.height / 2 - item.y + item.height / 2 < (f.stacked ? 80 : 62));
            if (i) assert.ok(left > items[i - 1].x + items[i - 1].width / 2);
        }
        for (const button of [deck, ...grid.utilities]) {
            const min = f.stacked ? 74 : 44;
            assert.ok(button.width >= min && button.height >= min);
        }
    }
});

test('the painted deck and three-digit label have disjoint bounds at all supported sizes', () => {
    for (const width of [780, 920, 1024, 1160, 1440, 1920]) {
        const slot = battleStatusLayout(width).sections[4];
        for (const side of [36, 53, 54, 60, 62]) {
            const { icon, iconX, countWidth, countX } = battleDeckReadout(slot.width, Math.min(side, slot.height));
            assert.ok(iconX - icon / 2 >= -slot.width / 2);
            assert.ok(countX - countWidth / 2 >= iconX + icon / 2 + 2);
            assert.ok(countWidth >= (width < 820 ? 24 : 30));
            assert.ok(countX + countWidth / 2 <= slot.width / 2);
        }
    }
});

test('the surface rail aligns relics and navigation and reserves the last button gap', () => {
    for (const width of [960, 1024, 1160, 1440, 1600, 1920]) {
        const grid = battleStatusLayout(width, undefined, true, true);
        const deck = grid.sections[4];
        for (const count of [1, 5, 8, 12, 20]) {
            const bar = stoneRelicLayout(width, 900, count);
            const last = bar.left + (count - 1) * (bar.slotSize + bar.gap) + bar.slotSize * 1.07;
            assert.equal(450 - bar.y, grid.height / 2 - deck.y);
            assert.ok(last < deck.x - deck.width / 2);
            assert.ok(bar.gap > bar.slotSize * 0.07);
            assert.ok(bar.y + bar.slotSize * 0.57 < 450);
        }
    }
});

const magician = PNG.sync.read(readFileSync(asset('resources/art/shoulder/hero.png')));
test('magician portrait clears the original energy orb and closed die', () => {
    for (const [w, h] of [...windows, [1280, 720], [844, 390], [1160, 900], [960, 1240]]) {
        const f = battleWindowLayout(w, h);
        const hero = shoulderHero(f);
        const die = dieDock(f, 97);
        const halfDie = die.closedSide * die.scale / 2;
        const radius = 49 * f.energyScale;
        const top = hero.ground + hero.height;
        assert.ok(hero.painted);
        assert.ok(hero.ground < -f.height / 2 - 5);
        assert.equal(hero.height, hero.width * (magician.height / magician.width));
        if (!f.stacked) {
            const head = .5 - top / f.height;
            assert.ok(head > 0.32 && head < 0.35, w + ' head position');
            assert.equal(f.energyX, -f.width / 2 + 78);
            assert.equal(f.actionY, -f.height / 2 + 222);
        }
        for (let y = 0; y < magician.height; y += 2) {
            const v = top - y / magician.height * hero.height;
            const onDie = Math.abs(v - die.y) <= halfDie;
            if (!onDie && Math.abs(v - f.actionY) > radius) continue;
            for (let x = 0; x < magician.width; x += 2) {
                if (magician.data[(y * magician.width + x) * 4 + 3] < 24) continue;
                const u = hero.x + (x / magician.width - .5) * hero.width;
                if (onDie && Math.abs(u - die.x) <= halfDie)
                    assert.fail(w + 'x' + h + ' die overlap');
                if ((u - f.energyX) ** 2 + (v - f.actionY) ** 2 < radius ** 2)
                    assert.fail(w + 'x' + h + ' energy overlap');
            }
        }
    }
});

test('03B keeps paired enemies right of center and scales normal sculptures independently of hit areas', () => {
    const f = battleWindowLayout(1440, 900);
    for (const [a, b] of pairs) {
        const near = shoulderOpponent(f, a, 0, true);
        const far = shoulderOpponent(f, b, 1, true);
        assert.ok(near.x - near.width / 2 > 0);
        assert.ok(far.ground - near.ground >= 60);
        assert.ok(near.targetHeight > near.height + near.clearance + 30);
        assert.ok(far.targetHeight > far.height + far.clearance + 30);
    }
    const height = id => shoulderOpponent(f, id, 0, false).height;
    assert.ok(Math.abs(height('s01') - 900 * .288 * .90) < .01);
    assert.ok(Math.abs(height('e01') - 900 * .341) < .01);
    assert.ok(Math.abs(height('b05') - 900 * .382) < .01);
});

test('all single, elite, boss and paired targets clear the HUD and the aimed hand', () => {
    const groups = [...Object.keys(enemies).map((id) => [id]), ...pairs];
    for (const [w, h] of windows) {
        const f = battleWindowLayout(w, h);
        const aimedTop =
            f.handY + f.handScale * (cardHeight * cards.hoverScale + cards.hoverLift + cards.aimLift);
        for (const group of groups) {
            const poses = group.map((id, i) => shoulderOpponent(f, id, i, group.length === 2));
            for (const p of poses) {
                const where = w + ' ' + group.join('/');
                assert.ok(p.height > 100 && p.width > 100, where + ' visible size');
                assert.equal(p.vitalsX, p.x, where + ' centered name and health');
                assert.ok(p.vitalsY < p.ground, where + ' meter below enemy');
                assert.ok(p.intentY >= p.ground + p.height + p.clearance + 28 * f.intentScale,
                    where + ' intent above head');
                assert.ok(
                    p.targetWidth >= p.width && p.targetHeight > p.height,
                    where + ' body coverage'
                );
                assert.ok(p.x - p.targetWidth / 2 > -f.width * (.04 + .11 * f.portrait), where + ' hero clearance');
                assert.ok(p.x + p.targetWidth / 2 < f.width / 2, where + ' right margin');
                assert.ok(p.intentY + 53 * f.intentScale <= f.height / 2 - 78, where + ' top strip');
                assert.ok(p.vitalsX + 90 * f.meterScale < f.width / 2, where + ' HP label');
                assert.ok(p.vitalsY - 16 * f.meterScale > aimedTop, where + ' hand vs HP');
                assert.ok(p.ground - 7 > aimedTop, where + ' hand vs target');
                if (f.stacked)
                    assert.ok(p.vitalsY - 16 * f.meterScale > f.actionY + 67 * f.controlScale, where + ' stacked controls');
            }
            if (poses.length === 2) {
                const [front, rear] = poses;
                assert.ok(front.ground < rear.ground);
                assert.ok(front.x + front.targetWidth / 2 + 12 < rear.x - rear.targetWidth / 2);
                assert.ok(front.vitalsX + 90 * f.meterScale < rear.vitalsX - 90 * f.meterScale);
            }
        }
    }
});

test('portrait: the mask and shoulders clear the controls and the nearest live enemy', () => {
    const image = magician;
    for (const height of [900, 960, 1040, 1100, 1200, 1280, 1350, 1460, 1540, 1600, 1650,
        1700, 1780, 1850, 1950, 2078, 2240]) {
        const f = battleWindowLayout(960, height);
        const hero = shoulderHero(f);
        const top = hero.ground + hero.height;
        const meter = 31 * f.meterScale;
        const where = 'height ' + height;
        const relics = battleRelicBarLayout(f);
        assert.ok(relics.y + relics.slotSize / 2 < height / 2 - 78, where + ' relic bar below top bar');
        assert.ok(relics.y - relics.slotSize / 2 > hero.vitalsY + meter, where + ' relic bar above HP');
        assert.ok(hero.vitalsY - meter > top, where + ' HP above hero head');
        assert.ok(hero.vitalsY + meter < height / 2 - 78, where + ' HP below top bar');
        assert.ok(hero.x - hero.width / 2 > -f.pileX + 55 * f.controlScale, where + ' portrait vs draw pile');
        assert.ok(hero.vitalsY - meter > f.pileY + 66 * f.controlScale, where + ' HP vs draw pile');
        const front = shoulderOpponent(f, 's01', 0, true);
        // The space inside the actor rectangle but outside its alpha silhouette
        // is usable. Sample the actual top 40%, including hair and shoulders.
        for (let y = 0; y < image.height * .40; y += 4) {
            for (let x = 0; x < image.width; x += 4) {
                if (image.data[(y * image.width + x) * 4 + 3] < 128) continue;
                const u = hero.x + (x / image.width - .5) * hero.width;
                const v = top - y / image.height * hero.height;
                if (Math.abs(u - front.x) < front.targetWidth / 2 &&
                    Math.abs(v - front.ground - front.height / 2) < front.targetHeight / 2) {
                    assert.fail(where + ' hero overlaps front target');
                }
                if (Math.abs(u - front.vitalsX) < 82 * f.meterScale &&
                    Math.abs(v - front.vitalsY) < 15 * f.meterScale) {
                    assert.fail(where + ' hero overlaps front HP');
                }
            }
        }
    }
});

test('portrait controls grow into unused space while aimed cards keep a clear release area', () => {
    for (let height = 960; height <= 2250; height += 6) {
        const f = battleWindowLayout(960, height);
        const handTop = f.handY + f.handScale *
            (cardHeight * cards.hoverScale + cards.hoverLift + cards.aimLift);
        assert.ok(f.pileY - 66 * f.controlScale > handTop);
        assert.ok(f.pileY + 66 * f.controlScale < f.playAreaBottom);
        assert.ok(f.energyX - 60 * f.controlScale > -f.pileX + 55 * f.controlScale);
        assert.ok(f.endX + 95 * f.turnScale < f.pileX - 55 * f.controlScale);
        assert.ok(f.pileX + 55 * f.controlScale <= f.width / 2);
        for (const group of pairs) {
            const [front, rear] = group.map((id, i) => shoulderOpponent(f, id, i, true));
            assert.ok(front.x + front.targetWidth / 2 + 12 < rear.x - rear.targetWidth / 2);
            for (const p of [front, rear]) {
                const left = p.x + f.width / 2 - p.targetWidth / 2;
                const y = p.ground + (p.height + p.clearance + p.targetHeight) / 2;
                assert.ok(left > 430 || y < f.height / 2 - 255);
            }
        }
    }
    const phone = battleWindowLayout(390, 844);
    assert.ok(110 * phone.controlScale * phone.scale >= 44);
    assert.ok((64 + 20 * phone.portrait) * phone.turnScale * phone.scale >= 44);
    assert.ok(shoulderOpponent(phone, 's01', 0, true).width * phone.scale > 110);
    for (const [width, height] of [[1024, 768], [1440, 900], [1688, 780]]) {
        const f = battleWindowLayout(width, height);
        assert.equal(f.portrait, 0);
        assert.equal(f.handScale, .93);
        assert.equal(f.turnScale, .84);
        assert.equal(f.energyScale, .86);
        assert.equal(f.controlScale, 1);
        assert.equal(f.meterScale, 1);
        assert.equal(f.intentScale, 1);
    }
});
