import { Button, instantiate, Node, Prefab } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import { SelectableCard, type CardInstanceOptions } from './SelectableCard';
import type { SuitFaceContext } from './SuitFace';
export interface BrowseCard {
    kind: string;
    action: string;
    payload?: string;
    status?: string;
    suit?: SuitFaceContext;
    instance?: CardInstanceOptions;
    packedWeight?: number;
    selected?: boolean;
    needed?: boolean;
}
export function showPrint(
    view: SelectableCard,
    game: GameReadModel,
    item: BrowseCard,
    enabled = true
) {
    view.show(
        item.kind,
        game,
        item.action,
        !!item.selected,
        item.status ?? '',
        enabled,
        '',
        item.needed ?? false,
        item.packedWeight,
        item.suit,
        item.instance
    );
    if (view.action) view.action.payload = item.payload ?? '';
}
export function printCard(source: Prefab, parent: Node, name: string) {
    const n = instantiate(source);
    n.parent = parent;
    n.active = true;
    n.name = name;
    return n.getComponent(SelectableCard) ?? n.getComponentInChildren(SelectableCard)!;
}
export function setReadOnly(view: SelectableCard) {
    view.hoverTooltipEnabled = false;
    view.enabled = false;
    for (const b of view.node.getComponentsInChildren(Button)) b.enabled = false;
    const b = view.node.getComponent(Button);
    if (b) b.enabled = false;
}
