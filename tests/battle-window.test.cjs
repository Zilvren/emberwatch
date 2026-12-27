const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { createLoader } = require('../tools/load-ts.cjs');

const load = createLoader();
const { battleWindowLayout } = load(resolve(__dirname, '../assets/game/presentation/ui/BattleWindowLayout.ts'));
const { battleVitals, vitalExplanation, vitalSlots } = load(resolve(__dirname, '../assets/game/presentation/ui/BattleVitalModel.ts'));
const { battleHandSlots, handFocusScale, handRevealLift, hoverNeighborOffsets } = load(resolve(__dirname, '../assets/game/presentation/cards/CardMotionCurves.ts'));
const handPrefab = JSON.parse(readFileSync(resolve(__dirname, '../assets/prefabs/cards/HandCard.prefab'), 'utf8'));
const { width: cardWidth, height: cardHeight } = handPrefab[handPrefab[0].data.__id__]._components
    .map(ref => handPrefab[ref.__id__]).find(c => c.__type__ === 'cc.UITransform')._contentSize;
const { layout } = require('../assets/config/presentation/theme.json');
const { cards } = require('../assets/config/presentation/motion.json');
const { combat } = require('../assets/config/gameplay/limits.json');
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
            assert.equal(f.handX, 0);
            assert.ok(f.handX + f.handWidth / 2 < f.pileX - pile.width / 2);
            assert.ok(f.handX - f.handWidth / 2 > -f.pileX + pile.width / 2);
            assert.ok(f.handX - f.handWidth / 2 > f.energyX + size(child(battle, 'StaminaGauge')).width * f.energyScale / 2);
            const ten = battleHandSlots(combat.handLimit, f.handWidth / f.handScale, { width: cardWidth, height: cardHeight }, cards);
            const rightmost = ten.at(-1);
            const rad = Math.PI / 180;
            const restingTop = f.handY + (rightmost.y + (cardHeight * Math.cos(rightmost.angle * rad) + cardWidth * Math.abs(Math.sin(rightmost.angle * rad))) / 2 * rightmost.scale) * f.handScale;
            assert.ok(restingTop < f.actionY - turn.height * f.turnScale / 2, 'outermost resting card clears End Turn vertically');
            assert.ok(f.handX + (rightmost.x + rightmost.focusShift + cardWidth * cards.hoverScale / 2) * f.handScale < f.endX - turn.width * f.turnScale / 2, 'hovered outermost card clears End Turn horizontally');
        }
    }
});

test('the fan arches across the middle, stays inside the lane and reveals intact faces on hover', () => {
    const face = { width: cardWidth, height: cardHeight };
    const rad = Math.PI / 180;
    const radius = a => (cardWidth * Math.cos(a) + cardHeight * Math.abs(Math.sin(a))) / 2;
    for (const [w, h] of [[390,844],[960,960],[1024,768],[1160,900],[1440,900],[1920,1080],[2400,900]]) {
        const f = battleWindowLayout(w, h);
        const lane = f.handWidth / f.handScale;
        assert.equal(f.handY, -f.height/2);
        let lastScale = Infinity;
        for(let count=1; count<=combat.handLimit; count++){
            const slots=battleHandSlots(count, lane, face, cards);
            assert.equal(slots.length, count);
            assert.ok(slots[0].scale < lastScale, `${w}x${h} n=${count} shrinks on each draw`);
            if (count === 1) assert.equal(slots[0].scale, cards.handSingleScale);
            if (count === 5) assert.ok(slots[0].scale > .94, 'a typical hand is larger than the old fixed fan');
            if (count === combat.handLimit && w === 1440) assert.equal(slots[0].scale, cards.handFullScale);
            lastScale = slots[0].scale;
            const mid = Math.floor(count / 2);
            let prevY = -Infinity;
            for (const [i,slot] of slots.entries()) {
                assert.equal(slot.scale, lastScale);
                const angle=slot.angle*rad;
                const topCenter = slot.y + (cardHeight / 2) * Math.cos(angle) * slot.scale;
                assert.ok(topCenter <= cards.handHeight + .001, 'full fan within height budget');
                assert.ok(Math.abs(slot.x)+radius(angle)*slot.scale < lane/2 + .001);
                if (i <= mid) assert.ok(slot.y >= prevY - .001, 'left half rises to the center apex');
                else assert.ok(slot.y <= prevY + .001, 'right half descends symmetrically');
                prevY = slot.y;
                for(const reduced of [false,true]){
                    const zoom = handFocusScale(slot.scale, cards.hoverScale, reduced);
                    if (!reduced) assert.equal(zoom, cards.hoverScale);
                    const lift=handRevealLift(slot.y,cardHeight,zoom,cards.hoverLift);
                    assert.ok(Math.abs(slot.y+lift-cardHeight*zoom/2-cards.hoverLift)<.001);
                    assert.ok(zoom >= slot.scale, 'focused face is at least as large as its resting pose');
                    assert.ok(Math.abs(slot.x+slot.focusShift)+cardWidth*zoom/2<lane/2 + .001);
                }
            }
            // Middle apex card keeps its two-line effect text cleanly above the viewport bottom.
            const apex = slots[mid];
            const apexLine2Bottom = apex.y - cardHeight * 0.425 * Math.cos(apex.angle * rad) * apex.scale;
            assert.ok(apexLine2Bottom > 0, `${w}x${h} n=${count} apex description visible`);
            // Hovering a card parts its neighbors outward symmetrically without shifting the hovered card.
            const pushes = hoverNeighborOffsets(slots, mid, cardWidth, cards.hoverScale);
            assert.equal(pushes[mid], 0);
            if (mid > 0) assert.ok(pushes[mid - 1] < 0);
            if (mid + 1 < count) assert.ok(pushes[mid + 1] > 0);
        }
    }
});
test('the fan grows its arch from five to ten cards with even spacing and natural overlap',()=>{
    const face={width:cardWidth,height:cardHeight};
    const five=battleHandSlots(5,1204,face,cards);
    const ten=battleHandSlots(10,1204,face,cards);
    assert.ok(five[0].angle>five[1].angle && five[1].angle>0);
    assert.equal(five[2].angle,0);
    assert.equal(five[4].angle,-five[0].angle);
    assert.ok(ten[0].angle > five[0].angle, 'ten-card fan opens wider than five-card fan');
    assert.ok(ten[4].y - ten[0].y > five[2].y - five[0].y, 'ten-card arch rises clearly in the middle');
    assert.ok(Math.abs(ten[4].y-ten[5].y)<.001);
    for(let i=2;i<ten.length;i++)assert.ok(Math.abs(ten[i].x-ten[i-1].x-(ten[1].x-ten[0].x))<.001);
    assert.ok(ten[0].scale < five[0].scale && ten[0].scale >= 0.80);
    assert.deepEqual(battleHandSlots(0,1204,face,cards),[]);
});

test('both prefab anchors share a baseline before the C2 presenter lays out their values', () => {
    const player = child(battle, 'PlayerVitals'), enemy = child(battle, 'EnemyVitals');
    const heroTrack = child(player, 'healthTrack'), enemyTrack = child(enemy, 'enemyTrack');
    assert.equal(player._lpos.y + heroTrack._lpos.y, enemy._lpos.y + enemyTrack._lpos.y);
    assert.deepEqual(size(heroTrack), size(enemyTrack));
    for (const [group, track, label] of [[player, heroTrack, 'battle-text3'], [enemy, enemyTrack, 'battle-text5']]) {
        assert.equal(child(group, label)._lpos.x, track._lpos.x);
        assert.equal(child(group, label)._lpos.y, track._lpos.y);
    }
});

test('C2 reads the correct combatant, hides expired effects and never spends protection', () => {
    const battle = { block: 4, fist: { counters: ['a'] } };
    const game = { health: 50, maxHealth: 64, battle, strength: 2 };
    const enemy = { hp: 23, maxHp: 29, armor: 2, weak: 1, vulnerable: 2 };
    for (const source of ['suit', 'cardEffects']) {
        battle[source] = { turn: { reduction: 2 }, preventHits: 1, playerWeak: 0, playerVulnerable: 0 };
        const before = JSON.stringify([game, enemy]);
        const hero = battleVitals(game);
        assert.deepEqual(hero.defense, { icon: 'guard', amount: 4 });
        assert.deepEqual(hero.effects.map(e => e.icon), ['reduction', 'prevent', 'strength', 'counter']);
        const monster = battleVitals(game, enemy);
        assert.deepEqual(monster.defense, { icon: 'armor', amount: 2 });
        assert.deepEqual(monster.effects, [{ icon: 'weak', amount: 1 }, { icon: 'vulnerable', amount: 2 }]);
        for (const meter of [hero, monster]) for (const effect of [meter.defense, ...meter.effects]) {
            const {title, body} = vitalExplanation(effect, meter === hero);
            assert.ok(title.includes(effect.amount) && body.length > 0);
            assert.doesNotMatch(title + body, /[{}]/);
        }
        assert.equal(JSON.stringify([game, enemy]), before);
        delete battle[source];
    }
    assert.deepEqual(battleVitals(game, { ...enemy, weak: 0, vulnerable: 0 }).effects, []);
});

test('the status row grows from the left without overlap, and the shield clears the first HP pixel', () => {
    const { vitals } = require('../assets/config/presentation/battle-hud.json');
    assert.ok(vitals.defenseOffset - 15 > vitals.barWidth / 2);
    const origin = vitalSlots(1).first;
    for (let count = 1; count <= 6; count++) {
        const {first, step, scale} = vitalSlots(count);
        assert.equal(first, origin);
        assert.ok(step + 1e-6 >= scale * 40);
        assert.ok(first + step * (count - 1) + 21 * scale <= vitals.barWidth / 2 + 1e-6);
    }
});

test('C2 enlarges the actual small landscape display without scaling the entire battle', () => {
    const desktop = battleWindowLayout(1920,1080,1080);
    const mobile = battleWindowLayout(1688,780,390);
    assert.equal(desktop.vitalZoom,1);
    assert.equal(mobile.meterScale,1);
    assert.ok(mobile.vitalZoom > 1);
    assert.equal(mobile.vitalZoom,battleWindowLayout(844,390,390).vitalZoom);
    assert.equal(battleWindowLayout(390,844,844).vitalZoom,1);
});

test('battle controls bind one live stamina value and the same blue gauge as the cards', () => {
    const controls = graph.find(c => c.cardAtlas && c.staminaFill && c.piles);
    const hand = handPrefab.find(c => c.rarityAtlas);
    assert.deepEqual(controls.cardAtlas, hand.rarityAtlas);
    const owner = ref => graph[graph[ref.__id__].node.__id__];
    const gauge = child(battle, 'StaminaGauge');
    const back = child(gauge, 'StaminaSeal');
    const fill = graph[controls.staminaFill.__id__];
    assert.equal(owner(controls.staminaFill)._name, 'StaminaFill');
    assert.deepEqual(size(back), size(owner(controls.staminaFill)));
    assert.deepEqual([fill._type, fill._fillType, fill._fillStart], [3, 1, 0]);
    const base = back._components.map(r => graph[r.__id__]).find(c => c.__type__ === 'cc.Sprite');
    assert.deepEqual(base._spriteFrame, fill._spriteFrame);
    const source = JSON.parse(readFileSync(resolve(__dirname, '../assets/ashen-labyrinth/interface/stamina-seal.png.meta')));
    assert.equal(fill._spriteFrame.__uuid__, source.subMetas.f9941.uuid);
    for (const name of ['HandCard', 'SelectableCard', 'RewardCard']) {
        const cards = JSON.parse(readFileSync(resolve(__dirname, '../assets/prefabs/cards/' + name + '.prefab')));
        assert.deepEqual(cards.find(c => c.costSeal).costSeal, fill._spriteFrame);
    }
    const bindings = owner(controls.stamina)._components.map(r => graph[r.__id__]);
    assert.ok(bindings.some(c => c.key === 'battle/stamina-value' && c.format === '{value}'));
    assert.equal(graph.some(c => c.key === 'battle/stamina-maximum'), false);
    assert.equal(owner(controls.stamina)._lpos.x, 0);
    assert.ok(gauge._children.findIndex(r => r.__id__ === fill.node.__id__) <
        gauge._children.findIndex(r => graph[r.__id__] === owner(controls.stamina)));
    assert.equal(owner(controls.endTurn), child(battle, 'end-turn'));
    assert.equal(controls.piles.length, 2);
    for (const [index, name] of ['drawPile', 'discardPile'].entries()) {
        assert.equal(owner(controls.piles[index]), child(child(battle, name), 'CanvasDeck'));
    }
});

test('end turn uses the curved face and a non-interactive highlight behind the native caption', () => {
    const controls = graph.find(c => c.cardAtlas && c.endTurn && c.piles);
    const button = graph[controls.endTurn.__id__];
    const node = graph[button.node.__id__];
    const face = graph[graph[button.paintedSurface.__id__].node.__id__];
    const gleam = graph[controls.endTurnGleam.__id__];
    const overlay = graph[gleam.node.__id__];
    const caption = graph[graph[button.caption.__id__].node.__id__];
    const { frames } = require('../assets/config/presentation/battle-hud.json');
    assert.equal(node._name, 'end-turn');
    assert.deepEqual([size(face).width, size(face).height], frames.turn.slice(2));
    assert.deepEqual(size(overlay), size(face));
    assert.equal(child(face, 'TurnGleam'), overlay);
    assert.equal(overlay._active, false);
    assert.equal(gleam._dstBlendFactor, 1);
    assert.equal(caption._lpos.x, 0);
    assert.ok(size(node).width >= size(face).width && size(node).height >= size(face).height);
    assert.ok(!overlay._components.some(ref => graph[ref.__id__].__type__ === 'cc.Button'));
});

test('04A decorations have separate, untrimmed atlas regions for live battle values', () => {
    const { PNG } = require('../tools/spine/bestiary-assets.cjs');
    const atlas = require('../assets/config/presentation/battle-hud.json');
    const file = resolve(__dirname, '../assets/resources', atlas.resource + '.png');
    const { width, height, data } = PNG.sync.read(readFileSync(file));
    const meta = JSON.parse(readFileSync(file + '.meta', 'utf8')).subMetas.f9941.userData;
    assert.equal(meta.trimType, 'none');
    assert.equal(meta.packable, false);
    assert.deepEqual([meta.width, meta.height], [width, height]);
    const occupied = new Uint8Array(width * height);
    for (const [name, frame] of Object.entries(atlas.frames)) {
        const [x, y, w, h] = frame.map(value => value * atlas.density);
        assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height, name);
        let pixels = 0;
        for (let row = y; row < y + h; row++) {
            for (let column = x; column < x + w; column++) {
                const index = row * width + column;
                assert.equal(occupied[index], 0, name);
                occupied[index] = 1;
                if (data[4 * index + 3]) pixels++;
            }
        }
        assert.ok(pixels > 0, name + ' empty');
    }
    assert.ok(atlas.frames.blood[2] < atlas.frames.meter[2]);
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
