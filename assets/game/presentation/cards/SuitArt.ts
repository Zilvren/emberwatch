import { resources, SpriteFrame } from 'cc';
import { suitCard, type CardSuit } from '../../core/content/SuitCards';
import { sliceAtlasFrame } from './CardFaceAssets';

// Foundation is a 2 × 2 painting. Each following 3 × 3 sheet covers nine
// consecutive card codes, in rows. Suits and upgrades never duplicate art.
const sheets = [
    'foundation',
    'edge',
    'reckoning',
    'bastion',
    'oath',
    'movement',
    'clockwork',
    'alchemy',
    'fortune',
];
const paintings = new Map<string, SpriteFrame>();
const loaded = new Map<string, Promise<void>>();

function prepareSheet(name: string, index: number): Promise<void> {
    const existing = loaded.get(name);
    if (existing) return existing;
    const path = `art/suit-paintings/${name}/spriteFrame`;
    const request = new Promise<void>((resolve, reject) => {
        resources.load(path, SpriteFrame, (error, sheet) => {
            if (error || !sheet) {
                reject(error ?? new Error('缺少四面骰插画 ' + name));
                return;
            }
            sheet.addRef();
            const count = index === 0 ? 2 : 3;
            const step = sheet.originalSize.width / count;
            // Keep the brush transition between neighboring scenes out of
            // the sampler, including when viewed without the card shader.
            const gutter = 5;
            for (let i = 0; i < count * count; i++) {
                const number = (index - 1) * 9 + i + 1;
                const code = index === 0 ? 'B' + (i + 1) : (number < 10 ? '0' : '') + number;
                const x = Math.round((i % count) * step) + gutter;
                const y = Math.round(Math.floor(i / count) * step) + gutter;
                const side = Math.floor(step) - 2 * gutter;
                paintings.set(code, sliceAtlasFrame(sheet, x, y, side, side));
            }
            resolve();
        });
    }).catch((error) => {
        loaded.delete(name);
        throw error;
    });
    loaded.set(name, request);
    return request;
}

export async function prepareSuitArt(): Promise<void> {
    await Promise.all(sheets.map(prepareSheet));
}

export function suitIllustration(kind: string): SpriteFrame | null {
    const card = suitCard(kind);
    return card ? (paintings.get(card.code) ?? null) : null;
}

// A / R3. Five dark faces, five illuminated faces and one uninterrupted
// supply divider. The atlas is baked from the indented die mesh, not a label.
const dividers: SpriteFrame[] = [];
let loadingDividers: Promise<void> | undefined;
export function prepareSuitDividers(): Promise<void> {
    if (loadingDividers) return loadingDividers;
    loadingDividers = new Promise<void>((resolve, reject) => {
        resources.load('art/hand-dividers/spriteFrame', SpriteFrame, (error, sheet) => {
            if (error || !sheet) {
                reject(error ?? new Error('缺少四面骰分隔纹'));
                return;
            }
            sheet.addRef();
            // Power-of-two sheet, two columns, 8 physical pixels of inset for mipmaps.
            const width = 424, height = 96;
            for (let i = 0; i <= 10; i++) {
                dividers.push(sliceAtlasFrame(sheet, 8 + (i % 2) * 440, 8 + Math.floor(i / 2) * 112, width, height));
            }
            resolve();
        });
    }).catch(error => {
        loadingDividers = undefined;
        throw error;
    });
    return loadingDividers;
}

export function suitDivider(current: CardSuit | undefined, ready: boolean): SpriteFrame | null {
    if (current === undefined) return dividers[10] ?? null;
    const face = current === null ? 0 : '♠♦♣♥'.indexOf(current) + 1;
    return dividers[face + (ready ? 5 : 0)] ?? null;
}
