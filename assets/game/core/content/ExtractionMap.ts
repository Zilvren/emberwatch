import layout from '../../../config/gameplay/extraction.json';
import { freezeData } from './ImmutableData';
import { Random } from '../Random';
import { joinInnerSectors } from './InnerPassages';
import { selectRelicSites } from './RelicChestPlacement';

export type RingLayer = 'outer' | 'middle' | 'core';
export type SectorDanger = 'high' | 'low' | 'core';
export type SectorId = string;
export type ExtractionNodeRole =
    | 'start'
    | 'monster'
    | 'elite'
    | 'chest'
    | 'relicChest'
    | 'campfire'
    | 'unknown'
    | 'rift'
    | 'boss';

export interface ExtractionSector {
    readonly id: SectorId;
    readonly ring: RingLayer;
    readonly danger: SectorDanger;
    readonly branchIndex: number;
    readonly index: number;
    readonly angleStart: number;
    readonly angleEnd: number;
    readonly nodeIds: readonly string[];
}

export interface ExtractionNode {
    readonly id: string;
    readonly sectorId: SectorId;
    readonly ring: RingLayer;
    readonly danger: SectorDanger;
    readonly role: ExtractionNodeRole;
    readonly depth: number;
    readonly x: number;
    readonly y: number;
    readonly radius: number;
    readonly angle: number;
    readonly isLeaf: boolean;
}

export interface ExtractionEdge {
    readonly innerLink?: true;
    readonly id: string;
    readonly from: string;
    readonly to: string;
    readonly crossSector: boolean;
    readonly sectors: readonly [SectorId, SectorId];
}

export interface ExtractionMapConfig {
    readonly totalNodes: number;
    readonly bossDegreeMin: number;
    readonly bossDegreeMax: number;
    readonly extraRiftCount: number;
    readonly campfireBudget: number;
    readonly chestPercent: number;
    readonly relicChestPercent: number;
}

export interface ExtractionMap {
    readonly version: 2 | 3 | 4;
    readonly seed: number;
    readonly config: ExtractionMapConfig;
    readonly bossDegree: number;
    readonly startSectorId: SectorId;
    readonly startInnerSectorId: SectorId;
    readonly startNodeId: string;
    readonly mainRiftNodeId: string;
    readonly coreSectorId: SectorId;
    readonly bossNodeId: string;
    /** Main path in the original tree, before the adjacent inner sectors are joined. */
    readonly diameterNodeIds: readonly string[];
    readonly sectors: readonly ExtractionSector[];
    readonly nodes: readonly ExtractionNode[];
    readonly edges: readonly ExtractionEdge[];
}

export const DEFAULT_EXTRACTION_MAP_CONFIG: ExtractionMapConfig = freezeData(layout.config);

/** Both percentages use the full floor, including its start, rifts and boss. */
export function chestCounts(config: ExtractionMapConfig) {
    return {
        chest: Math.round((config.totalNodes * config.chestPercent) / 100),
        relicChest: Math.round((config.totalNodes * config.relicChestPercent) / 100),
    };
}

interface LocalTreeNode {
    local: number;
    depth: number;
    tier: 'inner' | 'outer';
    subId: SectorId;
    parent: number | null;
    children: number[];
    angle: number;
    radius: number;
    x: number;
    y: number;
}

interface OuterSpec {
    rid: SectorId;
    count: number;
    a0: number;
    a1: number;
    maxDepth: number;
    isDiam: boolean;
    diamAim: number | null;
}

interface BranchDef {
    idx: number;
    kind: 'start' | 'opp' | 'side';
    a0: number;
    a1: number;
    inRid: SectorId;
    inCount: number;
    outerSpecs: OuterSpec[];
}

interface MutableSubregion {
    id: SectorId;
    branchIdx: number;
    branchKind: 'start' | 'opp' | 'side';
    ring: Exclude<RingLayer, 'core'>;
    a0: number;
    a1: number;
    count: number;
    isStartRegion: boolean;
    danger: SectorDanger;
}

interface MutableNode {
    id: string;
    branchIdx: number;
    branchKind: 'start' | 'opp' | 'side' | 'core';
    sectorId: SectorId;
    ring: RingLayer;
    danger: SectorDanger;
    role: ExtractionNodeRole;
    depth: number;
    angle: number;
    radius: number;
    x: number;
    y: number;
    wedgeBounds: readonly [number, number];
    isLeaf: boolean;
}

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const SPLIT_R = 0.545;
const RELAX_RX = 680;
const RELAX_RY = 530;
const CORE_SECTOR_ID: SectorId = 'core';
const BOSS_NODE_ID = 'core-boss';

const defaultRooms = freezeData({ rooms: layout.rooms, battleRooms: layout.battleRooms });

export function extractionStageSeed(campaignSeed: number, day: number, stage = 1): number {
    return (
        (campaignSeed ^ Math.imul(day, 0x9e3779b9) ^ Math.imul(stage - 1, 0x85ebca6b)) >>> 0 || 1
    );
}

export function extractionNodeSeed(seed: number, nodeId: string): number {
    let value = seed >>> 0;
    for (let i = 0; i < nodeId.length; i++) {
        value = (Math.imul(value, 31) + nodeId.charCodeAt(i)) >>> 0;
    }
    return value;
}

export function extractionRoomId(
    map: Pick<ExtractionMap, 'seed' | 'nodes'> | null | undefined,
    nodeId: string,
    placement: typeof defaultRooms = defaultRooms
): string {
    if (!map) return nodeId;
    const node = map.nodes.find((item) => item.id === nodeId);
    if (!node) return nodeId;
    if (node.role === 'relicChest') return node.role;
    if (node.role !== 'monster') return placement.rooms[node.role];
    const hash = extractionNodeSeed(map.seed, node.id);
    return placement.battleRooms[hash % placement.battleRooms.length];
}

function edgeKey(a: string, b: string): string {
    return a < b ? `${a}--${b}` : `${b}--${a}`;
}

function normalizeAngle(angle: number): number {
    const wrapped = angle % TAU;
    return wrapped < 0 ? wrapped + TAU : wrapped;
}

function angularDistance(a: number, b: number): number {
    return Math.abs((((a - b + Math.PI) % TAU) + TAU) % TAU - Math.PI);
}

function validateConfig(raw?: Partial<ExtractionMapConfig>): ExtractionMapConfig {
    const cfg: ExtractionMapConfig = { ...DEFAULT_EXTRACTION_MAP_CONFIG, ...raw };
    if (cfg.totalNodes < 48 || cfg.totalNodes > 72) {
        throw new Error(`totalNodes must be 48..72, got ${cfg.totalNodes}`);
    }
    if (cfg.bossDegreeMin < 3 || cfg.bossDegreeMax > 4 || cfg.bossDegreeMin > cfg.bossDegreeMax) {
        throw new Error(`bossDegree range must lie within 3..4, got ${cfg.bossDegreeMin}..${cfg.bossDegreeMax}`);
    }
    if (cfg.extraRiftCount < 1 || cfg.extraRiftCount > 2) {
        throw new Error(`extraRiftCount must be 1..2, got ${cfg.extraRiftCount}`);
    }
    if (cfg.campfireBudget < 1 || cfg.campfireBudget > 8) {
        throw new Error(`campfireBudget must be 1..8, got ${cfg.campfireBudget}`);
    }
    if (![cfg.chestPercent, cfg.relicChestPercent].every(n => Number.isInteger(n) && n >= 0 && n <= 100)) {
        throw new Error('宝箱占比应为 0～100 的整数。');
    }
    const counts = chestCounts(cfg);
    if (counts.chest + counts.relicChest > cfg.totalNodes - 3 - cfg.extraRiftCount) {
        throw new Error('宝箱过多，请为起点、首领和裂隙保留位置。');
    }
    return cfg;
}

function bfsDistances(
    adj: ReadonlyMap<string, readonly string[]>,
    startId: string
): { dist: Map<string, number>; parent: Map<string, string | null> } {
    const dist = new Map<string, number>([[startId, 0]]);
    const parent = new Map<string, string | null>([[startId, null]]);
    const queue: string[] = [startId];
    for (let head = 0; head < queue.length; head++) {
        const u = queue[head];
        const du = dist.get(u)!;
        for (const v of adj.get(u) ?? []) {
            if (!dist.has(v)) {
                dist.set(v, du + 1);
                parent.set(v, u);
                queue.push(v);
            }
        }
    }
    return { dist, parent };
}

export function computeTreeDiameterAndCenter(
    nodes: readonly { readonly id: string }[],
    edges: readonly { readonly from: string; readonly to: string }[]
): {
    readonly end1: string;
    readonly end2: string;
    readonly path: readonly string[];
    readonly centers: readonly string[];
} {
    const adj = new Map<string, string[]>();
    for (const n of nodes) adj.set(n.id, []);
    for (const e of edges) {
        adj.get(e.from)?.push(e.to);
        adj.get(e.to)?.push(e.from);
    }
    const pickFarthest = (dist: Map<string, number>): string => {
        let bestId = nodes[0].id;
        let bestD = -1;
        for (const [id, d] of dist) {
            if (d > bestD || (d === bestD && id < bestId)) {
                bestD = d;
                bestId = id;
            }
        }
        return bestId;
    };
    const first = bfsDistances(adj, nodes[0].id);
    const end1 = pickFarthest(first.dist);
    const second = bfsDistances(adj, end1);
    const end2 = pickFarthest(second.dist);
    const path: string[] = [];
    for (let cur: string | null = end2; cur !== null; cur = second.parent.get(cur) ?? null) {
        path.push(cur);
    }
    path.reverse();
    const len = path.length - 1;
    const centers = len % 2 === 0 ? [path[len / 2]] : [path[Math.floor(len / 2)], path[Math.floor(len / 2) + 1]];
    return { end1, end2, path, centers };
}

function buildOrganicOuterSubtree(
    random: Random,
    nodes: LocalTreeNode[],
    edges: Array<readonly [number, number]>,
    parentInnerIdx: number,
    outRid: SectorId,
    outerCount: number,
    maxDepth: number,
    isDiamSub: boolean
): number {
    const addNode = (depth: number, parentIdx: number): number => {
        const idx = nodes.length;
        nodes.push({
            local: idx,
            depth,
            tier: 'outer',
            subId: outRid,
            parent: parentIdx,
            children: [],
            angle: 0,
            radius: 0,
            x: 0,
            y: 0,
        });
        nodes[parentIdx].children.push(idx);
        edges.push([parentIdx, idx]);
        return idx;
    };

    const gateOut = addNode(3, parentInnerIdx);
    const created = [gateOut];

    let prev = gateOut;
    for (let d = 4; d <= maxDepth; d++) {
        prev = addNode(d, prev);
        created.push(prev);
    }

    const sideCap = isDiamSub ? maxDepth - 1 : maxDepth;
    while (created.length < outerCount) {
        const objs = created.map((i) => nodes[i]);
        let cands = objs.filter((n) => n.depth < sideCap && n.children.length < 2);
        if (!cands.length) cands = objs.filter((n) => n.depth < sideCap && n.children.length < 3);
        if (!cands.length) cands = objs.filter((n) => n.depth < maxDepth && n.children.length < 3);
        if (!cands.length) cands = objs.filter((n) => n.depth < maxDepth);
        const picked = random.weightedSample(
            cands,
            (n) => (n.depth === 4 && n.children.length === 0 ? 3.2 : n.children.length === 1 ? 2.4 : 1.2),
            1
        )[0];
        created.push(addNode(picked.depth + 1, picked.local));
    }
    return gateOut;
}

function buildBranchTree(
    random: Random,
    inRid: SectorId,
    innerCount: number,
    outerSpecs: readonly OuterSpec[],
    aStart: number,
    aEnd: number,
    branchChance: number
): { nodes: LocalTreeNode[]; edges: Array<readonly [number, number]> } {
    const nodes: LocalTreeNode[] = [];
    const edges: Array<readonly [number, number]> = [];

    const addInner = (depth: number, parentIdx: number | null): number => {
        const idx = nodes.length;
        nodes.push({
            local: idx,
            depth,
            tier: 'inner',
            subId: inRid,
            parent: parentIdx,
            children: [],
            angle: 0,
            radius: 0,
            x: 0,
            y: 0,
        });
        if (parentIdx !== null) {
            nodes[parentIdx].children.push(idx);
            edges.push([parentIdx, idx]);
        }
        return idx;
    };

    const rootIn = addInner(1, null);
    const k = outerSpecs.length;
    const gateIns: number[] = [];
    for (let i = 0; i < k; i++) gateIns.push(addInner(2, rootIn));

    while (nodes.filter((n) => n.tier === 'inner').length < innerCount) {
        const inObjs = nodes.filter((n) => n.tier === 'inner');
        const d1Kids = nodes[rootIn].children.length;
        if (d1Kids < Math.max(3, k + 1) && random.next() < branchChance) {
            addInner(2, rootIn);
        } else {
            let cands = inObjs.filter(
                (n) => n.depth === 2 && gateIns.indexOf(n.local) < 0 && n.children.length < 2
            );
            if (!cands.length) cands = inObjs.filter((n) => n.depth === 2 && n.children.length < 2);
            if (!cands.length) cands = [nodes[rootIn]];
            const p = cands[random.int(0, cands.length - 1)];
            addInner(p.depth + 1, p.local);
        }
    }

    const nonGateD2 = random.shuffle(
        nodes[rootIn].children.filter((c) => gateIns.indexOf(c) < 0)
    );
    if (k === 1) {
        const half = Math.floor(nonGateD2.length / 2);
        nodes[rootIn].children = [...nonGateD2.slice(0, half), gateIns[0], ...nonGateD2.slice(half)];
    } else if (nonGateD2.length >= 2) {
        nodes[rootIn].children = [nonGateD2[0], gateIns[0], gateIns[1], ...nonGateD2.slice(1)];
    } else {
        nodes[rootIn].children = [gateIns[0], ...nonGateD2, gateIns[1]];
    }

    const gatePairs: Array<{ gIn: number; gOut: number; spec: OuterSpec }> = [];
    for (let i = 0; i < k; i++) {
        const gOut = buildOrganicOuterSubtree(
            random,
            nodes,
            edges,
            gateIns[i],
            outerSpecs[i].rid,
            outerSpecs[i].count,
            outerSpecs[i].maxDepth,
            outerSpecs[i].isDiam
        );
        gatePairs.push({ gIn: gateIns[i], gOut, spec: outerSpecs[i] });
    }

    for (const n of nodes) {
        if (n.local !== rootIn && n.children.length > 1) {
            const inCh = random.shuffle(n.children.filter((c) => nodes[c].tier === 'inner'));
            const outCh = n.children.filter((c) => nodes[c].tier === 'outer');
            n.children = [...inCh, ...outCh];
        }
    }

    const subWeight = (idx: number, subId: SectorId): number => {
        const ch = nodes[idx].children.filter((c) => nodes[c].subId === subId);
        return ch.length === 0 ? 1 : ch.reduce((sum, c) => sum + subWeight(c, subId), 0);
    };

    const placeSub = (
        idx: number,
        subId: SectorId,
        lo: number,
        hi: number,
        maxD: number,
        diamAim: number | null
    ): void => {
        const n = nodes[idx];
        const mid = (lo + hi) * 0.5;
        const jitter = (random.next() - 0.5) * (hi - lo) * 0.18;
        let ang = Math.max(lo + 0.015, Math.min(hi - 0.015, mid + jitter));
        let rad: number;
        if (n.tier === 'inner') {
            if (n.depth === 1) {
                rad = 0.255;
            } else if (n.depth === 2) {
                rad = gateIns.indexOf(idx) >= 0 ? 0.455 : 0.39 + (random.next() - 0.5) * 0.03;
            } else {
                rad = 0.495 + (random.next() - 0.5) * 0.02;
            }
        } else {
            const baseR =
                maxD >= 6
                    ? n.depth === 3
                        ? 0.625
                        : n.depth === 4
                          ? 0.745
                          : n.depth === 5
                            ? 0.865
                            : 0.98
                    : n.depth === 3
                      ? 0.635
                      : n.depth === 4
                        ? 0.795
                        : 0.96;
            rad = baseR + (random.next() - 0.5) * (n.depth < maxD ? 0.036 : 0.018);
            rad = Math.max(SPLIT_R + 0.055, Math.min(0.985, rad));
            if (diamAim !== null && n.depth === maxD) {
                ang = Math.max(lo + 0.02, Math.min(hi - 0.02, ang * 0.15 + diamAim * 0.85));
            }
        }
        n.angle = ang;
        n.radius = rad;
        n.x = Math.cos(ang) * rad;
        n.y = Math.sin(ang) * rad;

        const ch = nodes[idx].children.filter((c) => nodes[c].subId === subId);
        if (!ch.length) return;
        const tot = ch.reduce((sum, c) => sum + subWeight(c, subId), 0);
        let cur = lo;
        for (const c of ch) {
            const w = (hi - lo) * (subWeight(c, subId) / tot);
            placeSub(c, subId, cur, cur + w, maxD, diamAim);
            cur += w;
        }
    };

    const span = aEnd - aStart;
    const pad = span * 0.065;
    placeSub(rootIn, inRid, aStart + pad, aEnd - pad, 3, null);

    for (const { gIn, gOut, spec } of gatePairs) {
        const ospan = spec.a1 - spec.a0;
        const opad = ospan * 0.075;
        placeSub(gOut, spec.rid, spec.a0 + opad, spec.a1 - opad, spec.maxDepth, spec.diamAim);
        const omid = (spec.a0 + spec.a1) * 0.5;
        nodes[gIn].angle = nodes[gIn].angle * 0.45 + omid * 0.55;
        nodes[gIn].x = Math.cos(nodes[gIn].angle) * nodes[gIn].radius;
        nodes[gIn].y = Math.sin(nodes[gIn].angle) * nodes[gIn].radius;
        nodes[gOut].angle = nodes[gIn].angle * 0.55 + nodes[gOut].angle * 0.45;
        nodes[gOut].x = Math.cos(nodes[gOut].angle) * nodes[gOut].radius;
        nodes[gOut].y = Math.sin(nodes[gOut].angle) * nodes[gOut].radius;
    }

    return { nodes, edges };
}

function relaxPositions(nodes: MutableNode[], minPx: number): void {
    const fx = new Map<string, number>();
    const fy = new Map<string, number>();
    for (let iter = 0; iter < 50; iter++) {
        for (const n of nodes) {
            fx.set(n.id, 0);
            fy.set(n.id, 0);
        }
        for (let i = 0; i < nodes.length; i++) {
            const a = nodes[i];
            const ax = a.x * RELAX_RX;
            const ay = a.y * RELAX_RY;
            for (let j = i + 1; j < nodes.length; j++) {
                const b = nodes[j];
                const dx = b.x * RELAX_RX - ax;
                const dy = b.y * RELAX_RY - ay;
                const d = Math.hypot(dx, dy) + 1e-4;
                const mult =
                    a.role === 'boss' || b.role === 'boss'
                        ? 1.5
                        : a.role === 'rift' || b.role === 'rift'
                          ? 1.34
                          : a.role === 'start' || b.role === 'start'
                            ? 1.18
                            : 1.0;
                const target = minPx * mult;
                if (d < target) {
                    const push = (target - d) * 0.36;
                    const ux = dx / d;
                    const uy = dy / d;
                    if (a.role !== 'boss') {
                        fx.set(a.id, fx.get(a.id)! - ux * push);
                        fy.set(a.id, fy.get(a.id)! - uy * push);
                    }
                    if (b.role !== 'boss') {
                        fx.set(b.id, fx.get(b.id)! + ux * push);
                        fy.set(b.id, fy.get(b.id)! + uy * push);
                    }
                }
            }
        }
        for (const n of nodes) {
            if (n.role === 'boss') continue;
            const ux = (n.x * RELAX_RX + fx.get(n.id)!) / RELAX_RX;
            const uy = (n.y * RELAX_RY + fy.get(n.id)!) / RELAX_RY;
            let rad = Math.hypot(ux, uy);
            if (n.ring === 'middle') {
                const rLo = n.depth === 1 ? 0.23 : 0.35;
                const rHi = n.depth === 1 ? 0.31 : SPLIT_R - 0.045;
                rad = Math.max(rLo, Math.min(rHi, rad));
            } else {
                const [rLo, rHi] =
                    n.role === 'rift'
                        ? [0.94, 0.992]
                        : n.depth === 3
                          ? [SPLIT_R + 0.055, 0.7]
                          : n.depth === 4
                            ? [0.71, 0.85]
                            : n.depth === 5
                              ? [0.83, 0.965]
                              : [0.93, 0.992];
                rad = Math.max(rLo, Math.min(rHi, rad));
            }
            const [lo, hi] = n.wedgeBounds;
            const mid = (lo + hi) * 0.5;
            const diffRaw = (((Math.atan2(uy, ux) - mid + Math.PI) % TAU) + TAU) % TAU - Math.PI;
            const half = (hi - lo) * 0.5;
            const diff = Math.max(-half * 0.9, Math.min(half * 0.9, diffRaw));
            const ang = mid + diff;
            n.angle = ang;
            n.radius = rad;
            n.x = Math.cos(ang) * rad;
            n.y = Math.sin(ang) * rad;
        }
    }
}

function distributeCounts(totalRemaining: number, slotCount: number, minPerSlot: number): number[] {
    const counts = new Array<number>(slotCount).fill(minPerSlot);
    let rem = totalRemaining - slotCount * minPerSlot;
    for (let i = 0; rem > 0; i = (i + 1) % slotCount, rem--) {
        counts[i] += 1;
    }
    return counts;
}

/** Apply the floor budget after normal placement. Leave the terrain, non-chest
 * events and roads untouched. The starting branch keeps its guaranteed supplies. */
function allocateChestSlots(
    nodes: MutableNode[],
    start: SectorId,
    config: ExtractionMapConfig,
    startChests: number,
    random: Random
) {
    const target = chestCounts(config);
    const candidates = nodes.filter((n) => n.role === 'chest');
    const occupied = new Set<SectorId>();
    const kept = new Set<MutableNode>();
    const reserved = candidates
        .filter((n) => n.sectorId === start)
        .slice(0, Math.min(startChests, target.chest));
    for (const n of reserved) {
        occupied.add(start);
        kept.add(n);
    }

    // Custom placement lists can supply fewer chests than the requested percentages.
    // Only regular encounters outside the starting region may fill a shortfall.
    const available = candidates.filter((n) => n.sectorId !== start);
    const extra = Math.max(
        target.relicChest - available.length,
        target.chest + target.relicChest - candidates.length
    );
    if (extra > 0) {
        const battles = nodes.filter((n) => n.sectorId !== start && n.role === 'monster');
        candidates.push(...random.shuffle(battles).slice(0, extra));
    }
    function reserve(role: 'chest' | 'relicChest', count: number) {
        const ring = role === 'relicChest' ? 'middle' : 'outer';
        for (let i = 0; i < count; i++) {
            const free = candidates.filter(
                (n) => !kept.has(n) && (role === 'chest' || n.sectorId !== start)
            );
            if (!free.length)
                throw new Error('古石匣和遗物宝箱超过可用位置，请降低占比或调整投放序列。');
            const spread = free.filter((n) => !occupied.has(n.sectorId));
            const pool = spread.length ? spread : free;
            const preferred = pool.filter(n => n.ring === ring);
            const choices = preferred.length ? preferred : pool;
            const selected = choices[random.int(0, choices.length - 1)];
            selected.role = role === 'relicChest' ? 'monster' : 'chest';
            kept.add(selected);
            occupied.add(selected.sectorId);
        }
    }
    // Keep the original reservations so salvage remains in place for each seed.
    // Relics can exchange these slots with regular encounters once all roads exist.
    reserve('relicChest', target.relicChest);
    reserve('chest', target.chest - reserved.length);
    return { relicCount: target.relicChest, spare: candidates.filter(n => !kept.has(n)) };
}

/** Take final road degrees into account: an inner passage can turn a former
 * dead end into a through road. Keep fires off all routes to other nodes. */
function placeSideFires(
    nodes: MutableNode[],
    edges: readonly ExtractionEdge[],
    degree: ReadonlyMap<string, number>,
    ends: readonly MutableNode[]
): void {
    const fires = nodes.filter(n => n.role === 'campfire');
    const movable = fires.filter(n => degree.get(n.id) !== 1);
    const candidates = ends.filter(n => n.role === 'unknown' || n.role === 'monster');
    const junction = (node: MutableNode) => {
        const road = edges.find(e => e.from === node.id || e.to === node.id)!;
        return otherEndpoint(road, node.id);
    };
    const placed = fires.filter(n => degree.get(n.id) === 1);
    const occupied = new Set(placed.map(n => n.sectorId));
    const forks = new Set(placed.map(junction));

    // Prefer an event, especially on the starting branch, to preserve encounter costs.
    movable.sort((a, b) => Number(b.branchKind === 'start') - Number(a.branchKind === 'start'));
    for (const fire of movable) {
        const stable = candidates.filter(n => n.role !== 'campfire');
        // Small custom maps can run out of ordinary endpoints. Use a released
        // salvage slot before leaving a fire on the road, never a placed chest.
        const available = stable.length ? stable : nodes.filter(
            n => n.danger === 'low' && degree.get(n.id) === 1 && n.role === 'monster'
        );
        const separate = available.filter(n => !forks.has(junction(n)));
        const branches = separate.length ? separate : available;
        const events = branches.filter(n => n.role === 'unknown');
        const pool = events.length ? events : branches;
        const target = pool.find(n => n.sectorId === fire.sectorId && !occupied.has(n.sectorId))
            ?? pool.find(n => !occupied.has(n.sectorId))
            ?? pool[0];
        if (!target) continue;
        // When the remaining events share a fork with a fire, trade the battle
        // onto that optional leaf instead of putting it on the approach to a relic.
        const event = available.find(n => n.role === 'unknown');
        if (target.role === 'monster' && event) {
            event.role = 'monster';
            fire.role = 'unknown';
        } else {
            fire.role = target.role;
        }
        target.role = 'campfire';
        occupied.add(target.sectorId);
        forks.add(junction(target));
    }
}

/**
 * Generate the original tree backbone first, then join neighboring inner sectors.
 * - Boss sits at the exact Jordan Center (degree randomly 3 -> 9 subregions or 4 -> 8 subregions).
 * - Start and Main Extraction Rift sit at the opposite endpoints of the exact Tree Diameter (~180 deg across Boss).
 * - High-Danger (dense consecutive combat, 0 campfires, higher rarity) vs Low-Danger are randomized across BOTH
 *   inner and outer subregions (only Start Outer Subregion is locked Low-Danger).
 */
function mixSeed(seed: number): number {
    let h = (seed >>> 0) ^ 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0 || 1;
}

export function generateExtractionMap(
    seed: number,
    configOverride?: Partial<ExtractionMapConfig>,
    rules: typeof layout.placement = layout.placement
): ExtractionMap {
    const config = validateConfig(configOverride);
    const normalizedSeed = seed >>> 0 || 1;
    const random = new Random(mixSeed(normalizedSeed));

    const bossDegree =
        config.bossDegreeMin === config.bossDegreeMax
            ? config.bossDegreeMin
            : random.int(config.bossDegreeMin, config.bossDegreeMax);
    const rot = ((random.next() * 2 - 1) * rules.rotationDegrees) * DEG;

    const totalNonBoss = config.totalNodes - 1;
    // Reserve enough outer nodes for every branch even at the smallest authored size.
    const innerLimit = Math.floor((totalNonBoss - (bossDegree === 4 ? 24 : 30)) / bossDegree);
    const innerPerBranch = Math.max(4, Math.min(6, innerLimit, Math.floor((totalNonBoss * rules.innerShare) / bossDegree)));
    const totalInner = innerPerBranch * bossDegree;
    const totalOuter = totalNonBoss - totalInner;

    type RawBranch = {
        kind: 'start' | 'opp' | 'side';
        a0: number;
        a1: number;
        inCount: number;
        outs: Array<{ count: number; maxDepth: number; isDiam: boolean; aim: number | null }>;
    };

    const rawBranches: RawBranch[] = [];
    if (bossDegree === 4) {
        const outCounts = distributeCounts(totalOuter, 4, 6);
        rawBranches.push(
            {
                kind: 'start',
                a0: -205 * DEG + rot,
                a1: -115 * DEG + rot,
                inCount: innerPerBranch,
                outs: [{ count: outCounts[0], maxDepth: 6, isDiam: true, aim: -160 * DEG + rot }],
            },
            {
                kind: 'side',
                a0: -115 * DEG + rot,
                a1: -25 * DEG + rot,
                inCount: innerPerBranch,
                outs: [{ count: outCounts[1], maxDepth: 5, isDiam: false, aim: null }],
            },
            {
                kind: 'opp',
                a0: -25 * DEG + rot,
                a1: 65 * DEG + rot,
                inCount: innerPerBranch,
                outs: [{ count: outCounts[2], maxDepth: 6, isDiam: true, aim: 20 * DEG + rot }],
            },
            {
                kind: 'side',
                a0: 65 * DEG + rot,
                a1: 155 * DEG + rot,
                inCount: innerPerBranch,
                outs: [{ count: outCounts[3], maxDepth: 5, isDiam: false, aim: null }],
            }
        );
    } else {
        // bossDegree === 3 -> 3 Inner + 6 Forked Outer = 9 Subregions
        const outCounts = distributeCounts(totalOuter, 6, 5);
        const flip = random.next() < rules.mirrorChance;
        if (!flip) {
            rawBranches.push(
                {
                    kind: 'start',
                    a0: 150 * DEG + rot,
                    a1: 270 * DEG + rot,
                    inCount: innerPerBranch,
                    outs: [
                        { count: outCounts[0], maxDepth: 6, isDiam: true, aim: 192 * DEG + rot },
                        { count: outCounts[1], maxDepth: 5, isDiam: false, aim: null },
                    ],
                },
                {
                    kind: 'opp',
                    a0: -90 * DEG + rot,
                    a1: 30 * DEG + rot,
                    inCount: innerPerBranch,
                    outs: [
                        { count: outCounts[2], maxDepth: 5, isDiam: false, aim: null },
                        { count: outCounts[3], maxDepth: 6, isDiam: true, aim: 12 * DEG + rot },
                    ],
                },
                {
                    kind: 'side',
                    a0: 30 * DEG + rot,
                    a1: 150 * DEG + rot,
                    inCount: innerPerBranch,
                    outs: [
                        { count: outCounts[4], maxDepth: 5, isDiam: false, aim: null },
                        { count: outCounts[5], maxDepth: 5, isDiam: false, aim: null },
                    ],
                }
            );
        } else {
            rawBranches.push(
                {
                    kind: 'start',
                    a0: 90 * DEG + rot,
                    a1: 210 * DEG + rot,
                    inCount: innerPerBranch,
                    outs: [
                        { count: outCounts[1], maxDepth: 5, isDiam: false, aim: null },
                        { count: outCounts[0], maxDepth: 6, isDiam: true, aim: 168 * DEG + rot },
                    ],
                },
                {
                    kind: 'side',
                    a0: 210 * DEG + rot,
                    a1: 330 * DEG + rot,
                    inCount: innerPerBranch,
                    outs: [
                        { count: outCounts[4], maxDepth: 5, isDiam: false, aim: null },
                        { count: outCounts[5], maxDepth: 5, isDiam: false, aim: null },
                    ],
                },
                {
                    kind: 'opp',
                    a0: -30 * DEG + rot,
                    a1: 90 * DEG + rot,
                    inCount: innerPerBranch,
                    outs: [
                        { count: outCounts[3], maxDepth: 6, isDiam: true, aim: -12 * DEG + rot },
                        { count: outCounts[2], maxDepth: 5, isDiam: false, aim: null },
                    ],
                }
            );
        }
    }

    const subregions: MutableSubregion[] = [];
    const branchDefs: BranchDef[] = [];
    for (let bIdx = 0; bIdx < rawBranches.length; bIdx++) {
        const rb = rawBranches[bIdx];
        const inRid: SectorId = `b${bIdx}-in`;
        subregions.push({
            id: inRid,
            branchIdx: bIdx,
            branchKind: rb.kind,
            ring: 'middle',
            a0: rb.a0,
            a1: rb.a1,
            count: rb.inCount,
            isStartRegion: false,
            danger: 'low',
        });
        const k = rb.outs.length;
        const ospecs: OuterSpec[] = [];
        for (let oi = 0; oi < k; oi++) {
            const oa0 = rb.a0 + ((rb.a1 - rb.a0) * oi) / k;
            const oa1 = rb.a0 + ((rb.a1 - rb.a0) * (oi + 1)) / k;
            const orid: SectorId = `b${bIdx}-out${oi}`;
            const o = rb.outs[oi];
            subregions.push({
                id: orid,
                branchIdx: bIdx,
                branchKind: rb.kind,
                ring: 'outer',
                a0: oa0,
                a1: oa1,
                count: o.count,
                isStartRegion: rb.kind === 'start' && o.isDiam,
                danger: 'low',
            });
            ospecs.push({
                rid: orid,
                count: o.count,
                a0: oa0,
                a1: oa1,
                maxDepth: o.maxDepth,
                isDiam: o.isDiam,
                diamAim: o.aim,
            });
        }
        branchDefs.push({
            idx: bIdx,
            kind: rb.kind,
            a0: rb.a0,
            a1: rb.a1,
            inRid,
            inCount: rb.inCount,
            outerSpecs: ospecs,
        });
    }

    // Randomly assign High-Danger vs Low-Danger across BOTH inner & outer subregions (Start Outer locked Low).
    const nonStart = subregions.filter((s) => !s.isStartRegion);
    const highQuota = Math.max(rules.highMinimum, Math.round(nonStart.length * rules.highShare));
    const inCands = nonStart.filter((s) => s.ring === 'middle');
    const outCands = nonStart.filter((s) => s.ring === 'outer');
    const pickedHigh = new Set<SectorId>([
        inCands[random.int(0, inCands.length - 1)].id,
        outCands[random.int(0, outCands.length - 1)].id,
    ]);
    const restSubs = random.shuffle(nonStart.filter((s) => !pickedHigh.has(s.id)));
    for (const s of restSubs.slice(0, Math.max(0, highQuota - pickedHigh.size))) {
        pickedHigh.add(s.id);
    }
    for (const s of subregions) {
        s.danger = pickedHigh.has(s.id) ? 'high' : 'low';
    }

    const subById = new Map<SectorId, MutableSubregion>(subregions.map((s) => [s.id, s]));
    const startSub = subregions.find((s) => s.isStartRegion)!;
    const startSectorId = startSub.id;
    const startInnerSectorId = `b${startSub.branchIdx}-in`;

    const allNodes: MutableNode[] = [];
    const rawEdges: Array<{ from: string; to: string; innerLink?: true }> = [];
    const nodesByReg = new Map<SectorId, MutableNode[]>();
    for (const s of subregions) nodesByReg.set(s.id, []);

    const bossNode: MutableNode = {
        id: BOSS_NODE_ID,
        branchIdx: -1,
        branchKind: 'core',
        sectorId: CORE_SECTOR_ID,
        ring: 'core',
        danger: 'core',
        role: 'boss',
        depth: 0,
        angle: 0,
        radius: 0,
        x: 0,
        y: 0,
        wedgeBounds: [0, TAU],
        isLeaf: false,
    };
    allNodes.push(bossNode);

    for (const b of branchDefs) {
        const built = buildBranchTree(random, b.inRid, b.inCount, b.outerSpecs, b.a0, b.a1, rules.branchChance);
        const created: MutableNode[] = [];
        for (const ln of built.nodes) {
            const sub = subById.get(ln.subId)!;
            const node: MutableNode = {
                id: `b${b.idx}-n${ln.local}`,
                branchIdx: b.idx,
                branchKind: b.kind,
                sectorId: ln.subId,
                ring: sub.ring,
                danger: sub.danger,
                role: 'monster',
                depth: ln.depth,
                angle: ln.angle,
                radius: ln.radius,
                x: ln.x,
                y: ln.y,
                wedgeBounds: [sub.a0, sub.a1],
                isLeaf: ln.children.length === 0,
            };
            allNodes.push(node);
            created.push(node);
            nodesByReg.get(ln.subId)!.push(node);
        }
        rawEdges.push({ from: BOSS_NODE_ID, to: created[0].id });
        for (const [uLoc, vLoc] of built.edges) {
            rawEdges.push({ from: created[uLoc].id, to: created[vLoc].id });
        }
    }

    // Verify exact Tree Diameter & Jordan Center = Boss!
    const { end1, end2, path: diamPath } = computeTreeDiameterAndCenter(allNodes, rawEdges);
    const byId = new Map<string, MutableNode>(allNodes.map((n) => [n.id, n]));
    const [startNodeId, mainRiftNodeId] =
        byId.get(end1)!.branchKind === 'start' ? [end1, end2] : [end2, end1];

    byId.get(startNodeId)!.role = 'start';
    byId.get(mainRiftNodeId)!.role = 'rift';

    // Pick 1..2 auxiliary Rifts on farthest leaves of other outer subregions, maximizing angular spread!
    const mainRiftReg = byId.get(mainRiftNodeId)!.sectorId;
    const poolSubs = subregions.filter(
        (s) => s.ring === 'outer' && !s.isStartRegion && s.id !== mainRiftReg
    );
    const usedAngles: number[] = [byId.get(mainRiftNodeId)!.angle, byId.get(startNodeId)!.angle];
    const chosenRiftSubs: MutableSubregion[] = [];
    for (let r = 0; r < config.extraRiftCount && poolSubs.length > 0; r++) {
        let bestIdx = 0;
        let bestScore = -Infinity;
        for (let i = 0; i < poolSubs.length; i++) {
            const s = poolSubs[i];
            const mid = (s.a0 + s.a1) * 0.5;
            let minAng = Infinity;
            for (const ua of usedAngles) minAng = Math.min(minAng, angularDistance(mid, ua));
            const score =
                minAng + (s.branchKind === 'side' ? rules.riftSideBias : 0) + (random.next() - 0.5) * rules.riftJitter;
            if (score > bestScore) {
                bestScore = score;
                bestIdx = i;
            }
        }
        const picked = poolSubs.splice(bestIdx, 1)[0];
        chosenRiftSubs.push(picked);
        usedAngles.push((picked.a0 + picked.a1) * 0.5);
    }

    for (const s of chosenRiftSubs) {
        const leaves = nodesByReg
            .get(s.id)!
            .filter((n) => n.isLeaf && n.role === 'monster')
            .sort((a, b) => b.depth - a.depth || b.radius - a.radius || a.id.localeCompare(b.id));
        if (leaves.length) leaves[0].role = 'rift';
    }

    relaxPositions(allNodes, rules.minSpacing);

    // Assign room roles per High-Danger vs Low-Danger rules.
    const diamSet = new Set(diamPath);
    const lowSubs = random.shuffle(subregions.filter((s) => s.danger === 'low'));
    const campfireSubs = new Set(lowSubs.slice(0, Math.min(config.campfireBudget, lowSubs.length)).map((s) => s.id));

    for (const s of subregions) {
        const free = nodesByReg.get(s.id)!.filter((n) => n.role === 'monster');
        if (s.danger === 'high') {
            // Fill the trunk first. Only spill the quota to leaves when the trunk is too short.
            const trunk = random.shuffle(free.filter((n) => !n.isLeaf));
            const leaves = random.shuffle(free.filter((n) => n.isLeaf));
            for (const node of trunk.slice(0, rules.elitePerHigh)) node.role = 'elite';
            const leafStart = Math.min(leaves.length, Math.max(0, rules.elitePerHigh - trunk.length));
            for (const node of leaves.slice(0, leafStart)) node.role = 'elite';
            const leafPool = rules.highLeaves as ExtractionNodeRole[];
            for (let i = leafStart; i < leaves.length; i++) {
                leaves[i].role = leafPool[(i - leafStart) % leafPool.length];
            }
        } else {
            const hasFire = campfireSubs.has(s.id);
            if (s.isStartRegion) {
                const spine = free.filter((n) => diamSet.has(n.id));
                const rest = random.shuffle(free.filter((n) => !diamSet.has(n.id)));
                for (let i = 0; i < spine.length; i++) {
                    spine[i].role = i < rules.startBattles ? 'monster' : rules.startAfterBattles as ExtractionNodeRole;
                }
                let cursor = 0;
                while (cursor < rest.length && cursor < rules.startChests) {
                    rest[cursor++].role = 'chest';
                }
                if (hasFire && cursor < rest.length) {
                    rest[cursor++].role = 'campfire';
                }
                const tailPool = rules.startSide as ExtractionNodeRole[];
                for (let i = cursor; i < rest.length; i++) {
                    rest[i].role = tailPool[(i - cursor) % tailPool.length];
                }
            } else {
                const shuffled = random.shuffle(free);
                let cursor = 0;
                if (hasFire && cursor < shuffled.length) {
                    shuffled[cursor++].role = 'campfire';
                }
                const tailPool = rules.lowPattern as ExtractionNodeRole[];
                for (let i = cursor; i < shuffled.length; i++) {
                    shuffled[i].role = tailPool[(i - cursor) % tailPool.length];
                }
            }
        }
    }

    rawEdges.push(...joinInnerSectors(allNodes, branchDefs.map(b => b.inRid), rawEdges, RELAX_RX, RELAX_RY));

    // Finalize canonical edges & degrees.
    const degree = new Map<string, number>(allNodes.map((n) => [n.id, 0]));
    const edges: ExtractionEdge[] = [];
    for (const pair of rawEdges) {
        const a = byId.get(pair.from)!;
        const b = byId.get(pair.to)!;
        const from = a.id < b.id ? a.id : b.id;
        const to = a.id < b.id ? b.id : a.id;
        degree.set(from, (degree.get(from) ?? 0) + 1);
        degree.set(to, (degree.get(to) ?? 0) + 1);
        edges.push({
            id: edgeKey(from, to),
            ...(pair.innerLink ? { innerLink: true as const } : {}),
            from,
            to,
            crossSector: a.sectorId !== b.sectorId,
            sectors: a.sectorId < b.sectorId ? [a.sectorId, b.sectorId] : [b.sectorId, a.sectorId],
        });
    }

    // Keep the workshop's flexible salvage slots out of the pool even when
    // lowering a percentage temporarily turns some of them into fights.
    const fireEnds = allNodes.filter(n => n.danger === 'low' && degree.get(n.id) === 1 &&
        (n.role === 'unknown' || n.role === 'monster'));
    const budget = allocateChestSlots(allNodes, startSectorId, config, rules.startChests, random);
    const spine = end1 === startNodeId ? diamPath : [...diamPath].reverse();
    const approach = spine.slice(0, spine.indexOf(BOSS_NODE_ID) + 1);
    // Do not rely on a surplus salvage slot to guard a relic. The workshop can
    // turn it back into a chest without changing the relic route.
    const relics = selectRelicSites(allNodes, edges, approach, budget.relicCount, normalizedSeed);
    for (const site of budget.spare) site.role = 'monster';
    for (const site of relics) site.role = 'relicChest';
    placeSideFires(allNodes, edges, degree, fireEnds);

    const sectors: ExtractionSector[] = [
        {
            id: CORE_SECTOR_ID,
            ring: 'core',
            danger: 'core',
            branchIndex: -1,
            index: 0,
            angleStart: 0,
            angleEnd: TAU,
            nodeIds: [BOSS_NODE_ID],
        },
        ...subregions.map((s, idx) => ({
            id: s.id,
            ring: s.ring,
            danger: s.danger,
            branchIndex: s.branchIdx,
            index: idx + 1,
            angleStart: Number(s.a0.toFixed(4)),
            angleEnd: Number(s.a1.toFixed(4)),
            nodeIds: nodesByReg.get(s.id)!.map((n) => n.id),
        })),
    ];

    const nodes: ExtractionNode[] = allNodes.map((n) => ({
        id: n.id,
        sectorId: n.sectorId,
        ring: n.ring,
        danger: n.danger,
        role: n.role,
        depth: n.depth,
        x: Number(n.x.toFixed(4)),
        y: Number(n.y.toFixed(4)),
        radius: Number(n.radius.toFixed(4)),
        angle: Number(normalizeAngle(n.angle).toFixed(4)),
        isLeaf: (degree.get(n.id) ?? 0) === 1,
    }));

    return {
        version: 4,
        seed: normalizedSeed,
        config,
        bossDegree,
        startSectorId,
        startInnerSectorId,
        startNodeId,
        mainRiftNodeId,
        coreSectorId: CORE_SECTOR_ID,
        bossNodeId: BOSS_NODE_ID,
        diameterNodeIds: diamPath,
        sectors,
        nodes,
        edges,
    };
}

export function extractionNodeById(map: ExtractionMap, nodeId: string): ExtractionNode | undefined {
    return map.nodes.find((node) => node.id === nodeId);
}

export function extractionSectorById(
    map: ExtractionMap,
    sectorId: SectorId
): ExtractionSector | undefined {
    return map.sectors.find((sector) => sector.id === sectorId);
}

export function adjacentEdges<E extends { readonly from: string; readonly to: string }>(
    map: { readonly edges: readonly E[] },
    nodeId: string
): readonly E[] {
    return map.edges.filter((edge) => edge.from === nodeId || edge.to === nodeId);
}

export function otherEndpoint(
    edge: { readonly from: string; readonly to: string },
    nodeId: string
): string {
    return edge.from === nodeId ? edge.to : edge.from;
}

/** Shortest number of sector-boundary crossings between two nodes. */
export function minSectorCrossings(map: ExtractionMap, fromId: string, toId: string): number {
    const start = extractionNodeById(map, fromId);
    if (!start) return Infinity;
    const dist = new Map<string, number>([[fromId, 0]]);
    const deque: string[] = [fromId];
    while (deque.length) {
        const current = deque.shift()!;
        const currentDist = dist.get(current)!;
        if (current === toId) return currentDist;
        for (const edge of adjacentEdges(map, current)) {
            const next = otherEndpoint(edge, current);
            const cost = edge.crossSector ? 1 : 0;
            const nextDist = currentDist + cost;
            if (nextDist < (dist.get(next) ?? Infinity)) {
                dist.set(next, nextDist);
                if (cost === 0) deque.unshift(next);
                else deque.push(next);
            }
        }
    }
    return Infinity;
}
