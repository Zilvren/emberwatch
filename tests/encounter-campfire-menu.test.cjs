const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const load = require('./fixtures/archived-cards.cjs').createGameLoader();
const moduleAt = (file) => load(path.join(root, 'assets/game', file + '.ts'));
const { SurvivalGame } = moduleAt('core/SurvivalGame');
const { FOUR_SUIT_SCENARIO, ASHEN_LABYRINTH_SCENARIO } = moduleAt('core/content/GameScenario');
const { SUIT_BALANCE } = moduleAt('core/content/SuitExpedition');
const { suitCard } = moduleAt('core/content/SuitCards');
const { campfireOptions, campfireSelection, campfireLayout, campfireCardName } = moduleAt(
    'presentation/ui/CampfireMenuModel'
);
const { suitMapGuidance } = moduleAt('presentation/map/RouteMapModel');

test('campfire card titles omit a missing suit and keep printed suits and upgrades', () => {
    assert.equal(campfireCardName(suitCard('suit_b1')), '打击');
    assert.equal(campfireCardName(suitCard('suit_b1_plus')), '打击+');
    assert.equal(campfireCardName(suitCard('suit_b2')), '防御');
    assert.equal(campfireCardName(suitCard('suit_56')), '♥  墨染');
});

function atFire(scenario = FOUR_SUIT_SCENARIO) {
    const game = new SurvivalGame(83, scenario);
    assert.ok(game.start('standard').ok);
    const map = game.extractionMap;
    const fire = map.map.nodes.find((node) => node.role === 'campfire');
    map.activeNode = map.currentNodeId = fire.id;
    game.phase = 'rest';
    return game;
}

test('a V2 campfire offers only actual missing health and cannot consume a full-health rest', () => {
    const game = atFire();
    let menu = campfireOptions(game);
    assert.equal(menu.canHeal, false);
    assert.equal(menu.heal, 0);
    assert.equal(menu.canEdit, true);
    assert.equal(game.rest().ok, false);
    assert.equal(game.extractionMap.restAction, undefined);
    assert.equal(game.finishRest().ok, false);
    game.health -= 3;
    assert.equal(campfireOptions(game).heal, 3);
    game.health = 1;
    assert.equal(campfireOptions(game).heal, SUIT_BALANCE.recovery);
    assert.ok(game.rest().ok);
    menu = campfireOptions(game);
    assert.equal(menu.canHeal, false);
    assert.equal(menu.canEdit, false);
    assert.equal(menu.used, 'heal');
    assert.equal(game.useCampfire('upgrade', menu.deck[0].id).ok, false);
    assert.ok(game.finishRest().ok);
    assert.equal(campfireOptions(game), undefined);
    assert.equal(game.extractionMap.restAction, undefined);
    const oldGame = atFire(ASHEN_LABYRINTH_SCENARIO);
    assert.equal(campfireOptions(oldGame), undefined);
});

test('upgrade previews keep like-named copies separate, never showing supply cards or spending the fire', () => {
    const g = atFire();
    g.cards.push({ id: 'stock', kind: 'not-a-combat-card', zone: 'overflow' });
    const before = g.exportState();
    const choices = campfireOptions(g);
    assert.equal(choices.deck.length, 12);
    const pair = choices.deck.filter((c) => c.kind === 'suit_b1');
    assert.equal(pair.length, 5);
    assert.notEqual(pair[0].id, pair[1].id);
    const selection = campfireSelection(g, pair[1].id);
    assert.equal(selection.before.suit, selection.after.suit);
    assert.equal(selection.before.name, '打击');
    assert.ok(selection.after.damage > selection.before.damage);
    assert.equal(campfireOptions(g).canLeave, false);
    assert.equal(campfireSelection(g, 'stock'), undefined);
    assert.equal(campfireSelection(g, 'stale'), undefined);
    assert.deepEqual(g.exportState(), before);
    assert.ok(g.useCampfire('upgrade', pair[1].id).ok);
    assert.equal(pair[1].kind, selection.after.id);
    assert.equal(pair[0].kind, selection.before.id);
    assert.equal(campfireOptions(g).used, 'upgrade');
    assert.equal(campfireOptions(g).canEdit, false);
    assert.equal(campfireSelection(g, pair[1].id), undefined);
    assert.equal(campfireOptions(g).deck.length, 11);
});

test('a fire cannot be skipped, used for removal or consumed by previewing an upgrade', () => {
    const g = atFire();
    const attack = g.cards.find(card => suitCard(card.kind).type === 'attack');
    const guard = g.cards.find(card => suitCard(card.kind).type === 'skill');
    g.cards = [attack, guard];
    const before = g.exportState();
    assert.equal(campfireOptions(g).canLeave, false);
    assert.ok(campfireSelection(g, guard.id).after);
    assert.equal(g.useCampfire('remove', guard.id).ok, false);
    assert.equal(g.discardCard(guard.id).ok, false);
    assert.equal(g.useCampfire('upgrade', 'missing').ok, false);
    assert.equal(g.chooseMapExit('camp').ok, false);
    assert.equal(g.finishRest().ok, false);
    assert.deepEqual(g.exportState(), before);
    assert.ok(g.useCampfire('upgrade', guard.id).ok);
    assert.equal(campfireOptions(g).canLeave, true);
    assert.equal(campfireOptions(g).used, 'upgrade');
    assert.equal(g.cards.length, 2);
    assert.equal(g.useCampfire('upgrade', attack.id).ok, false);
    assert.ok(g.finishRest().ok);
    assert.equal(g.phase, 'map');
    assert.equal(g.day, 1);
    assert.equal(g.canChooseMapExit, false);
    assert.equal(g.chooseMapExit('camp').ok, false);
});

test('only an exhausted full-health deck can spend a fire on a plain rest', () => {
    const g = atFire();
    g.cards = g.cards.filter(card => card.kind === 'suit_b1');
    for (const card of g.cards) card.kind = 'suit_b1_plus';
    const deck = structuredClone(g.cards);
    assert.equal(campfireOptions(g).restOnly, true);
    assert.equal(campfireOptions(g).canEdit, false);
    assert.equal(campfireOptions(g).canHeal, true);
    assert.equal(g.useCampfire('upgrade', deck[0].id).ok, false);
    assert.equal(g.finishRest().ok, false);
    assert.ok(g.rest().ok);
    assert.equal(g.health, g.maxHealth);
    assert.deepEqual(g.cards, deck);
    assert.equal(g.rest().ok, false);
    assert.ok(g.finishRest().ok);
    assert.equal(g.phase, 'map');
});

test('campfire card pages and comparison columns fit the native controls from narrow to wide', () => {
    for (const [w, h] of [
        [640, 640],
        [640, 920],
        [720, 1280],
        [940, 720],
        [1024, 768],
        [1440, 900],
        [1760, 640],
    ]) {
        for (const count of [1, 2, 5, 12, 31, 72]) {
            const first = campfireLayout(w, h, count, -1);
            const last = campfireLayout(w, h, count, 999);
            assert.equal(first.current, 0);
            assert.equal(last.current, first.pages - 1);
            assert.equal(last.offset + last.visible, count);
            const covered = [];
            for (let p = 0; p < first.pages; p++) {
                const l = campfireLayout(w, h, count, p);
                for (let i = 0; i < l.visible; i++) {
                    covered.push(l.offset + i);
                    assert.ok(Math.abs(l.cardX(i)) + 118 * l.cardScale < l.w / 2);
                    if (i) assert.ok(l.cardX(i) - l.cardX(i - 1) > 236 * l.cardScale);
                }
                assert.ok(l.cardY - 173 * l.cardScale - 45 > l.footerY + 26);
                assert.ok(l.cardY + 173 * l.cardScale < l.h / 2 - 110);
                assert.ok(l.columnWidth / 2 < l.columnX);
                assert.ok(l.columnX + l.columnWidth / 2 <= l.w / 2);
                assert.ok(l.detailY - 173 * l.detailScale > l.bodyY + l.textHeight / 2);
                assert.ok(l.detailY + 173 * l.detailScale + 39 < l.h / 2 - 104);
                assert.ok(l.bodyY - l.textHeight / 2 > l.footerY + 26);
            }
            assert.deepEqual(
                covered,
                Array.from({ length: count }, (_, i) => i)
            );
        }
    }
});

test('map guidance marks only the optional challenge, clear and rift decisions without revealing the boss', () => {
    const g = atFire(),
        ext = g.extractionMap;
    g.phase = 'map';
    ext.activeNode = null;
    assert.equal(suitMapGuidance(g), '');
    ext.currentNodeId = ext.map.bossNodeId;
    assert.match(suitMapGuidance(g), /挑战.*穿过/);
    assert.equal(suitMapGuidance(g, true), '');
    ext.bossDefeated = true;
    assert.match(suitMapGuidance(g), /返营计为通关/);
    assert.match(suitMapGuidance(g), /深入/);
    for (const rift of ext.map.nodes.filter((n) => n.role === 'rift')) {
        ext.currentNodeId = rift.id;
        assert.match(suitMapGuidance(g), /撤离不计通关/);
    }
    const old = atFire(ASHEN_LABYRINTH_SCENARIO);
    old.phase = 'map';
    old.extractionMap.currentNodeId = old.extractionMap.map.bossNodeId;
    assert.equal(suitMapGuidance(old), '');
});

test('rest buttons and selectable cards use existing native templates', () => {
    const { read, script } = require('../tools/native-assets.cjs');
    const screen = read('assets/prefabs/screens/RestScreen.prefab');
    const child = (node, name) =>
        node._children.map((c) => screen[c.__id__]).find((c) => c._name === name);
    const controls = child(screen[1], 'RestControls');
    const choices = child(controls, 'Choices');
    assert.ok(child(child(controls, 'Heading'), 'Day'));
    assert.deepEqual(choices._children.map(ref => screen[ref.__id__]._name),
        ['rest-heal', 'rest-synthesis', 'rest-bag']);
    assert.ok(!screen.some(c => c.actionId === 'rest-extract' || c.key === 'rest/extraction'));
    for (const id of ['rest-heal', 'rest-synthesis', 'rest-bag', 'rest-done']) {
        const node = child(id === 'rest-done' ? controls : choices, id);
        const components = node._components.map((c) => screen[c.__id__]);
        assert.ok(
            components.find(
                (c) => c.__type__ === script('ButtonAction') && c.actionId === id && c.caption
            )
        );
        assert.ok(components.some((c) => c.__type__ === script('ButtonPresentation')));
        if (id !== 'rest-done') assert.ok(child(child(node, 'ButtonSurface'), 'Description'));
    }
    const inventory = read('assets/prefabs/ui/InventoryPopup.prefab');
    const grid = inventory.find((c) => c.__type__ === script('InventoryGrid'));
    assert.equal(
        grid.cardPrefab.__uuid__,
        read('assets/prefabs/cards/SelectableCard.prefab.meta').uuid
    );
    const card = read('assets/prefabs/cards/SelectableCard.prefab');
    assert.ok(card.some((c) => c.__type__ === script('SelectableCard') && c.action && c.card));
});
