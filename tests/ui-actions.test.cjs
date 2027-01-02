const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const load = require('./fixtures/archived-cards.cjs').createGameLoader();
const { GameSession } = load(path.join(root, 'assets/game/application/GameSession.ts'));
const { UiActionRouter } = load(path.join(root, 'assets/game/presentation/ui/UiActionRouter.ts'));
const { initialUiState } = load(path.join(root, 'assets/game/presentation/ui/UiState.ts'));
function setup(scenario, content) {
    const session = new GameSession(17, undefined, scenario, false, content),
        ui = initialUiState(),
        commands = [],
        resolutions = [],
        messages = [];
    const router = new UiActionRouter(session, ui, {
        act(command) {
            commands.push(command);
            return session.execute(command);
        },
        refresh() {},
        playCard() {},
        enemyTurn() {},
        sound() {},
        toggleAudio() {},
        setResolution(id) { resolutions.push(id); },
        message(text) {
            messages.push(text);
        },
    });
    const click = (id, payload = '') => router.handle({ id, payload });
    return { session, ui, commands, resolutions, messages, click, game: session.game };
}
test('resolution input belongs to settings, without a game command or an implicit close', () => {
    const { ui, commands, resolutions, click } = setup();
    click('resolution', '1920x1080');
    click('settings');
    assert.equal(ui.overlay, 'settings');
    click('resolution', 'invalid');
    click('resolution', '1920x1080');
    assert.equal(ui.overlay, 'settings');
    click('help');
    click('resolution', '1280x720');
    click('modal-close');
    assert.equal(ui.overlay, 'settings');
    click('resolution', 'auto');
    click('resolution', '1440x900');
    click('modal-close');
    assert.equal(ui.overlay, null);
    assert.deepEqual(resolutions, ['1920x1080', '1440x900']);
    assert.deepEqual(commands, []);
});
function startedRewards() {
    const c = setup();
    c.session.execute({ type: 'start', tier: 'emergency' });
    const ext = c.game.extractionMap;
    const chest = ext.map.nodes.find((n) => n.sectorId === ext.map.startSectorId && n.role === 'chest');
    const queue = [ext.currentNodeId], parent = new Map([[ext.currentNodeId, null]]);
    while (queue.length) {
        const cur = queue.shift();
        if (cur === chest.id) break;
        for (const e of ext.map.edges) {
            if (e.from !== cur && e.to !== cur) continue;
            const next = e.from === cur ? e.to : e.from;
            if (parent.has(next)) continue;
            if (ext.map.nodes.find((n) => n.id === next).sectorId !== ext.map.startSectorId) continue;
            parent.set(next, cur);
            queue.push(next);
        }
    }
    const steps = [];
    for (let cur = chest.id; cur && cur !== ext.currentNodeId; cur = parent.get(cur)) steps.push(cur);
    for (const step of steps.reverse().slice(0, -1)) {
        ext.currentNodeId = step;
        if (!ext.exploredNodeIds.includes(step)) ext.exploredNodeIds.push(step);
        if (!ext.clearedNodeIds.includes(step)) ext.clearedNodeIds.push(step);
    }
    c.session.execute({ type: 'enter-node', id: chest.id });
    return c;
}
test('the supply backpack shows individual carried supplies, two empty zones and never edits a save on inspection', () => {
    const c = setup();
    c.session.execute({ type: 'start', tier: 'emergency' });
    c.game.cards = c.game.cards.filter((card) => c.game.content.cards[card.kind].role !== 'supply');
    c.game.storedSupplies = { salvage_rope: 7 };
    c.click('supply-bag');
    assert.equal(c.ui.overlay, 'supply-bag');
    assert.equal(c.game.supplySlots.base.length, 30);
    assert.equal(c.game.supplySlots.overflow.length, 10);
    assert.ok(c.game.supplySlots.base.every((card) => !card));
    c.click('modal-close');
    for (const id of ['card-901', 'card-902'])
        c.game.cards.push({ id, kind: 'salvage_rope', found: true, selected: false, zone: 'base' });
    const before = c.game.exportState();
    c.click('supply-bag');
    assert.deepEqual(
        c.game.supplySlots.base.filter(Boolean).map((card) => card.id),
        ['card-901', 'card-902']
    );
    c.click('supply-inspect', 'card-902');
    assert.equal(c.ui.inspectedCard, 'card-902');
    c.click('modal-cancel');
    assert.equal(c.ui.overlay, null);
    assert.deepEqual(c.game.exportState(), before);
});
test('the HUD bag and inventory reader transfer only the inspected supply', () => {
    const c = startedRewards();
    for (const id of ['card-901', 'card-902'])
        c.game.cards.push({ id, kind: 'salvage_rope', found: true, selected: false, zone: 'base' });
    c.click('supply-bag');
    c.click('supply-inspect', 'card-901');
    c.click('secure-supply', 'card-902');
    assert.equal(c.commands.length, 0);
    c.click('secure-supply', 'card-901');
    c.click('secure-supply', 'card-901');
    assert.deepEqual(
        c.game.supplySlots.overflow.filter(Boolean).map((card) => card.id),
        ['card-901']
    );
    c.click('modal-close');
    c.click('bag');
    c.click('inspect-card-901');
    c.click('unsecure-supply', 'card-901');
    assert.equal(c.ui.bagReader, false);
    assert.deepEqual(c.commands, [
        { type: 'move-supply', id: 'card-901', to: 'overflow' },
        { type: 'move-supply', id: 'card-901', to: 'base' },
    ]);
    assert.equal(c.game.supplySlots.base.filter(Boolean).length, 2);
});
test('discard cancel and confirmation return to the originating bag page, including at rest', () => {
    for (const phase of ['rewards', 'rest']) {
        const c = startedRewards();
        c.game.phase = phase;
        c.ui.overlay = 'bag';
        c.ui.page = 1;
        c.game.cards.push({ id: 'card-910', kind: 'salvage_rope', found: true, selected: false, zone: 'base' });
        const rope = c.game.cards.find((card) => card.id === 'card-910'),
            before = c.game.exportState();
        c.click('discard-' + rope.id);
        assert.equal(c.ui.overlay, 'discard');
        c.click('modal-cancel');
        assert.equal(c.ui.overlay, 'bag');
        assert.equal(c.ui.page, 1);
        assert.deepEqual(c.game.exportState(), before);
        c.click('discard-' + rope.id);
        c.click('modal-confirm');
        assert.equal(c.ui.overlay, 'bag');
        assert.equal(c.ui.page, 1);
        assert.ok(!c.game.cards.some((card) => card.id === rope.id));
    }
});
test('four-suit camp opens the folio before entry, with reversible UI and a single free departure', () => {
    const { FOUR_SUIT_SCENARIO } = load(path.join(root, 'assets/game/core/content/GameScenario.ts'));
    const {click, game, ui} = setup(FOUR_SUIT_SCENARIO);
    const before = game.exportState();
    click('camp-gate');
    assert.equal(ui.campPage, 'camp-class');
    assert.equal(ui.overlay, null);
    click('entry-confirm');
    click('camp-class-relic');
    click('camp-class-confirm');
    assert.equal(ui.classRelicOpen, true);
    assert.equal(ui.overlay, null);
    click('camp-back');
    assert.equal(ui.classRelicOpen, false);
    assert.equal(ui.campPage, 'camp-class');
    click('camp-class-confirm');
    assert.equal(ui.overlay, 'entry');
    click('modal-cancel');
    assert.equal(ui.campPage, 'camp-class');
    click('camp-back');
    assert.equal(ui.campPage, null);
    assert.deepEqual(game.exportState(), before);
    click('camp-gate');
    click('camp-class-confirm');
    click('entry-confirm');
    assert.equal(ui.campPage, null);
    assert.equal(ui.overlay, null);
    assert.equal(game.phase, 'map');
    const {tasks} = require('../assets/config/gameplay/camp.json');
    const reward = tasks['enter-labyrinth'].rewardSupplies;
    assert.equal(game.taskRewards['enter-labyrinth'], reward);
    assert.equal(game.supplies, before.supplies + reward);
    const departed = game.exportState();
    click('entry-confirm');
    assert.deepEqual(game.exportState(), departed);
});
test('selecting a profession stays reversible until confirming a free departure', () => {
    const { FOUR_SUIT_SCENARIO } = load(path.join(root, 'assets/game/core/content/GameScenario.ts'));
    const { createGameContent } = load(path.join(root, 'assets/game/core/content/ContentRegistry.ts'));
    const { validateCatalog } = load(path.join(root, 'assets/game/core/content/CardCatalog.ts'));
    const content = createGameContent(validateCatalog(require('../assets/resources/data/cards.json')));
    const {click, game, ui} = setup(FOUR_SUIT_SCENARIO, content);
    const before = game.exportState();
    click('camp-gate');
    click('camp-class-warrior');
    assert.equal(ui.selectedProfession, 'warrior');
    click('camp-class-relic');
    assert.equal(ui.classRelicOpen, true);
    click('camp-class-dismiss');
    click('camp-class-confirm');
    click('modal-cancel');
    assert.equal(ui.selectedProfession, 'warrior');
    click('camp-class-magician');
    assert.equal(ui.selectedProfession, 'magician');
    click('camp-class-warrior');
    click('camp-class-confirm');
    assert.deepEqual(game.exportState(), before);
    click('entry-confirm');
    const departed = game.exportState();
    click('entry-confirm');
    assert.deepEqual(game.exportState(), departed);
    assert.equal(game.profession, 'warrior');
    assert.equal(game.phase, 'map');
    assert.deepEqual(game.cards.map(c => c.kind), [
        ...Array(5).fill('suit_b1'), ...Array(4).fill('suit_b2'), 'lab_blood_erosion',
    ]);
    assert.deepEqual(game.startingRelics.map(r => r.id), ['arsenal_heart']);
});
test('arriving home allows the next departure via loadout selection', () => {
    const c = setup();
    c.session.execute({ type: 'start', tier: 'emergency' });
    Object.assign(c.game, { expeditionMap: null, extractionMap: null, fixedDone: true, route: 'A', pathIndex: c.game.scenario.routes.A.length });
    c.session.advanceTime(1);
    const before = c.game.exportState();
    assert.equal(c.game.phase, 'shelter');
    assert.equal(c.game.day, 2);
    c.click('camp-gate');
    assert.equal(c.ui.overlay, 'entry');
    c.click('modal-cancel');
    assert.equal(c.ui.overlay, null);
    assert.deepEqual(c.game.exportState(), before);
});
test('clicking a discovered card claims it once without a confirmation', () => {
    const c = startedRewards(),
        before = c.game.exportState();
    const offered = c.game.rewards.cards[0];
    c.click('reward-select-0');
    assert.equal(c.ui.rewardSelection, -1);
    assert.deepEqual(c.commands, [{ type: 'discover', kind: offered, position: 0 }]);
    assert.equal(c.game.phase, 'map');
    assert.equal(c.game.cards.length, before.cards.length + 1);
    assert.equal(c.game.cards[c.game.cards.length - 1].kind, offered);
    const after = c.game.exportState();
    c.click('reward-select-0');
    c.click('discover-confirm');
    assert.equal(c.commands.length, 1);
    assert.deepEqual(c.game.exportState(), after);
});
test('in-combat card selection still waits for confirmation', () => {
    const c = setup();
    c.game.phase = 'battle';
    c.game.battle = { cardChoice: { mode: 'retain-hand', ids: ['a', 'b'] } };
    c.click('reward-select-1');
    assert.equal(c.ui.rewardSelection, 1);
    assert.deepEqual(c.commands, []);
    c.session.execute = () => ({ ok: true });
    c.click('resolve-choice-confirm');
    assert.deepEqual(c.commands, [{ type: 'resolve-combat-choice', id: 'b' }]);
});
test('inventory filters, sorting and card reader never execute game commands', () => {
    const c = setup();
    c.session.execute({ type: 'start', tier: 'emergency' });
    const before = c.game.exportState();
    c.click('bag');
    c.click('bag-filter-deck');
    c.click('bag-sort');
    c.click('inspect-' + c.game.cards[0].id);
    assert.equal(c.ui.bagReader, true);
    c.click('modal-close');
    assert.equal(c.ui.overlay, 'bag');
    assert.equal(c.ui.bagReader, false);
    c.click('modal-close');
    assert.equal(c.ui.overlay, null);
    assert.deepEqual(c.game.exportState(), before);
    assert.equal(c.commands.length, 0);
});
test('map browsing is read-only and cannot replace another open modal', () => {
    const c = setup();
    c.session.execute({ type: 'start', tier: 'emergency' });
    const before = c.game.exportState();
    c.click('map');
    assert.equal(c.ui.overlay, 'map');
    c.click('map');
    assert.equal(c.ui.overlay, null);
    c.click('bag');
    c.click('map');
    assert.equal(c.ui.overlay, 'bag');
    assert.deepEqual(c.game.exportState(), before);
    assert.equal(c.commands.length, 0);
});
test('opening help overlay never executes game commands', () => {
    const c = setup();
    c.session.execute({ type: 'start', tier: 'emergency' });
    const before = c.game.exportState();
    c.click('rules-help');
    assert.equal(c.ui.overlay, 'help');
    assert.deepEqual(c.game.exportState(), before);
    assert.equal(c.commands.length, 0);
});
test('pointer selection never casts a card, while gamepad confirm and choosing a target still do', () => {
    const ui = initialUiState(), played = [];
    const view = {
        phase: 'battle',
        battle: { hand: [{ id: 'guard' }, { id: 'strike' }] },
        suitPreview: card => ({ target: card.id === 'strike' }),
        cardBlocked: () => '',
    };
    const router = new UiActionRouter({ view }, ui, {
        refresh() {},
        playCard: (...args) => played.push(args),
    });
    const select = (payload) => router.handle({ id: 'card-select', payload });
    select('guard');
    select('guard');
    select('strike');
    assert.equal(ui.selectedCard, 'strike');
    select('guard');
    assert.equal(ui.selectedCard, '');
    router.handle({ id: 'enemy-target', payload: '' });
    assert.deepEqual(played, []);
    router.handle({ id: 'card-confirm', payload: 'guard' });
    select('strike');
    assert.deepEqual(played, [['guard']]);
    router.handle({ id: 'enemy-target', payload: '' });
    assert.deepEqual(played, [['guard'], ['strike', 0]]);
});

test('battle right-click card-cancel clears selected card without mutating game state or affecting overlays', () => {
    const c = setup();
    c.session.execute({ type: 'start', tier: 'emergency' });
    const before = c.game.exportState();
    c.ui.selectedCard = 'hand-card-1';
    c.click('card-cancel');
    assert.equal(c.ui.selectedCard, '');
    assert.deepEqual(c.game.exportState(), before);
    assert.equal(c.commands.length, 0);
    c.ui.selectedCard = 'hand-card-2';
    c.ui.overlay = 'bag';
    c.click('card-cancel');
    assert.equal(c.ui.selectedCard, 'hand-card-2');
});
