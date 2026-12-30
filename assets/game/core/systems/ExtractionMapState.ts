import {
    adjacentEdges,
    extractionNodeById,
    otherEndpoint,
    type ExtractionMap,
    type ExtractionNodeRole,
} from '../content/ExtractionMap';
import {
    isNodeCleared,
    isNodeExplored,
    isSectorRevealed,
    previewGateBreach,
    type GateBreachPreview,
} from '../queries/ExplorationQueries';
import type { ExtractionMapProgress } from '../state/GameState';
import { phrases } from '../content/GameText';
const say = phrases('ExtractionMapState');

type NodeEntryOutcomeKind =
    'backtrack-safe' | 'boss-hub' | 'normal-encounter' | 'normal-feature' | 'extraction-available';

export interface MoveNodeResult {
    readonly ok: boolean;
    readonly message: string;
    readonly nodeId?: string;
    readonly role?: ExtractionNodeRole;
    readonly outcome?: NodeEntryOutcomeKind;
    readonly combatRequired: boolean;
}

export function isMonsterRole(role: ExtractionNodeRole): boolean {
    return role === 'monster' || role === 'elite';
}

function isRewardableRole(role: ExtractionNodeRole): boolean {
    return (
        role === 'monster' ||
        role === 'elite' ||
        role === 'chest' ||
        role === 'relicChest' ||
        role === 'campfire' ||
        role === 'unknown' ||
        role === 'boss'
    );
}

export function createExtractionProgress(
    map: ExtractionMap,
    stage = 1,
    foundRelics?: ExtractionMapProgress['foundRelics']
): ExtractionMapProgress {
    // A previous floor may have used a different distribution, including V3's one chest.
    let relicCountAtEntry = 0;
    if (foundRelics) {
        for (const id of Object.keys(foundRelics) as (keyof typeof foundRelics)[]) {
            relicCountAtEntry += foundRelics[id] ?? 0;
        }
    }
    return {
        map,
        stage,
        ...(relicCountAtEntry ? { foundRelics: { ...foundRelics }, relicCountAtEntry } : {}),
        currentNodeId: map.startNodeId,
        activeNode: null,
        revealedSectors: [map.startSectorId],
        exploredNodeIds: [map.startNodeId],
        clearedNodeIds: [map.startNodeId],
        claimedNormalNodeIds: [],
        breachCount: 0,
        battlesCompleted: 0,
        bossDefeated: false,
    };
}

/**
 * Opening a gate reveals a sector without moving the player.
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
    if (progress.relicOffer)
        return {ok:false, message:say('chooseRelic'), combatRequired:false};
    if (targetNodeId === progress.currentNodeId) {
        return {
            ok: false,
            message: say('same'),
            combatRequired: false,
        };
    }
    const edge = adjacentEdges(progress.map, progress.currentNodeId).find(
        (item) => otherEndpoint(item, progress.currentNodeId) === targetNodeId
    );
    if (!edge) {
        return {
            ok: false,
            message: say('disconnected'),
            combatRequired: false,
        };
    }
    const target = extractionNodeById(progress.map, targetNodeId);
    if (!target) {
        return {
            ok: false,
            message: say('missing'),
            combatRequired: false,
        };
    }
    if (!isSectorRevealed(progress, target.sectorId)) {
        return {
            ok: false,
            message: say('sealed'),
            combatRequired: false,
        };
    }

    const wasCleared = isNodeCleared(progress, targetNodeId);

    // A rejected move, inspecting the map or opening a gate must not discard the offer.
    delete progress.deferredRewards;
    progress.currentNodeId = targetNodeId;
    if (!isNodeExplored(progress, targetNodeId)) progress.exploredNodeIds.push(targetNodeId);

    if (wasCleared) {
        const canExtract =
            target.role === 'rift' || (target.role === 'boss' && progress.bossDefeated);
        return {
            ok: true,
            message: canExtract ? say('exit') : say('backtrack'),
            nodeId: target.id,
            role: target.role,
            outcome: canExtract ? 'extraction-available' : 'backtrack-safe',
            combatRequired: false,
        };
    }

    if (target.role === 'rift') {
        progress.clearedNodeIds.push(target.id);
        return {
            ok: true,
            message: say('rift'),
            nodeId: target.id,
            role: target.role,
            outcome: 'extraction-available',
            combatRequired: false,
        };
    }

    if (target.role === 'boss') {
        return {
            ok: true,
            message: progress.bossDefeated
                ? say('bossDone')
                : say('boss'),
            nodeId: target.id,
            role: target.role,
            outcome: 'boss-hub',
            combatRequired: false,
        };
    }

    if (isMonsterRole(target.role)) {
        return {
            ok: true,
            message: target.role === 'elite' ? say('monsterElite') : say('monster'),
            nodeId: target.id,
            role: target.role,
            outcome: 'normal-encounter',
            combatRequired: true,
        };
    }

    return {
        ok: true,
        message: say('event'),
        nodeId: target.id,
        role: target.role,
        outcome: 'normal-feature',
        combatRequired: false,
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
    if (isRewardableRole(node.role) && progress.claimedNormalNodeIds.indexOf(node.id) < 0) {
        progress.claimedNormalNodeIds.push(node.id);
    }
    if (node.id === progress.map.bossNodeId) progress.bossDefeated = true;
}
