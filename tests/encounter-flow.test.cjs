const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createGameLoader();
const core = (name) => load(path.join(__dirname, '../assets/game/core', name + '.ts'));
const { SurvivalGame } = core('SurvivalGame');
const { FOUR_SUIT_SCENARIO } = core('content/GameScenario');
const { SUIT_ENEMIES } = core('content/SuitEnemies');
const { SuitBattleFlow } = core('systems/SuitBattleFlow');
const { spawnFormation } = core('systems/EnemyTurn');
const { encounterCardHint, validateEncounter } = core('queries/EncounterQueries');
const { encounterHitCount } = core('queries/EncounterPlan');
const { intentDamage } = core('queries/BattleQueries');
const { Random } = core('Random');

function preview(id) {
    const g = new SurvivalGame(3, FOUR_SUIT_SCENARIO);
    assert.ok(g.start('standard').ok);
    assert.ok(g.startPreviewEncounter(id).ok);
    return g;
}

function temporary(g, kind, index = 1) {
    const card = { id: 'temp-' + kind, kind: 'suit_' + kind, temporary: true };
    g.battle.hand.splice(index, 0, card);
    return card;
}

function verifyPlay(g, card) {
    const b = g.battle,
        before = { block: b.block, hp: b.hp, hand: b.hand.length, stamina: b.stamina };
    const p = g.suitPreview(card, 0);
    assert.ok(g.play(card.id, 0).ok);
    while(b.suit.choice)assert.ok(g.resolveCombatChoice(b.suit.choice.options[0].id).ok);
    assert.equal(before.hp - b.hp, p.totalDamage, 'actual damage matches the preview');
    assert.equal(b.block - before.block, p.block, 'actual block matches the preview');
    assert.equal(b.hand.length, before.hand - 1 + p.draw, 'actual extra draw matches the preview');
    assert.equal(before.stamina - b.stamina, p.cost);
    validateEncounter(b);
    return p;
}

test('ordinary attacks and defense still refresh authored squares and bars after a real play', () => {
    for (const id of ['b01', 'b12']) {
        for (const code of ['29', '32', '63']) {
            const g = preview(id);
            const card = temporary(g, code);
            const was = encounterHitCount(g.battle);
            const p = verifyPlay(g, card);
            if (code === '32') assert.equal(p.draw, 0);
            if (code === '63') assert.equal(p.totalDamage, 5);
            if (id === 'b01' || code !== '63') assert.notEqual(encounterHitCount(g.battle), was);
        }
    }
    const chess = preview('b12');
    verifyPlay(chess, temporary(chess, 'b2'));
    assert.equal(encounterHitCount(chess.battle), 1);
    verifyPlay(chess, temporary(chess, '63'));
    assert.equal(encounterHitCount(chess.battle), 2);
});

test('a pre-play hand index stays fixed through a suspended die choice and resolves only once', () => {
    const g = preview('b01');
    const card = temporary(g, 'b4');
    assert.ok(g.play(card.id, 0).ok);
    const b = g.battle;
    assert.ok(b.suit.choice);
    assert.ok(b.encounter.pendingBar);
    assert.equal(b.encounter.bars, 0);
    const restored = JSON.parse(JSON.stringify(b));
    validateEncounter(restored);
    const option = b.suit.choice.options[0].id;
    const flow = new SuitBattleFlow(
        { health: g.health },
        restored,
        new Random(g.random.state),
        () => 'unused'
    );
    assert.ok(flow.answer(option).ok);
    assert.ok(g.resolveCombatChoice(option).ok);
    assert.equal(restored.encounter.bars, 1);
    assert.equal(restored.encounter.pendingBar, false);
    assert.deepEqual(restored.encounter, b.encounter);
    assert.equal(flow.answer(option).ok, false);
    assert.equal(restored.encounter.bars, 1);
});

test('only the first hit loses damage and a charged seal changes the cost of one physical card', () => {
    const shell = preview('s01');
    const p = verifyPlay(shell, temporary(shell, '16'));
    assert.ok(p.hits >= 2);
    assert.equal(p.nextDamage - p.damage, 2);
    const elite = preview('e14');
    const b = elite.battle,
        left = b.hand[0],
        right = b.hand[b.hand.length - 1];
    assert.equal(encounterCardHint(b, left), '恶签');
    const initial = elite.incomingDamage;
    verifyPlay(elite, left);
    assert.equal(elite.incomingDamage, initial - 4);
    assert.equal(elite.suitPreview(right).cost, 2);
    assert.equal(elite.suitPreview(b.hand[0]).cost, 1);
    verifyPlay(elite, right);
    assert.equal(elite.incomingDamage, initial - 8);
});

test('only the defensive Joker branch covers sand, and hints never mark cards outside the hand', () => {
    for (const branch of ['attack', 'skill']) {
        const g = preview('s05');
        const card = temporary(g, '35');
        assert.ok(g.play(card.id, 0).ok);
        assert.ok(g.resolveCombatChoice(branch).ok);
        assert.equal(g.battle.encounter.sand, branch === 'attack');
    }
    for (const id of ['b01', 'e06']) {
        const { battle } = preview(id);
        assert.equal(encounterCardHint(battle, battle.draw[0]), '');
    }
});

test('normal draw does not ring the bell, delayed draws and natural wheel draws do', () => {
    for (const reason of ['none', 'delay', 'wheel']) {
        const g = preview('b07');
        const b = g.battle;
        if (reason === 'delay') b.suit.encoreDraw = 1;
        if (reason === 'wheel') b.suit.lit = ['♠', '♦', '♣', '♥'];
        assert.ok(g.endTurn().ok);
        assert.equal(b.encounter.ringing, reason === 'none' ? '' : 'D');
    }
});

test('preventing a hit without spending block cannot sharpen teeth or create echoes', () => {
    for (const id of ['s06', 'b10']) {
        const g = preview(id);
        const b = g.battle;
        b.suit.preventHits = 1;
        const before = g.health;
        assert.ok(g.endTurn().ok);
        assert.equal(g.health, before);
        if (id === 's06') assert.equal(b.encounter.sharpened, false);
        else assert.equal(b.encounter.leftEcho, 0);
    }
});

test('a guarded dog checks the block remaining after the front slot and can resume mid-turn', () => {
    for (const shield of [0, 4, 5, 7]) {
        const g = preview('s01'),
            b = g.battle;
        const pair = spawnFormation(g.scenario, g.content.enemies, 's01', ['s02']);
        Object.assign(b, pair);
        b.draw.push(...b.hand);
        b.hand = [];
        delete b.suit;
        const flow = new SuitBattleFlow(g, b, g.random, () => 'unused');
        flow.start();
        b.block = shield;
        // A real card play refreshes both enemy intents, including the shield check in slot one.
        const card = temporary(g, 'b1');
        assert.ok(flow.play(card.id, 0).ok);
        const front = SUIT_ENEMIES.s01.cycle[0].damage;
        const extra = Number(shield <= front);
        const rear = SUIT_ENEMIES.s02.cycle[0].damage + extra;
        assert.equal(intentDamage(b.companions[0]), rear);
        const before = g.health;
        assert.ok(g.endTurn(0, b.turn).ok);
        assert.equal(b.pendingEnemy, 1);
        assert.equal(g.incomingDamage, rear);
        const resumed = SurvivalGame.fromState(g.exportState(), g.content);
        assert.ok(resumed.endTurn(1, resumed.battle.turn).ok);
        assert.equal(before - resumed.health, Math.max(0, front + rear - shield));
        assert.equal(resumed.battle.turn, 2);
        assert.equal(resumed.battle.encounter.round, 2);
        assert.equal(resumed.battle.companions[0].encounter.round, 2);
    }
});

test('29 applies its reduction to every real enemy segment and 20 earns chips after a fully defended enemy action',()=>{
    const g=preview('s01'),b=g.battle;
    const guard=temporary(g,'20');
    assert.ok(g.play(guard.id).ok);
    const cut=temporary(g,'29');assert.ok(g.play(cut.id).ok);
    const incoming=encounterHitCount(b);
    assert.ok(incoming>=1);
    const before=g.health;
    assert.ok(g.endTurn().ok);
    assert.equal(g.health,before);
    assert.equal(b.suit.pot,3);
});
