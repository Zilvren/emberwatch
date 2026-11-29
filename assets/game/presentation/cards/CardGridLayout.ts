import type { Node } from 'cc';

const ROW_HEIGHT = 328;

/** Card centers are measured from the top of the scroll content. */
export function placeGridCard(node: Node, index: number, columns: number, rowHeight = ROW_HEIGHT): void {
    node.setPosition((index % columns - (columns - 1) / 2) * 224, -174 - Math.floor(index / columns) * rowHeight);
    node.setScale(0.84, 0.84, 1);
}

export function cardGridHeight(count: number, columns: number, minHeight: number, rowHeight = ROW_HEIGHT): number {
    return Math.max(minHeight, Math.ceil(count / columns) * rowHeight + 22);
}
