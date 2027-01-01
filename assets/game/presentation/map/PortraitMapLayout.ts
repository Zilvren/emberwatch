/** Portrait uses its own stage units. The board still uses the authored world distances. */
export function portraitMapLayout(width: number, height: number, reading: boolean, exit: boolean) {
    if (!(width > 0 && height > width)) return undefined;
    // A desktop side pane can also be taller than wide. Grow its logical
    // camera smoothly instead of inflating a phone-sized toolbar to fill it.
    const wide = Math.min(1, Math.max(0, (width / height - 0.57) / 0.18));
    const fitScale = Math.min(width / 480, height / (660 + 420 * wide));
    const designWidth = width / fitScale;
    const designHeight = height / fitScale;
    const bottom = -designHeight / 2;
    const paperBottom = bottom + (exit ? 260 : 98);
    const paperTop = -bottom - (reading ? 118 : 42);
    const paperHeight = paperTop - paperBottom;
    const scrollWidth = designWidth - 64;
    const scrollHeight = paperHeight - 46;
    const scrollY = (paperTop + paperBottom) / 2 - 5;
    return {
        fitScale,
        designWidth,
        designHeight,
        paperHeight,
        paperY: scrollY + 5,
        scrollWidth,
        scrollHeight,
        scrollY,
        zoomY: bottom + 51,
        exitY: bottom + 140,
        guideY: bottom + 216,
        closeX: designWidth / 2 - 54,
        closeY: -bottom - 75,
        legendWidth: Math.min(420, scrollWidth - 14),
        legendHeight: Math.min(388, scrollHeight - 14),
        popupScale: Math.min(1.45, (scrollWidth - 22) / 268, (scrollHeight - 26) / 172),
    };
}

export type PortraitMapLayout = NonNullable<ReturnType<typeof portraitMapLayout>>;

type MapPoint = { readonly x: number; readonly y: number };

/** When distant branches cannot fit together, keep one reachable target fully in view. */
export function portraitExits(
    player: MapPoint,
    options: readonly MapPoint[],
    layout: PortraitMapLayout,
    zoom: number
): readonly MapPoint[] {
    if (options.length < 2) return options;
    const span = (values: number[]) => (Math.max(...values) - Math.min(...values)) * zoom;
    if (
        span([player.x, ...options.map((p) => p.x)]) <= layout.scrollWidth - 80 &&
        span([player.y, ...options.map((p) => p.y)]) <= layout.scrollHeight - 80
    )
        return options;
    const distance = (point: MapPoint) =>
        Math.max(
            Math.abs(point.x - player.x) / layout.scrollWidth,
            Math.abs(point.y - player.y) / layout.scrollHeight
        );
    return [options.reduce((a, b) => (distance(a) <= distance(b) ? a : b))];
}

/** Centre the current room and its exits without letting a distant branch pull the hero offscreen. */
export function portraitFocus(
    player: number,
    exits: readonly number[],
    viewLength: number,
    worldHalf: number,
    zoom: number
): number {
    const low = Math.min(player, ...exits);
    const high = Math.max(player, ...exits);
    const range = Math.max(0, viewLength / 2 - 68);
    const centre = Math.max(
        player * zoom - range,
        Math.min(player * zoom + range, ((low + high) * zoom) / 2)
    );
    const limit = Math.max(0, worldHalf * zoom - viewLength / 2);
    return Math.max(-limit, Math.min(limit, -centre));
}

export const PORTRAIT_ZOOM = {
    width: 470,
    height: 74,
    out: { x: -193, width: 66 },
    percent: { x: -123, width: 64 },
    in: { x: -53, width: 66 },
    overview: { x: 23, width: 76 },
    locate: { x: 105, width: 76 },
    legend: { x: 187, width: 76 },
};
