import style from '../../../ashen-labyrinth/interface/theme.json';

// Page sizes only affect presentation and navigation, never the number of rewards rolled.
export const pageSizes = style.pages;

export function pageOf<T>(items: readonly T[], requested: number, size: number) {
    const pages = Math.max(1, Math.ceil(items.length / size));
    const current = Math.max(0, Math.min(requested, pages - 1));
    const first = current * size;
    return { current, pages, items: items.slice(first, first + size) };
}
