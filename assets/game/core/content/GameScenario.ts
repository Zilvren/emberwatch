import { renderText } from './RuleText';
import { routeValues } from './WorldText';
import chapter from '../../../config/gameplay/chapter.json';
import { SUIT_ENEMIES } from './SuitEnemies';
import { SUIT_BALANCE, SUIT_VERSION } from './SuitExpedition';
import { snapshotData } from './ImmutableData';
import {
    expeditionRoomId,
    labyrinthRegion,
    nextMapNodes,
    type ExpeditionMap,
} from './ExpeditionMap';
import { extractionRoomId, type ExtractionMap } from './ExtractionMap';
import { RELIC_CHEST } from './ExpeditionRelics';
import { isLabyrinthEnemy } from './LabyrinthEnemies';

import type { GameScenario, NodeKind, Route } from './ScenarioTypes';
export type {
    EnemyDefinition,
    EnemyId,
    GameScenario,
    MapIcon,
    NodeDefinition,
    NodeKind,
    Route,
} from './ScenarioTypes';

export const MAX_HEALTH = chapter.maxHealth;
export function playerMaxHealth(scenario: Pick<GameScenario, 'maxHealth'>): number {
    return scenario.maxHealth === undefined ? MAX_HEALTH : scenario.maxHealth;
}

const { surfaceTitles, ...definition } = chapter;
const SURFACE_ROOM_TITLES: Readonly<Record<string, string>> = surfaceTitles;
export function hasId(definitions: Readonly<Record<string, unknown>>, id: unknown): id is string {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(definitions, id);
}
export function nodeDefinition<T extends { readonly title: string }>(
    scenario: { readonly nodes: Readonly<Record<NodeKind, T>> },
    id: NodeKind,
    map: Pick<ExpeditionMap, 'points'> | null = null,
    extraction: { readonly map: Pick<ExtractionMap, 'seed' | 'nodes'> } | null | undefined = null
): T | undefined {
    const room = extraction ? extractionRoomId(extraction.map, id) : expeditionRoomId(map, id);
    return hasId(scenario.nodes, room) ? scenario.nodes[room] : undefined;
}

export function nodeTitle(
    scenario: { readonly nodes: Readonly<Record<NodeKind, { readonly title: string }>> },
    id: NodeKind,
    map: Pick<ExpeditionMap, 'points' | 'stage'> | null = null,
    extraction:
        | { readonly map: Pick<ExtractionMap, 'seed' | 'nodes'>; readonly stage?: number }
        | null
        | undefined = null
): string {
    const room = extraction ? extractionRoomId(extraction.map, id) : expeditionRoomId(map, id);
    if (extraction && room === 'relicChest') return RELIC_CHEST.title;
    if (extraction && (extraction.stage ?? 1) === 1 && SURFACE_ROOM_TITLES[room])
        return SURFACE_ROOM_TITLES[room];
    if (map && labyrinthRegion(map) === 'surface' && SURFACE_ROOM_TITLES[room])
        return SURFACE_ROOM_TITLES[room];
    return scenario.nodes[room]?.title ?? id;
}
export interface RouteProgress {
    readonly fixedDone: boolean;
    readonly route: Route | null;
    readonly pathIndex: number;
    readonly visited: readonly NodeKind[];
    readonly expeditionMap: Readonly<ExpeditionMap> | null;
    readonly extractionMap?: {
        readonly currentNodeId: string;
        readonly activeNode: string | null;
    } | null;
}
export function currentNodeId(
    progress: RouteProgress,
    scenario: Pick<GameScenario, 'fixedNodeId' | 'routes'>
): NodeKind {
    const extraction = progress.extractionMap;
    if (extraction) {
        return extraction.activeNode ?? extraction.currentNodeId;
    }
    const map = progress.expeditionMap;
    if (map) {
        if (map.activeNode !== null) return map.activeNode;
        const next = nextMapNodes(map, progress.visited[progress.visited.length - 1]);
        return next.length > 1 ? 'choice' : (next[0] ?? 'return');
    }
    if (!progress.fixedDone) return scenario.fixedNodeId;
    if (!progress.route) return 'choice';
    return scenario.routes[progress.route]?.[progress.pathIndex] ?? 'return';
}
function assertContent(valid: boolean, field: string): void {
    if (!valid) throw new Error('章节配置无效：' + field);
}
export function validateScenario(raw: unknown): asserts raw is GameScenario {
    assertContent(!!raw && typeof raw === 'object' && !Array.isArray(raw), 'root');
    const s = raw as GameScenario;
    const id = (v: unknown) =>
        typeof v === 'string' &&
        /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(v) &&
        ['__proto__', 'prototype', 'constructor', 'choice', 'return', 'home'].indexOf(v) < 0;
    const number = (v: unknown, min = 0, max = 100000) =>
        typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
    assertContent(
        id(s.id) && number(s.version, 1) && typeof s.title === 'string' && !!s.title.trim(),
        'identity'
    );
    assertContent(number(s.initialDay, 1), 'initial day');
    const healthLimit = playerMaxHealth(s);
    assertContent(
        number(healthLimit, 1) &&
            number(s.initialSupplies) &&
            number(s.initialHealth, 1, healthLimit),
        'initial resources'
    );
    assertContent(
        [s.nodes, s.routes, s.enemies].every(
            (value) => !!value && typeof value === 'object' && !Array.isArray(value)
        ) && hasId(s.nodes, s.fixedNodeId),
        'definitions'
    );
    assertContent(
        s.nodes[s.fixedNodeId]?.type === 'scavenge',
        'initial node must complete through rewards'
    );
    assertContent(Object.keys(s.routes).length > 0, 'routes');
    for (const key of Object.keys(s.routes)) {
        const steps = s.routes[key];
        assertContent(
            id(key) && Array.isArray(steps) && steps.length > 0 && steps.length <= 99,
            'route ' + key
        );
        assertContent(
            new Set(steps).size === steps.length,
            'node IDs must identify unique route steps: ' + key
        );
        assertContent(
            steps.every((n) => hasId(s.nodes, n) && n !== s.fixedNodeId),
            'route nodes ' + key
        );
    }
    for (const key of Object.keys(s.enemies)) {
        const enemy = s.enemies[key];
        assertContent(
            id(key) &&
                id(enemy?.actorId) &&
                typeof enemy.title === 'string' &&
                !!enemy.title.trim(),
            'enemy ' + key
        );
        assertContent(
            ((isLabyrinthEnemy(key) &&
                enemy.hp === undefined &&
                enemy.attack === undefined &&
                enemy.strongAttack === undefined) ||
                (number(enemy.hp, 1) && number(enemy.attack) && number(enemy.strongAttack))) &&
                number(enemy.rewardSupplies) &&
                number(enemy.rewardChoices, 0, 3),
            'enemy values ' + key
        );
    }
    for (const key of Object.keys(s.nodes)) {
        const node = s.nodes[key];
        assertContent(
            id(key) &&
                typeof node?.title === 'string' &&
                !!node.title.trim() &&
                ['scavenge', 'supply', 'battle', 'elite', 'rest'].indexOf(node.icon) >= 0,
            'node ' + key
        );
        if (node.type === 'battle') {
            assertContent(hasId(s.enemies, node.enemyId), 'enemy reference ' + key);
            if (node.companions) {
                const ids = [node.enemyId, ...node.companions];
                assertContent(
                    Array.isArray(node.companions) &&
                        node.companions.length === 1 &&
                        ids.every((id) => hasId(s.enemies, id)),
                    'enemy pair ' + key
                );
            }
        } else if (node.type === 'rest')
            assertContent(number(node.restoreHealth, 0, healthLimit), 'rest ' + key);
        else if (node.type === 'scavenge') {
            assertContent(
                number(node.cost) &&
                    Array.isArray(node.supplies) &&
                    node.supplies.length === 2 &&
                    number(node.supplies[0]) &&
                    number(node.supplies[1], node.supplies[0]),
                'scavenge ' + key
            );
            assertContent(
                node.cardReward === 'fixed' || node.cardReward === 'random',
                'card reward ' + key
            );
        } else assertContent(false, 'node type ' + key);
    }
}
const scenarios = new Map<string, GameScenario>();
const snapshots = new WeakSet<GameScenario>();
/** A shipped ID/version cannot silently acquire new rules underneath an existing save. */
export function registerScenario(scenario: unknown): GameScenario {
    validateScenario(scenario);
    const key = scenario.id + '@' + scenario.version,
        existing = scenarios.get(key);
    if (existing) {
        assertContent(
            JSON.stringify(existing) === JSON.stringify(scenario),
            'registered version already exists: ' + key
        );
        return existing;
    }
    const snapshot = snapshotData(scenario);
    snapshots.add(snapshot);
    scenarios.set(key, snapshot);
    return snapshot;
}
const routeDescriptions: Record<string,string> = {};
for (const id of Object.keys(chapter.routes) as (keyof typeof chapter.routes)[]) {
    routeDescriptions[id]=renderText(chapter.routeDescriptions[id],routeValues(chapter.routes[id],chapter.nodes));
}
// Keep the JSON shape until registerScenario validates the assembled chapter.
type ChapterRoom = (typeof definition.nodes)[keyof typeof definition.nodes];
const fourSuitRooms: Record<string, ChapterRoom> = {};
const rooms: Readonly<Record<string, ChapterRoom>> = definition.nodes;
for (const id of Object.keys(rooms)) {
    const room = rooms[id];
    if (room.type === 'rest') {
        fourSuitRooms[id] = { ...room, restoreHealth: SUIT_BALANCE.recovery };
    } else if (room.type === 'battle') {
        // The map rolls the actual formation on entry. These are chapter defaults for fixed nodes.
        const enemyId = id === 'lampCourt' ? 'b01' : room.icon === 'elite' ? 'e01' : 's01';
        fourSuitRooms[id] = { type: room.type, title: room.title, icon: room.icon, enemyId };
    } else {
        fourSuitRooms[id] = room;
    }
}

/** The only campaign shipped by this project. */
export const FOUR_SUIT_SCENARIO = registerScenario({
    ...definition,
    routeDescriptions,
    version: SUIT_VERSION,
    nodes: fourSuitRooms,
    enemies: SUIT_ENEMIES,
    initialHealth: SUIT_BALANCE.startingHealth,
    maxHealth: SUIT_BALANCE.startingHealth,
    initialSupplies: SUIT_BALANCE.initialSupplies,
});

/** Registered scenarios are already immutable. Standalone test scenarios still get their own snapshot. */
export function scenarioSnapshot(scenario: GameScenario): GameScenario {
    if (snapshots.has(scenario)) return scenario;
    validateScenario(scenario);
    const snapshot = snapshotData(scenario);
    snapshots.add(snapshot);
    return snapshot;
}

export function getScenario(id: string, version: number): GameScenario {
    const scenario = scenarios.get(id + '@' + version);
    if (!scenario) throw new Error('此存档使用的章节版本尚不受支持，已保留原存档。');
    return scenario;
}
