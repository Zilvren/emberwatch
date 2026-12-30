import { resources, SpriteFrame } from 'cc';
import { SUITS, type Suit } from '../../core/content/SuitCards';
import type { StartingRelicId } from '../../core/content/StartingRelics';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
import art from '../../../config/presentation/starting-relic-art.json';

const faces = new Map<Suit, SpriteFrame>();
let loading: Promise<void> | undefined;

function loadSheet(resource: string): Promise<SpriteFrame> {
    return new Promise((resolve, reject) => {
        resources.load(`${resource}/spriteFrame`, SpriteFrame, (error, sheet) => {
            if (error || !sheet) {
                reject(error ?? new Error(`缺少四面骰职业遗物贴图 ${resource}`));
                return;
            }
            resolve(sheet);
        });
    });
}

/** Bind the four static HUD faces directly to the already resolved suit. */
export function prepareStartingRelicArt(): Promise<void> {
    if (loading) return loading;
    const { resource, columns, tileSize, inset, faces: symbols } = art.four_suit_die;
    const size = tileSize - inset * 2;
    loading = loadSheet(resource)
        .then((sheet) => {
            sheet.addRef();
            symbols.forEach((symbol, index) => {
                const x = (index % columns) * tileSize + inset;
                const y = Math.floor(index / columns) * tileSize + inset;
                const frame = sliceAtlasFrame(sheet, x, y, size, size);
                frame.name = `four_suit_die_${symbol}`;
                faces.set(symbol as Suit, frame);
            });
        })
        .catch((error) => {
            loading = undefined;
            throw error;
        });
    return loading;
}

/** The same cached SpriteFrame backs each suited card and the matching relic. */
export function dieFaceFrame(face: Suit): SpriteFrame | null {
    return faces.get(face) ?? null;
}

export function startingRelicFrame(id: StartingRelicId, face?: Suit | null): SpriteFrame | null {
    if (id === 'four_suit_die') return dieFaceFrame(face ?? SUITS[0]);
    return null;
}
