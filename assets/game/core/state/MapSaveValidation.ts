import type { ExtractionMapProgress, GameState } from './GameState';
import { requireValue, integer, object, flag, text, list } from './SaveFields';
import { hasId, nodeDefinition, type GameScenario, type NodeKind } from '../content/GameScenario';
import {
    ASHEN_MAP_LAST_LAYER,
    ASHEN_MAP_OUTER_LANE,
    expeditionRoomId,
    nextMapNodes,
    pointRoomId,
    type ExpeditionMap,
} from '../content/ExpeditionMap';
import { chestCounts, extractionRoomId, type ExtractionMap } from '../content/ExtractionMap';
import { isFieldRelic, isRelicId, offerRelics, RELIC_CHEST_CHOICES } from '../content/ExpeditionRelics';
import { restoreRelicOffers } from '../content/GateCamp';

import { isSuitScenario } from '../content/SuitExpedition';
import { validEncounter } from '../content/SuitEnemies';
import { labyrinthRoomEncounters } from '../content/LabyrinthEnemies';

export function validateExpeditionMap(
    state: GameState,
    scenario: GameScenario
): ExpeditionMap | null {
    const map = state.expeditionMap;
    if (map === null) return null;
    object(map, 'expedition map');
    requireValue(state.route === null && state.pathIndex === 0, 'map scenario');
    integer(map.seed, 0, 0xffffffff, 'map seed');
    list(map.points, (ASHEN_MAP_LAST_LAYER + 1) * (ASHEN_MAP_OUTER_LANE * 2 + 1), 'map points');
    const ids = new Set<NodeKind>(),
        positions = new Set<string>();
    requireValue((map as { mode?: unknown }).mode === undefined, 'map mode');
    requireValue(map.version === 2, 'map version');
    if (map.stage !== undefined) integer(map.stage, 1, Number.MAX_SAFE_INTEGER, 'map stage');
    for (const point of map.points) {
        object(point, 'map point');
        integer(point.layer, 0, ASHEN_MAP_LAST_LAYER, 'map layer');
        integer(point.lane, -ASHEN_MAP_OUTER_LANE, ASHEN_MAP_OUTER_LANE, 'map lane');
        const position = `${point.layer}:${point.lane}`;
        const coordinateId = `room-${point.layer + 1}-${point.lane + ASHEN_MAP_OUTER_LANE + 1}`;
        requireValue(
            (point.id === coordinateId || hasId(scenario.nodes, point.id)) &&
                !ids.has(point.id) &&
                !positions.has(position),
            'map point identity'
        );
        requireValue(hasId(scenario.nodes, pointRoomId(point)), 'map room');
        ids.add(point.id);
        positions.add(position);
        list(point.next, 3, 'map connections');
        requireValue(new Set(point.next).size === point.next.length, 'distinct map connections');
    }
    const points = new Map(map.points.map((point) => [point.id, point]));
    const entrance = map.points[0];
    requireValue(
        entrance?.id === scenario.fixedNodeId &&
            entrance.layer === 0 &&
            pointRoomId(entrance) === scenario.fixedNodeId,
        'map entrance'
    );
    const destination = points.get('lampCourt');
    requireValue(
        !!destination &&
            scenario.nodes[pointRoomId(destination)]?.type === 'battle' &&
            destination.layer === ASHEN_MAP_LAST_LAYER,
        'map destination'
    );
    for (const point of map.points) {
        requireValue(
            (point.next.length === 0) === (point.id === 'lampCourt') &&
                new Set(point.next).size === point.next.length &&
                point.next.every((id) => {
                    const next = points.get(id);
                    return !!next && next.layer === point.layer + 1;
                }),
            'map connections'
        );
    }
    const reachable = new Set<NodeKind>([entrance.id]);
    for (const point of [...map.points].sort((a, b) => a.layer - b.layer))
        if (reachable.has(point.id)) for (const next of point.next) reachable.add(next);
    requireValue(reachable.size === points.size, 'map reachability');

    let last: NodeKind | undefined;
    for (const id of state.visited) {
        requireValue(nextMapNodes(map, last).indexOf(id) >= 0, 'visited map path');
        last = id;
    }
    requireValue(state.fixedDone === (last !== undefined), 'map entrance progress');
    const { phase } = state;
    const inRoom = phase === 'battle' || phase === 'rewards' || phase === 'rest';
    const next = nextMapNodes(map, last);
    requireValue(
        inRoom
            ? map.activeNode !== null && next.indexOf(map.activeNode) >= 0
            : map.activeNode === null,
        'active map point'
    );
    requireValue(
        inRoom || phase === 'map' || (phase === 'shelter' && last === 'lampCourt'),
        'expedition map phase'
    );
    if (map.deferredRewards !== undefined) {
        object(map.deferredRewards, 'deferred room rewards');
        requireValue(
            phase === 'map' &&
                map.deferredRewards.source === last &&
                map.deferredRewards.discovery === true,
            'deferred room reward location'
        );
    }
    if (map.activeNode !== null)
        validateRoom(state, scenario, map.activeNode, expeditionRoomId(map, map.activeNode));
    return {
        seed: map.seed,
        points: map.points.map(({ id, layer, lane, next, room }) => ({
            id,
            layer,
            lane,
            next,
            ...(room === undefined ? {} : { room }),
        })),
        activeNode: map.activeNode,
        ...(map.stage === undefined ? {} : { stage: map.stage }),
        version: map.version,
        ...(map.deferredRewards === undefined ? {} : { deferredRewards: map.deferredRewards }),
    };
}

export function validateExtractionMap(
    state: GameState,
    scenario: GameScenario
): ExtractionMapProgress | null {
    const ext = state.extractionMap;
    if (ext === undefined || ext === null) return null;
    object(ext, 'extraction map');
    requireValue(
        state.expeditionMap === null && state.route === null && state.pathIndex === 0,
        'extraction map mode'
    );
    integer(ext.stage, 1, Number.MAX_SAFE_INTEGER, 'extraction stage');
    integer(ext.breachCount, 0, 100, 'extraction breachCount');
    integer(ext.battlesCompleted, 0, 1000, 'extraction battlesCompleted');
    flag(ext.bossDefeated, 'extraction bossDefeated');
    object(ext.map, 'extraction map definition');
    requireValue([2, 3, 4].indexOf(ext.map.version) >= 0, 'extraction map version');
    integer(ext.map.seed, 0, 0xffffffff, 'extraction map seed');
    object(ext.map.config, 'extraction map config');
    integer(ext.map.config.totalNodes, 48, 72, 'extraction totalNodes');
    integer(ext.map.config.bossDegreeMin, 3, 4, 'extraction bossDegreeMin');
    integer(
        ext.map.config.bossDegreeMax,
        ext.map.config.bossDegreeMin,
        4,
        'extraction bossDegreeMax'
    );
    integer(ext.map.config.extraRiftCount, 1, 2, 'extraction extraRiftCount');
    integer(ext.map.config.campfireBudget, 1, 8, 'extraction campfireBudget');
    if (ext.map.version === 4) {
        integer(ext.map.config.chestPercent, 0, 100, 'chest percentage');
        integer(ext.map.config.relicChestPercent, 0, 100, 'relic chest percentage');
    }
    integer(ext.map.bossDegree, 3, 4, 'extraction bossDegree');
    list(ext.map.sectors, 16, 'extraction sectors');
    list(ext.map.nodes, 80, 'extraction nodes');
    list(ext.map.edges, 80, 'extraction edges');
    const validDanger = (d: unknown) => d === 'high' || d === 'low' || d === 'core';
    const sectorIds = new Set<string>();
    for (const sector of ext.map.sectors) {
        object(sector, 'extraction sector');
        text(sector.id, 'extraction sector id', 64);
        requireValue(
            sector.ring === 'outer' || sector.ring === 'middle' || sector.ring === 'core',
            'extraction sector ring'
        );
        requireValue(validDanger(sector.danger), 'extraction sector danger');
        integer(sector.branchIndex, -1, 8, 'extraction sector branchIndex');
        integer(sector.index, 0, 16, 'extraction sector index');
        list(sector.nodeIds, 32, 'extraction sector nodeIds');
        requireValue(
            Number.isFinite(sector.angleStart) && Number.isFinite(sector.angleEnd),
            'extraction sector angles'
        );
        requireValue(!sectorIds.has(sector.id), 'distinct extraction sector id');
        sectorIds.add(sector.id);
    }
    const nodeIds = new Set<string>();
    const validRoles = [
        'start',
        'monster',
        'elite',
        'chest',
        'relicChest',
        'campfire',
        'unknown',
        'rift',
        'boss',
    ];
    for (const node of ext.map.nodes) {
        object(node, 'extraction node');
        text(node.id, 'extraction node id', 64);
        requireValue(!nodeIds.has(node.id), 'distinct extraction node id');
        requireValue(sectorIds.has(node.sectorId), 'extraction node sector');
        requireValue(
            node.ring === 'outer' || node.ring === 'middle' || node.ring === 'core',
            'extraction node ring'
        );
        requireValue(validDanger(node.danger), 'extraction node danger');
        requireValue(validRoles.indexOf(node.role) >= 0, 'extraction node role');
        integer(node.depth, 0, 16, 'extraction node depth');
        flag(node.isLeaf, 'extraction node leaf');
        requireValue(typeof node.x === 'number' && Number.isFinite(node.x), 'extraction node x');
        requireValue(typeof node.y === 'number' && Number.isFinite(node.y), 'extraction node y');
        requireValue(
            typeof node.radius === 'number' && Number.isFinite(node.radius) && node.radius >= 0,
            'extraction node radius'
        );
        requireValue(
            typeof node.angle === 'number' && Number.isFinite(node.angle),
            'extraction node angle'
        );
        nodeIds.add(node.id);
    }
    for (const edge of ext.map.edges) {
        object(edge, 'extraction edge');
        text(edge.id, 'extraction edge id', 128);
        requireValue(nodeIds.has(edge.from), 'extraction edge from');
        requireValue(nodeIds.has(edge.to), 'extraction edge to');
        flag(edge.crossSector, 'extraction edge crossSector');
        list(edge.sectors, 2, 'extraction edge sectors');
        requireValue(
            edge.sectors.length === 2 &&
                sectorIds.has(edge.sectors[0]) &&
                sectorIds.has(edge.sectors[1]),
            'extraction edge sector refs'
        );
    }
    requireValue(sectorIds.has(ext.map.startSectorId), 'extraction startSectorId');
    requireValue(sectorIds.has(ext.map.startInnerSectorId), 'extraction startInnerSectorId');
    requireValue(sectorIds.has(ext.map.coreSectorId), 'extraction coreSectorId');
    requireValue(nodeIds.has(ext.map.startNodeId), 'extraction startNodeId');
    requireValue(nodeIds.has(ext.map.mainRiftNodeId), 'extraction mainRiftNodeId');
    requireValue(nodeIds.has(ext.map.bossNodeId), 'extraction bossNodeId');
    list(ext.map.diameterNodeIds, 32, 'extraction diameterNodeIds');
    requireValue(
        ext.map.diameterNodeIds.every((id) => nodeIds.has(id)),
        'extraction diameterNodeIds refs'
    );
    validateGraph(ext.map);
    requireValue(nodeIds.has(ext.currentNodeId), 'extraction currentNodeId');
    list(ext.revealedSectors, 16, 'extraction revealedSectors');
    const revealed = new Set(ext.revealedSectors);
    requireValue(
        revealed.size === ext.revealedSectors.length &&
            revealed.has(ext.map.startSectorId) &&
            ext.revealedSectors.every((id) => sectorIds.has(id)),
        'extraction revealedSectors refs'
    );
    for (const [name, ids] of [
        ['exploredNodeIds', ext.exploredNodeIds],
        ['clearedNodeIds', ext.clearedNodeIds],
        ['claimedNormalNodeIds', ext.claimedNormalNodeIds],
    ] as const) {
        list(ids, 80, `extraction ${name}`);
        requireValue(
            new Set(ids).size === ids.length && ids.every((id) => nodeIds.has(id)),
            `extraction ${name} refs`
        );
    }
    const explored = new Set(ext.exploredNodeIds),
        cleared = new Set(ext.clearedNodeIds);
    requireValue(
        explored.has(ext.currentNodeId) &&
            cleared.has(ext.map.startNodeId) &&
            ext.clearedNodeIds.every((id) => explored.has(id)) &&
            ext.claimedNormalNodeIds.every((id) => cleared.has(id)) &&
            cleared.has(ext.map.bossNodeId) === ext.bossDefeated,
        'extraction progress'
    );
    const { phase } = state;
    const inRoom = phase === 'battle' || phase === 'rewards' || phase === 'rest';
    if (ext.deferredRewards !== undefined) {
        object(ext.deferredRewards, 'deferred rewards');
        const node = ext.map.nodes.find((n) => n.id === ext.currentNodeId);
        requireValue(
            isSuitScenario(scenario) && phase === 'map' && !ext.relicOffer && cleared.has(ext.currentNodeId) &&
            ext.deferredRewards.source === ext.currentNodeId &&
            state.visited[state.visited.length - 1] === ext.currentNodeId &&
            (node?.role === 'monster' || node?.role === 'elite' || node?.role === 'boss' ||
                (ext.deferredRewards.packOpened === true &&
                    nodeDefinition(scenario, ext.currentNodeId, null, ext)?.type === 'scavenge')),
            'deferred reward location'
        );
    }
    validateFieldRelics(state, ext, cleared);
    requireValue(
        inRoom ? ext.activeNode === ext.currentNodeId : ext.activeNode === null,
        'extraction activeNode'
    );
    requireValue(inRoom || phase === 'map', 'extraction phase');
    if (ext.activeNode !== null)
        validateRoom(state, scenario, ext.activeNode, extractionRoomId(ext.map, ext.activeNode));
    if (ext.restAction !== undefined) {
        requireValue(isSuitScenario(scenario) && phase === 'rest' &&
            ['heal', 'upgrade', 'remove'].indexOf(ext.restAction) >= 0, 'campfire action');
    }
    // Hydrate only current progress fields. Legacy v6 placeholders must not affect rules.
    return {
        map: ext.map,
        stage: ext.stage,
        ...(ext.foundRelics ? { foundRelics: {...ext.foundRelics} } : {}),
        ...(ext.relicCountAtEntry !== undefined ? { relicCountAtEntry: ext.relicCountAtEntry } : {}),
        ...(ext.relicOffer ? {
            relicOffer: restoreRelicOffers(ext.relicOffer, () => offerRelics(
                ext.map.seed, state.carriedRelics, ext.foundRelics,
                ext.map.version >= 4 ? ext.currentNodeId : undefined
            )),
        } : {}),
        ...(ext.deferredRewards ? { deferredRewards: ext.deferredRewards } : {}),
        ...(ext.restAction ? { restAction: ext.restAction } : {}),
        currentNodeId: ext.currentNodeId,
        activeNode: ext.activeNode,
        revealedSectors: ext.revealedSectors,
        exploredNodeIds: ext.exploredNodeIds,
        clearedNodeIds: ext.clearedNodeIds,
        claimedNormalNodeIds: ext.claimedNormalNodeIds,
        breachCount: ext.breachCount,
        battlesCompleted: ext.battlesCompleted,
        bossDefeated: ext.bossDefeated,
    };
}

function validateFieldRelics(
    state: GameState,
    ext: ExtractionMapProgress,
    cleared: Set<string>
): void {
    const chests = ext.map.nodes.filter((n) => n.role === 'relicChest');
    if (ext.map.version < 4)
        requireValue(ext.relicCountAtEntry === undefined, 'legacy relic count');
    if (ext.map.version === 2) {
        requireValue(
            !chests.length && ext.foundRelics === undefined && ext.relicOffer === undefined,
            'legacy map relics'
        );
        return;
    }
    if (ext.map.version === 4) {
        const counts = chestCounts(ext.map.config);
        requireValue(
            ext.map.nodes.filter((n) => n.role === 'chest').length === counts.chest,
            'ordinary chest count'
        );
        requireValue(chests.length === counts.relicChest, 'relic chest count');
    } else {
        requireValue(chests.length === 1, 'legacy relic chest count');
    }
    const pending = chests.find((n) => n.id === ext.currentNodeId && !cleared.has(n.id));
    requireValue((ext.relicOffer !== undefined) === !!pending, 'relic chest choice');
    let collected = 0;
    for (const chest of chests) {
        const opened = cleared.has(chest.id);
        requireValue(
            chest.sectorId !== ext.map.startSectorId &&
                ext.exploredNodeIds.indexOf(chest.id) >= 0 === (opened || chest === pending) &&
                ext.claimedNormalNodeIds.indexOf(chest.id) >= 0 === opened,
            'relic chest progress'
        );
        if (opened) collected++;
    }
    const previous = ext.relicCountAtEntry === undefined ? 0 : ext.relicCountAtEntry;
    integer(
        previous,
        0,
        Math.min(Number.MAX_SAFE_INTEGER, (ext.stage - 1) * 72),
        'relics at entry'
    );
    const maxTotal = ext.map.version === 3 ? ext.stage - 1 + collected : previous + collected;
    let total = 0;
    if (ext.foundRelics !== undefined) {
        object(ext.foundRelics, 'expedition relics');
        for (const id of Object.keys(ext.foundRelics)) {
            if (!isRelicId(id)) throw Error('存档中有未知的探索遗物。');
            const count = ext.foundRelics[id]!;
            integer(count, 1, isFieldRelic(id) ? maxTotal : 1, 'expedition relic count');
            requireValue(isFieldRelic(id) || state.carriedRelics.indexOf(id) < 0, 'duplicate carried relic');
            total += count;
        }
    }
    requireValue(
        Number.isSafeInteger(total) &&
            (ext.map.version === 3 ? total >= collected && total <= maxTotal : total === maxTotal),
        'expedition relic total'
    );
    if (pending) {
        const offer = ext.relicOffer!;
        list(offer, RELIC_CHEST_CHOICES, 'relic offer');
        requireValue(
            state.phase === 'map' &&
                ext.revealedSectors.indexOf(pending.sectorId) >= 0 &&
                offer.length === RELIC_CHEST_CHOICES &&
                new Set(offer).size === offer.length &&
                offer.every(
                    (id) =>
                        isRelicId(id) &&
                        (isFieldRelic(id) || (state.carriedRelics.indexOf(id) < 0 && !ext.foundRelics?.[id]))
                ),
            'relic offer contents'
        );
    }
}

/** Check the saved tree backbone independently of the newer inner links. Never regenerate old maps. */
function validateGraph(map: ExtractionMap): void {
    const nodes = new Map(map.nodes.map((node) => [node.id, node] as const));
    const neighbors = new Map(map.nodes.map((node) => [node.id, new Set<string>()] as const));
    const backbone = new Map(map.nodes.map(n=>[n.id,new Set<string>()] as const));
    const middle = map.sectors.filter(s=>s.ring==='middle').sort((a,b)=>a.branchIndex-b.branchIndex);
    const borders = new Set<string>();
    const border = (a:string,b:string) => JSON.stringify([a,b].sort());
    if (map.version >= 3) {
        requireValue(middle.length===map.bossDegree && middle.every((s,i)=>s.branchIndex===i),'inner sector order');
        middle.forEach((s,i)=>borders.add(border(s.id,middle[(i+1)%middle.length].id)));
    }
    const membership = new Set<string>(),
        links = new Set<string>();
    requireValue(
        nodes.size === map.config.totalNodes && map.edges.length === nodes.size - 1 + borders.size,
        'extraction graph size'
    );
    for (const sector of map.sectors) {
        for (const id of sector.nodeIds) {
            const node = nodes.get(id);
            requireValue(
                !!node &&
                    !membership.has(id) &&
                    node.sectorId === sector.id &&
                    node.ring === sector.ring &&
                    node.danger === sector.danger,
                'extraction sector membership'
            );
            membership.add(id);
        }
    }
    requireValue(membership.size === nodes.size, 'extraction sector coverage');
    for (const edge of map.edges) {
        const a = nodes.get(edge.from)!,
            b = nodes.get(edge.to)!;
        const [left, right] = edge.sectors;
        requireValue(
            a !== b &&
                !links.has(edge.id) &&
                !neighbors.get(a.id)!.has(b.id) &&
                edge.crossSector === (a.sectorId !== b.sectorId) &&
                ((a.sectorId === left && b.sectorId === right) ||
                    (a.sectorId === right && b.sectorId === left)),
            'extraction edge identity'
        );
        links.add(edge.id);
        if (edge.innerLink !== undefined) {
            requireValue(edge.innerLink === true && borders.delete(border(left,right)), 'inner passage');
        } else {
            requireValue(!(edge.crossSector && a.ring==='middle' && b.ring==='middle'), 'unmarked inner passage');
            backbone.get(a.id)!.add(b.id);
            backbone.get(b.id)!.add(a.id);
        }
        neighbors.get(a.id)!.add(b.id);
        neighbors.get(b.id)!.add(a.id);
    }
    requireValue(!borders.size, 'missing inner passage');
    const reachable = new Set([map.startNodeId]);
    // Set iteration includes nodes appended during this traversal.
    for (const id of reachable) for (const next of backbone.get(id)!) reachable.add(next);
    requireValue(reachable.size === nodes.size, 'extraction reachability');
    const start = nodes.get(map.startNodeId)!,
        boss = nodes.get(map.bossNodeId)!;
    requireValue(
        start.role === 'start' &&
            start.sectorId === map.startSectorId &&
            boss.role === 'boss' &&
            boss.sectorId === map.coreSectorId &&
            neighbors.get(boss.id)!.size === map.bossDegree &&
            nodes.get(map.mainRiftNodeId)?.role === 'rift' &&
            map.nodes.every((n) => n.isLeaf === (neighbors.get(n.id)!.size === 1)),
        'extraction landmarks'
    );
    const path = map.diameterNodeIds;
    const endpoints = new Set([path[0], path[path.length - 1]]);
    requireValue(
        endpoints.has(start.id) &&
            endpoints.has(map.mainRiftNodeId) &&
            new Set(path).size === path.length &&
            path.every((id, i) => i === 0 || backbone.get(path[i - 1])!.has(id)),
        'extraction diameter path'
    );
}

/** Before 2026-12-27 the snail and scout could spawn together, in this order only.
 * A saved fight can resume even between their actions. Never add this to the encounter pool. */
function isRetiredNormalPair(ids: readonly string[]): boolean {
    return ids.length === 2 && ids[0] === 's01' && ids[1] === 's02';
}

function validateRoom(
    state: GameState,
    scenario: GameScenario,
    node: string,
    roomId: string
): void {
    const room = nodeDefinition(scenario, node, state.expeditionMap, state.extractionMap);
    if (state.phase === 'battle') {
        const battle = state.battle;
        const boss = state.extractionMap ? node === state.extractionMap.map.bossNodeId : node === 'lampCourt';
        const elite = room?.icon === 'elite';
        requireValue(room?.type === 'battle' && !!battle &&
            (battle.companions === undefined || Array.isArray(battle.companions)), 'map battle');
        const ids = [battle!.enemy, ...(battle!.companions ?? []).map(enemy => enemy.enemy)];
        const valid = isSuitScenario(scenario)
            ? validEncounter(ids, elite, boss) || (!elite && !boss && isRetiredNormalPair(ids))
            : labyrinthRoomEncounters(roomId, elite, boss).some(group =>
                group.length === ids.length && group.every((id, i) => ids[i] === id));
        requireValue(valid, 'active map battle');
    }
    if (state.phase === 'rewards')
        requireValue(
            !!room && node === state.rewards?.source && room.type !== 'rest',
            'active map reward'
        );
    if (state.phase === 'rest') requireValue(room?.type === 'rest', 'active map rest');
}
