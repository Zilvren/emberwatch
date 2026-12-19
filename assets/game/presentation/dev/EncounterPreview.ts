import { nextMapNodes } from '../../core/content/ExpeditionMap';
import { adjacentEdges, otherEndpoint } from '../../core/content/ExtractionMap';
import type { GameCommand, GameSession } from '../../application/GameSession';
import { nodeDefinition } from '../../core/content/GameScenario';
import { isBattleCard } from '../../core/content/CardCatalog';
import { suitCard } from '../../core/content/SuitCards';
import { createGameContent, fourSuitContent, type GameContent } from '../../core/content/ContentRegistry';
import limits from '../../core/content/limits.json';

/** A playtest may try any existing battle card without adding it to the shipped starter pool. */
export function trialContent(kinds: readonly string[]): GameContent | undefined {
    if (!kinds.length) return undefined;
    const { catalog, cards } = createGameContent();
    const capacity = Math.min(5, limits.combat.drawPerTurn, limits.combat.handLimit);
    if (!catalog.labyrinth || kinds.length > capacity ||
        kinds.some((id) => !!suitCard(id) || !cards[id] || !isBattleCard(cards[id])))
        throw new Error(`试牌仅支持 1～${capacity} 张战斗卡。`);
    const starter: Record<string, number> = Object.create(null);
    for (const id of kinds) starter[id] = (starter[id] ?? 0) + 1;
    return createGameContent({ ...catalog, labyrinth: { ...catalog.labyrinth, starter } });
}

/** Isolated workshop opening: the chosen print plus five basic cards, without modifying any run. */
export function previewSuitCard(kind: string): GameContent {
    if (!suitCard(kind)) throw new Error('不能试用这张牌。');
    const hand: Record<string, number> = {};
    const kinds = [kind, 'suit_b1_s', 'suit_b1_c', 'suit_b2_d', 'suit_b2_h', 'suit_b4'];
    for (const k of kinds) hand[k] = (hand[k] ?? 0) + 1;
    return fourSuitContent(createGameContent(), hand);
}

/** Reproduce the first encounter using ordinary commands in an explicitly temporary preview. */
export function enterEncounterPreview(session: Pick<GameSession, 'view' | 'execute'>): void {
    function execute(command: GameCommand): void {
        const result = session.execute(command);
        if (!result.ok) throw new Error(`战斗预览初始化失败：${result.message}`);
    }
    execute({ type: 'start' });
    if (session.view.extractionMap) {
        const map = session.view.extractionMap.map;
        const startSector = map.startSectorId;
        const startId = session.view.extractionMap.currentNodeId;
        const target = map.nodes.find((n) => n.sectorId === startSector && n.role === 'monster');
        if (!target) throw new Error('起始区域缺少可前往的遭遇。');
        const queue: string[] = [startId];
        const parent = new Map<string, string | null>([[startId, null]]);
        while (queue.length) {
            const cur = queue.shift()!;
            if (cur === target.id) break;
            for (const edge of adjacentEdges(map, cur)) {
                const next = otherEndpoint(edge, cur);
                if (parent.has(next)) continue;
                const node = map.nodes.find((n) => n.id === next);
                if (!node || node.sectorId !== startSector) continue;
                parent.set(next, cur);
                queue.push(next);
            }
        }
        const steps: string[] = [];
        for (let cur: string | null | undefined = target.id; cur && cur !== startId; cur = parent.get(cur))
            steps.push(cur);
        steps.reverse();
        for (const id of steps) {
            execute({ type: 'enter-node', id });
            while (session.view.rewards?.discovery) execute({ type: 'discover', kind: null });
            if (session.view.phase === 'rest') execute({ type: 'finish-rest' });
            if (session.view.phase === 'battle') return;
        }
        return;
    }
    execute({ type: 'enter-node' });
    if (session.view.expeditionMap) {
        while (session.view.rewards?.discovery) execute({ type: 'discover', kind: null });
        while (session.view.phase === 'map') {
            const map = session.view.expeditionMap;
            const exits = nextMapNodes(map, session.view.visited[session.view.visited.length - 1]);
            const id = exits.find(room => nodeDefinition(session.view.scenario, room, map)?.type === 'battle') ?? exits[0];
            if (!id) throw new Error('当前地图缺少可前往的遭遇。');
            const rest = nodeDefinition(session.view.scenario, id, map)?.type === 'rest';
            execute({ type: 'enter-node', id });
            while (session.view.rewards?.discovery) execute({ type: 'discover', kind: null });
            if (rest) execute({ type: 'finish-rest' });
        }
    } else {
        while (session.view.rewards?.discovery) execute({ type: 'discover', kind: null });
        execute({ type: 'choose-route', route: 'A' });
        execute({ type: 'enter-node' });
    }
}
