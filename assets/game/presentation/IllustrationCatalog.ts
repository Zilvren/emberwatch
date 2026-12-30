import directories from '../../config/catalogs/media-directories.json';
import artwork from '../../config/presentation/artwork.json';
import terrace from '../../config/presentation/terrace.json';
import type { GameReadModel } from '../core/GameReadModel';

/** Dynamic paths must resolve to a sprite frame in the existing resource collection. */
export type MapArtKey = keyof typeof artwork.mapIcons;
export function mapArtPath(key: MapArtKey): string {
    return directories.icons + '/' + artwork.mapIcons[key];
}
export const MAP_ART = (Object.keys(artwork.mapIcons) as MapArtKey[]).map(
    (key) => [key, mapArtPath(key)] as const
);
const paintings: Readonly<Record<string, { surface?: string; underground?: string }>> = artwork.rooms;

export function roomPainting(room: string, region: 'surface' | 'underground'): string | null {
    const painting = paintings[room]?.[region];
    return painting || (region === 'surface' ? null : artwork.defaultRoom);
}

export function roomArtPath(name: string): string {
    return directories.rooms + '/' + name;
}

export function roomArtPaths(): string[] {
    const names = new Set<string>([artwork.defaultRoom]);
    for (const room of Object.keys(paintings)) {
        const surface = roomPainting(room, 'surface');
        if (surface) names.add(surface);
        names.add(roomPainting(room, 'underground')!);
    }
    return Array.from(names, roomArtPath);
}

const { battlefields, radii } = terrace;
export const EXPEDITION_PAINTINGS = [
    battlefields.default,
    ...battlefields.regions.map((region) => region.painting),
    'depths',
];

// Count crossings of a horizontal ray. Shared vertices belong to just one edge.
function contains(x: number, y: number, polygon: readonly number[][]): boolean {
    let inside = false;
    let [ax, ay] = polygon[polygon.length - 1];
    for (const [bx, by] of polygon) {
        if ((ay > y) !== (by > y) && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) {
            inside = !inside;
        }
        ax = bx;
        ay = by;
    }
    return inside;
}

type ExpeditionView = Pick<GameReadModel, 'extractionMap' | 'expeditionMap' | 'defeatLoot'>;

/** Battles and rewards use the saved node's position on the full M3 painting.
 * Polygons are percentages from the top left, in priority order. */
export function expeditionPainting(game: ExpeditionView): string {
    const progress = game.extractionMap;
    const ended = game.defeatLoot?.location;
    if ((progress?.stage ?? game.expeditionMap?.stage ?? ended?.stage ?? 1) !== 1) return 'depths';
    const node = progress?.map.nodes.find((point) => point.id === progress.currentNodeId) ?? ended;
    if (!node) return battlefields.default;
    const x = 100 * (0.5 + node.x * radii[0]);
    const y = 100 * (0.5 - node.y * radii[1]);
    for (const region of battlefields.regions) {
        if (region.polygons.some((polygon) => contains(x, y, polygon))) return region.painting;
    }
    return battlefields.default;
}

const titles: Readonly<Record<string, string>> = battlefields.titles;

/** New paintings use their scene name as the file stem. Older ones keep their import keys. */
export function surfaceBattleTitle(game: ExpeditionView, source: string): string | undefined {
    const progress = game.extractionMap;
    if (progress?.stage !== 1 || progress.currentNodeId !== source) return;
    const node = progress.map.nodes.find((point) => point.id === source);
    if (!node || (node.role !== 'monster' && node.role !== 'elite' && node.role !== 'boss')) return;
    const painting = expeditionPainting(game);
    return titles[painting] ?? painting;
}
