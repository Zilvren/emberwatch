import { Sprite, SpriteFrame, UITransform, resources } from 'cc';
import hud from '../../../config/presentation/battle-hud.json';
import { SUITS, type Suit } from '../../core/content/CardTypes';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
import { tiles } from './MagicianReadoutModel';

const spec = hud.magician;
type Part = keyof typeof spec.picker.frames;
const picker = new Map<Part, SpriteFrame>();
const art: SpriteFrame[] = [];
const wholeDie: SpriteFrame[] = [];
let loading: Promise<void> | undefined;

function loadSheet(path: string): Promise<SpriteFrame> {
    return new Promise((resolve, reject) => {
        resources.load(path + '/spriteFrame', SpriteFrame, (error, sheet) => {
            if (error || !sheet) {
                reject(error ?? new Error('缺少魔术师花色图集 ' + path));
                return;
            }
            resolve(sheet);
        });
    });
}

function frames(sheet: SpriteFrame, columns: number, cell: number, count: number, name: string) {
    const size = cell * spec.density;
    return Array.from({ length: count }, (_, i) => {
        const frame = sliceAtlasFrame(
            sheet,
            (i % columns) * size,
            Math.floor(i / columns) * size,
            size,
            size
        );
        frame.name = name + i;
        return frame;
    });
}

export function prepareMagicianArt(): Promise<void> {
    if (loading) return loading;
    loading = Promise.all([
        loadSheet(spec.resource),
        loadSheet(spec.fullGlowResource),
        loadSheet(spec.picker.resource),
    ])
        .then(([marks, glow, paper]) => {
            const base = frames(marks, spec.columns, spec.cellSize, tiles.total, 'magician-mark-');
            const illuminated = frames(
                glow,
                SUITS.length,
                spec.fullGlowCell,
                SUITS.length * 4,
                'magician-glow-'
            );
            for (const key of Object.keys(spec.picker.frames) as Part[]) {
                const [x, y, w, h] = spec.picker.frames[key];
                const frame = sliceAtlasFrame(paper, x, y, w, h);
                frame.name = 'suit-selection-' + key;
                picker.set(key, frame);
            }
            paper.addRef();
            marks.addRef();
            glow.addRef();
            art.push(...base);
            wholeDie.push(...illuminated);
        })
        .catch((error) => {
            loading = undefined;
            throw error;
        });
    return loading;
}

export function dieFrame(index: number, full = false) {
    return (full ? wholeDie : art)[index];
}

export function suitChoicePainting(suit: Suit) {
    return picker.get(suit)!;
}

export function applyPickerFrame(sprite: Sprite, key: Part) {
    const [, , width, height] = spec.picker.frames[key];
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = picker.get(key)!;
    sprite.node
        .getComponent(UITransform)!
        .setContentSize(width / spec.picker.density, height / spec.picker.density);
}

/** The precomposed one- and two-card badges animate as one status icon. */
export function applyWagerBadge(sprite: Sprite, tile: number, size = spec.cellSize) {
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    sprite.spriteFrame = art[tile];
    sprite.node.getComponent(UITransform)!.setContentSize(size, size);
}
