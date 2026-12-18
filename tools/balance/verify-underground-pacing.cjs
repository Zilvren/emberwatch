// Compare the card loop to real GameSession commands before checking the draft-only mechanics.
const assert = require('node:assert/strict');
const path = require('node:path');
const engine = require('../load-ts.cjs').createGameLoader();
const src = (name) => engine(path.resolve(__dirname, '../../assets/game', name + '.ts'));
const { installCatalog } = src('core/content/CardCatalog');
const liveCatalog = require('../../assets/resources/data/cards.json');
const { GameSession } = src('application/GameSession');
const { enterEncounterPreview } = src('presentation/dev/EncounterPreview');
const { Random } = src('core/Random');
const { ASHEN_LABYRINTH_SCENARIO, playerMaxHealth } = src('core/content/GameScenario');
const { start, clone, play, end, alive, moves, tuning, cards } = require('./underground-combat.cjs');
const { choose } = require('./underground-pacing.cjs');
const startingHealth = tuning.benchmark.health;
assert.equal(startingHealth, playerMaxHealth(ASHEN_LABYRINTH_SCENARIO));
const ids = (cards) => cards.map((card) => card.id);
let commands = 0, skippedEnemyTurns = 0, erosionPlays = 0, nativeControlFights = 0;
function compare(seed, longBattle) {
    const session = new GameSession(seed);
    enterEncounterPreview(session);
    const g = session.game,
        b = g.battle,
        members = [b, ...(b.companions ?? [])];
    const formation = members.map((enemy) => enemy.enemy).join('+');
    const state = start(formation, 1, { mode: 'live' });
    state.rng = new Random(g.exportState().randomState);
    for (const zone of ['hand', 'draw', 'discard'])
        state[zone] = b[zone].map((card) => ({ id: card.id, kind: card.kind }));
    state.cap = b.maxStamina;
    state.stamina = b.stamina;
    state.health = g.health;
    for (const [i, enemy] of members.entries()) {
        assert.deepEqual([state.foes[i].hp, state.foes[i].attack, state.foes[i].heavy], [enemy.hp, enemy.attack, enemy.strongAttack]);
        if (longBattle) enemy.hp = enemy.maxHp = members.length > 1 ? 30 : 64;
        state.foes[i].hp = enemy.hp;
        state.foes[i].max = enemy.maxHp;
    }
    while (alive(state) && state.health > 0 && state.turn <= 60) {
        assert.equal(g.health, state.health);
        assert.equal(b.turn, state.turn);
        assert.equal(b.block, state.block);
        assert.equal(b.stamina, state.stamina);
        for (const zone of ['hand', 'draw', 'discard']) assert.deepEqual(ids(b[zone]), ids(state[zone]), zone);
        assert.deepEqual(b.calm, state.calm);
        for (const [i, enemy] of members.entries()) {
            assert.equal(enemy.hp, state.foes[i].hp);
            assert.equal(enemy.bloodErosionTurns, state.foes[i].bloodErosionTurns);
            assert.equal(enemy.enemySequence.index, state.foes[i].index);
        }
        const act = choose(state, {});
        let result;
        if (act) {
            assert.equal(act.action, 'play');
            const card = state.hand[act.index];
            if (cards[card.kind].effect.labyrinth?.rule === 'blood-erosion') erosionPlays++;
            result = session.execute({ type: 'play-card', id: card.id, target: act.slot });
            play(state, act);
        } else {
            if (b.calm.deferred === 'scheduled') skippedEnemyTurns++;
            result = session.execute({ type: 'end-turn' });
            end(state);
        }
        assert.ok(result.ok, result.message);
        commands++;
    }
    assert.ok(state.turn <= 60);
    assert.equal(state.health, g.health);
    assert.equal(g.phase, state.health === 0 ? 'failure' : 'rewards');
    nativeControlFights++;
}
const formerStarter = { lab_press: 4, lab_step: 4, lab_anchor: 1, lab_screen: 1, lab_cell: 1, lab_open: 1 };
for (const starter of [liveCatalog.labyrinth.starter, formerStarter]) {
    installCatalog({ ...liveCatalog, labyrinth: { ...liveCatalog.labyrinth, starter } });
    for (let seed = 1; seed <= 64; seed++) {
        compare(seed, false);
        compare(seed, true);
    }
}
installCatalog(liveCatalog);
assert.ok(erosionPlays > 0);
assert.ok(skippedEnemyTurns > 0);

const card = (kind, id) => ({ id, kind });
const action = (index, slot = 0) => ({ action: 'play', index, slot });
function hand(state, cards) {
    state.hand = cards.map((kind, i) => card(kind, 100 + i));
    return state;
}
const examples = [];
function example(label, check) {
    check();
    examples.push(label);
}
example('wind changes direction for each damaging card', () => {
    const state = start('bag-of-winds', 8),
        enemy = state.foes[0];
    enemy.index = 3;
    enemy.hp = 10;
    state.stamina = 2;
    const double = clone(state);
    hand(state, ['lab_anchor']);
    play(state, action(0));
    end(state, false);
    assert.equal(enemy.hp, 0);
    assert.equal(state.health, startingHealth);
    hand(double, ['lab_press', 'lab_press']);
    play(double, action(0));
    play(double, action(0));
    end(double, false);
    assert.equal(double.foes[0].hp, 2);
    assert.equal(double.health, startingHealth - double.foes[0].heavy);
});
example('killing the spider breaks its thread, a close lethal hit sheds the tail', () => {
    const state = start('spindle-weaver+ember-newt', 1);
    state.foes[0].hp = 4;
    state.foes[1].hp = 3;
    hand(state, ['lab_press', 'lab_step']);
    state.foes[0].webA = 100;
    state.foes[0].webB = 101;
    const tail = clone(state);
    play(state, action(0));
    assert.deepEqual(ids(state.hand), [101]);
    assert.equal(state.foes[0].hp, 0);
    play(tail, action(0, 1));
    assert.equal(tail.hand.length, 0);
    assert.equal(tail.foes[1].hp, 1);
    assert.ok(tail.foes[1].retreat);
});
example('the hind waits for both actual trials', () => {
    const state = start('gilded-hind', 4);
    for (let i = 0; i < 4; i++) {
        state.block = state.foes[0].heavy;
        end(state);
        assert.equal(alive(state), i < 3);
    }
    assert.ok(state.peace);
    assert.equal(state.turn, 4);
});
example('a deferred gate waits for its third action', () => {
    const g = start('gate-warden', 6),
        enemy = g.foes[0],
        hp = enemy.hp;
    g.block = enemy.attack;
    end(g);
    assert.ok(enemy.blue);
    hand(g, ['lab_press']);
    play(g, { ...action(0), action: 'lock' });
    end(g);
    assert.ok(enemy.red);
    g.calm.deferred = 'scheduled';
    end(g);
    assert.equal(enemy.steps, 2);
    assert.equal(enemy.hp, hp);
    end(g);
    assert.equal(g.gateResult, 'opened');
    assert.equal(enemy.hp, hp - tuning.effects.gateRecoil);
    assert.equal(enemy.index, 0);
});
example('a lodged card absorbs the rocks and returns', () => {
    const state = start('symplegades', 7);
    hand(state, ['lab_anchor']);
    play(state, { ...action(0), action: 'wedge' });
    assert.ok(!moves(state, {}).some((m) => m.action === 'wedge'));
    state.foes[0].index = 2;
    end(state);
    assert.equal(state.health, startingHealth - state.foes[0].heavy + tuning.effects.wedgeCap);
    assert.ok(ids(state.hand).includes(100));
});
example('a feather drops for the bird whose own hit was blocked', () => {
    const b = start('stymphalian-bird+stymphalian-bird', 9);
    b.foes[0].index = 2;
    b.foes[1].index = 0;
    b.block = b.foes[0].heavy;
    end(b);
    assert.equal(b.health, startingHealth - b.foes[1].attack);
    assert.equal(b.hand.filter((card) => card.kind === 'copper_feather').length, 1);
});
example('the moth discounts the leftmost most expensive card and increases its hit', () => {
    const state = start('ash-moth', 12);
    const moth = state.foes[0];
    const maxCost = Math.max(...state.hand.map((card) => cards[card.kind].cost));
    const index = state.hand.findIndex((card) => cards[card.kind].cost === maxCost);
    assert.equal(moth.lit, state.hand[index].id);
    play(state, action(index));
    assert.equal(state.stamina, state.cap - maxCost + tuning.effects.mothDiscount);
    state.block = 0;
    end(state, false);
    assert.equal(state.health, startingHealth - moth.attack - tuning.effects.mothAnger);
});
example('a jam costs the attack and cancels the heavy claw', () => {
    const state = start('stone-claw', 5);
    const claw = state.foes[0];
    claw.index = claw.actions.indexOf('heavy');
    hand(state, ['lab_press']);
    play(state, { ...action(0), action: 'claw' });
    assert.equal(state.stamina, 2);
    end(state, false);
    assert.equal(claw.hp, claw.max);
    assert.equal(state.health, startingHealth);
    assert.equal(claw.jam, false);
});
example('the third card breaks the idol pact', () => {
    const safe = start('veil-idol', 4);
    safe.foes[0].index = safe.foes[0].actions.indexOf('heavy');
    safe.plays = tuning.effects.idolSafePlays;
    const broken = clone(safe);
    hand(broken, ['lab_press']);
    play(broken, action(0));
    end(safe, false);
    end(broken, false);
    assert.equal(safe.health, startingHealth - safe.foes[0].attack);
    assert.equal(broken.health, startingHealth - broken.foes[0].heavy);
});
example('playing opposite ends in order gives the cyclops blind-side damage', () => {
    const state = start('cyclops', 5);
    hand(state, ['lab_step', 'lab_open', 'lab_press']);
    const eye = state.foes[0];
    eye.eyeA = state.hand[0].id;
    eye.eyeB = state.hand[2].id;
    play(state, action(0));
    play(state, action(1));
    assert.equal(eye.hp, eye.max - 4 - tuning.effects.blindSideBonus);
});
example('the minotaur hits the wall only if stamina is left', () => {
    const dodge = start('minotaur', 5);
    dodge.foes[0].index = dodge.foes[0].actions.indexOf('heavy');
    dodge.stamina = tuning.effects.minotaurSidestepCost;
    const hit = clone(dodge);
    hit.stamina = 0;
    end(dodge, false);
    end(hit, false);
    assert.equal(dodge.health, startingHealth);
    assert.equal(dodge.stamina, 0);
    assert.equal(dodge.foes[0].hp, dodge.foes[0].max - tuning.effects.wallDamage);
    assert.equal(hit.health, startingHealth - hit.foes[0].heavy);
});
example('two attacking cards pin both side heads in the opening bite', () => {
    const state = start('hydra', 8);
    hand(state, ['lab_press', 'lab_press']);
    play(state, action(0));
    play(state, action(0));
    assert.equal(state.foes[0].heads, 2);
    end(state, false);
    assert.equal(state.health, startingHealth - Math.ceil(state.foes[0].heavy / tuning.effects.hydraHeads));
    assert.equal(state.foes[0].heads, 0);
});
example('the whirlpool exchanges a physical card once and returns it on the attack', () => {
    const state = start('charybdis', 5);
    const whirlpool = state.foes[0];
    const visible = whirlpool.swirl;
    const offered = state.hand[0];
    play(state, { ...action(0), action: 'swap' });
    assert.deepEqual(state.hand[0], visible);
    assert.ok(!moves(state, {}).some((move) => move.action === 'swap'));
    whirlpool.index = whirlpool.actions.indexOf('heavy');
    end(state, false);
    assert.deepEqual(state.draw[0], offered);
    assert.equal(whirlpool.swirl, null);
});
example('the hound discards the visible top card only on a defensive finish', () => {
    const guardLast = start('orthros-hound', 7);
    const top = guardLast.draw[0];
    hand(guardLast, ['lab_press', 'lab_step']);
    const attackLast = clone(guardLast);
    play(guardLast, action(0));
    play(guardLast, action(0));
    play(attackLast, action(1));
    play(attackLast, action(0));
    end(guardLast, false);
    end(attackLast, false);
    assert.deepEqual(guardLast.discard.at(-1), top);
    assert.deepEqual(attackLast.draw[0], top);
    assert.equal(guardLast.health, startingHealth);
    assert.equal(attackLast.health, startingHealth);
});
example('bristles cap at two, survive preparation and clear after attacking', () => {
    const state = start('flint-boar', 4);
    const boar = state.foes[0];
    hand(state, ['lab_press', 'lab_press', 'lab_press']);
    for (let i = 0; i < 3; i++) play(state, action(0));
    end(state);
    assert.equal(boar.bristles, tuning.effects.boarCap);
    end(state, false);
    assert.equal(state.health, startingHealth - boar.heavy - tuning.effects.boarCap * tuning.effects.boarPerStack);
    assert.equal(boar.bristles, 0);
});
example('paying for the hook before the heavy hit can allow a new hook', () => {
    const hooked = start('well-scorpion', 7);
    end(hooked);
    assert.ok(hooked.foes[0].hook);
    hooked.foes[0].index = hooked.foes[0].actions.indexOf('heavy');
    const pulled = clone(hooked);
    play(pulled, { action: 'pull', slot: 0 });
    const before = hooked.health;
    end(hooked, false);
    end(pulled, false);
    assert.equal(hooked.health, before - hooked.foes[0].heavy - tuning.effects.hookDamage);
    assert.equal(hooked.foes[0].hook, false);
    assert.equal(pulled.health, before - pulled.foes[0].heavy);
    assert.equal(pulled.foes[0].hook, true);
});
example('one echo can redirect a bat into its companion', () => {
    const state = start('bellwing-bat+bellwing-bat', 1);
    play(state, { action: 'echo', slot: 0, other: 1 });
    assert.ok(!moves(state, {}).some((move) => move.action === 'echo'));
    end(state, false);
    assert.equal(state.health, startingHealth);
    assert.equal(state.foes[1].hp, state.foes[1].max - state.foes[0].attack);
});
example('an undamaged turn exposes the tortoise for exactly one hit', () => {
    const state = start('vault-tortoise', 4);
    const tortoise = state.foes[0];
    end(state);
    assert.ok(tortoise.shellOpen);
    hand(state, ['lab_anchor', 'lab_press']);
    play(state, action(0));
    assert.equal(tortoise.hp, tortoise.max - 8 - tuning.effects.tortoiseWeakness);
    assert.equal(tortoise.shellOpen, false);
    play(state, action(0));
    assert.equal(
        tortoise.hp,
        tortoise.max - 8 - tuning.effects.tortoiseWeakness - (4 - tuning.effects.tortoiseArmor),
    );
});
example('one play gives the tripod armor and two cause recoil', () => {
    const one = start('bronze-tripod', 2);
    hand(one, ['lab_press', 'lab_press']);
    const two = clone(one);
    play(one, action(0));
    play(two, action(0));
    play(two, action(0));
    end(one, false);
    end(two, false);
    assert.equal(one.foes[0].armor, tuning.effects.tripodArmor);
    assert.equal(two.foes[0].hp, two.foes[0].max - 8 - tuning.effects.tripodRecoil);
    assert.equal(one.health, startingHealth);
    assert.equal(two.health, startingHealth);
});
example('the strategy cannot distinguish two unrevealed draw orders', () => {
    const first = start('stone-claw', 16);
    hand(first, ['lab_open', 'lab_press', 'lab_step']);
    const second = clone(first);
    second.draw.reverse();
    const originalRandomState = first.rng.state;
    assert.deepEqual(choose(first, {}), choose(second, {}));
    assert.equal(first.rng.state, originalRandomState);
});
console.log(
    JSON.stringify({
        nativeControlFights,
        comparedCommands: commands,
        calmDeferralsCompared: skippedEnemyTurns,
        erosionPlays,
        draftExamples: examples.length,
    }),
);
