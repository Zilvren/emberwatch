import { resources, SpriteFrame } from 'cc';
import { suitCard, type CardSuit } from '../../core/content/SuitCards';
import { sliceAtlasFrame } from './CardFaceAssets';
import { dividerFrame, suitDividerIndex } from './SuitFace';
import atlas from '../../../config/catalogs/card-atlases.json';

const { paintings: spec, divider } = atlas;
const paintings = new Map<string, SpriteFrame>();
const loaded = new Map<string, Promise<void>>();

function prepareSheet(sheetSpec: typeof spec.sheets[number]): Promise<void> {
    const { name, grid: count, codes } = sheetSpec;
    const existing = loaded.get(name);
    if (existing) return existing;
    const path = `${spec.directory}/${name}/spriteFrame`;
    const request = new Promise<void>((resolve, reject) => {
        resources.load(path, SpriteFrame, (error, sheet) => {
            if (error || !sheet) {
                reject(error ?? new Error('缺少四面骰插画 ' + name));
                return;
            }
            sheet.addRef();
            const step = sheet.originalSize.width / count;
            // Keep the brush transition between neighboring scenes out of
            // the sampler, including when viewed without the card shader.
            const gutter = spec.gutter;
            for (let i = 0; i < codes.length; i++) {
                const code = codes[i];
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

let placeholder: SpriteFrame | null = null;
export function testIllustration(art: string): SpriteFrame | null {
    return art === 'test' ? placeholder : null;
}
export function prepareTestIllustration(): Promise<void> {
    if (placeholder) return Promise.resolve();
    return new Promise((resolve,reject) => {
        resources.load('ui/cards/test/spriteFrame',SpriteFrame,(error,frame) => {
            if (error || !frame) return reject(error ?? new Error('缺少测试卡面'));
            frame.addRef();
            placeholder = frame;
            resolve();
        });
    });
}

export async function prepareSuitArt(): Promise<void> {
    await Promise.all(spec.sheets.map(prepareSheet));
}

export function suitIllustration(kind: string): SpriteFrame | null {
    const card = suitCard(kind);
    return card ? (paintings.get(card.code) ?? null) : null;
}

// The stable 11 rail slots carry the question mark, shadow, ready engraving
// and supply wire. Suited metal bodies come from the shared relic sheet.
const dividers: SpriteFrame[] = [];
let loadingDividers: Promise<void> | undefined;
export function prepareSuitDividers(): Promise<void> {
    if (loadingDividers) return loadingDividers;
    loadingDividers = new Promise<void>((resolve, reject) => {
        resources.load(divider.resource + '/spriteFrame', SpriteFrame, (error, sheet) => {
            if (error || !sheet) {
                reject(error ?? new Error('缺少四面骰分隔纹'));
                return;
            }
            sheet.addRef();
            for (let i = 0; i < divider.frames; i++) {
                dividers.push(sliceAtlasFrame(sheet, ...dividerFrame(divider,i)));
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
    return dividers[suitDividerIndex(current,ready)] ?? null;
}
