// Each preset is the requested render size, even when the window scales it to fit.
export const RESOLUTION_ROWS = [
    ['1280x720', '1280x800'],
    ['1600x900', '1440x900'],
    ['1920x1080', '1680x1050'],
    ['2560x1440', '1920x1200'],
    ['3840x2160', '2560x1600'],
] as const;

export type ResolutionId = (typeof RESOLUTION_ROWS)[number][number];
export const DEFAULT_RESOLUTION: ResolutionId = '1920x1080';
export const RESOLUTION_KEY = 'the-end.display.resolution';

export function isResolution(value: unknown): value is ResolutionId {
    return RESOLUTION_ROWS.some(([wide, standard]) => value === wide || value === standard);
}

export function resolutionSize(id: ResolutionId) {
    const [width, height] = id.split('x').map(Number);
    return { width, height };
}

export function framebufferSize(
    id: ResolutionId,
    maxTextureSize = Number.POSITIVE_INFINITY
) {
    const size = resolutionSize(id);
    const longest = Math.max(size.width, size.height);
    const scale = longest > maxTextureSize ? maxTextureSize / longest : 1;
    return {
        width: Math.floor(size.width * scale),
        height: Math.floor(size.height * scale),
    };
}

/** Only native desktop windows have a work-area limit. Keep the saved choice
 * intact if a different monitor requires a smaller preset for this launch. */
export function fittingResolution(id: ResolutionId, limit: { width: number; height: number }): ResolutionId | null {
    const fits = (candidate: ResolutionId) => {
        const size = resolutionSize(candidate);
        return size.width <= limit.width && size.height <= limit.height;
    };
    if (fits(id)) return id;
    for (let i = RESOLUTION_ROWS.length - 1; i >= 0; i--) {
        const preset = RESOLUTION_ROWS[i].find(fits);
        if (preset) return preset;
    }
    return null;
}

export function readResolution(storage: Pick<Storage, 'getItem' | 'setItem'>): ResolutionId {
    try {
        const value = storage.getItem(RESOLUTION_KEY);
        if (isResolution(value)) return value;
        if (value !== null) saveResolution(storage, DEFAULT_RESOLUTION);
    } catch {
        // Storage can be unavailable in an embedded browser.
    }
    return DEFAULT_RESOLUTION;
}

export function saveResolution(storage: Pick<Storage, 'setItem'>, id: ResolutionId): boolean {
    try {
        storage.setItem(RESOLUTION_KEY, id);
        return true;
    } catch {
        return false;
    }
}
