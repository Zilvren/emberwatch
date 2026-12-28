import {
    adjacentEdges,
    extractionNodeById,
    extractionSectorById,
    otherEndpoint,
    type ExtractionEdge,
    type SectorDanger,
    type SectorId,
} from '../content/ExtractionMap';
import type { ExtractionMapProgress, GameState, ReadonlyValue } from '../state/GameState';
import { MAX_SUPPLY_POINTS } from '../RulesTypes';
import { SALVAGE_BONUS } from '../content/GateCamp';
import { hasRelic, relicBonus } from '../content/ExpeditionRelics';
import { phrases } from '../content/GameText';
const say = phrases('ExplorationQueries');

type ProgressView = ReadonlyValue<ExtractionMapProgress>;
type Expedition = ReadonlyValue<Pick<GameState, 'carriedRelics' | 'extractionMap' | 'supplies' | 'health'>>;

/** Previews use the same modifiers and capacity limits as actual collection. */
export function fieldPayout(state: Expedition, base: number): number {
    const extra = hasRelic(state, 'salvage_magnet') ? SALVAGE_BONUS : 0;
    return Math.min(base + extra, MAX_SUPPLY_POINTS - state.supplies);
}

export function campfireHealing(state: Expedition, base: number, maxHealth: number): number {
    const extra = relicBonus(state, 'ember_censer');
    return Math.max(0, Math.min(base + extra, maxHealth - state.health));
}

export interface FogSectorSummary {
    readonly sectorId: SectorId;
    readonly danger: SectorDanger;
    readonly revealed: boolean;
    readonly visibleRiftIds: readonly string[];
}

export interface GateBreachPreview {
    readonly ok: boolean;
    readonly message: string;
    readonly edgeId?: string;
    readonly targetSectorId?: SectorId;
    readonly targetDanger?: SectorDanger;
    readonly alreadyRevealed?: boolean;
}

export function isSectorRevealed(progress: ProgressView, sectorId: SectorId): boolean {
    return progress.revealedSectors.indexOf(sectorId) >= 0;
}

export function isNodeExplored(progress: ProgressView, nodeId: string): boolean {
    return progress.exploredNodeIds.indexOf(nodeId) >= 0;
}

export function isNodeCleared(progress: ProgressView, nodeId: string): boolean {
    return progress.clearedNodeIds.indexOf(nodeId) >= 0;
}

/** Search only revealed corridors; both directions must be free of another encounter. */
export function nearestSafeFire(progress: ProgressView): { id: string; steps: number } | undefined {
    const queue = [{id: progress.currentNodeId, steps: 0}];
    const seen = new Set<string>([progress.currentNodeId]);
    for (const current of queue) {
        for (const edge of adjacentEdges(progress.map,current.id)) {
            const id = otherEndpoint(edge,current.id);
            if (seen.has(id)) continue;
            seen.add(id);
            const node = extractionNodeById(progress.map,id);
            if (!node || !isSectorRevealed(progress,node.sectorId)) continue;
            const cleared = isNodeCleared(progress,id);
            if (!cleared && (node.role === 'monster' || node.role === 'elite')) continue;
            if (!cleared && node.role === 'campfire') return {id,steps:current.steps+1};
            queue.push({id,steps:current.steps+1});
        }
    }
    return undefined;
}

/** Only rifts and the sector's danger tier are visible through the fog. */
export function inspectSectorFog(progress: ProgressView, sectorId: SectorId): FogSectorSummary {
    const sector = extractionSectorById(progress.map, sectorId);
    return {
        sectorId,
        danger: sector?.danger ?? 'low',
        revealed: !!sector && isSectorRevealed(progress, sectorId),
        visibleRiftIds:
            sector?.nodeIds.filter((id) => extractionNodeById(progress.map, id)?.role === 'rift') ??
            [],
    };
}

/** Cross-sector stone-gate edges incident to the player's current node whose target sector is still sealed. */
export function availableSealedGates(progress: ProgressView): readonly ExtractionEdge[] {
    if (progress.relicOffer) return [];
    return adjacentEdges(progress.map, progress.currentNodeId).filter((edge) => {
        if (!edge.crossSector) return false;
        const other = extractionNodeById(progress.map, otherEndpoint(edge, progress.currentNodeId));
        return !!other && !isSectorRevealed(progress, other.sectorId);
    });
}

/**
 * Non-mutating preview shown before the player confirms opening a regional stone gate.
 * Discloses the target region's danger tier.
 */
export function previewGateBreach(progress: ProgressView, edgeId: string): GateBreachPreview {
    if (progress.relicOffer) return {ok:false,message:say('chooseRelic')};
    const edge = progress.map.edges.find((item) => item.id === edgeId);
    if (!edge) return { ok: false, message: say('missing') };
    if (!edge.crossSector) {
        return { ok: false, message: say('internal') };
    }
    if (edge.from !== progress.currentNodeId && edge.to !== progress.currentNodeId) {
        return { ok: false, message: say('approach') };
    }
    const targetNode = extractionNodeById(
        progress.map,
        otherEndpoint(edge, progress.currentNodeId)
    );
    if (!targetNode) return { ok: false, message: say('invalid') };
    if (isSectorRevealed(progress, targetNode.sectorId)) {
        return {
            ok: false,
            message: say('known'),
            edgeId: edge.id,
            targetSectorId: targetNode.sectorId,
            targetDanger: targetNode.danger,
            alreadyRevealed: true,
        };
    }

    const dangerTitle =
        targetNode.danger === 'high'
            ? say('high')
            : targetNode.danger === 'core'
              ? say('core')
              : say('low');
    const detail =
        targetNode.danger === 'high'
            ? say('highHint')
            : targetNode.danger === 'core'
              ? say('coreHint')
              : say('lowHint');

    return {
        ok: true,
        message: say('gate', dangerTitle, detail),
        edgeId: edge.id,
        targetSectorId: targetNode.sectorId,
        targetDanger: targetNode.danger,
        alreadyRevealed: false,
    };
}

export function canExtractAtCurrentNode(progress: ProgressView): boolean {
    const node = extractionNodeById(progress.map, progress.currentNodeId);
    if (!node) return false;
    return node.role === 'rift' || (node.role === 'boss' && progress.bossDefeated);
}

export function canChallengeBossAtCurrentNode(progress: ProgressView): boolean {
    return progress.currentNodeId === progress.map.bossNodeId && !progress.bossDefeated;
}
