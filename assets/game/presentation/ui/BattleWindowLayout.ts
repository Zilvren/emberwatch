/** Distances in battle-local coordinates, measured from the center of the visible window. */
export function battleWindowLayout(frameWidth: number, frameHeight: number) {
    const scale = Math.min(frameWidth / 960, frameHeight / 900);
    const width = frameWidth / scale, height = frameHeight / scale;
    const stacked = width < 1160;
    const edge = width / 2, bottom = -height / 2;
    const actorScale = Math.min(1, width / 1320);
    const healthY = stacked ? Math.max(bottom + 510, -height * .14) : -124;
    const inset = stacked ? 24 : 224;
    // On narrow screens the controls sit together above the raised hand.
    const controlsY = bottom + 371;
    return {
        width, height, scale, stacked, actorScale, healthY,
        // The actors' authored floor and both health bars move as one across aspect ratios.
        worldY: healthY + 124 * actorScale,
        healthX: Math.min(edge - 134, 580),
        pileX: edge - (stacked ? 76 : 110),
        pileY: stacked ? controlsY : bottom + 82,
        energyX: stacked ? -edge + 222 : -edge + 110,
        endX: stacked ? edge - 262 : edge - 110,
        actionY: stacked ? controlsY : bottom + 222,
        handX: 0,
        handY: bottom,
        handWidth: width - inset * 2,
        // Lowering the visible cards must not turn a release over the HUD into a play.
        playAreaBottom: bottom + (stacked ? 463 : 279),
    };
}
