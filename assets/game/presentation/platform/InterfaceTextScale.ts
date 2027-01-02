// Match the existing two samples per displayed pixel on card faces. Bound
// individual text canvases, especially for long help pages and large panels.
const MAX_SIDE = 2048;
const MAX_PIXELS = 1024 * 1024;
const MAX_SCALE = 4;

export function interfaceTextScale(
    original: number,
    outputScale: number,
    localScale: number,
    width: number,
    height: number
): number {
    if (!(original > 0 && outputScale > 0 && width > 0 && height > 0)) return original;
    // Title captions, cards, notes, skill labels and map counters already have
    // enlarged backing canvases. Avoid multiplying that density a second time.
    if (Math.abs(localScale) <= 0.55) return original;
    const limit = Math.min(
        MAX_SCALE,
        MAX_SIDE / Math.max(width, height),
        Math.sqrt(MAX_PIXELS / (width * height))
    );
    return Math.max(original, Math.min(2 * outputScale, limit));
}
