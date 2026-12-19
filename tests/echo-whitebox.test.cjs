const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const load = require('../tools/load-ts.cjs').createGameLoader();
const { installGameContent } = load(path.join(root, 'assets/game/core/content/ContentRegistry.ts'));
const { WHITEBOX_ECHO_ID, LABYRINTH_ENEMIES } = load(
    path.join(root, 'assets/game/core/content/LabyrinthEnemies.ts')
);
const { GameSession } = load(path.join(root, 'assets/game/application/GameSession.ts'));
const { SaveRepository } = load(path.join(root, 'assets/game/infrastructure/SaveRepository.ts'));
const { enterWhiteboxPreview } = load(
    path.join(root, 'assets/game/presentation/dev/EncounterPreview.ts')
);

installGameContent(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/resources/data/cards.json'), 'utf8')),
    JSON.parse(fs.readFileSync(path.join(root, 'assets/resources/data/enemies.json'), 'utf8'))
);

function startWhitebox(seed = 17, saves) {
    const session = new GameSession(seed, saves);
    enterWhiteboxPreview(session);
    return session;
}

function findHandCard(session, predicate) {
    const card = session.view.battle.hand.find((c) => predicate(session.view.content.cards[c.kind]));
    assert.ok(card, `Expected matching card in hand: ${JSON.stringify(session.view.battle.hand)}`);
    return card;
}

test('echo-whitebox stays isolated from shipped labyrinth pools and starts with 3x2 multi-hit', () => {
    assert.equal(Object.prototype.hasOwnProperty.call(LABYRINTH_ENEMIES, WHITEBOX_ECHO_ID), false);
    const session = startWhitebox(17);
    const view = session.view;
    assert.equal(view.phase, 'battle');
    assert.equal(view.battle.enemy, WHITEBOX_ECHO_ID);
    assert.equal(view.battle.hp, 36);
    assert.equal(view.battle.maxHp, 36);
    assert.equal(view.battle.armor, 0);
    assert.equal(view.battle.attack, 3);
    assert.equal(view.battle.hits, 2);
    assert.equal(view.battle.intent, 'attack');
    assert.equal(view.battle.echo, 'finale-guard');
    assert.equal(view.incomingDamage, 6);
});

test('same-turn live echo flips immediately between multi-hit attack and armor+growth on card plays', () => {
    const session = startWhitebox(17);
    const defCard = findHandCard(session, (d) => d.effect.type !== 'damage');
    const atkCard = findHandCard(session, (d) => d.effect.type === 'damage');

    // Non-damage card immediately flips THIS turn to Armor +6 & Attack Growth +1 (0 incoming)
    const r1 = session.execute({ type: 'play-card', id: defCard.id });
    assert.equal(r1.ok, true, r1.message);
    assert.equal(session.view.battle.intent, 'prepare');
    assert.equal(session.view.battle.intentArmor, 6);
    assert.equal(session.view.battle.intentGrowth, 1);
    assert.equal(session.view.incomingDamage, 0);
    assert.ok(
        session.view.lastCombatEvents.some(
            (e) =>
                e.type === 'enemy-echo-shift' &&
                e.intent === 'prepare' &&
                e.intentArmor === 6 &&
                e.intentGrowth === 1
        )
    );

    // Damage card immediately flips THIS turn BACK to Multi-Hit 3x2 (6 incoming)
    const r2 = session.execute({ type: 'play-card', id: atkCard.id });
    assert.equal(r2.ok, true, r2.message);
    assert.equal(session.view.battle.intent, 'attack');
    assert.equal(session.view.battle.hits, 2);
    assert.equal(session.view.battle.intentArmor, 0);
    assert.equal(session.view.battle.intentGrowth, 0);
    assert.equal(session.view.incomingDamage, 6);
    assert.ok(
        session.view.lastCombatEvents.some(
            (e) => e.type === 'enemy-echo-shift' && e.intent === 'attack' && e.hits === 2
        )
    );
});

test('echo guard grants armor + permanent growth, absorbs player damage first, and clears on next enemy attack', () => {
    const saved = new Map();
    const storage = {
        getItem: (k) => saved.get(k) ?? null,
        setItem: (k, v) => saved.set(k, v),
    };
    const session = startWhitebox(17, new SaveRepository(storage));
    const startHealth = session.view.health;
    const defCard = findHandCard(session, (d) => d.effect.type !== 'damage');
    assert.equal(session.execute({ type: 'play-card', id: defCard.id }).ok, true);
    assert.equal(session.saveWarning, '');

    // End Turn 1 while in prepare echo -> 0 HP loss, +6 enemy armor, attack grows 3 -> 4 (4x2 = 8)
    const end1 = session.execute({ type: 'end-turn' });
    assert.equal(end1.ok, true, end1.message);
    assert.equal(session.saveWarning, '');
    assert.equal(session.view.health, startHealth);
    assert.equal(session.view.battle.turn, 2);
    assert.equal(session.view.battle.armor, 6);
    assert.equal(session.view.battle.attack, 4);
    assert.equal(session.view.battle.hits, 2);
    assert.equal(session.view.battle.intent, 'attack');
    assert.equal(session.view.incomingDamage, 8);
    assert.ok(
        session.view.lastCombatEvents.some(
            (e) => e.type === 'enemy-prepare-action' && e.armorGained === 6 && e.attackGained === 1
        )
    );

    // Save/reload round-trip preserves armor, hits, growth, and echo rule
    const reloaded = new GameSession(17, new SaveRepository(storage));
    assert.equal(reloaded.restored, true, reloaded.startupMessage);
    assert.equal(reloaded.view.battle.enemy, WHITEBOX_ECHO_ID);
    assert.equal(reloaded.view.battle.armor, 6);
    assert.equal(reloaded.view.battle.attack, 4);
    assert.equal(reloaded.view.battle.hits, 2);
    assert.equal(reloaded.view.battle.echo, 'finale-guard');

    // Attack into 6 enemy armor -> armor absorbs damage BEFORE HP!
    const hpBefore = session.view.battle.hp;
    const atkCard = findHandCard(session, (d) => d.effect.type === 'damage');
    const atkDmg = session.view.attackDamage(atkCard.kind);
    assert.ok(atkDmg > 0);
    const atkRes = session.execute({ type: 'play-card', id: atkCard.id });
    assert.equal(atkRes.ok, true, atkRes.message);
    assert.equal(session.saveWarning, '');
    const expectedBlocked = Math.min(6, atkDmg);
    const expectedHpLoss = Math.max(0, atkDmg - 6);
    assert.equal(session.view.battle.armor, 6 - expectedBlocked);
    assert.equal(session.view.battle.hp, hpBefore - expectedHpLoss);
    const dmgEv = session.view.lastCombatEvents.find((e) => e.type === 'damage-enemy');
    assert.ok(dmgEv);
    assert.equal(dmgEv.armorBlocked, expectedBlocked);
    assert.equal(dmgEv.amount, expectedHpLoss);

    // End Turn 2 with player block = 5 against 4x2 (8) -> clears leftover enemy armor, deals 3 HP loss
    session.game.battle.armor = 3;
    session.game.battle.block = 5;
    const end2 = session.execute({ type: 'end-turn' });
    assert.equal(end2.ok, true, end2.message);
    assert.equal(session.view.battle.armor, 0);
    assert.equal(session.view.health, startHealth - 3);
    const enemyAtkEv = session.view.lastCombatEvents.find((e) => e.type === 'enemy-attack');
    assert.ok(enemyAtkEv);
    assert.equal(enemyAtkEv.hits, 2);
    assert.equal(enemyAtkEv.incoming, 8);
    assert.equal(enemyAtkEv.blocked, 5);
    assert.equal(enemyAtkEv.hpLoss, 3);
});
