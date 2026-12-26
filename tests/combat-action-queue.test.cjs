const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const load = require('./fixtures/archived-cards.cjs').createGameLoader();
const { installCatalog, validateCatalog } = load(path.join(root, 'assets/game/core/content/CardCatalog.ts'));
const { CombatActionQueue } = load(path.join(root, 'assets/game/core/systems/CombatActionQueue.ts'));
const { calculateAttackDamage } = load(path.join(root, 'assets/game/core/systems/DamagePipeline.ts'));
const { GameSession } = load(path.join(root, 'assets/game/application/GameSession.ts'));
const { ASHEN_LABYRINTH_SCENARIO } = load(path.join(root, 'assets/game/core/content/GameScenario.ts'));
const { enterOfferedBattle } = require('./fixtures/offered-battle.cjs');

installCatalog(validateCatalog(JSON.parse(fs.readFileSync(path.join(root, 'assets/resources/data/cards.json'), 'utf8'))));

function createBattleGame(seed = 17) {
    const session = new GameSession(seed, undefined, ASHEN_LABYRINTH_SCENARIO);
    assert.equal(session.execute({ type: 'start', tier: 'standard' }).ok, true);
    enterOfferedBattle(session);
    assert.equal(session.game.phase, 'battle');
    return session.game;
}

test('CombatActionQueue drains FIFO, prioritizes addToTop / addAllToTop in order, supports stop, and guards loops', () => {
    const queue = new CombatActionQueue();
    const order = [];
    queue.addToBottom({ type: 'gain-block', amount: 1, source: 'first' });
    queue.addToBottom({ type: 'gain-block', amount: 2, source: 'second' });

    const summary = queue.drain((action, ctx) => {
        order.push(action.source ?? action.type);
        if (action.type === 'gain-block' && action.source === 'first') {
            ctx.addAllToTop([
                { type: 'gain-block', amount: 3, source: 'top-a' },
                { type: 'gain-block', amount: 4, source: 'top-b' },
            ]);
            ctx.addToTop({ type: 'gain-block', amount: 5, source: 'urgent' });
        }
    });

    assert.deepEqual(order, ['first', 'urgent', 'top-a', 'top-b', 'second']);
    assert.equal(summary.stepsExecuted, 5);
    assert.equal(summary.stopped, false);

    // Stop halts remaining actions cleanly
    const haltQueue = new CombatActionQueue();
    const ran = [];
    haltQueue.addToBottom({ type: 'consume-rage' });
    haltQueue.addToBottom({ type: 'consume-calibration' });
    const halted = haltQueue.drain((action, ctx) => {
        ran.push(action.type);
        ctx.stop();
    });
    assert.deepEqual(ran, ['consume-rage']);
    assert.equal(halted.stopped, true);

    // Infinite addToTop loop triggers deterministic safety guard
    const runaway = new CombatActionQueue(8);
    runaway.addToBottom({ type: 'consume-rage' });
    assert.throws(
        () =>
            runaway.drain((action, ctx) => {
                ctx.addToTop(action);
            }),
        /max step guard/
    );
});

test('DamagePipeline computes staged base, additive, hits, calm calibration, percentMaxHp, and bloodErosion', () => {
    const card = {
        id: 'test_strike',
        name: '测试斩',
        tag: '攻击',
        cost: 1,
        weight: 0,
        text: '',
        color: '#fff',
        art: 'attack',
        role: 'normal',
        initialCount: 0,
        reward: false,
        effect: { type: 'damage', amount: 4, bonusWhen: 'after-attack', bonus: 2, hits: 2 },
    };
    const battle = {
        enemy: 'orthros',
        hp: 20,
        maxHp: 30,
        bloodErosionTurns: 2,
        attack: 5,
        strongAttack: 8,
        intent: 'attack',
        boosted: false,
        stamina: 3,
        maxStamina: 3,
        turn: 1,
        block: 0,
        draw: [],
        hand: [],
        discard: [],
        weapon: null,
        equippedTurn: 0,
        attackedThisTurn: true,
        calm: {
            persistent: 2,
            temporary: 1,
            applied: 1,
            limit: 4,
            deferred: null,
            freeSkill: false,
            calibrated: true,
            spent: 0,
            guardPerLayer: 0,
            drawOnDefer: 0,
            counter: 0,
            retained: null,
        },
    };
    const breakdown = calculateAttackDamage({
        card,
        battle,
        strength: 2,
        playedCard: true,
        target: battle,
        rage: { threshold: 5, damagePercentMaxHp: 0.2 },
    });

    // base = 4 + 2 (after-attack) = 6; additive = +2 -> 8; hits = 2 -> 16; calibrated x3 -> 48
    // percentMaxHp = ceil(30 * 0.2) = 6; bloodErosion = ceil(20 * 10 / 100) = 2 -> total 56
    assert.equal(breakdown.base, 6);
    assert.equal(breakdown.additive, 2);
    assert.equal(breakdown.afterHits, 16);
    assert.equal(breakdown.afterLabyrinth, 48);
    assert.equal(breakdown.percentMaxHp, 6);
    assert.equal(breakdown.bloodErosion, 2);
    assert.equal(breakdown.total, 56);
});

test('CombatRules emits ordered CombatActionQueue events across card play, end turn, and battle victory', () => {
    const game = createBattleGame(17);
    const startTypes = game.lastCombatEvents.map((e) => e.type);
    assert.ok(startTypes.includes('turn-started'));
    assert.ok(startTypes.includes('draw-cards'));
    assert.equal(game.lastCombatEvents.find((e) => e.type === 'draw-cards').requested, 5);
    assert.equal(game.battle.hand.length, 5);

    const attackCard = game.battle.hand.find((c) => game.content.cards[c.kind].effect.type === 'damage');
    assert.ok(attackCard, 'expected an attack card in opening hand');
    const playRes = game.play(attackCard.id, 0);
    assert.equal(playRes.ok, true);

    const playTypes = game.lastCombatEvents.map((e) => e.type);
    assert.equal(playTypes[0], 'card-play-start');
    assert.ok(playTypes.includes('damage-enemy'));
    assert.equal(playTypes[playTypes.length - 1], 'card-disposed');
    const disposed = game.lastCombatEvents.find((e) => e.type === 'card-disposed');
    assert.equal(disposed.destination, 'discard');

    const endRes = game.endTurn();
    assert.equal(endRes.ok, true);
    const endTypes = game.lastCombatEvents.map((e) => e.type);
    assert.equal(endTypes[0], 'end-turn-discard');
    assert.ok(endTypes.includes('turn-started'));
    assert.equal(endTypes[endTypes.length - 1], 'draw-cards');
    assert.equal(game.lastCombatEvents.find((e) => e.type === 'draw-cards').requested, 5);
    assert.equal(game.battle.hand.length, 5);
});

test('Reactive calm defer draw resolves via addToTop before played card disposal', () => {
    const game = createBattleGame(17);
    const calmCardKind = Object.keys(game.content.cards).find(
        (k) => game.content.cards[k].effect.labyrinth?.rule === 'calm'
    );
    assert.ok(calmCardKind, 'expected a calm labyrinth card in catalog');
    const calmAmount = game.content.cards[calmCardKind].effect.labyrinth.amount;
    game.battle.calm.persistent = Math.max(0, game.battle.calm.limit - calmAmount);
    game.battle.calm.drawOnDefer = 1;
    game.battle.stamina = 3;
    const injected = { id: 'queued-calm-1', kind: calmCardKind, temporary: false };
    game.battle.hand.push(injected);

    const res = game.play(injected.id, 0);
    assert.equal(res.ok, true);
    assert.equal(game.battle.calm.deferred, 'scheduled');

    const types = game.lastCombatEvents.map((e) => e.type);
    const labIdx = types.indexOf('apply-labyrinth');
    const drawIdx = types.indexOf('draw-cards', labIdx + 1);
    const disposeIdx = types.indexOf('card-disposed');
    assert.ok(labIdx >= 0 && drawIdx > labIdx && disposeIdx > drawIdx, `expected reactive addToTop draw before disposal: ${types.join(' -> ')}`);
});
