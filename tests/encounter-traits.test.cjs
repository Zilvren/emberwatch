const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createLoader } = require('../tools/load-ts.cjs');
const root = path.join(__dirname, '../assets/game/core');
const source = path.join(root, '../../config/gameplay/suit-traits.json');
const defaults = require(source);

/** Use an isolated content graph. Tests never rewrite project assets or the loaded campaign. */
function configured(edit) {
    const copy = structuredClone(defaults);
    edit(copy.traits, copy);
    const load = createLoader(new Map([[source, copy]]));
    const core = (file) => load(path.join(root, file + '.ts'));
    const data = core('content/SuitEnemies');
    const queries = core('queries/EncounterQueries');
    const { EncounterEngine } = core('systems/EncounterEngine');
    const { intentDamage } = core('queries/BattleQueries');

    function fight(id) {
        const b = { enemy: id, hp: data.SUIT_ENEMIES[id].hp, block: 0 };
        const actions = [];
        const engine = new EncounterEngine(b, {
            stopped: () => false,
            emit: () => {},
            hit(slot, amount, hits = 1) {
                actions.push(...Array(hits).fill(amount));
                const blocked = Math.min(b.block, amount * hits);
                b.block -= blocked;
                return { blocked, hpLoss: amount * hits - blocked };
            },
        });
        function deal() {
            b.block = 0;
            b.hand = Array.from({ length: 6 }, (_, i) => ({ id: 'card-' + i, kind: 'strike' }));
            engine.beginTurn();
            engine.afterDraw();
        }
        function play(i) {
            const card = b.hand[i];
            engine.beforePlay(card, 'attack');
            b.hand.splice(i, 1);
            engine.afterPlay(card, 'attack');
        }
        function next() {
            const first = actions.length;
            queries.validateEncounter(structuredClone(b));
            const predicted = intentDamage(b);
            engine.act(0);
            assert.equal(
                actions.slice(first).reduce((total, n) => total + n, 0),
                predicted
            );
            deal();
        }
        engine.init();
        deal();
        return { b, actions, engine, play, next };
    }
    return { ...data, ...queries, fight, intentDamage };
}

test('each monster has a validated rule template and all mechanical inputs are immutable', () => {
    const config = configured(() => {});
    assert.deepEqual(
        Object.keys(config.SUIT_TRAITS).sort(),
        Object.keys(config.SUIT_ENEMIES).sort()
    );
    for (const [id, trait] of Object.entries(config.SUIT_TRAITS)) {
        assert.ok(Object.isFrozen(trait));
        assert.equal(config.SUIT_ENEMIES[id].ability, trait.ability);
        assert.ok(trait.ability && !trait.rule.startsWith(trait.ability + ' · '));
        assert.doesNotMatch(config.SUIT_ENEMIES[id].rule, /[{}]/);
    }
    assert.ok(Object.isFrozen(config.SEALED_SQUARES[0]));
});

test('invalid traits fail during content loading, before starting a player run', () => {
    for (const change of [
        (t) => delete t.s01,
        (t) => delete t.s02.ability,
        (t) => { t.s02.ability = '   '; },
        (t) => delete t.e11.spike,
        (t) => {
            t.b12.penalty = 0;
        },
        (t) => {
            t.b10.echoCap = 1.5;
        },
        (t) => {
            t.e03.locks = '4';
        },
        (t) => {
            t.b05.strengthCap = Infinity;
        },
        (t) => {
            t.e01.earlyHit = 100;
        },
        (t) => {
            t.e11.leftSlot = t.e11.rightSlot;
        },
        (t) => {
            t.s15.marks = 20;
        },
        (t) => {
            t.e08.bonusCap = 1;
        },
        (t) => {
            t.b10.tunedBlock = t.b10.blockPerEcho;
        },
        (t) => {
            t.s10.rule = 'missing placeholder';
        },
        (t) => {
            t.e06.rule += ' {wrongField}';
        },
        (t) => {
            t.b01.extra = 5;
        },
        (_, file) => {
            file.sealedSquares[0] = [1, 1];
        },
        (_, file) => {
            file.sealedSquares[0] = [0, 4];
        },
        (_, file) => {
            file.sealedSquares[0] = [1, 2, 3];
        },
    ])
        assert.throws(() => configured(change), /怪物机制参数无效/);
});

test('changing normal and elite traits also changes guard, hit, charge and physical card hints', () => {
    const c = configured((t) => {
        t.s01.reduction = 3;
        t.s04.armor = 2;
        t.s04.armorCap = 5;
        t.s10.gaps = 4;
        t.s10.armor = 2;
        t.e01.earlyHit = 4;
        t.e11.leftSlot = 3;
        t.e11.spike = 7;
        t.e14.fee = 2;
        t.e14.followUp = 5;
    });
    const shell = c.fight('s01');
    assert.equal(shell.engine.adjustDamage(6, 'strike', shell.b), 3);
    assert.match(c.encounterProgress(shell.b), /减 3/);
    const crow = c.fight('s04');
    crow.next();
    crow.play(0);
    crow.play(0);
    crow.play(0);
    assert.match(c.encounterIntent(crow.b), /得 5 甲/);
    crow.next();
    assert.equal(crow.b.armor, 5);
    const doll = c.fight('s10');
    assert.equal(doll.b.encounter.gaps, 4);
    doll.play(0);
    assert.match(c.encounterIntent(doll.b), /得 6 甲/);
    doll.next();
    assert.equal(doll.b.armor, 6);
    const boxer = c.fight('e01');
    const before = c.intentDamage(boxer.b);
    assert.match(c.encounterIntent(boxer.b), /先打 4/);
    boxer.play(0);
    assert.deepEqual(boxer.actions, [4]);
    assert.equal(c.intentDamage(boxer.b), before - 4);
    const spikes = c.fight('e11');
    spikes.next();
    assert.equal(c.encounterCardHint(spikes.b, spikes.b.hand[2]), '地刺 7');
    spikes.play(2);
    assert.equal(spikes.actions.at(-1), 7);
    const seals = c.fight('e14');
    const full = c.intentDamage(seals.b);
    seals.play(0);
    assert.equal(c.intentDamage(seals.b), full - 5);
    assert.equal(seals.engine.adjustCost(1, seals.b.hand.at(-1)), 3);
    assert.match(c.encounterCardHint(seals.b, seals.b.hand.at(-1)), /\+2费/);
});

test('boss balance changes agree across current intent, learned upgrades, card marks and save bounds', () => {
    const c = configured((t, file) => {
        t.b01.barDamage = 7;
        t.b01.barCap = 3;
        Object.assign(t.b05, {
            cost: 1,
            weightCap: 4,
            bonus: 2,
            smelt: 2,
            strength: 2,
            strengthCap: 7,
        });
        t.b07.bonus = 5;
        t.b07.armor = 6;
        t.b10.blockPerEcho = 4;
        t.b10.echoDamage = 6;
        t.b12.size = 7;
        t.b12.start = 5;
        t.b12.penalty = 11;
        file.sealedSquares[0] = [4, 5];
    });
    const door = c.fight('b01');
    assert.match(c.encounterDescription(door.b), /追加 7 点/);
    assert.match(c.encounterCardHint(door.b, door.b.hand[1]), /\+7/);
    for (let i = 0; i < 3; i++) door.play(1);
    assert.match(c.encounterProgress(door.b), /3\/3/);
    door.next();
    assert.deepEqual(door.actions.slice(1), [7, 7, 7]);
    const scales = c.fight('b05');
    scales.next();
    scales.engine.onEvent({ type: 'card-play-start', cost: 6 });
    scales.next();
    assert.equal(c.intentDamage(scales.b), c.SUIT_ENEMIES.b05.cycle[2].damage + 8);
    scales.next();
    assert.equal(scales.b.encounter.strength, 4);
    c.validateEncounter(scales.b);
    const bell = c.fight('b07');
    bell.next();
    bell.engine.onEvent({ type: 'draw-cards', drawn: 1 });
    bell.next();
    assert.equal(c.intentDamage(bell.b), c.SUIT_ENEMIES.b07.cycle[2].damage + 5);
    bell.next();
    bell.next();
    assert.equal(bell.b.armor, 6);
    const echo = c.fight('b10');
    echo.b.block = 6;
    echo.next();
    echo.b.block = 6;
    echo.next();
    assert.equal(c.intentDamage(echo.b), c.SUIT_ENEMIES.b10.cycle[2].damage + 12);
    const chess = c.fight('b12');
    assert.equal(chess.b.encounter.position, 5);
    assert.match(c.encounterProgress(chess.b), /封格 4、5/);
    assert.equal(c.intentDamage(chess.b), c.SUIT_ENEMIES.b12.cycle[0].damage + 11);
    chess.next();
    assert.equal(chess.actions.at(-1), 11);
});
