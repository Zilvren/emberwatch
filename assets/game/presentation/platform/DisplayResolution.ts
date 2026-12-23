// Rows pair the two aspect ratios used by the desktop game. The same value drives
// the native button, the stored preference and the framebuffer dimensions.
export const RESOLUTION_ROWS = [
    ['1280x720', '1280x800'],
    ['1600x900', '1440x900'],
    ['1920x1080', '1680x1050'],
    ['2560x1440', '1920x1200'],
    ['3840x2160', '2560x1600'],
] as const;

export type ResolutionId = 'auto' | (typeof RESOLUTION_ROWS)[number][number];
export const RESOLUTION_KEY = 'the-end.display.resolution';

export function isResolution(value: unknown): value is ResolutionId {
    return value === 'auto' || RESOLUTION_ROWS.some(([wide, standard]) => value === wide || value === standard);
}

export function resolutionSize(id: ResolutionId) {
    if (id === 'auto') return null;
    const [width, height] = id.split('x').map(Number);
    return { width, height };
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
