import { Graphics, Node, resources, SpriteFrame, UITransform, type Sprite } from 'cc';
import { inkColor, pigment } from '../Palette';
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

export function startingRelicFrame(id: StartingRelicId, face?: Suit | null): SpriteFrame | null {
    if (id === 'four_suit_die') return faces.get(face ?? SUITS[0]) ?? null;
    return null;
}

/** A small forged heart with crossed blades, shared by the portrait, folio and HUD. */
export function showStartingRelic(sprite: Sprite, id: StartingRelicId, face?: Suit): void {
    sprite.spriteFrame = startingRelicFrame(id, face);
    let emblem = sprite.node.getChildByName('ArsenalHeart');
    if (id !== 'arsenal_heart') {
        if (emblem) emblem.active = false;
        return;
    }
    if (!emblem) {
        emblem = new Node('ArsenalHeart');
        emblem.layer = sprite.node.layer;
        sprite.node.addChild(emblem);
        const g = emblem.addComponent(Graphics);
        const colors = pigment.DepartureFolio;
        const polygon = (color: string, points: number[]) => {
            g.fillColor = inkColor(color);
            g.moveTo(points[0], points[1]);
            for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
            g.close();
            g.fill();
        };
        for (const d of [-1, 1]) {
            polygon(colors.cream, [18*d,20, 16*d,12, -12*d,-14, -15*d,-11, 11*d,16]);
            polygon(colors.brass, [-19*d,-8, -16*d,-6, -6*d,-16, -8*d,-19]);
            polygon(colors.brass, [-17*d,-20, -20*d,-17, -13*d,-10, -10*d,-13]);
        }
        polygon(colors.brass, [0,9, 7,13, 14,9, 15,1, 0,-16, -15,1, -14,9, -7,13]);
        polygon(colors.unavailable, [0,6, 7,10, 12,7, 12,1, 0,-12, -12,1, -12,7, -7,10]);
        polygon(colors.cream, [0,6, 3,1, 0,-8, -3,1]);
    }
    emblem.active = true;
    const size = sprite.node.getComponent(UITransform)!;
    const scale = Math.min(size.width, size.height) / 44;
    emblem.setScale(scale, scale, 1);
}
