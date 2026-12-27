const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const load = require('../tools/load-ts.cjs').createLoader();
const core = (file) => load(path.join(__dirname, '../assets/game/core', file + '.ts'));
const { SUIT_ENEMIES, selectEncounter, validEncounter, isSuitEnemy } = core('content/SuitEnemies');
const { Random } = core('Random');
const { EncounterEngine } = core('systems/EncounterEngine');
const { encounterHitCount } = core('queries/EncounterPlan');
const { intentDamage } = core('queries/BattleQueries');
const {
    encounterCardHint,
    encounterDescription,
    encounterIntent,
    encounterProgress,
    validateEncounter,
} = core('queries/EncounterQueries');

const { suitCard } = core('content/SuitCards');
const atk = 'suit_b1',
    otherAtk = 'suit_b1_plus',
    def = 'suit_b2';
const standard = [atk, def, otherAtk, def, atk];

/** Feed controlled physical hands and actual card events through the encounter ports. */
function fight(id, cards = standard) {
    const spec = SUIT_ENEMIES[id];
    const b = { enemy: id, hp: spec.hp, maxHp: spec.hp, strongAttack: spec.strongAttack, block: 0 };
    const hits = [];
    const events = [];
    const engine = new EncounterEngine(b, {
        stopped: () => b.hp === 0,
        emit: (e) => events.push(e),
        cardInfo: suitCard,
        hit(slot, amount, count = 1) {
            hits.push(...Array(count).fill(amount));
            const blocked = Math.min(b.block, amount * count);
            b.block -= blocked;
            return { blocked, hpLoss: amount * count - blocked };
        },
    });
    engine.init();
    function deal(kinds) {
        b.block = 0;
        b.stamina = 3;
        b.hand = kinds.map((kind, i) => ({ id: b.encounter.round + '-' + i, kind }));
        engine.beginTurn();
        engine.afterDraw();
    }
    deal(cards);
    function next(kinds = standard) {
        engine.act(0);
        deal(kinds);
    }
    function play(i, actions = () => {}) {
        const card = b.hand[i],
            type = suitCard(card.kind).type;
        engine.beforePlay(card, type);
        b.hand.splice(i, 1);
        actions(card);
        engine.afterPlay(card, type);
    }
    function damage(amount, copied = false) {
        engine.onEvent({
            type: 'damage-enemy',
            enemySlot: 0,
            amount,
            sourceCardKind: b.encounter.activeAttack,
            copied,
            remainingHp: b.hp,
        });
    }
    function guard(amount) {
        b.block += amount;
        engine.onEvent({ type: 'gain-block', amount, totalBlock: b.block, source: def });
    }
    return { b, s: b.encounter, engine, hits, events, next, play, damage, guard };
}

test('all authored enemies are reachable, early normals are single and groups are ordered', () => {
    const rng = new Random(343),
        replay = new Random(343),
        seen = new Set();
    let pairs = 0;
    for (let i = 0; i < 2048; i++) {
        for (const [elite, boss] of [
            [false, false],
            [true, false],
            [false, true],
        ]) {
            const stage = 1 + (i % 2),
                completed = i % 7;
            const formation = selectEncounter(rng, stage, completed, elite, boss);
            assert.deepEqual(formation, selectEncounter(replay, stage, completed, elite, boss));
            assert.ok(validEncounter(formation, elite, boss));
            if (formation.includes('s02')) assert.deepEqual(formation, ['s02']);
            if (elite || boss || completed < 3) assert.equal(formation.length, 1);
            if (formation.length === 2) pairs++;
            for (const id of formation) seen.add(id);
        }
    }
    assert.deepEqual(seen, new Set(Object.keys(SUIT_ENEMIES)));
    assert.equal(seen.size, 30);
    assert.ok(pairs > 100 && pairs < 500);
    assert.equal(isSuitEnemy('constructor'), false);
    assert.ok(validEncounter(['s02'], false, false));
    assert.equal(validEncounter(['s01', 's02'], false, false), false);
    assert.equal(validEncounter(['s02', 's01'], false, false), false);
    assert.equal(validEncounter(['s01'], false, true), false);
    assert.equal(validEncounter(['e01', 'b01'], true, true), false);
    assert.equal(validEncounter([], false, false), false);
});

test('every action attacks, including growth and setup, with weakness and exact ordered intent', () => {
    for (const id of Object.keys(SUIT_ENEMIES)) {
        const { engine, b, hits, next } = fight(id);
        b.weak = 2;
        b.vulnerable = 3;
        for (let round = 1; round <= 12; round++) {
            engine.refresh();
            assert.match(encounterIntent(b), /攻击/);
            assert.ok(encounterDescription(b));
            assert.equal(typeof encounterProgress(b), 'string');
            assert.equal(typeof encounterCardHint(b, b.hand[0]), 'string');
            validateEncounter(JSON.parse(JSON.stringify(b)));
            const total = intentDamage(b),
                count = encounterHitCount(b),
                start = hits.length;
            next();
            const delivered = hits.slice(start);
            assert.ok(total > 0, id + ' turn ' + round);
            assert.equal(delivered.length, count, id);
            assert.equal(
                delivered.reduce((a, n) => a + n, 0),
                total,
                id
            );
            assert.equal(b.weak, Math.max(0, 2 - round));
            assert.equal(b.vulnerable, Math.max(0, 3 - round));
        }
    }
});

test('the opening pool rewards card order and offers one-shot counterplay', () => {
    const shell = fight('s01');
    assert.equal(shell.engine.adjustDamage(6, atk, shell.b), 4);
    shell.play(0, () => {
        shell.damage(4);
        assert.equal(shell.engine.adjustDamage(6, atk, shell.b), 6);
    });
    const dog = fight('s02');
    assert.equal(encounterHitCount(dog.b), 2);
    dog.guard(1);
    assert.equal(encounterHitCount(dog.b), 1);
    const worm = fight('s03');
    assert.equal(encounterCardHint(worm.b, worm.b.hand[0]), '绊手');
    worm.play(0);
    assert.equal(intentDamage(worm.b), 5);
    const safe = fight('s03');
    safe.play(1);
    safe.play(0);
    assert.equal(intentDamage(safe.b), 3);
    const crow = fight('s04');
    crow.next();
    crow.play(0);
    crow.play(1);
    crow.play(2);
    crow.next();
    assert.equal(crow.b.armor, 2);
    crow.next();
    assert.equal(crow.b.armor, 0);
    for (const cover of [false, true]) {
        const lizard = fight('s05');
        if (cover) lizard.play(1);
        lizard.next();
        assert.equal(intentDamage(lizard.b), cover ? 5 : 7);
    }
});

test('exact guard, repeated attack, shield shave, shuffle and gap triggers are bounded', () => {
    for (const shield of [3, 4, 5]) {
        const teeth = fight('s06');
        teeth.guard(shield);
        teeth.next();
        assert.equal(teeth.s.sharpened, shield === 4);
        teeth.guard(intentDamage(teeth.b));
        teeth.next();
        if (shield === 4) assert.equal(teeth.s.sharpened, false);
    }
    const frog = fight('s07');
    frog.play(0);
    assert.equal(frog.engine.adjustDamage(6, otherAtk, frog.b), 5);
    frog.play(1, () => frog.damage(5));
    assert.equal(frog.engine.adjustDamage(6, atk, frog.b), 6);
    const claw = fight('s08');
    claw.next();
    claw.guard(5);
    claw.guard(5);
    assert.match(encounterIntent(claw.b), /先削 2/);
    claw.engine.act(0);
    assert.equal(claw.b.block, 0);
    const bat = fight('s09');
    const expected = intentDamage(bat.b);
    for (let i = 0; i < 3; i++)
        bat.engine.onEvent({ type: 'draw-cards', reshuffled: true, drawn: 1 });
    assert.equal(intentDamage(bat.b), expected + 2);
    const doll = fight('s10');
    doll.play(0, () => {
        doll.damage(2);
        doll.damage(2);
    });
    doll.next();
    assert.equal(doll.b.armor, 2);
});

test('late monsters preserve physical hand marks and count active attacks once', () => {
    const rat = fight('s11');
    for (let i = 0; i < 2; i++) {
        rat.b.stamina = 0;
        for (let n = 0; n < 2; n++) rat.engine.onEvent({ type: 'card-play-start', cost: 1 });
        assert.equal(rat.s.nails, i + 1);
        rat.next();
    }
    assert.equal(rat.s.nails, 0);
    assert.equal(rat.hits[1], 2);
    const snake = fight('s12');
    snake.next();
    snake.next([atk, def, def, def, def]);
    const hands = snake.b.hand;
    assert.equal(snake.engine.adjustBlock(5, def, hands[4]), 5);
    assert.equal(snake.engine.adjustBlock(5, def, hands[3]), 4);
    snake.play(1);
    snake.play(1);
    assert.equal(snake.engine.adjustBlock(5, def, hands[1]), 5);
    const pot = fight('s13');
    pot.guard(15);
    pot.next();
    assert.equal(pot.b.armor, 3);
    const beast = fight('s14');
    beast.next();
    beast.play(0, () => beast.damage(5, true));
    beast.next();
    assert.equal(beast.s.running, 2);
    beast.next();
    assert.equal(beast.s.running, 0);
    const ghost = fight('s15');
    ghost.next();
    ghost.next();
    assert.deepEqual(ghost.s.shadow, [ghost.b.hand[0].id, ghost.b.hand[1].id]);
    ghost.play(2);
    assert.equal(encounterHitCount(ghost.b), 2);
    ghost.play(1);
    assert.equal(encounterHitCount(ghost.b), 1);
});

test('early elites split an attack, track names and types, and break one lock per attack', () => {
    const boxer = fight('e01');
    boxer.play(1, () => boxer.guard(5));
    assert.equal(boxer.b.block, 0);
    assert.deepEqual(boxer.hits, [6]);
    assert.equal(intentDamage(boxer.b), 3);
    boxer.next();
    boxer.next();
    assert.deepEqual(boxer.hits, [6, 3, 7]);
    const killed = fight('e01');
    killed.play(0, () => {
        killed.b.hp = 0;
    });
    assert.deepEqual(killed.hits, []);
    const stamp = fight('e02');
    stamp.play(1);
    stamp.play(0);
    stamp.next([otherAtk, atk]);
    assert.equal(stamp.engine.adjustCost(1, stamp.b.hand[0]), 2);
    stamp.play(0);
    assert.equal(stamp.engine.adjustCost(1, stamp.b.hand[0]), 1);
    const locks = fight('e03');
    locks.next();
    locks.next();
    locks.play(0, () => {
        assert.equal(locks.engine.adjustDamage(6, atk, locks.b), 4);
        locks.damage(4);
        assert.equal(locks.engine.adjustDamage(6, atk, locks.b), 6);
        locks.damage(6);
    });
    assert.equal(locks.s.locks, 2);
    const tracker = fight('e04');
    tracker.play(0);
    tracker.play(0);
    tracker.next();
    tracker.play(2);
    tracker.play(1);
    assert.equal(encounterHitCount(tracker.b), 4);
    tracker.next();
    tracker.play(1);
    tracker.play(0);
    assert.equal(encounterHitCount(tracker.b), 1);
});

test('elites that target slots retain original columns, highest original costs and surviving spikes', () => {
    const guard = fight('e06');
    const left = guard.b.hand[2],
        right = guard.b.hand[3];
    guard.play(0);
    assert.equal(encounterCardHint(guard.b, left), '左列');
    assert.equal(encounterCardHint(guard.b, right), '右列');
    guard.play(2, () => assert.equal(guard.b.armor, 5));
    guard.play(0);
    assert.equal(guard.b.armor, 5);
    guard.next();
    assert.equal(guard.b.armor, 0);
    const smith = fight('e07');
    smith.damage(5);
    smith.damage(20);
    smith.next();
    assert.equal(smith.b.armor, 3);
    const silence = fight('e08');
    silence.next();
    silence.next([atk, def, 'suit_05', 'suit_05', atk]);
    assert.equal(silence.s.named, silence.b.hand[2].id);
    silence.play(0);
    silence.play(1);
    silence.play(0);
    assert.equal(silence.s.noise, 2);
    const spikes = fight('e11');
    spikes.next();
    spikes.play(1);
    assert.equal(spikes.hits[1], 4);
    spikes.next();
    assert.equal(spikes.s.leftSpike, '');
    assert.equal(spikes.s.rightSpike, spikes.b.hand[4].id);
    spikes.next();
    assert.equal(spikes.s.rightSpike, '');
});

test('elite seals and crossed axes separate their conditional additional strikes', () => {
    const seals = fight('e14');
    assert.equal(encounterHitCount(seals.b), 4);
    seals.play(0);
    assert.equal(seals.engine.adjustCost(1, seals.b.hand[3]), 2);
    assert.equal(seals.engine.adjustCost(1, seals.b.hand[2]), 1);
    assert.equal(encounterHitCount(seals.b), 3);
    seals.play(3);
    assert.equal(encounterHitCount(seals.b), 2);
    seals.next([atk]);
    assert.equal(seals.s.seals.length, 1);
    const axes = fight('e15');
    axes.next();
    assert.equal(intentDamage(axes.b), 20);
    axes.play(0, () => axes.damage(6));
    assert.equal(intentDamage(axes.b), 14);
    axes.guard(6);
    assert.equal(intentDamage(axes.b), 8);
});

test('the gaoler seals the first left and second right edges, never the final card', () => {
    const door = fight('b01');
    door.play(2);
    door.play(1);
    door.play(1);
    assert.equal(door.s.bars, 2);
    for (let i = 0; i < 3; i++) door.next();
    assert.equal(door.s.doors, 1);
    assert.match(encounterCardHint(door.b, door.b.hand[0]), /敌攻 \+3/);
    door.play(4);
    door.play(3);
    assert.equal(door.s.bars, 0);
    for (let i = 0; i < 3; i++) door.next();
    assert.equal(door.s.doors, 2);
    door.play(4);
    door.play(3);
    assert.equal(door.s.bars, 1);
    door.next([atk]);
    door.play(0);
    assert.equal(door.s.bars, 0);
    assert.equal(door.s.doors, 2);
});

test('the scales retain unused furnace weights and cap permanent strength', () => {
    const boss = fight('b05');
    const pay = (cost) => boss.engine.onEvent({ type: 'card-play-start', cost });
    pay(3);
    assert.equal(boss.s.spent, 0);
    for (let cycle = 0; cycle < 5; cycle++) {
        boss.next();
        pay(3);
        boss.next();
        pay(cycle ? 3 : 2);
        assert.equal(boss.s.spent, cycle ? 6 : 5);
        assert.equal(
            intentDamage(boss.b),
            SUIT_ENEMIES.b05.cycle[2].damage + boss.s.strength + (cycle ? 9 : 6)
        );
        boss.next();
        assert.equal(boss.s.strength, Math.min(3, cycle));
        assert.equal(boss.s.furnace, 2);
    }
});

test('bell learning follows actual order, ignores the normal deal and persists across cycles', () => {
    const boss = fight('b07');
    const draw = (normal) =>
        boss.engine.onEvent({ type: 'draw-cards', normal, drawn: 1, reshuffled: false });
    boss.next();
    draw(true);
    assert.equal(boss.s.ringing, '');
    draw();
    boss.engine.onStaminaGained(1);
    draw();
    boss.play(0, () => {
        boss.damage(6);
        boss.damage(4);
    });
    assert.equal(boss.s.ringing, 'DEH');
    boss.next();
    assert.equal(intentDamage(boss.b), 28);
    boss.next();
    assert.equal(boss.s.learned, 'D');
    boss.next();
    assert.equal(boss.b.armor, 4);
    draw();
    boss.engine.onStaminaGained(1);
    boss.next();
    boss.next();
    assert.equal(boss.s.learned, 'DE');
    boss.next();
    assert.equal(encounterHitCount(boss.b), 2);
    boss.play(0, () => boss.damage(10));
    boss.next();
    boss.next();
    assert.equal(boss.s.learned, 'DEH');
    boss.next();
    boss.next();
    assert.match(encounterIntent(boss.b), /削 3/);
});

test('deep bosses retain tuned ears and occupied positions without double counting overlap', () => {
    const echo = fight('b10');
    for (const total of [22, 26, 30]) {
        echo.guard(6);
        echo.next();
        echo.guard(6);
        echo.next();
        assert.equal(intentDamage(echo.b), total);
        echo.next();
    }
    assert.equal(echo.s.tunedLeft && echo.s.tunedRight, true);
    const chess = fight('b12');
    chess.next();
    chess.next();
    chess.play(0);
    chess.next();
    assert.deepEqual(chess.s.occupied, [2]);
    assert.equal(encounterHitCount(chess.b), 2);
    chess.play(1);
    chess.play(2);
    chess.next();
    chess.next();
    chess.next();
    assert.deepEqual(chess.s.occupied, [2, 4]);
    chess.next();
    chess.next();
    assert.equal(encounterHitCount(chess.b), 2);
    chess.next();
    assert.deepEqual(chess.s.occupied, [2, 4]);
});

test('encounter validation rejects impossible counters, extra fields and altered displayed intent', () => {
    for (const [id, field, bad] of [
        ['b01', 'doors', 1],
        ['b05', 'strength', 4],
        ['b07', 'learned', 'HH'],
        ['b10', 'leftEcho', 4],
        ['b12', 'occupied', [1, 1]],
        ['e06', 'left', ['a', 'b', 'c', 'd', 'e', 'f']],
        ['e14', 'seals', [3]],
        ['s11', 'nails', -1],
        ['s01', 'shell', 1],
        ['s02', 'round', 0],
        ['e01', 'bogus', 1],
    ]) {
        const { b } = fight(id);
        b.encounter[field] = bad;
        assert.throws(() => validateEncounter(b), /存档/, id);
    }
    const { b } = fight('s06');
    b.attack++;
    assert.throws(() => validateEncounter(b), /encounter damage/);
});
