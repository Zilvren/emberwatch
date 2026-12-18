// Isolated encounter-design model. The playable game never imports the draft stats or rules.
const path = require('node:path');
const load = require('../load-ts.cjs').createLoader();
const root = path.resolve(__dirname, '../..');
const core = (file) => load(path.join(root, 'assets/game/core', file + '.ts'));
const { Random } = core('Random');
const { ENTRY_TIERS } = core('content/EntryTiers');
const { LABYRINTH_ENEMIES, labyrinthEncounterPool } =
    core('content/LabyrinthEnemies');
const { initialCalm, applyLabyrinthEffect, advanceCalmRound } = core('systems/LabyrinthCombat');
const { nextEnemyStep, bloodErosionDamage } = core('queries/BattleQueries');
const catalog = require('../../assets/resources/data/cards.json');
const { activeEnemyPlan, validateEnemyCatalog } = core('content/EnemyCatalog');
const { plans, formationHealth } = validateEnemyCatalog(require('../../assets/resources/data/enemies.json'));
const tuning = require('../../docs/designs/underground-enemy-balance.json');
const fx = tuning.effects;
const cards = Object.fromEntries(catalog.cards.map((card) => [card.id, card]));
cards.copper_feather = { cost: 0, oncePerBattle: true, effect: { type: 'damage', amount: fx.featherDamage } };
const starter = Object.entries(catalog.labyrinth.starter).flatMap(([id, count]) => Array(count).fill(id));
const fieldDeck = [...starter, 'heavy', 'follow_up', 'scrap_shiv'];
const unknown = { id: -1, kind: '?' };
const formations = [...labyrinthEncounterPool(false), ...labyrinthEncounterPool(true)].map((members) =>
    members.join('+'),
);
const hasTrait = (enemy, id) => enemy.trait === id;
const effect = (card) => cards[card.kind].effect;
const alive = (state) => state.foes.some((enemy) => enemy.hp > 0);
const guarded = (enemy) => hasTrait(enemy, 'gate-warden') && enemy.steps < 3;
function intent(enemy) {
    if (enemy.retreat) return 'retreat';
    if (guarded(enemy)) return ['attack', 'prepare', 'gate'][enemy.steps];
    return enemy.actions[enemy.index];
}
const hitting = (enemy) => ['attack', 'heavy', 'gate'].includes(intent(enemy));
function member(id, hpOverride, offset, mode) {
    const draft = tuning.enemies[id];
    const plan = activeEnemyPlan(plans[id]);
    const current = mode === 'live',
        trait = mode === 'draft' ? id : '';
    const declared = current ? {} : draft;
    const actions = declared.actions ?? plan.actions,
        max = hpOverride ?? declared.hp ?? plans[id].hp;
    return {
        id,
        trait,
        max,
        hp: max,
        attack: declared.attack ?? plan.attack,
        heavy: declared.heavy ?? plan.strongAttack,
        actions,
        loopStart: declared.loopStart ?? plan.loopStart,
        index: offset % actions.length,
        steps: 0,
        inward: false,
        bristles: 0,
        hook: false,
        leaf: true,
        trials: 0,
        tail: true,
        retreat: false,
        heads: 0,
        shellOpen: false,
        hitInWindow: false,
        armor: 0,
        jam: false,
        red: false,
        blue: false,
        wheel: 0,
        feather: true,
        lit: null,
        litSpent: false,
        webA: null,
        webB: null,
        spin: trait === 'spindle-weaver',
        eyeA: null,
        eyeB: null,
        blind: null,
        swirl: null,
        swapped: false,
        wedge: null,
        echo: null,
    };
}
function clone(state) {
    return {
        ...state,
        foes: state.foes.map((enemy) => ({ ...enemy })),
        hand: state.hand.slice(),
        draw: state.draw.slice(),
        discard: state.discard.slice(),
        due: state.due.slice(),
        calm: { ...state.calm },
    };
}
function draw(state, count, forecast) {
    for (let i = 0; i < count && state.hand.length < 6; i++) {
        if (!state.draw.length) {
            if (!state.discard.length) break;
            state.draw = forecast ? state.discard.slice() : state.rng.shuffle(state.discard);
            state.discard = [];
        }
        const card = state.draw.shift();
        state.hand.push(forecast ? unknown : card);
        if (forecast) state.obscured = true;
    }
}
function begin(state, fresh) {
    const overflow = [];
    for (const card of state.due) {
        if (state.hand.length < 6) state.hand.push(card);
        else overflow.push(card);
    }
    state.due = [];
    state.draw.unshift(...overflow);
    state.stamina = state.cap;
    state.block = 0;
    state.attackedThisTurn = false;
    state.obscured = false;
    draw(state, 5, false);
    if (!fresh) return;
    state.plays = 0;
    state.lastType = '';
    state.echoUsed = false;
    for (const enemy of state.foes.filter((enemy) => enemy.hp > 0)) {
        enemy.lit = null;
        enemy.webA = enemy.webB = enemy.eyeA = enemy.eyeB = enemy.blind = null;
        if (hasTrait(enemy, 'ash-moth') && hitting(enemy)) {
            const candidate = state.hand
                .filter((card) => cards[card.kind].cost > 0)
                .sort((a, b) => cards[b.kind].cost - cards[a.kind].cost)[0];
            enemy.lit = candidate?.id ?? null;
        }
        if (enemy.spin && state.hand.length >= 2) {
            const hit = state.hand.find((card) => effect(card).type === 'damage'),
                other = state.hand.find((card) => effect(card).type !== 'damage');
            const [a, b] = hit && other ? [hit, other] : state.hand;
            enemy.webA = a.id;
            enemy.webB = b.id;
        }
        enemy.spin = false;
        if (
            hasTrait(enemy, 'cyclops') &&
            state.hand.length > 1 &&
            [state.hand[0], state.hand.at(-1)].some((card) => effect(card).type === 'damage')
        ) {
            enemy.eyeA = state.hand[0].id;
            enemy.eyeB = state.hand.at(-1).id;
        }
        if (hasTrait(enemy, 'charybdis') && enemy.steps === 0) enemy.swirl = state.draw.shift() ?? null;
    }
}
function start(formation, seed, opts = {}) {
    const { tier = 'standard', profile = 'starter', mode = 'draft' } = opts;
    const rng = new Random(Math.imul(seed, 0x9e3779b1));
    const deck = (profile === 'field' ? fieldDeck : starter).map((kind, id) => ({ kind, id }));
    const group = (mode === 'live' ? formationHealth[formation] : tuning.groupHp[formation]) ?? [];
    const foes = formation.split('+').map((id, i) => member(id, opts.hp?.[i] ?? group[i], i, mode));
    const state = {
        foes,
        health: opts.health ?? tuning.benchmark.health,
        cap: ENTRY_TIERS[tier].stamina,
        turn: 1,
        hand: [],
        draw: rng.shuffle(deck),
        discard: [],
        due: [],
        nextId: deck.length,
        calm: initialCalm(),
        rng,
        peace: false,
        gateResult: null,
        virtualValue: 0,
    };
    begin(state, true);
    return state;
}
function lose(enemy, amount, trueDamage = 0) {
    const damage = Math.max(0, amount - enemy.armor) + trueDamage,
        old = enemy.hp;
    enemy.armor = Math.max(0, enemy.armor - amount);
    if (hasTrait(enemy, 'ember-newt') && enemy.tail && damage >= old && damage - old < fx.tailOverkill) {
        enemy.hp = 1;
        enemy.tail = false;
        enemy.retreat = true;
    } else enemy.hp = Math.max(0, old - damage);
    return old - enemy.hp;
}
function direct(state, enemy, card) {
    const cardEffect = effect(card);
    let damage =
        cardEffect.amount +
        (cardEffect.bonusWhen === 'after-attack' && state.attackedThisTurn ? cardEffect.bonus : 0);
    if (enemy.blind === card.id && state.plays === 1) damage += fx.blindSideBonus;
    if (hasTrait(enemy, 'vault-tortoise'))
        damage = enemy.shellOpen ? damage + fx.tortoiseWeakness : Math.max(1, damage - fx.tortoiseArmor);
    if (lose(enemy, damage, bloodErosionDamage(enemy)) > 0 && enemy.hp > 0) {
        enemy.hitInWindow = true;
        enemy.shellOpen = false;
        if (hasTrait(enemy, 'bag-of-winds')) enemy.inward = !enemy.inward;
        if (hasTrait(enemy, 'flint-boar')) enemy.bristles = Math.min(fx.boarCap, enemy.bristles + 1);
        if (hasTrait(enemy, 'hydra') && intent(enemy) === 'heavy')
            enemy.heads = Math.min(fx.hydraHeads - 1, enemy.heads + 1);
        if (hasTrait(enemy, 'gilded-hind')) enemy.leaf = false;
    }
}
function removeMarks(state, card) {
    for (const enemy of state.foes) {
        if (enemy.webA === card.id || enemy.webB === card.id) enemy.webA = enemy.webB = null;
        if (enemy.lit === card.id) enemy.lit = null;
    }
}
function play(state, move, forecast = false) {
    const enemy = state.foes[move.slot],
        card = state.hand[move.index];
    switch (move.action) {
        case 'echo':
            state.stamina -= fx.echoCost;
            state.echoUsed = true;
            enemy.echo = move.other;
            return;
        case 'pull':
            state.stamina -= fx.hookPullCost;
            enemy.hook = false;
            return;
        case 'swap':
            state.hand[move.index] = enemy.swirl;
            enemy.swirl = card;
            enemy.swapped = true;
            removeMarks(state, card);
            return;
        case 'wedge':
            state.hand.splice(move.index, 1);
            enemy.wedge = card;
            removeMarks(state, card);
            return;
        case 'brace':
            state.hand.splice(move.index, 1);
            state.discard.push(card);
            enemy.blue = true;
            removeMarks(state, card);
            return;
    }
    const definition = cards[card.kind],
        cardEffect = definition.effect;
    const web = state.foes.find((m) => m.hp > 0 && (m.webA === card.id || m.webB === card.id));
    const tied = web ? (web.webA === card.id ? web.webB : web.webA) : null;
    const moth = state.foes.find((m) => m.hp > 0 && m.lit === card.id);
    const discount = moth ? Math.min(definition.cost, fx.mothDiscount) : 0;
    state.stamina -= definition.cost - discount;
    state.hand.splice(move.index, 1);
    if (discount) moth.litSpent = true;
    if (cardEffect.type === 'damage') {
        if (move.action === 'claw') enemy.jam = true;
        else if (move.action === 'lock') enemy.red = true;
        else direct(state, enemy, card);
        state.attackedThisTurn = true;
    }
    if (cardEffect.type === 'block') state.block += cardEffect.amount;
    if (alive(state)) {
        if (cardEffect.type === 'draw' || cardEffect.extraDraw)
            draw(state, cardEffect.type === 'draw' ? cardEffect.amount : cardEffect.extraDraw, forecast);
        applyLabyrinthEffect(state, definition, (n) => draw(state, n, forecast), enemy);
    }
    if (cardEffect.labyrinth?.rule === 'gain-stamina') state.usedBattery = true;
    if (!definition.oncePerBattle && cardEffect.labyrinth?.rule !== 'gain-stamina') state.discard.push(card);
    if (web?.hp > 0) {
        const i = state.hand.findIndex((v) => v.id === tied);
        if (i >= 0) state.discard.push(state.hand.splice(i, 1)[0]);
    }
    removeMarks(state, card);
    for (const m of state.foes)
        if (m.hp > 0) {
            if (hasTrait(m, 'bronze-tripod') && hitting(m)) m.wheel = (m.wheel + 1) % 3;
            if (hasTrait(m, 'cyclops'))
                m.blind =
                    state.plays === 0
                        ? card.id === m.eyeA
                            ? m.eyeB
                            : card.id === m.eyeB
                              ? m.eyeA
                              : null
                        : null;
        }
    state.plays++;
    state.lastType = cardEffect.type;
}
function incoming(state, enemy) {
    const action = intent(enemy);
    if (action === 'gate') return fx.gateSlam;
    let amount = action === 'heavy' ? enemy.heavy : enemy.attack;
    if (hasTrait(enemy, 'hydra') && action === 'heavy') {
        const n = fx.hydraHeads,
            base = Math.floor(amount / n),
            tail = amount % n;
        for (let i = 0; i < enemy.heads; i++) amount -= base + (i + 1 < tail ? 1 : 0);
    }
    if (hasTrait(enemy, 'veil-idol') && action === 'heavy' && state.plays <= fx.idolSafePlays)
        amount = enemy.attack;
    return (
        amount +
        enemy.bristles * fx.boarPerStack +
        (enemy.litSpent ? fx.mothAnger : 0) +
        (enemy.hook ? fx.hookDamage : 0)
    );
}
function strike(state, enemy) {
    const action = intent(enemy),
        damage = incoming(state, enemy);
    if (action === 'gate') {
        state.gateResult = enemy.red && enemy.blue ? 'opened' : 'closed';
        if (state.gateResult === 'opened') {
            lose(enemy, fx.gateRecoil);
            return;
        }
    }
    if (enemy.jam) {
        enemy.jam = false;
        return;
    }
    if (hasTrait(enemy, 'bag-of-winds') && enemy.inward) {
        enemy.inward = false;
        lose(enemy, damage);
        return;
    }
    if (hasTrait(enemy, 'minotaur') && action === 'heavy' && state.stamina >= fx.minotaurSidestepCost) {
        state.stamina -= fx.minotaurSidestepCost;
        lose(enemy, fx.wallDamage);
        return;
    }
    if (hasTrait(enemy, 'orthros-hound') && state.lastType === 'block') {
        const top = state.draw.shift();
        if (top) {
            if (!state.obscured) state.virtualValue -= knownWorth(top) * 0.3;
            state.discard.push(top);
        }
        return;
    }
    if (hasTrait(enemy, 'bronze-tripod') && enemy.wheel > 0) {
        if (enemy.wheel === 1) enemy.armor = fx.tripodArmor;
        else lose(enemy, fx.tripodRecoil);
        enemy.wheel = 0;
        return;
    }
    if (enemy.echo !== null) {
        const other = state.foes[enemy.echo];
        if (other?.hp > 0) lose(other, damage);
        else lose(enemy, fx.echoWallDamage);
        enemy.echo = null;
        return;
    }
    const harm = Math.max(0, damage - state.block);
    state.health = Math.max(0, state.health - harm);
    state.block = Math.max(0, state.block - damage);
    if (hasTrait(enemy, 'well-scorpion')) enemy.hook = enemy.hook ? false : harm > 0;
    if (hasTrait(enemy, 'gilded-hind') && enemy.leaf && damage > 0) {
        if (harm) enemy.leaf = false;
        else if (++enemy.trials === fx.hindTrials) {
            enemy.hp = 0;
            state.peace = true;
        }
    }
    if (guarded(enemy) && enemy.steps === 0 && !harm && damage > 0) enemy.blue = true;
    if (hasTrait(enemy, 'stymphalian-bird') && enemy.feather && damage > 0 && !harm && !state.pickedFeather) {
        state.due.push({ kind: 'copper_feather', id: state.nextId++ });
        enemy.feather = false;
        state.pickedFeather = true;
    }
    if (enemy.swirl) {
        state.draw.unshift(enemy.swirl);
        enemy.swirl = null;
        enemy.swapped = false;
    }
    if (enemy.wedge) {
        state.due.push(enemy.wedge);
        enemy.wedge = null;
    }
}
function end(state, advance = true) {
    // Snapshot lastType, plays and stamina before end-of-turn cleanup. Linked hand cards leave now.
    for (const card of state.hand) if (card !== unknown) state.discard.push(card);
    state.hand = [];
    state.pickedFeather = false;
    for (const enemy of state.foes)
        enemy.webA = enemy.webB = enemy.lit = enemy.blind = enemy.eyeA = enemy.eyeB = null;
    const deferred = state.calm.deferred === 'scheduled';
    if (!deferred)
        for (const enemy of state.foes) {
            if (enemy.hp === 0) continue;
            const action = intent(enemy),
                gate = guarded(enemy);
            enemy.armor = 0;
            if (action === 'retreat') enemy.retreat = false;
            else if (action === 'prepare') {
                if (hasTrait(enemy, 'spindle-weaver')) enemy.spin = true;
                if (hasTrait(enemy, 'charybdis') && !enemy.swirl) enemy.swirl = state.draw.shift() ?? null;
            } else {
                // Wedge reduction belongs to the rocks' one hit, before shared player guard.
                if (enemy.wedge)
                    state.block += Math.min(
                        fx.wedgeCap,
                        cards[enemy.wedge.kind].cost * fx.wedgePerCost,
                        incoming(state, enemy),
                    );
                strike(state, enemy);
                enemy.bristles = 0;
                enemy.heads = 0;
                enemy.litSpent = false;
            }
            if (state.health <= 0 || !alive(state)) break;
            if (hasTrait(enemy, 'vault-tortoise') && !enemy.hitInWindow) enemy.shellOpen = true;
            enemy.hitInWindow = false;
            if (!gate) enemy.index = nextEnemyStep(enemy);
            enemy.steps++;
        }
    if (advance && state.health > 0 && alive(state)) {
        for (const enemy of state.foes) if (enemy.bloodErosionTurns) enemy.bloodErosionTurns--;
        advanceCalmRound(state.calm);
        state.turn++;
        begin(state, !deferred);
    }
}
function moves(state, options) {
    const list = [],
        living = state.foes.flatMap((enemy, i) => (enemy.hp > 0 ? [i] : []));
    if (!living.length) return list;
    const pulse = state.foes.find((enemy) => enemy.hp > 0 && hasTrait(enemy, 'ash-moth'));
    const seen = new Set();
    for (let i = 0; i < state.hand.length; i++) {
        const card = state.hand[i];
        if (card === unknown) continue;
        const tags = state.foes
            .map((enemy) =>
                [enemy.lit, enemy.webA, enemy.webB, enemy.eyeA, enemy.eyeB, enemy.blind]
                    .map((x) => (x === card.id ? 1 : 0))
                    .join(''),
            )
            .join('/');
        const identity = card.kind + tags;
        if (seen.has(identity)) continue;
        seen.add(identity);
        const definition = cards[card.kind],
            type = definition.effect.type,
            cost = definition.cost - (pulse?.lit === card.id ? Math.min(definition.cost, fx.mothDiscount) : 0);
        for (const slot of living) {
            const enemy = state.foes[slot],
                add = (action) => list.push({ action, index: i, slot });
            if (cost <= state.stamina && (type === 'damage' || slot === living[0])) {
                if (!(options.peace && hasTrait(enemy, 'gilded-hind') && enemy.leaf && type === 'damage'))
                    add('play');
                if (
                    type === 'damage' &&
                    hasTrait(enemy, 'stone-claw') &&
                    intent(enemy) === 'heavy' &&
                    !enemy.jam
                )
                    add('claw');
                if (type === 'damage' && guarded(enemy) && !enemy.red && options.gate !== 'direct') add('lock');
            }
            if (
                guarded(enemy) &&
                enemy.steps > 0 &&
                !enemy.blue &&
                type === 'block' &&
                options.gate !== 'direct'
            )
                add('brace');
            if (hasTrait(enemy, 'symplegades') && !enemy.wedge) add('wedge');
            if (enemy.swirl && !enemy.swapped) add('swap');
        }
    }
    for (const slot of living) {
        const enemy = state.foes[slot];
        if (enemy.hook && state.stamina >= fx.hookPullCost) list.push({ action: 'pull', slot });
        if (
            hasTrait(enemy, 'bellwing-bat') &&
            hitting(enemy) &&
            !state.echoUsed &&
            state.stamina >= fx.echoCost
        ) {
            for (const other of [-1, ...living.filter((i) => i !== slot)])
                list.push({ action: 'echo', slot, other });
        }
    }
    return list;
}
function knownWorth(card) {
    if (!card || card === unknown) return 0;
    const cardEffect = effect(card);
    if (cardEffect.type === 'damage') return cardEffect.amount / 4;
    return cardEffect.labyrinth?.rule === 'gain-stamina' ? 1.6 : cardEffect.type === 'draw' ? 1 : 0.65;
}
module.exports = {
    tuning,
    fx,
    cards,
    formations,
    starter,
    fieldDeck,
    start,
    clone,
    play,
    end,
    moves,
    alive,
    knownWorth,
    bloodErosionDamage,
    intent,
    LABYRINTH_ENEMIES,
};
