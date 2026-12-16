import {
    adjacentEdges,
    ExtractionEdge,
    ExtractionMap,
    ExtractionNode,
    ExtractionNodeRole,
    extractionNodeById,
    extractionSectorById,
    otherEndpoint,
    SectorDanger,
    SectorId,
} from '../content/ExtractionMap';

export interface ExtractionMapProgress {
    readonly map: ExtractionMap;
    stage: number;
    currentNodeId: string;
    activeNode: string | null;
    pendingErodedBattle: boolean;
    revealedSectors: SectorId[];
    exploredNodeIds: string[];
    clearedNodeIds: string[];
    erodedNodeIds: string[];
    /** Nodes where the player actually collected intact room value. */
    claimedNormalNodeIds: string[];
    breachCount: number;
    /** Number of regular/elite battles completed in this map (drives dynamic encounter pool). */
    battlesCompleted: number;
    bossDefeated: boolean;
}

export interface FogSectorSummary {
    readonly sectorId: SectorId;
    readonly danger: SectorDanger;
    readonly revealed: boolean;
    readonly visibleRiftIds: readonly string[];
    readonly intactNormalNodeCount: number;
    readonly erodedCount: number;
}

export interface ErosionPreviewTarget {
    readonly nodeId: string;
    readonly sectorId: SectorId;
    readonly isRevealed: boolean;
    readonly radius: number;
}

export interface GateBreachPreview {
    readonly ok: boolean;
    readonly message: string;
    readonly edgeId?: string;
    readonly targetSectorId?: SectorId;
    readonly targetDanger?: SectorDanger;
    readonly alreadyRevealed?: boolean;
    readonly erodeTargets: readonly ErosionPreviewTarget[];
}

export type NodeEntryOutcomeKind =
    | 'backtrack-safe'
    | 'boss-hub'
    | 'eroded-blocker'
    | 'eroded-barren'
    | 'normal-encounter'
    | 'normal-feature'
    | 'extraction-available';

export interface MoveNodeResult {
    readonly ok: boolean;
    readonly message: string;
    readonly nodeId?: string;
    readonly role?: ExtractionNodeRole;
    readonly outcome?: NodeEntryOutcomeKind;
    readonly grantRewards: boolean;
    readonly combatRequired: boolean;
    readonly eroded: boolean;
    readonly backtrack: boolean;
}

export function isMonsterRole(role: ExtractionNodeRole): boolean {
    return role === 'monster' || role === 'elite';
}

export function isRewardableRole(role: ExtractionNodeRole): boolean {
    return (
        role === 'monster' ||
        role === 'elite' ||
        role === 'chest' ||
        role === 'campfire' ||
        role === 'unknown' ||
        role === 'boss'
    );
}

export function createExtractionProgress(map: ExtractionMap, stage = 1): ExtractionMapProgress {
    return {
        map,
        stage,
        currentNodeId: map.startNodeId,
        activeNode: null,
        pendingErodedBattle: false,
        revealedSectors: [map.startSectorId],
        exploredNodeIds: [map.startNodeId],
        clearedNodeIds: [map.startNodeId],
        erodedNodeIds: [],
        claimedNormalNodeIds: [],
        breachCount: 0,
        battlesCompleted: 0,
        bossDefeated: false,
    };
}

export function isSectorRevealed(progress: ExtractionMapProgress, sectorId: SectorId): boolean {
    return progress.revealedSectors.indexOf(sectorId) >= 0;
}

export function isNodeExplored(progress: ExtractionMapProgress, nodeId: string): boolean {
    return progress.exploredNodeIds.indexOf(nodeId) >= 0;
}

export function isNodeCleared(progress: ExtractionMapProgress, nodeId: string): boolean {
    return progress.clearedNodeIds.indexOf(nodeId) >= 0;
}

export function isNodeEroded(progress: ExtractionMapProgress, nodeId: string): boolean {
    return progress.erodedNodeIds.indexOf(nodeId) >= 0;
}

/**
 * Exposes allowed macro clues for fogged subregions:
 * - Always-visible extraction rift beacons (`visibleRiftIds`)
 * - Danger tier (`high` / `low` / `core`) and intact node count.
 */
export function inspectSectorFog(
    progress: ExtractionMapProgress,
    sectorId: SectorId
): FogSectorSummary {
    const sector = extractionSectorById(progress.map, sectorId);
    if (!sector) {
        return {
            sectorId,
            danger: 'low',
            revealed: false,
            visibleRiftIds: [],
            intactNormalNodeCount: 0,
            erodedCount: 0,
        };
    }
    const revealed = isSectorRevealed(progress, sectorId);
    const visibleRiftIds: string[] = [];
    let intactNormalNodeCount = 0;
    let erodedCount = 0;
    for (const nodeId of sector.nodeIds) {
        const node = extractionNodeById(progress.map, nodeId)!;
        if (node.role === 'rift') {
            visibleRiftIds.push(node.id);
            continue;
        }
        if (isNodeEroded(progress, node.id)) erodedCount++;
        else intactNormalNodeCount++;
    }
    return {
        sectorId,
        danger: sector.danger,
        revealed,
        visibleRiftIds,
        intactNormalNodeCount,
        erodedCount,
    };
}

/** Zero erosion in the pure spanning-tree design; retained as an empty selector for compatibility. */
export function selectErosionTargets(_progress: ExtractionMapProgress): readonly ExtractionNode[] {
    return [];
}

/** Cross-sector stone-gate edges incident to the player's current node whose target sector is still sealed. */
export function availableSealedGates(progress: ExtractionMapProgress): readonly ExtractionEdge[] {
    return adjacentEdges(progress.map, progress.currentNodeId).filter((edge) => {
        if (!edge.crossSector) return false;
        const other = extractionNodeById(progress.map, otherEndpoint(edge, progress.currentNodeId));
        return !!other && !isSectorRevealed(progress, other.sectorId);
    });
}

/**
 * Non-mutating preview shown before the player confirms opening a regional stone gate.
 * Discloses the target region's danger tier (High-Danger vs Low-Danger) with zero node erosion.
 */
export function previewGateBreach(
    progress: ExtractionMapProgress,
    edgeId: string
): GateBreachPreview {
    const edge = progress.map.edges.find((item) => item.id === edgeId);
    if (!edge) return { ok: false, message: '石门连线不存在。', erodeTargets: [] };
    if (!edge.crossSector) {
        return { ok: false, message: '该连线属于同区内部路径，可直接通行。', erodeTargets: [] };
    }
    if (edge.from !== progress.currentNodeId && edge.to !== progress.currentNodeId) {
        return { ok: false, message: '请先移动到该石门旁再开启。', erodeTargets: [] };
    }
    const targetNode = extractionNodeById(
        progress.map,
        otherEndpoint(edge, progress.currentNodeId)
    );
    if (!targetNode) return { ok: false, message: '石门目标节点不存在。', erodeTargets: [] };
    if (isSectorRevealed(progress, targetNode.sectorId)) {
        return {
            ok: false,
            message: '该区域已开雾，此通路可直接通行。',
            edgeId: edge.id,
            targetSectorId: targetNode.sectorId,
            targetDanger: targetNode.danger,
            alreadyRevealed: true,
            erodeTargets: [],
        };
    }

    const dangerTitle =
        targetNode.danger === 'high'
            ? '高危连战区'
            : targetNode.danger === 'core'
              ? '中心首领区域'
              : '低危发育区';
    const detail =
        targetNode.danger === 'high'
            ? '连续遇怪且无营火，精英镇守主干，高稀有度卡牌掉落更高。'
            : targetNode.danger === 'core'
              ? '抵达中心首领处，可自由穿过或主动挑战。'
              : '怪物较稀疏并可能藏有营火与古石匣，适合补给休整。';

    return {
        ok: true,
        message: `开启石门将驱散「${dangerTitle}」的迷雾。${detail}`,
        edgeId: edge.id,
        targetSectorId: targetNode.sectorId,
        targetDanger: targetNode.danger,
        alreadyRevealed: false,
        erodeTargets: [],
    };
}

/**
 * Opens a regional stone gate: reveals the target subregion cleanly with ZERO node erosion,
 * without forcing immediate movement (allows scouting and backtracking).
 * Opening the start branch's inner subregion also lifts fog on the central Boss hub so the
 * player can walk straight to Boss and face the remaining Boss-ring stone gates.
 */
export function breachGate(progress: ExtractionMapProgress, edgeId: string): GateBreachPreview {
    const preview = previewGateBreach(progress, edgeId);
    if (!preview.ok || !preview.targetSectorId) return preview;

    if (!isSectorRevealed(progress, preview.targetSectorId)) {
        progress.revealedSectors.push(preview.targetSectorId);
    }
    if (
        preview.targetSectorId === progress.map.startInnerSectorId &&
        !isSectorRevealed(progress, progress.map.coreSectorId)
    ) {
        progress.revealedSectors.push(progress.map.coreSectorId);
    }
    progress.breachCount += 1;
    return preview;
}

/**
 * Moves the player to an adjacent node inside any already-revealed subregion.
 * - Explored nodes allow completely free backtracking with zero enemy respawns.
 * - Center Boss is pass-through: stepping onto Boss never forces combat; players may
 *   cross to adjacent branches or explicitly invoke Boss battle via `challengeBoss()`.
 */
export function moveToNode(progress: ExtractionMapProgress, targetNodeId: string): MoveNodeResult {
    if (targetNodeId === progress.currentNodeId) {
        return {
            ok: false,
            message: '当前已位于该节点。',
            grantRewards: false,
            combatRequired: false,
            eroded: false,
            backtrack: true,
        };
    }
    const edge = adjacentEdges(progress.map, progress.currentNodeId).find(
        (item) => otherEndpoint(item, progress.currentNodeId) === targetNodeId
    );
    if (!edge) {
        return {
            ok: false,
            message: '该节点与当前位置未直接相连。',
            grantRewards: false,
            combatRequired: false,
            eroded: false,
            backtrack: false,
        };
    }
    const target = extractionNodeById(progress.map, targetNodeId);
    if (!target) {
        return {
            ok: false,
            message: '目标节点不存在。',
            grantRewards: false,
            combatRequired: false,
            eroded: false,
            backtrack: false,
        };
    }
    if (!isSectorRevealed(progress, target.sectorId)) {
        return {
            ok: false,
            message: '前方区域被石门封锁，请先点击石门开启。',
            grantRewards: false,
            combatRequired: false,
            eroded: false,
            backtrack: false,
        };
    }

    const wasExplored = isNodeExplored(progress, targetNodeId);
    const wasCleared = isNodeCleared(progress, targetNodeId);

    progress.currentNodeId = targetNodeId;
    if (!wasExplored) progress.exploredNodeIds.push(targetNodeId);

    if (wasCleared) {
        const canExtract =
            target.role === 'rift' || (target.role === 'boss' && progress.bossDefeated);
        return {
            ok: true,
            message: canExtract ? '已抵达可撤离节点。' : '沿已探索路径自由折返。',
            nodeId: target.id,
            role: target.role,
            outcome: canExtract ? 'extraction-available' : 'backtrack-safe',
            grantRewards: false,
            combatRequired: false,
            eroded: false,
            backtrack: true,
        };
    }

    if (target.role === 'rift') {
        progress.clearedNodeIds.push(target.id);
        return {
            ok: true,
            message: '抵达折光裂隙，可以随时安全撤离。',
            nodeId: target.id,
            role: target.role,
            outcome: 'extraction-available',
            grantRewards: false,
            combatRequired: false,
            eroded: false,
            backtrack: false,
        };
    }

    if (target.role === 'boss') {
        return {
            ok: true,
            message: progress.bossDefeated
                ? '中心首领已击败，可在此返回营地或深入下层。'
                : '抵达中心首领处。可直接穿过前往其他区域，或点击「挑战中心首领」主动开战。',
            nodeId: target.id,
            role: target.role,
            outcome: 'boss-hub',
            grantRewards: false,
            combatRequired: false,
            eroded: false,
            backtrack: wasExplored,
        };
    }

    if (isMonsterRole(target.role)) {
        return {
            ok: true,
            message: target.role === 'elite' ? '遭遇区域精英守卫。' : '遭遇迷宫异兽。',
            nodeId: target.id,
            role: target.role,
            outcome: 'normal-encounter',
            grantRewards: true,
            combatRequired: true,
            eroded: false,
            backtrack: false,
        };
    }

    return {
        ok: true,
        message: '进入功能节点。',
        nodeId: target.id,
        role: target.role,
        outcome: 'normal-feature',
        grantRewards: true,
        combatRequired: false,
        eroded: false,
        backtrack: false,
    };
}

/** Marks the current or specified node resolved (combat won / feature resolved). */
export function resolveCurrentNode(
    progress: ExtractionMapProgress,
    nodeId = progress.currentNodeId
): void {
    const node = extractionNodeById(progress.map, nodeId);
    if (!node) return;
    const newlyCleared = !isNodeCleared(progress, node.id);
    if (newlyCleared) {
        progress.clearedNodeIds.push(node.id);
        if (isMonsterRole(node.role)) {
            progress.battlesCompleted += 1;
        }
    }
    if (
        isRewardableRole(node.role) &&
        progress.claimedNormalNodeIds.indexOf(node.id) < 0
    ) {
        progress.claimedNormalNodeIds.push(node.id);
    }
    if (node.id === progress.map.bossNodeId) progress.bossDefeated = true;
}

export function canExtractAtCurrentNode(progress: ExtractionMapProgress): boolean {
    const node = extractionNodeById(progress.map, progress.currentNodeId);
    if (!node) return false;
    return node.role === 'rift' || (node.role === 'boss' && progress.bossDefeated);
}

export function canChallengeBossAtCurrentNode(progress: ExtractionMapProgress): boolean {
    return progress.currentNodeId === progress.map.bossNodeId && !progress.bossDefeated;
}

export function countViableRewardNodes(progress: ExtractionMapProgress): number {
    return progress.map.nodes.filter((node) => isRewardableRole(node.role)).length;
}
