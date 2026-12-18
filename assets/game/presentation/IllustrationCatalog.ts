import artwork from '../core/content/artwork.json';

/** Dynamic paths must resolve to a sprite frame in the existing resource collection. */
export type MapArtKey = keyof typeof artwork.mapIcons;
export const MAP_ART = (Object.keys(artwork.mapIcons) as MapArtKey[]).map(
    (key) => [key, 'art/onion-map/' + artwork.mapIcons[key]] as const
);
const paintings: Readonly<Record<string, { surface?: string; underground?: string }>> = artwork.rooms;

export function roomPainting(room: string, region: 'surface' | 'underground'): string | null {
    const painting = paintings[room]?.[region];
    return painting || (region === 'surface' ? null : artwork.defaultRoom);
}

export function roomArtPaths(): string[] {
    const names = new Set<string>([artwork.defaultRoom]);
    for (const room of Object.keys(paintings)) {
        const surface = roomPainting(room, 'surface');
        if (surface) names.add(surface);
        names.add(roomPainting(room, 'underground')!);
    }
    return Array.from(names, (name) => 'art/battle-rooms/' + name);
}
