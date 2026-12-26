// Rows pair the two aspect ratios used by the desktop game. Display size is
// independent of internal framebuffer quality.
export const RESOLUTION_ROWS = [
    ['1280x720', '1280x800'],
    ['1600x900', '1440x900'],
    ['1920x1080', '1680x1050'],
    ['2560x1440', '1920x1200'],
    ['3840x2160', '2560x1600'],
] as const;

export type ResolutionId = 'auto' | (typeof RESOLUTION_ROWS)[number][number];
export const RESOLUTION_KEY = 'the-end.display.resolution';
const DESKTOP_RENDER_QUALITY = {
    scale: 2,
    maxWidth: 3840,
    maxHeight: 2400,
};

export function isResolution(value: unknown): value is ResolutionId {
    return value === 'auto' || RESOLUTION_ROWS.some(([wide, standard]) => value === wide || value === standard);
}

export function resolutionSize(id: ResolutionId) {
    if (id === 'auto') return null;
    const [width, height] = id.split('x').map(Number);
    return { width, height };
}

export function framebufferSize(
    id: ResolutionId,
    display: { width: number; height: number },
    desktop: boolean,
    maxTextureSize = Number.POSITIVE_INFINITY
) {
    const size = resolutionSize(id) ?? display;
    // Supersampling is a desktop quality policy shared by every display mode.
    // Bound the internal framebuffer proportionally to control GPU memory use.
    const desiredScale = desktop
        ? Math.min(
            DESKTOP_RENDER_QUALITY.scale,
            DESKTOP_RENDER_QUALITY.maxWidth / size.width,
            DESKTOP_RENDER_QUALITY.maxHeight / size.height
        )
        : 1;
    const scale = Math.min(desiredScale, maxTextureSize / Math.max(size.width, size.height));
    return {
        width: Math.floor(size.width * scale),
        height: Math.floor(size.height * scale),
    };
}

export function readResolution(storage: Pick<Storage, 'getItem'>): ResolutionId {
    try {
        const value = storage.getItem(RESOLUTION_KEY);
        if (isResolution(value)) return value;
    } catch {
        // Storage can be unavailable in an embedded browser.
    }
    return 'auto';
}

export function saveResolution(storage: Pick<Storage, 'setItem'>, id: ResolutionId): boolean {
    try {
        storage.setItem(RESOLUTION_KEY, id);
        return true;
    } catch {
        return false;
    }
}
