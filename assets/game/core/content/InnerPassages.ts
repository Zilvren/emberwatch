// The map generator assigns branch indices in angular order, including mirrored layouts.
// All scoring is deterministic and takes place after the original branches have settled.
interface Point {
    id: string;
    x: number;
    y: number;
    depth: number;
    sectorId: string;
}
interface Link {
    from: string;
    to: string;
    innerLink?: true;
}

function turn(a: Point, b: Point, c: Point): number {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function clearance(a: Point, b: Point, p: Point): number {
    const dx = b.x - a.x,
        dy = b.y - a.y;
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
}

/** Add one walkable, gated link across each inner border. Prefer open space for the
 * midpoint lock and untaken endpoints, without moving any existing node. */
export function joinInnerSectors(
    positions: readonly Point[],
    innerIds: readonly string[],
    tree: readonly Link[],
    radiusX: number,
    radiusY: number
): Link[] {
    // Use the same rounded positions and design space as the stored tree. Leave room
    // for two markers, a central lock and the risk badge even on a shallow projection.
    const nodes = positions.map((p) => ({
        ...p,
        x: +p.x.toFixed(4) * radiusX,
        y: +p.y.toFixed(4) * radiusY,
    }));
    const byId = new Map(nodes.map((n) => [n.id, n] as const));
    const ring = innerIds.map((id) => nodes.filter((n) => n.sectorId === id));
    const lines = tree.map((e) => [byId.get(e.from)!, byId.get(e.to)!] as const);
    const links: Link[] = [];
    const used = new Set<string>();
    for (const [i, left] of ring.entries()) {
        const right = ring[(i + 1) % ring.length];
        let best: { a: Point; b: Point; cost: number } | undefined;
        for (const a of left)
            for (const b of right) {
                const length = Math.hypot(a.x - b.x, a.y - b.y);
                if (length < 1) continue;
                const crosses = lines.some(
                    ([p, q]) =>
                        turn(a, b, p) * turn(a, b, q) < 0 && turn(p, q, a) * turn(p, q, b) < 0
                );
                if (crosses) continue;
                let space = 100;
                for (const p of nodes) {
                    if (p === a || p === b) continue;
                    space = Math.min(space, clearance(a, b, p) - (p.depth === 0 ? 38 : 0));
                }
                const cost =
                    length +
                    Math.max(0, 124 - length) * 20 +
                    Math.max(0, 65 - space) * 42 +
                    (used.has(a.id) || used.has(b.id) ? 85 : 0) +
                    (a.depth === 1 || b.depth === 1 ? 32 : 0);
                if (!best || cost < best.cost) best = { a, b, cost };
            }
        if (!best) throw Error('No clear passage between neighboring inner sectors');
        const { a, b } = best;
        used.add(a.id);
        used.add(b.id);
        lines.push([a, b]);
        links.push({ from: a.id, to: b.id, innerLink: true });
    }
    return links;
}
