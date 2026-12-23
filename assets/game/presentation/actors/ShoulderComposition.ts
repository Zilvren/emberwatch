import type { battleWindowLayout } from '../ui/BattleWindowLayout';
import layout from '../../core/content/shoulder-composition.json';

// Measured transparent bounds plus a two-pixel gutter. Several weapons cross the
// nominal 512-pixel grid, so cutting these sheets into equal squares loses tips.
export type SculptTile = readonly [
    sheet: string,
    x: number,
    y: number,
    width: number,
    height: number,
];
export const sculptTiles: Readonly<Record<string, SculptTile>> = {
    s01: ['scouts', 27, 62, 454, 380],
    s02: ['scouts', 521, 32, 489, 423],
    s03: ['scouts', 1037, 75, 482, 374],
    s04: ['scouts', 20, 548, 478, 441],
    s05: ['scouts', 522, 596, 488, 370],
    s06: ['scouts', 1041, 542, 478, 440],
    s07: ['burrowers', 22, 60, 460, 405],
    s08: ['burrowers', 521, 31, 476, 437],
    s09: ['burrowers', 1031, 29, 482, 406],
    s10: ['burrowers', 12, 531, 487, 465],
    s11: ['burrowers', 518, 537, 491, 449],
    s12: ['burrowers', 1068, 523, 436, 472],
    s13: ['watchers', 49, 24, 428, 461],
    s14: ['watchers', 518, 65, 486, 400],
    s15: ['watchers', 1039, 25, 462, 456],
    e01: ['watchers', 23, 527, 433, 480],
    e02: ['watchers', 519, 522, 455, 480],
    e03: ['watchers', 1017, 526, 499, 478],
    e04: ['champions', 15, 116, 427, 361],
    e06: ['champions', 525, 1, 404, 479],
    e07: ['champions', 1023, 18, 499, 464],
    e08: ['champions', 74, 526, 332, 486],
    e11: ['champions', 508, 509, 459, 500],
    e14: ['champions', 1017, 527, 482, 485],
    e15: ['sovereigns', 16, 34, 496, 457],
    b01: ['sovereigns', 537, 5, 467, 487],
    b05: ['sovereigns', 1051, 3, 460, 493],
    b07: ['sovereigns', 21, 507, 505, 511],
    b10: ['sovereigns', 545, 528, 446, 486],
    b12: ['sovereigns', 1024, 511, 501, 499],
};

export type ShoulderWindow = ReturnType<typeof battleWindowLayout>;
export interface SculptPose {
    x: number;
    ground: number;
    width: number;
    height: number;
    clearance: number;
    vitalsX: number;
    vitalsY: number;
    intentY: number;
    targetWidth: number;
    targetHeight: number;
}

export interface RelicBarLayout {
    readonly left: number;
    readonly y: number;
    readonly slotSize: number;
    readonly gap: number;
    readonly scale: number;
}

/** Transparent top-left relic bar anchored directly below the battle top rail and above PlayerVitals. */
export function battleRelicBarLayout(frame: ShoulderWindow): RelicBarLayout {
    const { width, height, stacked, meterScale } = frame;
    const topBarBottom = height / 2 - (stacked ? 78 : 62);
    const slotSize = 44 * meterScale;
    const gap = 10 * meterScale;
    return {
        left: -width / 2 + 28,
        y: topBarBottom - 12 - slotSize / 2,
        slotSize,
        gap,
        scale: meterScale,
    };
}

/** C uses the lower-left corner as the fixed point, including the actual card
 * in the hero's hand. Extend the cloak below the window to keep its aspect. */
export function shoulderHero(frame: ShoulderWindow) {
    const { width, height, stacked, portrait, meterScale } = frame;
    const head = height * 0.17;
    const w = stacked
        ? Math.min(width * (0.39 + 0.267 * portrait), height * 0.407)
        : Math.min(Math.max(width * 0.318, height * 0.45), height * 0.56, width * 0.39);
    const h = w * 1.5;
    const ground = Math.min(head - h, -height / 2 - 7);
    // Anchor player vitals directly beneath the transparent top-left relic bar.
    const relics = battleRelicBarLayout(frame);
    return {
        // Leave the front enemy's tappable left edge clear of the hair tips.
        x: -width / 2 + w / 2 - 12 - 14 * portrait,
        ground,
        width: w,
        height: h,
        clearance: 0,
        vitalsX: relics.left + 122.5 * meterScale,
        vitalsY: relics.y - relics.slotSize / 2 - 12 - 31 * meterScale,
        intentY: 0,
        targetWidth: 0,
        targetHeight: 0,
    };
}

/** Place each opponent, its shadow, target, intent and HP from the same pose.
 * Slots stay put after a defeat. Bars and targets clear a fully revealed card. */
export function shoulderOpponent(
    frame: ShoulderWindow,
    id: string,
    slot: number,
    paired: boolean
): SculptPose {
    const { width, height, stacked, portrait, meterScale, intentScale } = frame;
    const [, , , w, h] = sculptTiles[id];
    const rear = slot === 1;
    const boss = id.startsWith('b');
    const elite = id.startsWith('e');
    const anchor = paired ? layout.pair[slot] : layout.single;
    const x = width * ((anchor.x / layout.referenceWidth) * (1 - portrait) + anchor.portraitX * portrait - .5);
    const vitalsOffset = layout.vitalsOffset * meterScale;
    // 03B uses top-left reference coordinates. Reserve the aimed card and
    // the lower half of the meter before placing the figure above its label.
    const handLimit = frame.handY + layout.handClearance + vitalsOffset + 16 * meterScale;
    let ground = Math.max(height * (.5 - anchor.floor / layout.referenceHeight), handLimit);
    if (stacked) {
        // In portrait, stagger the opposing pair across the open floor above
        // the raised hand. The last line of HP must also clear the controls.
        const controls = frame.actionY + 76 * frame.controlScale + 88 * meterScale;
        const hero = shoulderHero(frame);
        const heldCard = hero.ground + .82 * hero.height + 80 * meterScale;
        ground = Math.max(-height * .006, controls, heldCard);
        if (rear) ground += height * (.04 + .026 * portrait);
    }
    const hLimit =
        height * (paired ? (rear ? 0.219 : 0.243) : boss ? 0.382 : elite ? 0.341 : 0.288);
    const wLimit = width * (paired
        ? rear ? .168 + .088 * portrait : .19 + .099 * portrait
        : (boss ? .27 : .242) + .19 * portrait);
    const clearance = ['s04', 's09', 's15', 'b05'].indexOf(id) >= 0 ? 17 : 0;
    // Keep the intent clear of the top rail and the corner UI. A tall boss
    // can use the spare space below the 56-unit attack badge.
    const nearCompass = width / 2 + x - (paired ? 66 : 130) * intentScale < 438;
    const intentLimit = height / 2 - (nearCompass ? 264 : 80) - 53 * intentScale;
    const gap = boss || elite ? 30 : layout.intentOffset;
    const bodyLimit = intentLimit - gap * intentScale - ground - clearance;
    const fit = Math.min(wLimit / w, hLimit / h, bodyLimit / h);
    const normalScale = layout.normalScale + portrait * (layout.portraitNormalScale - layout.normalScale);
    const scale = fit * (id.startsWith('s') ? normalScale : 1);
    const bodyHeight = h * scale;
    const bodyWidth = w * scale;
    return {
        x,
        ground,
        width: bodyWidth,
        height: bodyHeight,
        clearance,
        vitalsX: x,
        vitalsY: ground - vitalsOffset,
        intentY: Math.min(intentLimit, ground + clearance + bodyHeight + layout.intentOffset * intentScale),
        // Only the sculpture shrinks. Keep the fitted hit area around it.
        targetWidth: Math.min(w * fit + 24 + 28 * portrait,
            width * (paired ? .207 + .095 * portrait : .31 + .215 * portrait)),
        targetHeight: h * fit + clearance + 14 + 12 * portrait,
    };
}
