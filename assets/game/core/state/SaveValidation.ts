import type { Battle, CombatCard } from '../RulesTypes';
import { requireValue, integer, object, flag, text, list } from './SaveFields';
import { validateTemporaryStats } from './WarriorState';
import { validateSavedBattle } from './BattleSaveValidation';
import { pendingSuitDecision } from './SuitPlayCheckpoint';
import { validateExpeditionMap, validateExtractionMap } from './MapSaveValidation';
import {
    CARD,
    CardDefinition,
    carriedWeight,
    isBattleCard,
    isLabyrinthRewardCard,
    type CardKind,
} from '../content/CardCatalog';
import { getScenario, hasId, nodeDefinition, playerMaxHealth } from '../content/GameScenario';
import { isFistBattleReward } from '../content/FistCards';
import { isSuitScenario } from '../content/SuitExpedition';
import { DEFAULT_PROFESSION, isProfession, availableTo } from '../content/Professions';
import { SUIT_POOL, suitCard } from '../content/SuitCards';
import { entryTier } from '../content/EntryTiers';
import {
    CAMP_RELICS,
    CAMP_SKILLS,
    RELIC_SLOT_COUNT,
    SHOP_SIZE,
    restoreRelicOffers,
    rollShop,
    campRelic,
    type CampRelicId,
    type CampRelicStock,
} from '../content/GateCamp';
import { isPhase } from './GamePhase';
import { CAMP_TASKS } from '../content/CampTasks';
import { BAG_CAPACITY, MAX_SUPPLY_POINTS, SAFE_BOX_CAPACITY, SAFE_BOX_ZONE } from '../RulesTypes';
import { GAME_STATE_VERSION, V6_VISIT_WINDOW, type GameState } from './GameState';

function validateRelicCounts(counts: CampRelicStock | undefined, name: string): void {
    if (counts === undefined) return;
    object(counts, name);
    for (const id of Object.keys(counts)) {
        const relic = campRelic(id);
        requireValue(!!relic, `${name} kind`);
        integer(counts[relic!.id], 1, Number.MAX_SAFE_INTEGER, `${name} count`);
    }
}

// Earlier saves recorded only this turn's losses. Preserve that available bonus
// on both the saved battle and the checkpoint used by cancel-play.
function restorePendingLoss(battle: Battle): Battle {
    const effects = battle.suit ?? battle.cardEffects;
    if (!effects || effects.pendingLoss !== undefined) return battle;
    const restored = { ...effects, pendingLoss: effects.turn.loss };
    return battle.suit ? { ...battle, suit: restored } : { ...battle, cardEffects: restored };
}

/** Validate before touching a live model; never hydrate arbitrary object properties. */
export function validateGameState(
    raw: unknown,
    definitions: Readonly<Record<string, CardDefinition>> = CARD
): GameState {
    object(raw, 'state');
    const saved = raw as GameState & {
        permanentRelics?: CampRelicId[];
        relicShopSales?: CampRelicStock;
        carriedRelic?: CampRelicId;
    };
    const { schemaVersion } = raw as { schemaVersion?: unknown };
    integer(schemaVersion, 5, GAME_STATE_VERSION, 'schemaVersion');
    text(saved.scenarioId, 'scenarioId', 80);
    integer(saved.scenarioVersion, 1, 100000, 'scenarioVersion');
    const scenario = getScenario(saved.scenarioId, saved.scenarioVersion);
    const current = isSuitScenario(scenario);
    const profession = saved.profession === undefined ? DEFAULT_PROFESSION : saved.profession;
    requireValue(isProfession(profession) && (current || profession === DEFAULT_PROFESSION), 'profession');
    const owns = (kind: string) => !!definitions[kind] && (current
        ? availableTo(definitions[kind], profession) : !suitCard(kind));
    let s: GameState = saved;
    if (schemaVersion === 5) {
        const { permanentRelics } = saved;
        let storedRelics: CampRelicStock | undefined;
        if (permanentRelics !== undefined) {
            list(permanentRelics, CAMP_RELICS.length, 'permanent relics');
            requireValue(
                new Set(permanentRelics).size === permanentRelics.length &&
                    permanentRelics.every((id) => !!campRelic(id)),
                'permanent relic ownership'
            );
            storedRelics = {};
            for (const id of permanentRelics) storedRelics[id] = 1;
        }
        s = {
            ...saved,
            schemaVersion: GAME_STATE_VERSION,
            storedRelics,
        };
    }
    if (s.campSkills !== undefined) {
        list(s.campSkills, CAMP_SKILLS.length, 'camp skills');
        const learned = new Set(s.campSkills);
        requireValue(
            learned.size === s.campSkills.length &&
                s.campSkills.every((id) =>
                    CAMP_SKILLS.some(
                        (skill) =>
                            skill.id === id && (!skill.requires || learned.has(skill.requires))
                    )
                ),
            'camp skill prerequisites'
        );
    }
    validateRelicCounts(s.storedRelics, 'stored relic');
    integer(s.seed, 0, 0xffffffff, 'seed');
    integer(s.randomState, 1, 0xffffffff, 'randomState');
    integer(s.nextId, 0, 1000000000, 'nextId');
    integer(s.revision, 0, 1000000000, 'revision');
    integer(s.run, 1, 1000000000, 'run');
    integer(s.day, 1, 100000, 'day');
    const active = ['map', 'battle', 'rewards', 'rest'].indexOf(s.phase) >= 0;
    if (s.relicShop === undefined) {
        // Pre-rotation v6 saves reserve a single copy in the warehouse until settlement.
        validateRelicCounts(saved.relicShopSales, 'relic shop sales');
        const old = schemaVersion === 5 ? undefined : saved.carriedRelic;
        requireValue(s.relicSlots === undefined && s.carriedRelics === undefined && s.weaponHealth === undefined, 'partial loadout');
        s = { ...s, relicSlots: 1, carriedRelics: old === undefined ? [] : [old],
            weaponHealth: 0, relicShop: rollShop(s.seed, s.day) };
    } else requireValue(saved.carriedRelic === undefined && saved.relicShopSales === undefined, 'mixed loadout');
    const shop = s.relicShop;
    object(shop, 'relic shop');
    flag(shop.locked, 'shop lock');
    list(shop.items, SHOP_SIZE, 'shop offers');
    list(shop.sold, SHOP_SIZE, 'shop sales');
    requireValue(shop.items.length === SHOP_SIZE && new Set(shop.items).size === SHOP_SIZE &&
        shop.items.every(id => !!campRelic(id)) && new Set(shop.sold).size === shop.sold.length &&
        shop.sold.every(id => shop.items.indexOf(id) >= 0), 'relic shop stock');
    integer(s.relicSlots, 1, RELIC_SLOT_COUNT, 'relic slots');
    list(s.carriedRelics, active ? s.relicSlots : 0, 'carried relics');
    requireValue(new Set(s.carriedRelics).size === s.carriedRelics.length &&
        s.carriedRelics.every(id => !!campRelic(id) && !!s.storedRelics?.[id]), 'carried relic');
    integer(s.weaponHealth, 0, active && profession === 'warrior' ? s.nextId * 99 : 0, 'weapon health');
    object(s.mapClears, 'map clears');
    for (const id of Object.keys(s.mapClears)) {
        requireValue(
            /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id) &&
                id !== 'constructor' &&
                id !== 'prototype',
            'cleared map id'
        );
        integer(s.mapClears[id], 1, 1000000000, 'map clear count');
    }
    object(s.taskRewards, 'task rewards');
    for (const id of Object.keys(s.taskRewards)) {
        const task = CAMP_TASKS.find((item) => item.id === id);
        requireValue(!!task, 'task id');
        integer(s.taskRewards[task!.id], 0, MAX_SUPPLY_POINTS, 'task payment');
    }
    integer(s.supplies, 0, MAX_SUPPLY_POINTS, 'supplies');
    const savedTier = s.entryTier ?? null;
    requireValue(savedTier === null || !!entryTier(savedTier), 'entry tier');
    if (['map', 'battle', 'rewards', 'rest'].indexOf(s.phase) >= 0)
        requireValue(!!entryTier(savedTier), 'entry tier for active expedition');
    integer(s.health, 0, playerMaxHealth(scenario) + s.weaponHealth, 'health');
    flag(s.fixedDone, 'fixedDone');
    requireValue(isPhase(s.phase), 'phase');
    requireValue(s.route === null || hasId(scenario.routes, s.route), 'route');
    integer(s.pathIndex, 0, s.route ? scenario.routes[s.route].length : 0, 'pathIndex');
    requireValue(
        typeof s.returnElapsed === 'number' &&
            Number.isFinite(s.returnElapsed) &&
            s.returnElapsed >= 0 &&
            s.returnElapsed <= 60,
        'returnElapsed'
    );
    text(s.failureReason, 'failureReason');
    let defeatLoot: GameState['defeatLoot'];
    if (s.defeatLoot !== undefined) {
        const receipt = s.defeatLoot;
        object(receipt, 'defeat receipt');
        requireValue(current && s.phase === 'failure' && s.health === 0, 'defeat phase');
        const entries = (zone: 'kept' | 'lost', capacity: number) => {
            const cards = receipt[zone];
            list(cards, capacity, 'defeat ' + zone);
            let total = 0;
            const result = cards.map((item) => {
                object(item, 'defeat item');
                const { kind, packedWeight, foil } = item;
                text(kind, 'defeat item kind');
                requireValue(owns(kind) && definitions[kind].role === 'supply', 'defeat supply');
                if (foil !== undefined) requireValue(foil === true, 'defeat supply foil');
                if (packedWeight !== undefined) integer(packedWeight, 1, capacity, 'defeat weight');
                total += carriedWeight(definitions[kind], packedWeight);
                return { kind, ...(packedWeight === undefined ? {} : { packedWeight }), ...(foil ? { foil } : {}) };
            });
            requireValue(total <= capacity, 'defeat weight limit');
            return result;
        };
        defeatLoot = {kept: entries('kept', SAFE_BOX_CAPACITY), lost: entries('lost', BAG_CAPACITY)};
        if (receipt.location !== undefined) {
            object(receipt.location, 'defeat location');
            const { stage, x, y } = receipt.location;
            integer(stage, 1, 100000, 'defeat stage');
            requireValue(Number.isFinite(x) && Number.isFinite(y), 'defeat coordinates');
            defeatLoot.location = {stage,x,y};
        }
    }
    // A paid expedition may backtrack freely. Each additional step is bounded by completed commands.
    list(
        s.visited,
        s.extractionMap ? Math.max(V6_VISIT_WINDOW, s.revision) : V6_VISIT_WINDOW,
        'visited'
    );
    const expeditionMap = validateExpeditionMap(s, scenario);
    const extractionMap = validateExtractionMap(s, scenario);
    if (!expeditionMap && !extractionMap)
        s.visited.forEach((v) => requireValue(hasId(scenario.nodes, v), 'visited node'));
    if (extractionMap) {
        const validNodes = new Set(extractionMap.map.nodes.map((n) => n.id));
        s.visited.forEach((v) => requireValue(validNodes.has(v), 'visited extraction node'));
    }
    if (s.storedSupplies !== undefined) {
        object(s.storedSupplies, 'stored supplies');
        for (const kind of Object.keys(s.storedSupplies)) {
            requireValue(definitions[kind]?.role === 'supply', 'stored supply kind');
            integer(s.storedSupplies[kind], 1, Number.MAX_SAFE_INTEGER, 'stored supply count');
        }
    }
    if (s.storedFoils !== undefined) {
        object(s.storedFoils, 'stored foils');
        for (const kind of Object.keys(s.storedFoils)) {
            requireValue(definitions[kind]?.role === 'supply', 'stored foil kind');
            integer(s.storedFoils[kind], 0, s.storedSupplies?.[kind] ?? 0, 'stored foil count');
        }
    }
    if (['map', 'battle', 'rest', 'rewards'].indexOf(s.phase) >= 0)
        requireValue(Array.isArray(s.discoveryPool), 'expedition discovery pool');
    if (s.discoveryPool !== undefined) {
        list(s.discoveryPool, Math.max(200, Object.keys(definitions).length), 'discovery pool');
        requireValue(
            new Set(s.discoveryPool).size === s.discoveryPool.length &&
                s.discoveryPool.every(
                    (kind) => typeof kind === 'string' && isLabyrinthRewardCard(definitions[kind])
                ),
            'discovery pool references'
        );
        if (current) {
            const offered = new Set(s.discoveryPool);
            requireValue(s.discoveryPool.every(kind => owns(kind) &&
                (!suitCard(kind) || SUIT_POOL.indexOf(kind) >= 0)), 'profession reward pool');
            // Old expeditions may end at 72 or 73. Reject holes in an otherwise newer pool.
            if (extractionMap || expeditionMap) {
                const oldPool = !offered.has('suit_74');
                requireValue(SUIT_POOL.every(kind => !owns(kind) || offered.has(kind) ||
                    (oldPool && (kind === 'suit_73' || kind === 'suit_74'))), 'profession printed rewards');
            }
        }
        if (expeditionMap || extractionMap)
            requireValue(
                s.discoveryPool.some((id) => !definitions[id].fist),
                'room combat reward pool'
            );
    }
    if (s.fistUnlocks !== undefined) {
        list(s.fistUnlocks, 7, 'run finisher unlocks');
        requireValue(
            new Set(s.fistUnlocks).size === s.fistUnlocks.length &&
                s.fistUnlocks.every(
                    (kind) =>
                        owns(kind) && definitions[kind]?.role === 'normal' &&
                        definitions[kind].fist?.type === 'finisher'
                ),
            'run finisher unlocks'
        );
    }
    if (s.edgeBonus !== undefined) {
        requireValue(current && profession === 'warrior','edge profession');
        integer(s.edgeBonus,0,Number.MAX_SAFE_INTEGER,'edge bonus');
    }
    const fistUnlocks = s.fistUnlocks ?? [];
    if (s.synthesisRewardBoosts !== undefined) {
        object(s.synthesisRewardBoosts, 'synthesis reward boosts');
        for (const kind of Object.keys(s.synthesisRewardBoosts))
            // A pending boost belongs to this run, including when the author tunes later runs.
            integer(s.synthesisRewardBoosts[kind], 1, 100, 'synthesis reward boost');
    }
    if (s.synthesisBoostedRecipes !== undefined) {
        list(s.synthesisBoostedRecipes, 500, 'synthesis boosted recipes');
        requireValue(
            new Set(s.synthesisBoostedRecipes).size === s.synthesisBoostedRecipes.length &&
                s.synthesisBoostedRecipes.every((id) => typeof id === 'string'),
            'synthesis boosted recipe ids'
        );
    }
    if (s.synthesisMaterialBoostedRecipes !== undefined) {
        list(s.synthesisMaterialBoostedRecipes, 500, 'synthesis material boosted recipes');
        requireValue(
            new Set(s.synthesisMaterialBoostedRecipes).size ===
                s.synthesisMaterialBoostedRecipes.length &&
                s.synthesisMaterialBoostedRecipes.every((id) => typeof id === 'string'),
            'synthesis material boosted recipe ids'
        );
    }
    list(s.cards, 10000, 'cards');
    const owned = new Set<string>(),
        combat = new Set<string>(),
        ownedKinds = new Map<string, string>();
    let highestId = 0;
    const identity = (
        card: Pick<CombatCard, 'id' | 'kind'> & Partial<CombatCard>,
        collection: Set<string>,
        temporary: boolean
    ) => {
        object(card, 'card');
        text(card.id, 'card id', 80);
        const match = /^(card|slash)-(\d+)$/.exec(card.id);
        requireValue(!!match && !collection.has(card.id), 'card id');
        if (match) highestId = Math.max(highestId, Number(match[2]));
        collection.add(card.id);
        requireValue(
            typeof card.kind === 'string' &&
                Object.prototype.hasOwnProperty.call(definitions, card.kind),
            'card kind'
        );
        if (!temporary || !card.temporary || definitions[card.kind].role !== 'temporary')
            requireValue(owns(card.kind), 'deck profession');
        if (definitions[card.kind].effect.warrior?.rule === 'bound-fist') {
            const bound = card.boundMove && definitions[card.boundMove];
            requireValue(!!bound && bound.role === 'normal' && bound.fist?.type === 'move' && owns(bound.id),'bound fist');
        } else requireValue(card.boundMove === undefined,'unbound card');
        if (temporary) {
            validateTemporaryStats(card);
            flag(card.temporary, 'temporary');
            requireValue(definitions[card.kind].role !== 'supply', 'supply in battle');
            if (card.origin !== undefined) requireValue(owned.has(card.origin), 'card origin');
            if (current) {
                requireValue(card.temporary ? card.origin === undefined :
                    card.origin === card.id && ownedKinds.get(card.id) === card.kind, 'suit combat card');
            }
            if (definitions[card.kind].fist) {
                requireValue(
                    definitions[card.kind].role === 'temporary' || (s.battle?.warrior && card.temporary && definitions[card.kind].effect.type === 'damage')
                        ? card.temporary === true && card.origin === undefined
                        : !card.temporary &&
                              card.origin === card.id &&
                              ownedKinds.get(card.id) === card.kind,
                    'fist combat card'
                );
            }
        }
    };
    const occupiedSlots = new Set<string>();
    s.cards.forEach((card) => {
        identity(card, owned, false);
        ownedKinds.set(card.id, card.kind);
        const definition = definitions[card.kind];
        if (definition.fist)
            requireValue(
                definition.role === 'normal' &&
                    (definition.fist.type !== 'finisher' || fistUnlocks.indexOf(card.kind) >= 0),
                'owned fist card'
            );
        flag(card.selected, 'selected');
        flag(card.found, 'found');
        if (card.foil !== undefined)
            requireValue(card.foil === true && definition.role === 'supply', 'foil item');
        if (card.packedWeight !== undefined) {
            requireValue(definitions[card.kind].role === 'supply', 'packed item');
            integer(card.packedWeight, 1, BAG_CAPACITY, 'packed weight');
        }
        requireValue(card.zone === 'base' || card.zone === SAFE_BOX_ZONE, 'zone');
        if (card.bagSlot !== undefined) {
            integer(
                card.bagSlot,
                0,
                (card.zone === 'base' ? BAG_CAPACITY : SAFE_BOX_CAPACITY) - 1,
                'bag slot'
            );
            const cell = card.zone + '/' + card.bagSlot;
            requireValue(
                definition.role === 'supply' && !occupiedSlots.has(cell),
                'occupied bag slot'
            );
            occupiedSlots.add(cell);
        }
        if (definitions[card.kind].role !== 'supply')
            requireValue(card.zone === 'base', 'weightless card zone');
        else requireValue(!card.selected, 'supply item');
    });
    const baseWeight = s.cards
        .filter((c) => c.zone === 'base')
        .reduce((n, c) => n + carriedWeight(definitions[c.kind], c.packedWeight), 0);
    const safeBoxWeight = s.cards
        .filter((c) => c.zone === SAFE_BOX_ZONE)
        .reduce((n, c) => n + carriedWeight(definitions[c.kind], c.packedWeight), 0);
    requireValue(
        s.cards.every((c) =>
            definitions[c.kind].role === 'supply'
                ? c.found && ['map', 'rewards', 'battle', 'rest'].indexOf(s.phase) >= 0
                : c.selected && c.zone === 'base' && isBattleCard(definitions[c.kind])
        ),
        'field deck'
    );
    requireValue(
        baseWeight <= BAG_CAPACITY && safeBoxWeight <= SAFE_BOX_CAPACITY,
        'inventory weight'
    );
    if (s.battle?.spentMaterials !== undefined) {
        requireValue(profession==='warrior','spent material profession');
        list(s.battle.spentMaterials,10000,'spent materials');
        for (const card of s.battle.spentMaterials) {
            identity(card,owned,false);
            requireValue(definitions[card.kind].role==='normal','spent battle material');
            ownedKinds.set(card.id,card.kind);
        }
    }
    // Legacy wager mode erased the lamps but retained the current die face.
    // Restore just that face without rolling, settling a ticket or granting a wheel.
    const die = s.battle?.suit;
    if (s.battle && die?.gamble === true && Array.isArray(die.lit) && die.lit.length === 0) {
        s = { ...s, battle: { ...s.battle, suit: { ...die, lit: [die.face] } } };
    }
    const before = s.pendingSuitPlay;
    if (before !== undefined) {
        object(before, 'pending suit play');
        text(before.cardId, 'pending suit card', 80);
        integer(before.health, 1, playerMaxHealth(scenario), 'previous health');
        integer(before.randomState, 1, 0xffffffff, 'previous randomState');
        integer(before.nextId, 0, s.nextId, 'previous nextId');
        object(before.battle, 'previous battle');
        const old = before.battle;
        const oldIds = new Set<string>();
        validateSavedBattle({ ...s, battle: old, health: before.health, nextId: before.nextId },
            scenario, definitions, card => identity(card, oldIds, true));
        const currentBattle = s.battle;
        requireValue(!!currentBattle && old.turn === currentBattle.turn && old.enemy === currentBattle.enemy &&
            old.companions?.length === currentBattle.companions?.length &&
            (old.companions ?? []).every((enemy, i) => enemy.enemy === currentBattle.companions?.[i]?.enemy),
            'pending suit play encounter');
        requireValue(before.nextId >= highestId && !!old.suit && !old.suit.choice && !old.suit.stack.length &&
            !old.cardChoice && old.pendingEnemy === undefined &&
            old.hand.some(card => card.id === before.cardId), 'pending suit play origin');
    }
    validateSavedBattle(s, scenario, definitions, (card) => identity(card, combat, true));
    if (before) requireValue(pendingSuitDecision(s.battle, before.cardId), 'pending suit play choice');
    requireValue((s.phase === 'rewards') === (s.rewards !== null), 'rewards phase');
    for (const r of [s.rewards, expeditionMap?.deferredRewards, extractionMap?.deferredRewards]) {
        if (r === null || r === undefined) continue;
        object(r, 'rewards');
        const room = nodeDefinition(scenario, r.source, expeditionMap, extractionMap);
        requireValue(!!room, 'reward source');
        integer(r.supplies, 0, 100000, 'reward supplies');
        flag(r.supplyTaken, 'supplyTaken');
        flag(r.cardTaken, 'cardTaken');
        list(r.cards, 3, 'reward cards');
        if (r.packOpened !== undefined)
            requireValue(r.packOpened === true && current && !!extractionMap && room?.type === 'scavenge',
                'open scavenge pack');
        if (r.cardTaken) {
            requireValue(current && !!extractionMap && r === s.rewards && r.discovery === true && r.supplyTaken &&
                r.cards.length === 0 && r.nextCards === undefined && r.supplyFoils === undefined &&
                r.priorOffers === undefined && r.guaranteedFinisher === undefined &&
                (room?.type === 'battle' || (room?.type === 'scavenge' && r.packOpened === true)), 'empty reward list');
            continue;
        }
        const pool = s.discoveryPool ?? [];
        if (r.priorOffers !== undefined) {
            list(r.priorOffers, 3, 'previous reward choices');
            const visible = new Set([...r.cards, ...(r.nextCards ?? [])]);
            requireValue(profession === 'warrior' && r.priorOffers.every(kind =>
                visible.has(kind) && owns(kind) && definitions[kind]?.role === 'normal' &&
                !definitions[kind].fist && pool.indexOf(kind) < 0 &&
                (definitions[kind].effect.warrior === undefined || definitions[kind].effect.warrior?.rule === 'blade')
            ), 'previous warrior offer');
        }
        const stock = (cards: readonly CardKind[]) =>
            cards.length > 0 &&
            cards.every((kind) => owns(kind) && definitions[kind]?.role === 'supply');
        const combat = (cards: readonly CardKind[]) =>
            cards.length > 0 &&
            new Set(cards).size === cards.length &&
            cards.every(
                (kind) =>
                    !!definitions[kind] &&
                    definitions[kind].role !== 'supply' &&
                    (pool.indexOf(kind) >= 0 || (r.priorOffers?.indexOf(kind) ?? -1) >= 0 ||
                        (room?.type === 'battle' && fistUnlocks.indexOf(kind) >= 0)) &&
                    (!definitions[kind].fist || room?.type === 'battle')
            );
        const isBattle = room?.type === 'battle';
        let allowed: boolean;
        if (r.nextCards !== undefined) {
            list(r.nextCards, 3, 'next reward cards');
            allowed =
                (isBattle || room?.type === 'scavenge') &&
                ((combat(r.cards) && stock(r.nextCards)) ||
                    (stock(r.cards) && combat(r.nextCards)));
        } else
            allowed =
                (isBattle || room?.type === 'scavenge') && (stock(r.cards) || combat(r.cards));
        requireValue(
            r.discovery === true &&
                !r.cardTaken &&
                r.supplyTaken &&
                r.cards.length > 0 &&
                allowed,
            'labyrinth reward candidates'
        );
        if (r.supplyFoils !== undefined) {
            list(r.supplyFoils, 3, 'supply foils');
            const row = stock(r.cards) ? r.cards : r.nextCards;
            requireValue(!!row && stock(row) && row.length === r.supplyFoils.length, 'foil reward row');
            for (const foil of r.supplyFoils) flag(foil, 'foil reward flag');
        }
        if (r.guaranteedFinisher !== undefined)
            requireValue(
                (r.cards[0] === r.guaranteedFinisher ||
                    r.nextCards?.[0] === r.guaranteedFinisher) &&
                    fistUnlocks.indexOf(r.guaranteedFinisher) >= 0 &&
                    room?.type === 'battle',
                'guaranteed finisher'
            );
        r.cards.forEach((kind) =>
            requireValue(
                Object.prototype.hasOwnProperty.call(definitions, kind) &&
                    (!definitions[kind].fist ||
                        (room?.type === 'battle' &&
                            (isFistBattleReward(definitions[kind]) ||
                                fistUnlocks.indexOf(kind) >= 0))),
                'reward kind'
            )
        );
    }
    if (s.settlement !== null) {
        const t = s.settlement;
        object(t, 'settlement');
        integer(t.returnedSupplies, 0, MAX_SUPPLY_POINTS, 'returnedSupplies');
        for (const key of ['returnedCards', 'treatmentCost', 'treatmentSpent'] as const)
            integer(t[key], 0, 100000, key);
        flag(t.treated, 'treated');
        if (t.discoveredCards !== undefined)
            integer(t.discoveredCards, 0, 100000, 'discovered cards');
        list(t.lostOverflow, 100, 'lostOverflow');
        t.lostOverflow.forEach((v) => text(v, 'lost card'));
    }
    requireValue(s.nextId >= highestId, 'nextId');
    // An explicit field list prevents prototype keys and future fields from entering the model.
    const result: GameState = {
        schemaVersion: GAME_STATE_VERSION,
        scenarioId: s.scenarioId,
        scenarioVersion: s.scenarioVersion,
        ...(current ? {profession} : {}),
        seed: s.seed,
        randomState: s.randomState,
        nextId: s.nextId,
        phase: s.phase,
        day: s.day,
        mapClears: { ...s.mapClears },
        taskRewards: { ...s.taskRewards },
        supplies: s.supplies,
        ...(s.campSkills === undefined ? {} : { campSkills: [...s.campSkills] }),
        relicShop: {
            items: restoreRelicOffers(shop.items, () => rollShop(s.seed, s.day, shop.items).items, shop.sold),
            sold: [...shop.sold],
            locked: shop.locked,
        },
        relicSlots: s.relicSlots,
        ...(s.storedRelics === undefined ? {} : { storedRelics: { ...s.storedRelics } }),
        carriedRelics: [...s.carriedRelics],
        weaponHealth: s.weaponHealth,
        entryTier: savedTier,
        health: s.health,
        cards: s.cards,
        storedSupplies: s.storedSupplies,
        ...(s.storedFoils === undefined ? {} : { storedFoils: { ...s.storedFoils } }),
        route: s.route,
        expeditionMap,
        ...(extractionMap ? { extractionMap } : {}),
        fixedDone: s.fixedDone,
        pathIndex: s.pathIndex,
        visited: s.visited,
        ...(s.discoveryPool === undefined ? {} : { discoveryPool: s.discoveryPool }),
        ...(s.edgeBonus ? {edgeBonus:s.edgeBonus} : {}),
        ...(s.fistUnlocks === undefined ? {} : { fistUnlocks: [...s.fistUnlocks] }),
        ...(s.synthesisRewardBoosts === undefined
            ? {}
            : { synthesisRewardBoosts: { ...s.synthesisRewardBoosts } }),
        ...(s.synthesisBoostedRecipes === undefined
            ? {}
            : { synthesisBoostedRecipes: [...s.synthesisBoostedRecipes] }),
        ...(s.synthesisMaterialBoostedRecipes === undefined
            ? {}
            : { synthesisMaterialBoostedRecipes: [...s.synthesisMaterialBoostedRecipes] }),
        battle: s.battle
            ? {
                  ...restorePendingLoss(s.battle),
                  stamina: s.battle.stamina ?? 0,
                  maxStamina: s.battle.maxStamina ?? 0,
                  ...(s.battle.enemySequence
                      ? {
                            enemySequence: {
                                actions: [...s.battle.enemySequence.actions],
                                index: s.battle.enemySequence.index,
                                loopStart: s.battle.enemySequence.loopStart ?? 0,
                            },
                        }
                      : {}),
              }
            : null,
        ...(before ? { pendingSuitPlay: {
            cardId: before.cardId, health: before.health, nextId: before.nextId,
            randomState: before.randomState, battle: restorePendingLoss(before.battle),
        }} : {}),
        rewards: s.rewards,
        settlement: s.settlement
            ? {
                  returnedSupplies: s.settlement.returnedSupplies,
                  returnedCards: s.settlement.returnedCards,
                  ...(s.settlement.discoveredCards !== undefined
                      ? { discoveredCards: s.settlement.discoveredCards }
                      : {}),
                  lostOverflow: s.settlement.lostOverflow,
                  treatmentCost: s.settlement.treatmentCost,
                  treated: s.settlement.treated,
                  treatmentSpent: s.settlement.treatmentSpent,
              }
            : null,
        failureReason: s.failureReason,
        ...(defeatLoot ? { defeatLoot } : {}),
        revision: s.revision,
        run: s.run,
        returnElapsed: s.returnElapsed,
    };
    return JSON.parse(JSON.stringify(result));
}
