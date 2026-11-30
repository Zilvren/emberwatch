import type { Node } from 'cc';

const ROW_HEIGHT = 328;

/** Card centers are measured from the top of the scroll content. */
export function placeGridCard(node: Node, index: number, columns: number): void {
    node.setPosition((index % columns - (columns - 1) / 2) * 224, -174 - Math.floor(index / columns) * ROW_HEIGHT);
    node.setScale(0.84, 0.84, 1);
}

export function cardGridHeight(count: number, columns: number, minHeight: number): number {
    return Math.max(minHeight, Math.ceil(count / columns) * ROW_HEIGHT + 22);
}
