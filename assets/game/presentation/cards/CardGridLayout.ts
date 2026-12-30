/** All values are measured in local UI units. The scroll clip is independent of content bounds. */
export function cardGridLayout(
    total: number,
    width: number,
    height: number,
    columns: number,
    captioned = false
) {
    const count = Math.max(1, Math.min(columns, Math.floor(width / 178)));
    const pitch = Math.min((width - 20) / count, 228);
    const cardWidth = pitch - 21;
    const row = Math.round((cardWidth * 340) / 224 + (captioned ? 41 : 24));
    // The print is centred on the face. Its caption extends below the last row's half-gap.
    const trailing = captioned && total ? Math.ceil(cardWidth * 0.16) : 0;
    const length = Math.ceil(total / count) * row + 12 + trailing;
    const origin = total <= count && length < height ? (height - length) / 2 : 0;
    return {
        count,
        cardWidth,
        length,
        x: (i: number) => ((i % count) - (Math.min(total, count) - 1) / 2) * pitch,
        y: (i: number) => -6 - origin - (Math.floor(i / count) + 0.5) * row,
    };
}
