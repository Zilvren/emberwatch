import { AnimationClip, resources, SpriteFrame } from 'cc';
import { SUITS, type Suit } from '../../core/content/SuitCards';
import type { StartingRelicId } from '../../core/content/StartingRelics';
import { sliceAtlasFrame } from '../cards/CardFaceAssets';
import art from '../../../config/presentation/starting-relic-art.json';

const faces = new Map<Suit, SpriteFrame>();
const results = new Map<Suit, SpriteFrame>();
const rollFrames = new Map<Suit, SpriteFrame[]>();
const clips = new Map<string, AnimationClip>();
let shadow: SpriteFrame;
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

type TileLayout = Pick<typeof art.four_suit_die, 'columns' | 'tileSize' | 'inset'>;

function tile(sheet: SpriteFrame, spec: TileLayout, index: number) {
    const { columns, tileSize, inset } = spec;
    const size = tileSize - inset * 2;
    const x = (index % columns) * tileSize + inset;
    const y = Math.floor(index / columns) * tileSize + inset;
    return sliceAtlasFrame(sheet, x, y, size, size);
}

/** Preload the turn reveal alongside the four stills used in the HUD. */
export function prepareStartingRelicArt(): Promise<void> {
    if (loading) return loading;
    const { four_suit_die: die, four_suit_die_roll: roll, four_suit_die_result: result } = art;
    const sheets = [die.resource, roll.resource, result.resource].map(loadSheet);
    loading = Promise.all(sheets).then(([still, motion, symbols]) => {
        still.addRef();
        motion.addRef();
        symbols.addRef();
        const { x, y, width, height } = roll.shadow;
        shadow = sliceAtlasFrame(motion, x, y, width, height);
        die.faces.forEach((symbol, i) => {
            const frame = tile(still, die, i);
            frame.name = `four_suit_die_${symbol}`;
            faces.set(symbol as Suit, frame);
            const mark = tile(symbols, result, i);
            mark.name = `die_result_${symbol}`;
            results.set(symbol as Suit, mark);
            const strip = Array.from({ length: roll.framesPerFace }, (_, step) => {
                const sample = tile(motion, roll, i * roll.framesPerFace + step);
                sample.name = `die_roll_${symbol}_${step}`;
                return sample;
            });
            rollFrames.set(symbol as Suit, strip);
        });
    }).catch(error => {
        loading = undefined;
        throw error;
    });
    return loading;
}

export function dieShadowFrame(): SpriteFrame {
    return shadow;
}

export function dieResultFrame(face: Suit): SpriteFrame {
    return results.get(face)!;
}

export function startingRelicFrame(id: StartingRelicId, face?: Suit | null): SpriteFrame | null {
    if (id === 'four_suit_die') return faces.get(face ?? SUITS[0]) ?? null;
    return null;
}

/** Each strip passes through the same pose halfway through the toss. */
export function dieRollClip(from: Suit, to: Suit): AnimationClip {
    const key = `DieRoll_${from}_${to}`;
    const cached = clips.get(key);
    if (cached) return cached;
    const { framesPerFace, fps } = art.four_suit_die_roll;
    const mid = framesPerFace / 2;
    const start = rollFrames.get(from)!.slice(0, mid);
    const end = rollFrames.get(to)!.slice(mid);
    const clip = AnimationClip.createWithSpriteFrames(start.concat(end), fps);
    clip.name = key;
    clips.set(key, clip);
    return clip;
}
