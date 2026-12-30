import type { GameReadModel } from '../../core/GameReadModel';
import { hasRelic } from '../../core/content/ExpeditionRelics';
import { SURVEY_SUPPLIES } from '../../core/content/GateCamp';
import rewards from '../../../config/gameplay/rewards.json';
import { terraceLayout, terraceZones, type TerraceZone } from './TerraceLayout';
import { isSuitScenario } from '../../core/content/SuitExpedition';
import { portraitMapLayout, type PortraitMapLayout } from './PortraitMapLayout';
import {
    adjacentEdges,
    ExtractionNode,
    ExtractionNodeRole,
    extractionNodeById,
    otherEndpoint,
    SectorDanger,
    SectorId,
} from '../../core/content/ExtractionMap';
import {
    canChallengeBossAtCurrentNode,
    canExtractAtCurrentNode,
    fieldPayout,
    inspectSectorFog,
    isNodeCleared,
    isNodeExplored,
    isSectorRevealed,
    previewGateBreach,
} from '../../core/queries/ExplorationQueries';
import { phrases } from '../InterfaceText';
const say = phrases('ExtractionMapViewModel');

export interface ParchmentNodeView {
    readonly id: string;
    readonly sectorId: SectorId;
    readonly danger: SectorDanger;
    readonly role: ExtractionNodeRole;
    readonly isMainRift: boolean;
    readonly supplyHint?: string;
    readonly x: number;
    readonly y: number;
    readonly revealed: boolean;
    readonly current: boolean;
    readonly explored: boolean;
    readonly cleared: boolean;
    readonly reachable: boolean;
    readonly warning: boolean;
    readonly actionId: string;
}

export interface ParchmentEdgeView {
    readonly innerLink?: true;
    readonly id: string;
    readonly x1: number;
    readonly y1: number;
    readonly x2: number;
    readonly y2: number;
    readonly fromMargin: number;
    readonly toMargin: number;
    readonly crossSector: boolean;
    readonly danger: SectorDanger;
    readonly state: 'explored' | 'revealed' | 'fog' | 'gate';
    readonly next?: boolean;
}

export interface ParchmentGateView {
    readonly edgeId: string;
    readonly targetSectorId: SectorId;
    readonly targetDanger: SectorDanger;
    readonly x: number;
    readonly y: number;
    readonly badgeDx: number;
    readonly badgeDy: number;
    readonly adjacent: boolean;
    readonly selected: boolean;
    readonly actionId: string;
}

export interface FogPuffView {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly angle: number;
    readonly variant: 'cloud' | 'wisp';
    readonly alpha: number;
}

export interface ParchmentFogCloudView {
    readonly sectorId: SectorId;
    readonly danger: SectorDanger;
    readonly isCore: boolean;
    readonly cx: number;
    readonly cy: number;
    readonly radius: number;
    readonly puffCenters: readonly FogPuffView[];
    readonly motes: readonly {
        readonly nodeId: string;
        readonly x: number;
        readonly y: number;
        readonly warning: boolean;
    }[];
    readonly rifts: readonly {
        readonly nodeId: string;
        readonly isMainRift: boolean;
        readonly x: number;
        readonly y: number;
    }[];
}

export interface GatePreviewPopupView {
    readonly edgeId: string;
    readonly targetSectorId: SectorId;
    readonly targetDanger: SectorDanger;
    readonly gateX: number;
    readonly gateY: number;
    readonly x: number;
    readonly y: number;
    readonly title: string;
    readonly badgeText: string;
    readonly summary: string;
    readonly warningLine: string;
    readonly confirmActionId: string;
    readonly cancelActionId: string;
}

export interface ParchmentMapViewModel {
    readonly portrait?: PortraitMapLayout;
    readonly zones?: readonly TerraceZone[];
    readonly designWidth: number;
    readonly designHeight: number;
    readonly fitScale: number;
    readonly scrollX: number;
    readonly scrollY: number;
    readonly scrollWidth: number;
    readonly scrollHeight: number;
    readonly centerX: number;
    readonly centerY: number;
    readonly radiusX: number;
    readonly radiusY: number;
    readonly worldHalfWidth: number;
    readonly worldHalfHeight: number;
    readonly overviewZoom: number;
    readonly currentNodeId: string;
    readonly currentNodeX: number;
    readonly currentNodeY: number;
    readonly legendX: number;
    readonly legendY: number;
    readonly legendWidth: number;
    readonly legendHeight: number;
    readonly bossDegree: number;
    readonly battlesCompleted: number;
    readonly bossDefeated: boolean;
    readonly canChallengeBoss: boolean;
    readonly canExtract: boolean;
    readonly canDescend: boolean;
    readonly readonly: boolean;
    readonly nodes: readonly ParchmentNodeView[];
    readonly edges: readonly ParchmentEdgeView[];
    readonly gates: readonly ParchmentGateView[];
    readonly fogClouds: readonly ParchmentFogCloudView[];
    readonly previewPopup: GatePreviewPopupView | null;
}

/** Exact design-space (1440x900) anchors measured from assets/resources/art/onion-map/scroll-bg.png. */
const DESIGN_W = 1440;
const DESIGN_H = 900;
const SCROLL_X = -29;
const SCROLL_Y = -9;
const SCROLL_W = 926;
const SCROLL_H = 734;
const RADIUS_X = 680;
const RADIUS_Y = 530;
const WORLD_HALF_W = RADIUS_X + 110;
const WORLD_HALF_H = RADIUS_Y + 95;
const OVERVIEW_ZOOM = Number(
    Math.min(SCROLL_W / (WORLD_HALF_W * 2), SCROLL_H / (WORLD_HALF_H * 2)).toFixed(3)
);
const LEGEND_X = 551;
const LEGEND_Y = -25;
const LEGEND_W = 194;
const LEGEND_H = 462;

function nodeDashMargin(role: ExtractionNodeRole, hidden = false): number {
    switch (role) {
        case 'boss':
            return 44;
        case 'rift':
            return 34;
        case 'elite':
        case 'relicChest':
            return hidden ? 9 : 25;
        default:
            return hidden ? 9 : 23;
    }
}

// On a short passage the original badge can hide the dot behind the gate. Keep
// the usual orientation when it fits, otherwise move it to the clearer side.
function innerGateBadge(
    x: number, y: number, dx: number, dy: number,
    nodes: readonly ParchmentNodeView[], portrait: boolean
) {
    const w = portrait ? 31 : 22, h = portrait ? 15 : 12;
    const options = [[dx,dy],[0,h+19],[0,-h-19],[w+19,0],[-w-19,0]];
    let best = options[0], widest = -Infinity;
    for (const option of options) {
        const [ox,oy] = option;
        let space = Infinity;
        for (const node of nodes) {
            const rx = Math.max(0, Math.abs(x + ox - node.x) - w);
            const ry = Math.max(0, Math.abs(y + oy - node.y) - h);
            const radius = node.role === 'boss' ? 36 : node.revealed ? 26 : 11;
            space = Math.min(space, Math.hypot(rx,ry) - radius);
        }
        if (space > widest) {
            best = option;
            widest = space;
        }
        if (space >= 4) break;
    }
    return best;
}

export function buildParchmentMapView(
    game: GameReadModel,
    selectedGateEdgeId: string,
    viewportWidth: number,
    viewportHeight: number,
    readonly = false
): ParchmentMapViewModel | null {
    const ext = game.extractionMap;
    if (!ext) return null;
    const survey = SURVEY_SUPPLIES && hasRelic(game, 'survey_map');

    const canChallengeBoss = !readonly && game.phase === 'map' && canChallengeBossAtCurrentNode(ext);
    const canExtract = !readonly && game.phase === 'map' && canExtractAtCurrentNode(ext);
    const portrait = viewportHeight > viewportWidth && isSuitScenario(game.scenario)
        ? portraitMapLayout(viewportWidth, viewportHeight, readonly, canExtract || canChallengeBoss)
        : undefined;
    const terrace = !portrait && isSuitScenario(game.scenario)
        ? terraceLayout(viewportWidth, viewportHeight) : undefined;
    const centerX = portrait || terrace ? 0 : SCROLL_X;
    const centerY = portrait?.scrollY ?? (terrace ? 0 : SCROLL_Y);
    const scrollWidth = portrait?.scrollWidth ?? terrace?.width ?? SCROLL_W;
    const scrollHeight = portrait?.scrollHeight ?? terrace?.height ?? SCROLL_H;
    const fitScale = portrait?.fitScale ?? terrace?.fitScale ??
        Math.min(Math.max(640,viewportWidth)/DESIGN_W, Math.max(480,viewportHeight)/DESIGN_H);
    const rx = terrace?.radiusX ?? RADIUS_X, ry = terrace?.radiusY ?? RADIUS_Y;
    const project = (node: ExtractionNode) => ({
        x: centerX + node.x * rx,
        y: centerY + node.y * ry,
    });

    const preview =
        !readonly && selectedGateEdgeId ? previewGateBreach(ext, selectedGateEdgeId) : null;

    const adjacentToCurrent = new Set(
        adjacentEdges(ext.map, ext.currentNodeId).map((edge) =>
            otherEndpoint(edge, ext.currentNodeId)
        )
    );

    const posById = new Map<string, { x: number; y: number }>();
    const nodes: ParchmentNodeView[] = ext.map.nodes.map((node) => {
        const pt = project(node);
        posById.set(node.id, pt);
        const revealed = isSectorRevealed(ext, node.sectorId);
        const current = node.id === ext.currentNodeId;
        const explored = isNodeExplored(ext, node.id);
        const cleared = isNodeCleared(ext, node.id);
        const reachable =
            !readonly && !ext.relicOffer &&
            game.phase === 'map' &&
            revealed &&
            (current ? ext.deferredRewards?.source === node.id : adjacentToCurrent.has(node.id));
        let supplyHint: string | undefined;
        if (survey && revealed && !cleared && adjacentToCurrent.has(node.id) &&
            (node.role === 'chest' || node.role === 'unknown')) {
            const [low, high] = rewards.fieldSupplies[node.role].map(n => fieldPayout(game, n));
            supplyHint = low === high ? String(low) : low + '–' + high;
        }
        return {
            id: node.id,
            supplyHint,
            sectorId: node.sectorId,
            danger: node.danger,
            role: node.role,
            isMainRift: node.id === ext.map.mainRiftNodeId,
            x: pt.x,
            y: pt.y,
            revealed,
            current,
            explored,
            cleared,
            reachable,
            warning: false,
            actionId: reachable ? `enter-${node.id}` : '',
        };
    });

    const edges: ParchmentEdgeView[] = [];
    const gates: ParchmentGateView[] = [];

    for (const edge of ext.map.edges) {
        const a = extractionNodeById(ext.map, edge.from)!;
        const b = extractionNodeById(ext.map, edge.to)!;
        const aRev = isSectorRevealed(ext, a.sectorId);
        const bRev = isSectorRevealed(ext, b.sectorId);
        const pa = posById.get(a.id)!;
        const pb = posById.get(b.id)!;
        const edgeDanger: SectorDanger =
            a.danger === 'high' || b.danger === 'high' ? 'high' : 'low';

        if (aRev && bRev) {
            const bothExplored = isNodeExplored(ext, a.id) && isNodeExplored(ext, b.id);
            edges.push({
                id: edge.id,
                innerLink: edge.innerLink,
                x1: pa.x,
                y1: pa.y,
                x2: pb.x,
                y2: pb.y,
                fromMargin: nodeDashMargin(a.role),
                toMargin: nodeDashMargin(b.role),
                crossSector: edge.crossSector,
                danger: edgeDanger,
                state: bothExplored ? 'explored' : 'revealed',
                next: !!terrace && !readonly && (a.id === ext.currentNodeId || b.id === ext.currentNodeId),
            });
            continue;
        }

        // Fog reveals connectivity, never a move action or a hidden encounter type.
        if (terrace && !aRev && !bRev) {
            edges.push({
                id: edge.id, innerLink: edge.innerLink, x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y,
                fromMargin: nodeDashMargin(a.role, true), toMargin: nodeDashMargin(b.role, true),
                crossSector: edge.crossSector, danger: edgeDanger, state:'fog',
            });
            continue;
        }
        if (edge.crossSector && aRev !== bRev) {
            const revealedNode = aRev ? a : b;
            const sealedNode = aRev ? b : a;
            const pRev = posById.get(revealedNode.id)!;
            const pSeal = posById.get(sealedNode.id)!;
            const tGate = 0.5;
            const gx = pRev.x + (pSeal.x - pRev.x) * tGate;
            const gy = pRev.y + (pSeal.y - pRev.y) * tGate;
            const adjacent =
                !readonly && !ext.relicOffer && game.phase === 'map' && revealedNode.id === ext.currentNodeId;
            const vx = pSeal.x - pRev.x;
            const vy = pSeal.y - pRev.y;
            const vLen = Math.hypot(vx, vy) || 1;
            const ux = vx / vLen;
            const uy = vy / vLen;
            // Place the compact danger pill slightly outward toward the sealed side so it never covers Boss/nodes.
            const badgeX = portrait ? 48 : 38, badgeY = portrait ? 36 : 28;
            let badgeDx = Math.abs(ux) >= Math.abs(uy) ? (ux >= 0 ? badgeX : -badgeX) : ux * 18;
            let badgeDy = Math.abs(uy) > Math.abs(ux) ? (uy >= 0 ? badgeY : -badgeY) : uy * 12;
            if (edge.innerLink) {
                [badgeDx, badgeDy] = innerGateBadge(gx, gy, badgeDx, badgeDy, nodes, !!portrait);
            }

            edges.push({
                id: edge.id,
                innerLink: edge.innerLink,
                x1: pRev.x,
                y1: pRev.y,
                x2: terrace ? pSeal.x : gx,
                y2: terrace ? pSeal.y : gy,
                fromMargin: nodeDashMargin(revealedNode.role),
                toMargin: terrace ? nodeDashMargin(sealedNode.role, true) : 17,
                crossSector: true,
                danger: sealedNode.danger,
                state: terrace ? 'gate' : 'revealed', next: !!terrace && adjacent,
            });
            gates.push({
                edgeId: edge.id,
                targetSectorId: sealedNode.sectorId,
                targetDanger: sealedNode.danger,
                x: gx,
                y: gy,
                badgeDx,
                badgeDy,
                adjacent,
                selected: adjacent && selectedGateEdgeId === edge.id,
                actionId: adjacent ? `gate-preview-${edge.id}` : '',
            });
        }
    }

    const fogClouds: ParchmentFogCloudView[] = [];
    for (const sector of ext.map.sectors) {
        if (isSectorRevealed(ext, sector.id)) continue;
        const summary = inspectSectorFog(ext, sector.id);
        const sectorNodes = sector.nodeIds
            .map((id) => extractionNodeById(ext.map, id)!)
            .filter(Boolean);
        let sx = 0;
        let sy = 0;
        for (const n of sectorNodes) {
            const p = posById.get(n.id)!;
            sx += p.x;
            sy += p.y;
        }
        const cx = sectorNodes.length ? sx / sectorNodes.length : centerX;
        const cy = sectorNodes.length ? sy / sectorNodes.length : centerY;

        const isCore = sector.ring === 'core';
        const puffCenters: FogPuffView[] = [];
        if (!isCore) {
            const gentleAngle = (seedNum: number) => ((seedNum * 37) % 44) - 22;
            const rm = sector.ring === 'outer' ? 0.79 : 0.40;
            // Angular arc cover wisps eliminate gaps/donut holes across hidden subregions in expanded world space.
            for (const k of [0.2, 0.5, 0.8]) {
                const ang = sector.angleStart + (sector.angleEnd - sector.angleStart) * k;
                const wx = centerX + Math.cos(ang) * rx * rm;
                const wy = centerY + Math.sin(ang) * ry * rm;
                puffCenters.push({
                    x: wx,
                    y: wy,
                    width: sector.ring === 'outer' ? 455 : 380,
                    height: sector.ring === 'outer' ? 355 : 302,
                    angle: gentleAngle(Math.round(wx + wy * 3)),
                    variant: 'wisp',
                    alpha: 176,
                });
            }
            sectorNodes.forEach((n, idx) => {
                const p = posById.get(n.id)!;
                const useWisp = idx % 2 === 1;
                const base = n.role === 'rift' ? 320 : sector.ring === 'outer' ? 388 : 346;
                puffCenters.push({
                    x: p.x + ((idx % 3) - 1) * 14,
                    y: p.y + (idx % 2 === 0 ? 10 : -10),
                    width: useWisp ? base * 1.14 : base,
                    height: useWisp ? base * 0.78 : base * 0.86,
                    angle: gentleAngle(idx * 23 + Math.round(p.x)),
                    variant: useWisp ? 'wisp' : 'cloud',
                    alpha: n.role === 'rift' ? 140 : 172,
                });
            });
        }

        const rifts = summary.visibleRiftIds.map((id) => {
            const p = posById.get(id)!;
            return {
                nodeId: id,
                isMainRift: id === ext.map.mainRiftNodeId,
                x: p.x,
                y: p.y,
            };
        });

        const motes = isCore
            ? []
            : sectorNodes
                  .filter((n) => n.role !== 'rift')
                  .map((n) => {
                      const p = posById.get(n.id)!;
                      return { nodeId: n.id, x: p.x, y: p.y, warning: false };
                  });

        fogClouds.push({
            sectorId: sector.id,
            danger: sector.danger,
            isCore,
            cx,
            cy,
            radius: isCore ? 64 : 185,
            puffCenters,
            motes,
            rifts,
        });
    }

    let previewPopup: GatePreviewPopupView | null = null;
    if (preview?.ok && preview.edgeId && preview.targetSectorId) {
        const gate = gates.find((g) => g.edgeId === preview.edgeId);
        if (gate) {
            const popW = 264;
            const popH = 166;
            const preferRight = gate.x < centerX + 120;
            let px = gate.x + (preferRight ? 158 : -158);
            let py = gate.y + (gate.y < 0 ? 70 : -70);
            const minX = centerX - scrollWidth / 2 + popW / 2 + 24;
            const maxX = centerX + scrollWidth / 2 - popW / 2 - 24;
            const minY = centerY - scrollHeight / 2 + popH / 2 + 24;
            const maxY = centerY + scrollHeight / 2 - popH / 2 - 24;
            px = Math.max(minX, Math.min(maxX, px));
            py = Math.max(minY, Math.min(maxY, py));
            const targetDanger = preview.targetDanger ?? gate.targetDanger;
            const isHigh = targetDanger === 'high';
            previewPopup = {
                edgeId: preview.edgeId,
                targetSectorId: preview.targetSectorId,
                targetDanger,
                gateX: gate.x,
                gateY: gate.y,
                x: px,
                y: py,
                title: say('gate'),
                badgeText: isHigh ? say('high') : say('low'),
                summary: isHigh
                    ? say('highDetail')
                    : say('lowDetail'),
                warningLine: isHigh
                    ? say('highPrompt')
                    : say('lowPrompt'),
                confirmActionId: `gate-breach-${preview.edgeId}`,
                cancelActionId: 'gate-cancel',
            };
        }
    }

    const currentPos = posById.get(ext.currentNodeId) ?? { x: centerX, y: centerY };

    return {
        ...(portrait ? { portrait } : {}),
        ...(terrace ? { zones: terraceZones(ext.map,rx,ry) } : {}),
        designWidth: portrait?.designWidth ?? terrace?.width ?? DESIGN_W,
        designHeight: portrait?.designHeight ?? terrace?.height ?? DESIGN_H,
        fitScale,
        scrollX: centerX,
        scrollY: centerY,
        scrollWidth,
        scrollHeight,
        centerX,
        centerY,
        radiusX: rx,
        radiusY: ry,
        worldHalfWidth: terrace ? terrace.worldWidth/2 : WORLD_HALF_W,
        worldHalfHeight: terrace ? terrace.worldHeight/2 : WORLD_HALF_H,
        overviewZoom: portrait
            ? Math.floor(1000 * Math.min(scrollWidth / (WORLD_HALF_W * 2), scrollHeight / (WORLD_HALF_H * 2))) / 1000
            : terrace?.overviewZoom ?? OVERVIEW_ZOOM,
        currentNodeId: ext.currentNodeId,
        currentNodeX: currentPos.x,
        currentNodeY: currentPos.y,
        legendX: portrait || terrace ? 0 : LEGEND_X,
        legendY: portrait?.scrollY ?? (terrace ? 0 : LEGEND_Y),
        legendWidth: portrait?.legendWidth ?? LEGEND_W,
        legendHeight: portrait?.legendHeight ?? LEGEND_H,
        bossDegree: ext.map.bossDegree,
        battlesCompleted: ext.battlesCompleted,
        bossDefeated: ext.bossDefeated,
        canChallengeBoss,
        canExtract,
        canDescend:
            !readonly &&
            game.phase === 'map' &&
            ext.bossDefeated &&
            ext.currentNodeId === ext.map.bossNodeId,
        readonly,
        nodes,
        edges,
        gates,
        fogClouds,
        previewPopup,
    };
}
