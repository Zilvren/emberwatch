import atlas from '../../config/catalogs/actor-atlases.json';
import { resources, SpriteFrame } from 'cc';
import type { GameReadModel } from '../core/GameReadModel';
import { EXPEDITION_PAINTINGS, expeditionPainting } from './IllustrationCatalog';
import { sculptTiles } from './actors/ShoulderComposition';
import { sliceAtlasFrame } from './cards/CardFaceAssets';

const frames = new Map<string, SpriteFrame>();
let preparation: Promise<void> | undefined;

/** Load a single set for the game session. Actor changes only select a frame,
 * so a slow asset callback cannot replace a later room or resurrect an enemy. */
export function prepareExpeditionArt(): Promise<void> {
    if (preparation) return preparation;
    const ids = Object.keys(sculptTiles);
    const names = [
        ...new Set([atlas.player, ...EXPEDITION_PAINTINGS, ...ids.map((id) => sculptTiles[id][0])]),
    ];
    const sheets = names.map(
        (name) =>
            new Promise<SpriteFrame>((resolve, reject) => {
                const path = `${atlas.directory}/${name}/spriteFrame`;
                resources.load(path, SpriteFrame, (error, frame) => {
                    if (error || !frame) reject(error ?? new Error('缺少战斗原画 ' + path));
                    else resolve(frame);
                });
            })
    );
    preparation = Promise.all(sheets)
        .then((loaded) => {
            names.forEach((name, index) => {
                loaded[index].addRef();
                frames.set(name === atlas.player ? 'hero' : name, loaded[index]);
            });
            for (const id of ids) {
                const [sheet, x, y, w, h] = sculptTiles[id];
                frames.set(id, sliceAtlasFrame(frames.get(sheet)!, x, y, w, h));
            }
        })
        .catch((error) => {
            preparation = undefined;
            throw error;
        });
    return preparation;
}

export function expeditionBackdrop(game: GameReadModel): SpriteFrame {
    return frames.get(expeditionPainting(game))!;
}

/** Resolve motion from the exact sheet already chosen from the saved node.
 * Do not rely on a preview name or persist another background key. */
export function backdropKey(frame: SpriteFrame | null): string | undefined {
    return frame ? EXPEDITION_PAINTINGS.find((name) => frames.get(name) === frame) : undefined;
}

export function sculptFrame(id: string): SpriteFrame {
    return frames.get(id)!;
}
