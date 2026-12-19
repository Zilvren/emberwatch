const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { createLoader } = require('../tools/load-ts.cjs');

const load = createLoader();
const { battleWindowLayout } = load(resolve(__dirname, '../assets/game/presentation/ui/BattleWindowLayout.ts'));
const { battleHandSlots, handRevealLift } = load(resolve(__dirname, '../assets/game/presentation/cards/CardMotionCurves.ts'));
const handPrefab = JSON.parse(readFileSync(resolve(__dirname, '../assets/prefabs/cards/HandCard.prefab'), 'utf8'));
const { width: cardWidth, height: cardHeight } = handPrefab[handPrefab[0].data.__id__]._components
    .map(ref => handPrefab[ref.__id__]).find(c => c.__type__ === 'cc.UITransform')._contentSize;
const { layout } = require('../assets/ashen-labyrinth/interface/theme.json');
const { cards } = require('../assets/game/core/content/motion.json');
const { combat } = require('../assets/game/core/content/limits.json');
const graph = JSON.parse(readFileSync(resolve(__dirname, '../assets/prefabs/screens/BattleScreen.prefab'), 'utf8'));
const battle = graph.find(n => n.__type__ === 'cc.Node' && n._name === 'BattleScreen');
const child = (parent, name) => parent._children.map(ref => graph[ref.__id__]).find(node => node._name === name);
const size = node => node._components.map(ref => graph[ref.__id__]).find(c => c.__type__ === 'cc.UITransform')._contentSize;

test('the battle fills the visible window and leaves each hand clear of the controls', () => {
    const turn = size(child(battle, 'end-turn'));
    const pile = size(child(child(battle, 'drawPile'), 'draw-pile'));
    for (const [w, h] of [[613, 767], [390, 844], [800, 800], [1024, 768], [840, 470], [1440, 900], [1920, 720]]) {
        const f = battleWindowLayout(w, h);
        assert.ok(Math.abs(f.width * f.scale - w) < 0.001);
        assert.ok(Math.abs(f.height * f.scale - h) < 0.001);
        assert.ok(f.pileX + pile.width / 2 <= f.width / 2);
        assert.ok(f.pileY - pile.height / 2 >= -f.height / 2);
        if (f.stacked) {
            const revealedTop = f.handY + .93 * (cardHeight * cards.hoverScale + cards.hoverLift);
            assert.ok(revealedTop < f.pileY - pile.height / 2);
            assert.ok(f.pileY + pile.height / 2 < f.playAreaBottom);
            assert.ok(f.endX + turn.width / 2 < f.pileX - pile.width / 2);
            assert.ok(f.energyX - size(child(battle, 'StaminaGauge')).width / 2 > -f.pileX + pile.width / 2);
        } else {
            assert.ok(f.handX + f.handWidth / 2 < f.endX - turn.width / 2);
            assert.ok(f.handX - f.handWidth / 2 > f.energyX + size(child(battle, 'StaminaGauge')).width / 2);
        }
    }
});

test('the fan rises to the center, stays clear of the controls and reveals each entire card', () => {
    const scale = .93;
    const titleHeight = cardHeight * .092;
    for (const [width, height] of [[390, 844], [1024, 768], [1160, 900], [1440, 900], [1920, 1080]]) {
        const f = battleWindowLayout(width, height);
        const bottom = -f.height / 2;
        assert.equal(f.handY, bottom);
        for (const center of [layout.titleY, 213, 250]) {
            const drop = cardHeight * (center - 170) / 340;
            for (let n = 1; n <= combat.handLimit; n++) {
                const face = { width: cardWidth, height: cardHeight, titleDrop: drop, titleHeight };
                const slots = battleHandSlots(n, f.handWidth / scale, face, cards);
                let lastTop = 0;
                for (const slot of slots) {
                    const angle = slot.angle * Math.PI / 180;
                    assert.ok(slot.y - drop * Math.cos(angle) > titleHeight / 2, 'name center below viewport');
                    const top = slot.y + (cardHeight * Math.cos(angle) + cardWidth * Math.abs(Math.sin(angle))) / 2;
                    if (slot.angle >= 0) assert.ok(top > lastTop, 'hand should rise from left to center');
                    else assert.ok(top <= lastTop + .001, 'right corner should never exceed the crest');
                    lastTop = top;
                    const radius = (cardWidth * Math.cos(angle) + cardHeight * Math.abs(Math.sin(angle))) / 2;
                    assert.ok((Math.abs(slot.x) + radius) * scale < f.handWidth / 2, 'tilted corner overlaps controls');
                    assert.ok(slot.y < cardHeight / 2, 'resting card should be partially offscreen');
                    for (const zoom of [1, cards.hoverScale]) {
                        const lift = handRevealLift(slot.y, cardHeight, zoom, cards.hoverLift);
                        const clearance = slot.y + lift - cardHeight * zoom / 2;
                        assert.ok(Math.abs(clearance - cards.hoverLift) < .001);
                        assert.ok((Math.abs(slot.x) + cardWidth * zoom / 2) * scale < f.handWidth / 2);
                    }
                }
            }
        }
    }
});

test('the resting fan leans outward and keeps a stable footprint as more cards overlap', () => {
    const face = { width: cardWidth, height: cardHeight, titleDrop: 50, titleHeight: 24 };
    const slots = battleHandSlots(5, 1066, face, cards);
    assert.ok(slots[0].angle > slots[1].angle && slots[1].angle > 0);
    assert.equal(slots[2].angle, 0);
    assert.equal(slots[4].angle, -slots[0].angle);
    assert.ok(slots[2].y > slots[1].y && slots[1].y > slots[0].y);
    assert.ok(slots[2].y - slots[1].y < slots[1].y - slots[0].y);
    const packed = battleHandSlots(10, 1066, face, cards);
    assert.equal(packed[0].angle, slots[0].angle);
    assert.equal(packed[0].y, slots[0].y);
    assert.ok(packed[1].x - packed[0].x < slots[1].x - slots[0].x);
    assert.deepEqual(battleHandSlots(0, 1066, face, cards), []);
});

test('both native health meters share a baseline, track dimensions and centered values', () => {
    const player = child(battle, 'PlayerVitals'), enemy = child(battle, 'EnemyVitals');
    const heroTrack = child(player, 'healthTrack'), enemyTrack = child(enemy, 'enemyTrack');
    assert.equal(player._lpos.y + heroTrack._lpos.y, enemy._lpos.y + enemyTrack._lpos.y);
    assert.deepEqual(size(heroTrack), size(enemyTrack));
    for (const [group, track, label] of [[player, heroTrack, 'battle-text3'], [enemy, enemyTrack, 'battle-text5']]) {
        assert.equal(child(group, label)._lpos.x, track._lpos.x);
        assert.equal(child(group, label)._lpos.y, track._lpos.y);
    }
});

test('battle controls bind the actual hand atlas, both live energy values and native stack anchors', () => {
    const controls = graph.find(c => c.cardAtlas && c.flame && c.piles);
    const hand = handPrefab.find(c => c.rarityAtlas);
    assert.deepEqual(controls.cardAtlas, hand.rarityAtlas);
    const owner = ref => graph[graph[ref.__id__].node.__id__];
    assert.equal(owner(controls.flame)._name, 'StaminaSeal');
    for (const [ref, key, format] of [
        [controls.stamina, 'battle/stamina-value', '{value}'],
        [controls.maximum, 'battle/stamina-maximum', '/{value}'],
    ]) {
        const bindings = owner(ref)._components.map(r => graph[r.__id__]);
        assert.ok(bindings.some(item => item.key === key && item.format === format));
    }
    assert.equal(owner(controls.endTurn), child(battle, 'end-turn'));
    assert.equal(controls.piles.length, 2);
    for (const [index, name] of ['drawPile', 'discardPile'].entries()) {
        assert.equal(owner(controls.piles[index]), child(child(battle, name), 'CanvasDeck'));
    }
});

test('the three enemy intents bind their painted sprite frames alongside the number', () => {
    const intent = child(battle, 'EnemyIntent');
    const component = (node, type) => node._components.map(ref => graph[ref.__id__]).find(c => c.__type__ === type);
    const binding = intent._components.map(ref => graph[ref.__id__]).find(c => c.attackGlyph);
    const amount = graph[graph[binding.amount.__id__].node.__id__];
    const labelLeft = amount._lpos.x - size(amount).width / 2;
    assert.equal(component(intent, 'cc.Graphics')._enabled, false);
    for (const state of ['attack', 'prepare', 'delay']) {
        const glyph = graph[binding[state + 'Glyph'].__id__], sprite = component(glyph, 'cc.Sprite');
        const meta = JSON.parse(readFileSync(resolve(__dirname, '../assets/ashen-labyrinth/interface/intent-' + state + '.png.meta'), 'utf8'));
        const frame = Object.values(meta.subMetas).find(asset => asset.importer === 'sprite-frame');
        assert.equal(sprite._spriteFrame.__uuid__, frame.uuid);
        assert.deepEqual([sprite._color.r, sprite._color.g, sprite._color.b, sprite._color.a], [255, 255, 255, 255]);
        assert.equal(graph[glyph._parent.__id__], amount);
        const center = amount._lpos.x + glyph._lpos.x;
        assert.ok(center + size(glyph).width / 2 < labelLeft);
        assert.ok(center - size(glyph).width / 2 >= -size(intent).width / 2);
        assert.ok(size(glyph).height <= size(intent).height);
    }
});

test('compact piles lean inward with the count printed on the lower part of the front card', () => {
    for (const [name, button, sign] of [['drawPile', 'draw-pile', 1], ['discardPile', 'discard-pile', -1]]) {
        const pile = child(battle, name), stack = child(pile, 'CanvasDeck'), hit = size(child(pile, button));
        const leaves = stack._children.map(ref => graph[ref.__id__]);
        assert.equal(leaves.length, 3);
        assert.equal(child(pile, name + 'CountSeal'), undefined);
        assert.ok(leaves[0]._euler.z * sign > leaves[1]._euler.z * sign);
        assert.ok(leaves[1]._euler.z * sign > leaves[2]._euler.z * sign);
        for (const leaf of leaves) {
            const angle = leaf._euler.z * Math.PI / 180, s = Math.abs(Math.sin(angle)), c = Math.abs(Math.cos(angle));
            const { width, height } = size(leaf);
            assert.ok(leaf._euler.z * sign < 0 && Math.abs(leaf._euler.z) <= 8);
            assert.ok(width <= 65 && height <= 95);
            assert.ok(Math.abs(stack._lpos.x + leaf._lpos.x) + (width * c + height * s) / 2 <= hit.width / 2);
            assert.ok(Math.abs(stack._lpos.y + leaf._lpos.y) + (height * c + width * s) / 2 <= hit.height / 2);
        }
        const front = leaves[2], amount = child(pile, name + '-text0')._lpos;
        const x = amount.x - stack._lpos.x - front._lpos.x, y = amount.y - stack._lpos.y - front._lpos.y;
        const angle = front._euler.z * Math.PI / 180;
        const localX = x * Math.cos(angle) + y * Math.sin(angle), localY = y * Math.cos(angle) - x * Math.sin(angle);
        assert.ok(Math.abs(localX) <= 3);
        assert.ok(localY < -size(front).height / 4 && localY > -size(front).height / 2);
    }
});
