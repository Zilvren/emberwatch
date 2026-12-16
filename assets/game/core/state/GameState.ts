import { CARD, CardDefinition, carriedWeight, isBattleCard, isLabyrinthRewardCard, type CardKind } from '../content/CardCatalog';
import { getScenario, hasId, nodeDefinition, NodeKind, playerMaxHealth, Route, type GameScenario } from '../content/GameScenario';
import { FIST_MOVES, fistFinisherFor, fistMove, fistSupport, fistTargetMatches, isFistBattleReward } from '../content/FistCards';
import { ASHEN_MAP_LAST_LAYER, ASHEN_MAP_OUTER_LANE, expeditionRoomId, nextMapNodes, pointRoomId, type ExpeditionMap } from '../content/ExpeditionMap';
import { extractionRoomId } from '../content/ExtractionMap';
import type { ExtractionMapProgress } from '../systems/ExtractionMapState';
import { EntryTierId, entryTier } from '../content/EntryTiers';
import { battleEnemies, hasLivingEnemy, labyrinthRoomEncounters, validEnemyActions, type BattleEnemy } from '../content/LabyrinthEnemies';
import { CAMP_RELICS, CAMP_SKILLS, campRelic, type CampRelicId, type CampRelicStock } from '../content/GateCamp';
import { isPhase } from './GamePhase';
import { CAMP_TASKS, type TaskRewards } from '../content/CampTasks';
import type { Battle, CombatCard, OwnedCard, Phase, Rewards, Settlement } from '../RulesTypes';
import { BAG_CAPACITY, MAX_SUPPLY_POINTS, SAFE_BOX_CAPACITY, SAFE_BOX_ZONE } from '../RulesTypes';
import { CALM_LIMIT, CALM_PER_TURN, MAX_CALM_LIMIT, MAX_BONUS_STAMINA } from '../systems/LabyrinthCombat';
export const GAME_STATE_VERSION = 6;
export interface GameState {
    schemaVersion: typeof GAME_STATE_VERSION;
    scenarioId: string;
    scenarioVersion: number;
    seed: number;
    randomState: number;
    nextId: number;
    phase: Phase;
    day: number;
    mapClears: Record<string, number>;
    taskRewards: TaskRewards;
    supplies: number;
    campSkills?: string[];
    relicShopSales?: CampRelicStock;
    storedRelics?: CampRelicStock;
    carriedRelic?: CampRelicId;
    entryTier: EntryTierId | null;
    health: number;
    cards: OwnedCard[];
    storedSupplies?: Record<string, number>;
    route: Route | null;
    expeditionMap: ExpeditionMap | null;
    extractionMap?: ExtractionMapProgress | null;
    fixedDone: boolean;
    pathIndex: number;
    visited: NodeKind[];
    discoveryPool?: string[];
    fistUnlocks?: string[];
    synthesisRewardBoosts?: Record<string, number>;
    synthesisBoostedRecipes?: string[];
    synthesisMaterialBoostedRecipes?: string[];
    battle: Battle | null;
    rewards: Rewards | null;
    settlement: Settlement | null;
    failureReason: string;
    revision: number;
    run: number;
    returnElapsed: number;
}
function requireValue(value: unknown, valid: boolean, name: string): void {
    if (!valid) throw new Error(`存档字段无效：${name}。原存档已保留。`);
}
function integer(value: unknown, min: number, max: number, name: string): void {
    requireValue(
        value,
        typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max,
        name
    );
}
function object(value: any, name: string): void {
    requireValue(value, !!value && typeof value === 'object' && !Array.isArray(value), name);
}
function flag(value: unknown, name: string): void {
    requireValue(value, typeof value === 'boolean', name);
}
function text(value: unknown, name: string, max = 5000): void {
    requireValue(value, typeof value === 'string' && value.length <= max, name);
}
function list(value: unknown, max: number, name: string): void {
    requireValue(value, Array.isArray(value) && value.length <= max, name);
}

function validateRelicCounts(counts: CampRelicStock | undefined, name: string): void {
    if (counts === undefined) return;
    object(counts, name);
    for (const id of Object.keys(counts)) {
        const relic = campRelic(id);
        requireValue(id, !!relic, `${name} kind`);
        integer(counts[relic!.id], 1, Number.MAX_SAFE_INTEGER, `${name} count`);
    }
}

function validateFistBattle(
    battle: Battle,
    definitions: Readonly<Record<string, CardDefinition>>,
    unlocks: readonly string[]
): void {
    const fist = battle.fist;
    if (fist === undefined) return;
    object(fist, 'fist battle');
    list(fist.moves, 3, 'fist moves');
    requireValue(fist.moves, new Set(fist.moves).size === fist.moves.length &&
        fist.moves.every((move) => FIST_MOVES.indexOf(move) >= 0) &&
        !(fist.moves.indexOf('straight') >= 0 && fist.moves.indexOf('parry') >= 0), 'fist sequence');
    const combo = fistFinisherFor(fist.moves);
    if (combo) {
        const finisher = [...battle.hand, ...battle.draw].find((card) => card.id === fist.finisherId);
        const definition = finisher && definitions[finisher.kind];
        requireValue(fist.finisherId, definition?.role === 'temporary' &&
            definition.fist?.type === 'finisher' && definition.fist.combo === combo, 'live fist finisher');
    } else requireValue(fist.finisherId, fist.finisherId === undefined, 'idle fist sequence');
    if (fist.lastPlayed !== undefined) {
        object(fist.lastPlayed, 'last played card');
        const card = definitions[fist.lastPlayed.kind];
        flag(fist.lastPlayed.temporary, 'last played temporary');
        requireValue(fist.lastPlayed.kind, !!card &&
            (!card.fist || fist.lastPlayed.temporary === (card.role === 'temporary')), 'last played kind');
    }
    list(fist.unlockedHere, 7, 'battle finisher unlocks');
    requireValue(fist.unlockedHere, new Set(fist.unlockedHere).size === fist.unlockedHere.length &&
        fist.unlockedHere.every((kind) => unlocks.indexOf(kind) >= 0), 'battle finisher unlocks');
    integer(fist.damageBonus, 0, Number.MAX_SAFE_INTEGER, 'fist damage bonus');
    integer(fist.blockBonus, 0, Number.MAX_SAFE_INTEGER, 'fist block bonus');
    flag(fist.recoveredStamina, 'fist recovered stamina');
    list(fist.counters, 10000, 'fist counters');
    requireValue(fist.counters, fist.counters.every((source) => {
        const kind = typeof source === 'string' ? source : source?.copied;
        if (typeof kind !== 'string') return false;
        const card = definitions[kind]?.fist;
        return card?.type === 'finisher' && !!card.counter;
    }), 'fist counter kinds');
}

function isFistChoiceValid(battle: Battle, definitions: Readonly<Record<string, CardDefinition>>): boolean {
    const choice = battle.cardChoice!;
    if (choice.mode === 'fist-discovery')
        return !!battle.fist && choice.ids.length === 3 && choice.ids.every((kind) =>
            definitions[kind]?.role === 'temporary' && !!fistMove(definitions[kind]));
    if (choice.mode === 'deck-discovery') {
        const available = [...battle.draw, ...battle.discard];
        return !!battle.fist && choice.ids.length <= 3 && choice.ids.every((id) =>
            available.some((card) => card.id === id && !card.temporary && !!card.origin));
    }
    if (choice.mode === 'switch-stance' || choice.mode === 'recover-stamina') {
        const mode = choice.mode;
        return (mode !== 'recover-stamina' || !battle.fist?.recoveredStamina) &&
            battle.hand.some((card) => card.id === choice.sourceId && fistSupport(definitions[card.kind]) === mode) &&
            choice.ids.every((id) => battle.hand.some((card) =>
                card.id === id && fistTargetMatches(mode, definitions[card.kind])));
    }
    return false;
}

function validateExpeditionMap(state: GameState, scenario: GameScenario): ExpeditionMap | null {
    const map = state.expeditionMap;
    if (map === null) return null;
    object(map, 'expedition map');
    requireValue(map, state.route === null && state.pathIndex === 0, 'map scenario');
    integer(map.seed, 0, 0xffffffff, 'map seed');
    list(map.points, (ASHEN_MAP_LAST_LAYER + 1) * (ASHEN_MAP_OUTER_LANE * 2 + 1), 'map points');
    const ids = new Set<NodeKind>(), positions = new Set<string>();
    requireValue((map as { mode?: unknown }).mode, (map as { mode?: unknown }).mode === undefined, 'map mode');
    requireValue(map.version, map.version === 2, 'map version');
    if (map.stage !== undefined) integer(map.stage, 1, Number.MAX_SAFE_INTEGER, 'map stage');
    for (const point of map.points) {
        object(point, 'map point');
        integer(point.layer, 0, ASHEN_MAP_LAST_LAYER, 'map layer');
        integer(point.lane, -ASHEN_MAP_OUTER_LANE, ASHEN_MAP_OUTER_LANE, 'map lane');
        const position = `${point.layer}:${point.lane}`;
        const coordinateId = `room-${point.layer + 1}-${point.lane + ASHEN_MAP_OUTER_LANE + 1}`;
        requireValue(point.id, (point.id === coordinateId || hasId(scenario.nodes, point.id)) &&
            !ids.has(point.id) && !positions.has(position), 'map point identity');
        requireValue(point, hasId(scenario.nodes, pointRoomId(point)), 'map room');
        ids.add(point.id);
        positions.add(position);
        list(point.next, 3, 'map connections');
        requireValue(point.next, new Set(point.next).size === point.next.length, 'distinct map connections');
    }
    const points = new Map(map.points.map((point) => [point.id, point]));
    const entrance = map.points[0];
    requireValue(entrance, entrance?.id === scenario.fixedNodeId && entrance.layer === 0 &&
        pointRoomId(entrance) === scenario.fixedNodeId, 'map entrance');
    const destination = points.get('lampCourt');
    requireValue(points, !!destination && pointRoomId(destination) === 'lampCourt' &&
        destination.layer === ASHEN_MAP_LAST_LAYER, 'map destination');
    for (const point of map.points) {
        requireValue(point.next, (point.next.length === 0) === (point.id === 'lampCourt') &&
            new Set(point.next).size === point.next.length && point.next.every((id) => {
                const next = points.get(id);
                return !!next && next.layer === point.layer + 1;
            }), 'map connections');
    }
    const reachable = new Set<NodeKind>([entrance.id]);
    for (const point of [...map.points].sort((a, b) => a.layer - b.layer))
        if (reachable.has(point.id)) for (const next of point.next) reachable.add(next);
    requireValue(reachable, reachable.size === points.size, 'map reachability');

    let last: NodeKind | undefined;
    for (const id of state.visited) {
        requireValue(id, nextMapNodes(map, last).indexOf(id) >= 0, 'visited map path');
        last = id;
    }
    requireValue(state.fixedDone, state.fixedDone === (last !== undefined), 'map entrance progress');
    const { phase } = state;
    const inRoom = phase === 'battle' || phase === 'rewards' || phase === 'rest';
    const next = nextMapNodes(map, last);
    requireValue(map.activeNode, inRoom ? map.activeNode !== null && next.indexOf(map.activeNode) >= 0 :
        map.activeNode === null, 'active map point');
    requireValue(phase, inRoom || phase === 'map' || (phase === 'shelter' &&
        last === 'lampCourt'), 'expedition map phase');
    if (map.deferredRewards !== undefined) {
        object(map.deferredRewards, 'deferred room rewards');
        requireValue(map.deferredRewards, phase === 'map' && map.deferredRewards.source === last &&
            map.deferredRewards.discovery === true, 'deferred room reward location');
    }
    if (map.activeNode !== null) {
        const room = nodeDefinition(scenario, map.activeNode, map);
        if (phase === 'battle') {
            const battle = state.battle;
            const roomId = expeditionRoomId(map, map.activeNode);
            const validFormations = labyrinthRoomEncounters(roomId, room?.icon === 'elite');
            requireValue(room, room?.type === 'battle' && !!battle &&
                (battle.companions === undefined || Array.isArray(battle.companions)) &&
                validFormations.some(formation =>
                    formation[0] === battle.enemy && formation.length === 1 + (battle.companions?.length ?? 0) &&
                    formation.slice(1).every((id, i) => battle.companions?.[i]?.enemy === id)), 'active map battle');
        }
        if (phase === 'rewards') requireValue(room, !!room && map.activeNode === state.rewards?.source && room.type !== 'rest', 'active map reward');
        if (phase === 'rest') requireValue(room, room?.type === 'rest', 'active map rest');
    }
    return {
        seed: map.seed,
        points: map.points.map(({ id, layer, lane, next, room }) => ({
            id, layer, lane, next,
            ...(room === undefined ? {} : { room }),
        })),
        activeNode: map.activeNode,
        ...(map.stage === undefined ? {} : { stage: map.stage }),
        version: map.version,
        ...(map.deferredRewards === undefined ? {} : { deferredRewards: map.deferredRewards }),
    };
}

function validateExtractionMap(state: GameState, scenario: GameScenario): ExtractionMapProgress | null {
    const ext = state.extractionMap;
    if (ext === undefined || ext === null) return null;
    object(ext, 'extraction map');
    requireValue(ext, state.expeditionMap === null && state.route === null && state.pathIndex === 0, 'extraction map mode');
    integer(ext.stage, 1, Number.MAX_SAFE_INTEGER, 'extraction stage');
    integer(ext.breachCount, 0, 100, 'extraction breachCount');
    integer(ext.battlesCompleted, 0, 1000, 'extraction battlesCompleted');
    flag(ext.bossDefeated, 'extraction bossDefeated');
    flag(ext.pendingErodedBattle, 'extraction pendingErodedBattle');
    object(ext.map, 'extraction map definition');
    requireValue(ext.map.version, ext.map.version === 2, 'extraction map version');
    integer(ext.map.seed, 0, 0xffffffff, 'extraction map seed');
    object(ext.map.config, 'extraction map config');
    integer(ext.map.config.totalNodes, 48, 72, 'extraction totalNodes');
    integer(ext.map.config.bossDegreeMin, 3, 4, 'extraction bossDegreeMin');
    integer(ext.map.config.bossDegreeMax, ext.map.config.bossDegreeMin, 4, 'extraction bossDegreeMax');
    integer(ext.map.config.extraRiftCount, 1, 2, 'extraction extraRiftCount');
    integer(ext.map.config.campfireBudget, 1, 8, 'extraction campfireBudget');
    integer(ext.map.bossDegree, 3, 4, 'extraction bossDegree');
    list(ext.map.sectors, 16, 'extraction sectors');
    list(ext.map.nodes, 80, 'extraction nodes');
    list(ext.map.edges, 80, 'extraction edges');
    const validDanger = (d: unknown) => d === 'high' || d === 'low' || d === 'core';
    const sectorIds = new Set<string>();
    for (const sector of ext.map.sectors) {
        object(sector, 'extraction sector');
        text(sector.id, 'extraction sector id', 64);
        requireValue(sector.ring, sector.ring === 'outer' || sector.ring === 'middle' || sector.ring === 'core', 'extraction sector ring');
        requireValue(sector.danger, validDanger(sector.danger), 'extraction sector danger');
        integer(sector.branchIndex, -1, 8, 'extraction sector branchIndex');
        integer(sector.index, 0, 16, 'extraction sector index');
        list(sector.nodeIds, 32, 'extraction sector nodeIds');
        requireValue(sector.id, !sectorIds.has(sector.id), 'distinct extraction sector id');
        sectorIds.add(sector.id);
    }
    const nodeIds = new Set<string>();
    const validRoles = ['start', 'monster', 'elite', 'chest', 'campfire', 'unknown', 'rift', 'boss'];
    for (const node of ext.map.nodes) {
        object(node, 'extraction node');
        text(node.id, 'extraction node id', 64);
        requireValue(node.id, !nodeIds.has(node.id), 'distinct extraction node id');
        requireValue(node.sectorId, sectorIds.has(node.sectorId), 'extraction node sector');
        requireValue(node.ring, node.ring === 'outer' || node.ring === 'middle' || node.ring === 'core', 'extraction node ring');
        requireValue(node.danger, validDanger(node.danger), 'extraction node danger');
        requireValue(node.role, validRoles.indexOf(node.role) >= 0, 'extraction node role');
        integer(node.depth, 0, 16, 'extraction node depth');
        flag(node.isLeaf, 'extraction node leaf');
        requireValue(node.x, typeof node.x === 'number' && Number.isFinite(node.x), 'extraction node x');
        requireValue(node.y, typeof node.y === 'number' && Number.isFinite(node.y), 'extraction node y');
        requireValue(node.radius, typeof node.radius === 'number' && Number.isFinite(node.radius) && node.radius >= 0, 'extraction node radius');
        requireValue(node.angle, typeof node.angle === 'number' && Number.isFinite(node.angle), 'extraction node angle');
        nodeIds.add(node.id);
    }
    for (const edge of ext.map.edges) {
        object(edge, 'extraction edge');
        text(edge.id, 'extraction edge id', 128);
        requireValue(edge.from, nodeIds.has(edge.from), 'extraction edge from');
        requireValue(edge.to, nodeIds.has(edge.to), 'extraction edge to');
        flag(edge.crossSector, 'extraction edge crossSector');
        list(edge.sectors, 2, 'extraction edge sectors');
        requireValue(edge.sectors, edge.sectors.length === 2 && sectorIds.has(edge.sectors[0]) && sectorIds.has(edge.sectors[1]), 'extraction edge sector refs');
    }
    requireValue(ext.map.startSectorId, sectorIds.has(ext.map.startSectorId), 'extraction startSectorId');
    requireValue(ext.map.startInnerSectorId, sectorIds.has(ext.map.startInnerSectorId), 'extraction startInnerSectorId');
    requireValue(ext.map.coreSectorId, sectorIds.has(ext.map.coreSectorId), 'extraction coreSectorId');
    requireValue(ext.map.startNodeId, nodeIds.has(ext.map.startNodeId), 'extraction startNodeId');
    requireValue(ext.map.mainRiftNodeId, nodeIds.has(ext.map.mainRiftNodeId), 'extraction mainRiftNodeId');
    requireValue(ext.map.bossNodeId, nodeIds.has(ext.map.bossNodeId), 'extraction bossNodeId');
    list(ext.map.diameterNodeIds, 32, 'extraction diameterNodeIds');
    requireValue(ext.map.diameterNodeIds, ext.map.diameterNodeIds.every((id) => nodeIds.has(id)), 'extraction diameterNodeIds refs');
    requireValue(ext.currentNodeId, nodeIds.has(ext.currentNodeId), 'extraction currentNodeId');
    list(ext.revealedSectors, 16, 'extraction revealedSectors');
    requireValue(ext.revealedSectors, ext.revealedSectors.every((id) => sectorIds.has(id)), 'extraction revealedSectors refs');
    for (const [name, ids] of [
        ['exploredNodeIds', ext.exploredNodeIds],
        ['clearedNodeIds', ext.clearedNodeIds],
        ['erodedNodeIds', ext.erodedNodeIds],
        ['claimedNormalNodeIds', ext.claimedNormalNodeIds],
    ] as const) {
        list(ids, 80, `extraction ${name}`);
        requireValue(ids, ids.every((id) => nodeIds.has(id)), `extraction ${name} refs`);
    }
    const { phase } = state;
    const inRoom = phase === 'battle' || phase === 'rewards' || phase === 'rest';
    requireValue(ext.activeNode, inRoom ? ext.activeNode !== null && nodeIds.has(ext.activeNode) : ext.activeNode === null, 'extraction activeNode');
    if (ext.activeNode !== null) {
        const room = nodeDefinition(scenario, ext.activeNode, null, ext);
        if (phase === 'battle') {
            const battle = state.battle;
            const roomId = extractionRoomId(ext.map, ext.activeNode);
            const validFormations = labyrinthRoomEncounters(roomId, room?.icon === 'elite');
            requireValue(room, room?.type === 'battle' && !!battle &&
                (battle.companions === undefined || Array.isArray(battle.companions)) &&
                validFormations.some((formation) =>
                    formation[0] === battle.enemy && formation.length === 1 + (battle.companions?.length ?? 0) &&
                    formation.slice(1).every((id, i) => battle.companions?.[i]?.enemy === id)), 'extraction active battle');
        }
        if (phase === 'rewards') requireValue(room, !!room && ext.activeNode === state.rewards?.source && room.type !== 'rest', 'extraction active reward');
        if (phase === 'rest') requireValue(room, room?.type === 'rest', 'extraction active rest');
    }
    return JSON.parse(JSON.stringify(ext));
}

/** Validate before touching a live model; never hydrate arbitrary object properties. */
export function validateGameState(
    raw: unknown,
    definitions: Readonly<Record<string, CardDefinition>> = CARD
): GameState {
    object(raw, 'state');
    const saved = raw as GameState & { permanentRelics?: CampRelicId[] };
    const { schemaVersion } = raw as { schemaVersion?: unknown };
    integer(schemaVersion, 5, GAME_STATE_VERSION, 'schemaVersion');
    text(saved.scenarioId, 'scenarioId', 80);
    integer(saved.scenarioVersion, 1, 100000, 'scenarioVersion');
    const scenario = getScenario(saved.scenarioId, saved.scenarioVersion);
    let s: GameState = saved;
    if (schemaVersion === 5) {
        const { permanentRelics } = saved;
        let storedRelics: CampRelicStock | undefined;
        if (permanentRelics !== undefined) {
            list(permanentRelics, CAMP_RELICS.length, 'permanent relics');
            requireValue(permanentRelics, new Set(permanentRelics).size === permanentRelics.length &&
                permanentRelics.every(id => !!campRelic(id)), 'permanent relic ownership');
            storedRelics = {};
            for (const id of permanentRelics) storedRelics[id] = 1;
        }
        s = { ...saved, schemaVersion: GAME_STATE_VERSION, storedRelics, relicShopSales: undefined, carriedRelic: undefined };
    }
    if (s.campSkills !== undefined) {
        list(s.campSkills, CAMP_SKILLS.length, 'camp skills');
        const learned = new Set(s.campSkills);
        requireValue(s.campSkills, learned.size === s.campSkills.length &&
            s.campSkills.every(id => CAMP_SKILLS.some(skill => skill.id === id &&
                (!skill.requires || learned.has(skill.requires)))), 'camp skill prerequisites');
    }
    validateRelicCounts(s.storedRelics, 'stored relic');
    validateRelicCounts(s.relicShopSales, 'relic shop sales');
    if (s.carriedRelic !== undefined) {
        const relic = campRelic(s.carriedRelic);
        requireValue(s.carriedRelic, !!relic && !!s.storedRelics?.[relic.id] &&
            (s.phase === 'map' || s.phase === 'battle' || s.phase === 'rewards' || s.phase === 'rest'), 'carried relic');
    }
    integer(s.seed, 0, 0xffffffff, 'seed');
    integer(s.randomState, 1, 0xffffffff, 'randomState');
    integer(s.nextId, 0, 1000000000, 'nextId');
    integer(s.revision, 0, 1000000000, 'revision');
    integer(s.run, 1, 1000000000, 'run');
    integer(s.day, 1, 100000, 'day');
    object(s.mapClears, 'map clears');
    for (const id of Object.keys(s.mapClears)) {
        requireValue(id, /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id) &&
            id !== 'constructor' && id !== 'prototype', 'cleared map id');
        integer(s.mapClears[id], 1, 1000000000, 'map clear count');
    }
    object(s.taskRewards, 'task rewards');
    for (const id of Object.keys(s.taskRewards)) {
        const task = CAMP_TASKS.find(item => item.id === id);
        requireValue(id, !!task, 'task id');
        integer(s.taskRewards[task!.id], 0, MAX_SUPPLY_POINTS, 'task payment');
    }
    integer(s.supplies, 0, MAX_SUPPLY_POINTS, 'supplies');
    const savedTier = s.entryTier ?? null;
    requireValue(savedTier, savedTier === null || !!entryTier(savedTier), 'entry tier');
    if (['map', 'battle', 'rewards', 'rest'].indexOf(s.phase) >= 0)
        requireValue(savedTier, !!entryTier(savedTier), 'entry tier for active expedition');
    integer(s.health, 0, playerMaxHealth(scenario), 'health');
    flag(s.fixedDone, 'fixedDone');
    requireValue(s.phase, isPhase(s.phase), 'phase');
    requireValue(s.route, s.route === null || hasId(scenario.routes, s.route), 'route');
    integer(s.pathIndex, 0, s.route ? scenario.routes[s.route].length : 0, 'pathIndex');
    requireValue(
        s.returnElapsed,
        typeof s.returnElapsed === 'number' &&
            Number.isFinite(s.returnElapsed) &&
            s.returnElapsed >= 0 &&
            s.returnElapsed <= 60,
        'returnElapsed'
    );
    text(s.failureReason, 'failureReason');
    list(s.visited, 2000, 'visited');
    const expeditionMap = validateExpeditionMap(s, scenario);
    const extractionMap = validateExtractionMap(s, scenario);
    if (!expeditionMap && !extractionMap)
        s.visited.forEach((v) => requireValue(v, hasId(scenario.nodes, v), 'visited node'));
    if (extractionMap) {
        const validNodes = new Set(extractionMap.map.nodes.map((n) => n.id));
        s.visited.forEach((v) => requireValue(v, validNodes.has(v), 'visited extraction node'));
    }
    if (s.storedSupplies !== undefined) {
        object(s.storedSupplies, 'stored supplies');
        for (const kind of Object.keys(s.storedSupplies)) {
            requireValue(kind, definitions[kind]?.role === 'supply', 'stored supply kind');
            integer(s.storedSupplies[kind], 1, Number.MAX_SAFE_INTEGER, 'stored supply count');
        }
    }
    if (['map', 'battle', 'rest', 'rewards'].indexOf(s.phase) >= 0)
        requireValue(s.discoveryPool, Array.isArray(s.discoveryPool), 'expedition discovery pool');
    if (s.discoveryPool !== undefined) {
        list(s.discoveryPool, 200, 'discovery pool');
        requireValue(s.discoveryPool,
            new Set(s.discoveryPool).size === s.discoveryPool.length &&
            s.discoveryPool.every((kind) => typeof kind === 'string' && isLabyrinthRewardCard(definitions[kind])),
            'discovery pool references');
        if (expeditionMap || extractionMap)
            requireValue(s.discoveryPool, s.discoveryPool.some((id) => !definitions[id].fist), 'room combat reward pool');
    }
    if (s.fistUnlocks !== undefined) {
        list(s.fistUnlocks, 7, 'run finisher unlocks');
        requireValue(s.fistUnlocks,
            new Set(s.fistUnlocks).size === s.fistUnlocks.length &&
            s.fistUnlocks.every((kind) => definitions[kind]?.role === 'normal' &&
                definitions[kind].fist?.type === 'finisher'), 'run finisher unlocks');
    }
    const fistUnlocks = s.fistUnlocks ?? [];
    if (s.synthesisRewardBoosts !== undefined) {
        object(s.synthesisRewardBoosts, 'synthesis reward boosts');
        for (const kind of Object.keys(s.synthesisRewardBoosts))
            integer(s.synthesisRewardBoosts[kind], 2, 2, 'synthesis reward boost');
    }
    if (s.synthesisBoostedRecipes !== undefined) {
        list(s.synthesisBoostedRecipes, 500, 'synthesis boosted recipes');
        requireValue(
            s.synthesisBoostedRecipes,
            new Set(s.synthesisBoostedRecipes).size === s.synthesisBoostedRecipes.length &&
                s.synthesisBoostedRecipes.every((id) => typeof id === 'string'),
            'synthesis boosted recipe ids'
        );
    }
    if (s.synthesisMaterialBoostedRecipes !== undefined) {
        list(s.synthesisMaterialBoostedRecipes, 500, 'synthesis material boosted recipes');
        requireValue(
            s.synthesisMaterialBoostedRecipes,
            new Set(s.synthesisMaterialBoostedRecipes).size === s.synthesisMaterialBoostedRecipes.length &&
                s.synthesisMaterialBoostedRecipes.every((id) => typeof id === 'string'),
            'synthesis material boosted recipe ids'
        );
    }
    list(s.cards, 10000, 'cards');
    const owned = new Set<string>(),
        combat = new Set<string>(),
        ownedKinds = new Map<string, string>();
    let highestId = 0;
    const identity = (card: any, collection: Set<string>, temporary: boolean) => {
        object(card, 'card');
        text(card.id, 'card id', 80);
        const match = /^(card|slash)-(\d+)$/.exec(card.id);
        requireValue(card.id, !!match && !collection.has(card.id), 'card id');
        if (match) highestId = Math.max(highestId, Number(match[2]));
        collection.add(card.id);
        requireValue(
            card.kind,
            typeof card.kind === 'string' &&
                Object.prototype.hasOwnProperty.call(definitions, card.kind),
            'card kind'
        );
        if (temporary) {
            flag(card.temporary, 'temporary');
            requireValue(card.kind, definitions[card.kind].role !== 'supply', 'supply in battle');
            if (card.origin !== undefined)
                requireValue(card.origin, owned.has(card.origin), 'card origin');
            if (definitions[card.kind].fist) {
                requireValue(card,
                    definitions[card.kind].role === 'temporary'
                        ? card.temporary && card.origin === undefined
                        : !card.temporary && card.origin === card.id && ownedKinds.get(card.id) === card.kind,
                    'fist combat card');
            }
        }
    };
    const occupiedSlots = new Set<string>();
    s.cards.forEach((card) => {
        identity(card, owned, false);
        ownedKinds.set(card.id, card.kind);
        const definition = definitions[card.kind];
        if (definition.fist)
            requireValue(card, definition.role === 'normal' &&
                (definition.fist.type !== 'finisher' || fistUnlocks.indexOf(card.kind) >= 0), 'owned fist card');
        flag(card.selected, 'selected');
        flag(card.found, 'found');
        if (card.packedWeight !== undefined) {
            requireValue(card.kind, definitions[card.kind].role === 'supply', 'packed item');
            integer(card.packedWeight, 1, 30, 'packed weight');
        }
        requireValue(card.zone, card.zone === 'base' || card.zone === SAFE_BOX_ZONE, 'zone');
        if (card.bagSlot !== undefined) {
            integer(card.bagSlot, 0, (card.zone === 'base' ? BAG_CAPACITY : SAFE_BOX_CAPACITY) - 1, 'bag slot');
            const cell = card.zone + '/' + card.bagSlot;
            requireValue(card, definition.role === 'supply' && !occupiedSlots.has(cell), 'occupied bag slot');
            occupiedSlots.add(cell);
        }
        if (definitions[card.kind].role !== 'supply') requireValue(card.zone, card.zone === 'base', 'weightless card zone');
        else requireValue(card, !card.selected, 'supply item');
    });
    const baseWeight = s.cards.filter(c => c.zone === 'base')
        .reduce((n, c) => n + carriedWeight(definitions[c.kind], c.packedWeight), 0);
    const safeBoxWeight = s.cards
        .filter((c) => c.zone === SAFE_BOX_ZONE)
        .reduce((n, c) => n + carriedWeight(definitions[c.kind], c.packedWeight), 0);
    requireValue(
        s.cards,
        s.cards.every(
            (c) => definitions[c.kind].role === 'supply'
                ? c.found && ['map', 'rewards', 'battle', 'rest'].indexOf(s.phase) >= 0
                : c.selected && c.zone === 'base' && isBattleCard(definitions[c.kind])
        ),
        'field deck'
    );
    requireValue(baseWeight, baseWeight <= BAG_CAPACITY && safeBoxWeight <= SAFE_BOX_CAPACITY, 'inventory weight');
    requireValue(s.battle, (s.phase === 'battle') === (s.battle !== null), 'battle phase');
    if (s.battle) {
        const b = s.battle;
        object(b, 'battle');
        if (b.companions !== undefined) {
            list(b.companions, 1, 'companions');
            requireValue(b.companions, !!(expeditionMap || extractionMap) && b.companions.length === 1, 'encounter formation');
        }
        for (const member of battleEnemies(b as Battle)) validateBattleEnemy(member, scenario, !!b.companions);
        requireValue(b, hasLivingEnemy(b), 'living enemy');
        if (b.pendingEnemy !== undefined) {
            integer(b.pendingEnemy, 1, b.companions?.length ?? 0, 'pending enemy');
            requireValue(b.pendingEnemy, b.companions[b.pendingEnemy - 1].hp > 0 && b.stamina === 0 &&
                !b.cardChoice && b.calm?.deferred !== 'scheduled', 'pending enemy action');
        }
        integer(b.turn, 1, 1000000, 'turn');
        integer(b.block, 0, 100000, 'block');
        integer(b.equippedTurn, 0, b.turn, 'equippedTurn');
        const budget = entryTier(savedTier)!.stamina;
        integer(b.maxStamina, budget, budget, 'maxStamina');
        integer(b.stamina, 0, MAX_BONUS_STAMINA, 'stamina');
        flag(b.attackedThisTurn, 'attack history');
        for (const [name, cards] of [
            ['draw', b.draw],
            ['hand', b.hand],
            ['discard', b.discard],
        ] as const) {
            list(cards, name === 'hand' ? 10 : 10000, name);
            cards.forEach((card) => identity(card, combat, true));
        }
        if (b.weapon !== null && b.weapons === undefined) {
            identity(b.weapon, combat, true);
            requireValue(
                b.weapon.kind,
                definitions[b.weapon.kind].effect.type === 'equip',
                'weapon'
            );
        }
        if (b.weapons !== undefined) {
            list(b.weapons, 2, 'weapons');
            b.weapons.forEach((card) => {
                identity(card, combat, true);
                requireValue(
                    card.kind,
                    definitions[card.kind].effect.type === 'equip',
                    'weapons entry'
                );
            });
            requireValue(
                b.weapons,
                b.weapons.reduce((slots, card) => slots + (definitions[card.kind].weaponSlots ?? 1), 0) <= 2,
                'weapon slots'
            );
        }
        if (b.gainedStrength !== undefined)
            integer(b.gainedStrength, 0, Number.MAX_SAFE_INTEGER, 'gained strength');
        if (b.rage !== undefined) integer(b.rage, 0, 5, 'rage');
        if (b.lastDefenseCardKind !== undefined)
            requireValue(
                b.lastDefenseCardKind,
                Object.prototype.hasOwnProperty.call(definitions, b.lastDefenseCardKind),
                'last defense card'
            );
        const calm = b.calm!;
        object(calm, 'calm');
        integer(calm.limit, CALM_LIMIT, MAX_CALM_LIMIT, 'calm limit');
        integer(calm.persistent, 0, calm.limit, 'persistent calm');
        integer(calm.temporary, 0, calm.limit - calm.persistent, 'temporary calm');
        integer(calm.applied, 0, CALM_PER_TURN, 'calm applied this turn');
        integer(calm.spent, 0, MAX_CALM_LIMIT + CALM_PER_TURN, 'calm spent this turn');
        integer(calm.guardPerLayer, 0, 12, 'guard per layer');
        integer(calm.drawOnDefer, 0, 6, 'draw on defer');
        integer(calm.counter, 0, 12, 'deferred counter');
        flag(calm.calibrated, 'calibrated');
        flag(calm.freeSkill, 'free skill');
        requireValue(calm.deferred, [null, 'scheduled', 'extra-turn'].indexOf(calm.deferred) >= 0, 'defer state');
        requireValue(calm.retained, calm.retained === null || b.hand.some((c) => c.id === calm.retained), 'retained hand card');
        validateFistBattle(b, definitions, fistUnlocks);
        if (b.cardChoice !== undefined) {
            const choice = b.cardChoice;
            object(choice, 'combat card choice');
            list(choice.ids, 10000, 'combat choice ids');
            const choices = choice.mode === 'discard-to-top' ? b.discard
                : choice.mode === 'retain-hand' ? b.hand
                : choice.mode === 'replace-weapon' ? (b.weapons ?? (b.weapon ? [b.weapon] : [])) : null;
            requireValue(choice.ids, choice.ids.length > 0 && new Set(choice.ids).size === choice.ids.length &&
                (choices ? choice.ids.every((id) => choices.some((c) => c.id === id))
                    : isFistChoiceValid(b, definitions)), 'combat choice');
            if (choice.mode === 'replace-weapon')
                requireValue(
                    b.pendingEquip,
                    b.hand.some((card) => card.id === b.pendingEquip && definitions[card.kind].effect.type === 'equip'),
                    'pending equip'
                );
            else requireValue(b.pendingEquip, b.pendingEquip === undefined, 'pending equip');
        } else requireValue(b.pendingEquip, b.pendingEquip === undefined, 'pending equip');
    }
    requireValue(s.rewards, (s.phase === 'rewards') === (s.rewards !== null), 'rewards phase');
    for (const r of [s.rewards, expeditionMap?.deferredRewards]) {
        if (r === null || r === undefined) continue;
        object(r, 'rewards');
        const room = nodeDefinition(scenario, r.source, expeditionMap, extractionMap);
        requireValue(r.source, !!room, 'reward source');
        integer(r.supplies, 0, 100000, 'reward supplies');
        flag(r.supplyTaken, 'supplyTaken');
        flag(r.cardTaken, 'cardTaken');
        list(r.cards, 3, 'reward cards');
        const pool = s.discoveryPool ?? [];
        const stock = (cards: readonly CardKind[]) =>
            cards.length === 1 && definitions[cards[0]]?.role === 'supply';
        const combat = (cards: readonly CardKind[]) => cards.length > 0 &&
            new Set(cards).size === cards.length && cards.every((kind) =>
                !!definitions[kind] && definitions[kind].role !== 'supply' &&
                (pool.indexOf(kind) >= 0 ||
                    (room?.type === 'battle' && fistUnlocks.indexOf(kind) >= 0)) &&
                (!definitions[kind].fist || room?.type === 'battle'));
        const isBattle = room?.type === 'battle';
        let allowed: boolean;
        if (r.nextCards !== undefined) {
            list(r.nextCards, 3, 'next reward cards');
            allowed = (isBattle || room?.type === 'scavenge') &&
                ((combat(r.cards) && stock(r.nextCards)) || (stock(r.cards) && combat(r.nextCards)));
        } else allowed = (isBattle || room?.type === 'scavenge') && (stock(r.cards) || combat(r.cards));
        requireValue(r.discovery, r.discovery === true && !r.cardTaken && r.supplyTaken && r.cards.length > 0 &&
            new Set(r.cards).size === r.cards.length && allowed,
            'labyrinth reward candidates');
        if (r.guaranteedFinisher !== undefined)
            requireValue(r.guaranteedFinisher,
                (r.cards[0] === r.guaranteedFinisher || r.nextCards?.[0] === r.guaranteedFinisher) &&
                fistUnlocks.indexOf(r.guaranteedFinisher) >= 0 && room?.type === 'battle',
                'guaranteed finisher');
        r.cards.forEach((kind) =>
            requireValue(
                kind,
                Object.prototype.hasOwnProperty.call(definitions, kind) &&
                    (!definitions[kind].fist || (room?.type === 'battle' &&
                        (isFistBattleReward(definitions[kind]) || fistUnlocks.indexOf(kind) >= 0))),
                'reward kind'
            )
        );
    }
    if (s.settlement !== null) {
        const t = s.settlement;
        object(t, 'settlement');
        integer(t.returnedSupplies, 0, MAX_SUPPLY_POINTS, 'returnedSupplies');
        for (const key of [
            'returnedCards',
            'treatmentCost',
            'treatmentSpent',
        ] as const)
            integer(t[key], 0, 100000, key);
        flag(t.treated, 'treated');
        if (t.discoveredCards !== undefined)
            integer(t.discoveredCards, 0, 100000, 'discovered cards');
        list(t.lostOverflow, 100, 'lostOverflow');
        t.lostOverflow.forEach((v) => text(v, 'lost card'));
    }
    requireValue(s.nextId, s.nextId >= highestId, 'nextId');
    // An explicit field list prevents prototype keys and future fields from entering the model.
    const result: GameState = {
        schemaVersion: GAME_STATE_VERSION,
        scenarioId: s.scenarioId,
        scenarioVersion: s.scenarioVersion,
        seed: s.seed,
        randomState: s.randomState,
        nextId: s.nextId,
        phase: s.phase,
        day: s.day,
        mapClears: { ...s.mapClears },
        taskRewards: { ...s.taskRewards },
        supplies: s.supplies,
        ...(s.campSkills === undefined ? {} : { campSkills: [...s.campSkills] }),
        ...(s.relicShopSales === undefined ? {} : { relicShopSales: { ...s.relicShopSales } }),
        ...(s.storedRelics === undefined ? {} : { storedRelics: { ...s.storedRelics } }),
        ...(s.carriedRelic === undefined ? {} : { carriedRelic: s.carriedRelic }),
        entryTier: savedTier,
        health: s.health,
        cards: s.cards,
        storedSupplies: s.storedSupplies,
        route: s.route,
        expeditionMap,
        ...(extractionMap ? { extractionMap } : {}),
        fixedDone: s.fixedDone,
        pathIndex: s.pathIndex,
        visited: s.visited,
        ...(s.discoveryPool === undefined ? {} : { discoveryPool: s.discoveryPool }),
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
                  ...s.battle,
                  stamina: s.battle.stamina ?? 0,
                  maxStamina: s.battle.maxStamina ?? 0,
                  ...(s.battle.enemySequence ? { enemySequence: {
                      actions: [...s.battle.enemySequence.actions],
                      index: s.battle.enemySequence.index,
                      loopStart: s.battle.enemySequence.loopStart ?? 0,
                  } } : {}),
              }
            : null,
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
        revision: s.revision,
        run: s.run,
        returnElapsed: s.returnElapsed,
    };
    return JSON.parse(JSON.stringify(result));
}

function validateBattleEnemy(member: BattleEnemy, scenario: GameScenario, group: boolean): void {
    object(member, 'battle enemy');
    requireValue(member.enemy, hasId(scenario.enemies, member.enemy), 'enemy');
    integer(member.hp, group ? 0 : 1, 100000, 'hp');
    integer(member.maxHp, Math.max(1, member.hp), 100000, 'maxHp');
    if (member.bloodErosionTurns !== undefined)
        integer(member.bloodErosionTurns, 0, Number.MAX_SAFE_INTEGER, 'blood erosion turns');
    integer(member.attack, 0, 100000, 'attack');
    integer(member.strongAttack, 0, 100000, 'strongAttack');
    flag(member.boosted, 'boosted');
    requireValue(member.intent, member.intent === 'attack' || member.intent === 'prepare', 'intent');
    const sequence = member.enemySequence;
    if (sequence === undefined) return;
    object(sequence, 'enemy action sequence');
    requireValue(sequence, validEnemyActions(sequence.actions), 'enemy actions');
    integer(sequence.index, 0, sequence.actions.length - 1, 'enemy action index');
    integer(sequence.loopStart ?? 0, 0, sequence.actions.length - 1, 'enemy loop start');
    const action = sequence.actions[sequence.index];
    requireValue(member.intent, member.intent === (action === 'prepare' ? 'prepare' : 'attack') &&
        member.boosted === (action === 'heavy'), 'enemy action intent');
}
