import { Random } from '../Random';

interface Site {
    readonly id: string;
    readonly branchIdx: number;
    readonly ring: string;
    readonly sectorId: string;
    readonly danger: string;
    readonly role: string;
}
interface Road {
    readonly from: string;
    readonly to: string;
}

/** Charge a fight on leaving a node, so the destination itself can become a chest.
 * Gates, fires and the boss are passable. Relax both directions of every road,
 * including the extra inner links, until no cheaper approach remains. */
function approachCosts<T extends Site>(
    roads: Map<T, T[]>,
    cleared: readonly T[],
    fights: ReadonlySet<T>
): Map<T, number> {
    const free = new Set(cleared);
    const cost = new Map<T, number>();
    const queue = cleared.slice();
    for (const site of cleared) cost.set(site, 0);
    for (const site of queue) {
        const value = cost.get(site)! + (fights.has(site) && !free.has(site) ? 1 : 0);
        for (const next of roads.get(site)!) {
            if (value >= (cost.get(next) ?? Infinity)) continue;
            cost.set(next, value);
            queue.push(next);
        }
    }
    return cost;
}

/** Workshop maps can have more chests than sectors or no suitable high-risk branch. */
function prefer<T>(sites: T[], match: (site: T) => boolean): T[] {
    const preferred = sites.filter(match);
    return preferred.length ? preferred : sites;
}

export function selectRelicSites<T extends Site>(
    nodes: readonly T[],
    edges: readonly Road[],
    approach: readonly string[],
    count: number,
    seed: number
): T[] {
    if (!count) return [];
    const byId = new Map(nodes.map((n) => [n.id, n] as const));
    const roads = new Map<T, T[]>(nodes.map((n) => [n, []]));
    for (const { from, to } of edges) {
        const a = byId.get(from)!;
        const b = byId.get(to)!;
        roads.get(a)!.push(b);
        roads.get(b)!.push(a);
    }
    const trunk = approach.map((id) => byId.get(id)!);
    const start = trunk[0];
    const firstInner = trunk.find((n) => n.ring === 'middle')!;
    const candidates = new Random(seed).shuffle(
        nodes.filter((n) => n.role === 'monster' && n.sectorId !== start.sectorId)
    );

    // Salvage slots can revert to fights. Budget the toughest approach to the
    // first chest, then the cheapest possible detours to subsequent chests.
    const fights = new Set(nodes.filter((n) => n.role === 'monster' || n.role === 'elite'));
    const potential = new Set(nodes.filter((n) => fights.has(n) || n.role === 'chest'));
    const opening = approachCosts(roads, [start], potential);
    const near = prefer(candidates, (n) => n.sectorId === firstInner.sectorId);
    const nearby = prefer(near, (n) => opening.get(n)! <= opening.get(firstInner)! + 1);
    const first = prefer(nearby, (n) => trunk.indexOf(n) < 0)[0];
    const chosen = [first];
    const occupied = new Set([first.sectorId]);

    // Increase the desired number of intervening fights for each detour. Recompute
    // after every pick, even allowing the player to start at any earlier chest.
    while (chosen.length < count) {
        const costs = approachCosts(roads, [...trunk, ...chosen], fights);
        const available = candidates.filter((n) => chosen.indexOf(n) < 0);
        const separate = prefer(available, (n) => !occupied.has(n.sectorId));
        let pool = prefer(separate, (n) => costs.get(n)! > 0);

        // Keep a high-danger outer branch for the last slot, even on three-arm maps.
        const high = pool.filter((n) => n.danger === 'high' && n.ring === 'outer');
        if (high.length) {
            const far = high.reduce((a, b) => (costs.get(a)! >= costs.get(b)! ? a : b));
            pool =
                chosen.length === count - 1
                    ? high
                    : prefer(pool, (n) => n.sectorId !== far.sectorId);
        }
        const difference = (site: T) => Math.abs(costs.get(site)! - chosen.length);
        const closest = Math.min(...pool.map(difference));
        const matches = pool.filter((n) => difference(n) === closest);
        const ring = chosen.length === 1 ? 'middle' : 'outer';
        const region = prefer(matches, (n) => n.ring === ring);
        const next = prefer(region, (n) => chosen.every((old) => old.branchIdx !== n.branchIdx))[0];
        chosen.push(next);
        occupied.add(next.sectorId);
    }
    return chosen;
}
