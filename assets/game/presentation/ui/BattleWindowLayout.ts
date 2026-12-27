import hud from '../../../config/presentation/battle-hud.json';

/** Distances in battle-local coordinates, measured from the center of the visible window. */
export function battleWindowLayout(frameWidth: number, frameHeight: number, displayHeight = frameHeight) {
    const scale = Math.min(frameWidth / 960, frameHeight / 900);
    const width = frameWidth / scale, height = frameHeight / scale;
    const stacked = width < 1160;
    // The board reaches a 960-unit minimum width before gaining vertical
    // space. Use that space progressively, keeping the desktop poses fixed.
    const portrait = Math.max(0, Math.min(1, (height - 960) / 820));
    const handScale = .93 + .25 * portrait;
    const controlScale = 1 + .23 * portrait;
    const turnScale = stacked ? 1 + .30 * portrait : .84;
    const energyScale = stacked ? controlScale : .86;
    const meterScale = 1 + .42 * portrait;
    // Account for physical screen height without tying label size to framebuffer supersampling.
    const vitalZoom = width > height && displayHeight > 0
        ? Math.max(1, Math.min(hud.vitals.maxScale, hud.vitals.smallScreenHeight / displayHeight, width / 1320))
        : 1;
    const intentScale = 1 + .50 * portrait;
    const edge = width / 2, bottom = -height / 2;
    const actorScale = Math.min(1, width / 1320);
    const healthY = stacked ? Math.max(bottom + 510, -height * .14) : -124;
    // Center the resting hand symmetrically between draw and discard piles;
    // End Turn sits above the outer resting card's top edge.
    const inset = stacked ? 24 : 138;
    // On narrow screens the controls sit together above the raised hand.
    const controlsY = bottom + 371 + 112 * portrait;
    return {
        width, height, scale, stacked, actorScale, healthY,
        portrait, handScale, controlScale, energyScale, turnScale, meterScale, vitalZoom, intentScale,
        // The actors' authored floor and both health bars move as one across aspect ratios.
        worldY: healthY + 124 * actorScale,
        healthX: Math.min(edge - 134, 580),
        pileX: edge - (stacked ? 76 + 13 * portrait : 76),
        pileY: stacked ? controlsY : bottom + 78,
        energyX: stacked ? -edge + 222 + 40 * portrait : -edge + 78,
        endX: stacked ? edge - 262 - 42 * portrait : edge - 86,
        actionY: stacked ? controlsY : bottom + 222,
        handX: 0,
        handY: bottom,
        handWidth: width - inset * 2,
        // Lowering the visible cards must not turn a release over the HUD into a play.
        playAreaBottom: bottom + (stacked ? 463 + 124 * portrait : 279),
    };
}

/** Keep the camera crop, including its shake margin, when the overlay has
 * a different local scale. The original painting remains a static fallback. */
export function battlefieldCrop(
    frame: ReturnType<typeof battleWindowLayout>,
    aspect: number,
    localWidth = frame.width
) {
    const factor = localWidth / frame.width;
    const rise = frame.height * .12 * frame.portrait;
    const height = Math.max(frame.height + 12 + rise, (frame.width + 16) / aspect);
    return { width: height * aspect * factor, height: height * factor, y: rise * factor / 2 };
}
