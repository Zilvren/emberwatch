import type motion from '../../../config/presentation/motion.json';

type Options = typeof motion.cards;
export type TooltipBounds = { left: number; right: number; top: number };

const opening = /[《“「（【『]/;
const closing = /[，。！？、：；）》”」』】％%·]/;
const numberUnit = /[0-9.%％次点枚张层]/;

// System fallbacks have different Latin metrics. CJK ideographs use one em regardless of the face.
function advance(char: string): number {
    if (char === ' ') return 0.32;
    if (/[A-Z]/.test(char)) return 0.79;
    return /^[ -~]$/.test(char) ? 0.61 : 1;
}
export function tooltipTextWidth(text: string, size: number): number {
    return Math.ceil(Array.from(text).reduce((sum, c) => sum + advance(c), 0) * size);
}

/** Minimize total lines first, then prefer punctuation over breaking a phrase.
 * Explicit line breaks from the workshop survive. Native wrapping remains enabled as a final guard. */
export function tooltipLines(text: string, width: number, font: number, hang = 0): string {
    const limit = (width - 2) / font;
    return text
        .split('\n')
        .map((paragraph) => {
            const chars = Array.from(paragraph),
                size = chars.length;
            const weights = [0];
            for (let i = 0; i < size; i++) weights.push(weights[i] + advance(chars[i]));
            if (weights[size] <= limit) return paragraph;
            const cost = new Array<number>(size + 1).fill(Infinity);
            const end = new Array<number>(size);
            cost[size] = 0;
            for (let i = size - 1; i >= 0; i--) {
                for (let j = i + 1; j <= size; j++) {
                    const used = weights[j] - weights[i];
                    if (used > limit + hang / font) break;
                    const next = chars[j],
                        last = chars[j - 1];
                    if (used > limit && !/[。，、；：]/.test(last)) continue;
                    if (next && (closing.test(next) || opening.test(last))) continue;
                    if (next && /[0-9.]/.test(last) && numberUnit.test(next)) continue;
                    const penalty =
                        j === size
                            ? j - i <= 3
                                ? 300
                                : 0
                            : /[。！？；]/.test(last)
                              ? 0
                              : /[，、：]/.test(last)
                                ? 23
                                : 87;
                    const value = cost[j] + 500 + (limit - used) ** 2 * 0.62 + penalty;
                    if (value < cost[i]) {
                        cost[i] = value;
                        end[i] = j;
                    }
                }
            }
            if (!end[0]) return paragraph;
            const result = [];
            for (let i = 0; i < size; i = end[i]) result.push(chars.slice(i, end[i]).join(''));
            return result.join('\n');
        })
        .join('\n');
}

// Chinese dots and commas sit on the left of the em square. Let their empty right half
// extend into the margin when that keeps a full sentence or phrase together.
export function tooltipBody(text: string, width: number, font: number, padding: number) {
    const hang = Math.min(Math.ceil(font / 2), Math.max(0, padding - 6));
    const lines = tooltipLines(text, width, font, hang);
    const extended = lines.split('\n').some((line) => tooltipTextWidth(line, font) > width - 2);
    return { text: lines, width: width + (extended ? hang : 0) };
}

export function tooltipStatus(status?: string): string | undefined {
    return status?.replace(/([一-龥])(\d+)([一-龥])/g, '$1 $2 $3');
}

export function tooltipHeading(
    title: string,
    meta: string | undefined,
    m: ReturnType<typeof tooltipMetrics>
) {
    const inner = m.width - 2 * m.padding;
    const titleWidth = tooltipTextWidth(title, m.title);
    const metaWidth = tooltipTextWidth(meta ?? '', m.meta) + 4;
    const inline = !!meta && titleWidth + metaWidth + 18 <= inner;
    return { titleWidth, metaWidth, inline };
}

export function tooltipMetrics(options: Options, displayHeight: number, pass = 0) {
    const zoom = Math.min(1.5, Math.max(1, 560 / displayHeight));
    const size = (n: number) => Math.round(n * zoom);
    // Widen the sheet before reducing type in a dense stack.
    const reduce = Math.max(0, pass - 1);
    return {
        width: size(Math.min(440, options.tooltipWidth + 42 * pass)),
        title: size(options.tooltipTitleSize - reduce),
        body: size(Math.max(14, options.tooltipBodySize - reduce)),
        meta: size(options.tooltipMetaSize),
        status: size(options.tooltipStatusSize),
        leading: size(options.tooltipLineGap),
        padding: size(options.tooltipPadding),
        vertical: size(Math.max(6, 11 - reduce)),
        gap: size(options.boxGap),
    };
}

/** Position the two outer edges on the render grid even when a lifted card stops between pixels. */
export function tooltipPosition(
    anchor: TooltipBounds,
    width: number,
    height: number,
    windowWidth: number,
    windowHeight: number,
    gap: number,
    pixel: number
) {
    const halfW = windowWidth / 2,
        halfH = windowHeight / 2;
    const margin = 14;
    const roomR = halfW - margin - anchor.right;
    const roomL = anchor.left + halfW - margin;
    // Open towards the middle when both sides fit. This keeps a fan's outer notes
    // off the energy and turn controls, even on wide landscape screens.
    const bothFit = Math.min(roomR, roomL) >= width + gap;
    const right = roomR >= roomL || (bothFit && roomL - roomR <= gap * 2);
    const left = Math.max(
        -halfW + margin,
        Math.min(halfW - width - margin, right ? anchor.right + gap : anchor.left - gap - width)
    );
    const top = Math.min(halfH - 84, Math.max(-halfH + 16 + height, anchor.top));
    const snap = (v: number) => Math.round(v / pixel) * pixel;
    return {
        x: snap(left) + width / 2,
        y: snap(top) - height / 2,
        side: right ? ('right' as const) : ('left' as const),
    };
}
