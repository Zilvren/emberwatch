import { terraceFrame } from '../map/TerraceArt';
import { _decorator, Component, Node, Prefab, Sprite, UITransform } from 'cc';
import type { GameReadModel } from '../../core/GameReadModel';
import type { SceneBindings } from '../ui/GameView';
import type { UiState } from '../ui/UiState';
import { missingSynthesisMaterials } from '../../core/content/RecipeCatalog';
import { phrases } from '../InterfaceText';
import { inventoryCardView, supplyTransferView, visibleInventory } from './InventoryViewModel';
import { CardBrowserPage, type PageAction } from './CardBrowserPage';
const say = phrases('InventoryGrid');
const { ccclass, property } = _decorator;

@ccclass('InventoryGrid')
export class InventoryGrid extends Component {
    @property(Prefab) cardPrefab: Prefab = null!;
    private browser?: CardBrowserPage;
    get reader() {
        return this.browser?.readerRoot;
    }
    onDisable() {
        this.browser?.dispose();
        this.browser = undefined;
    }
    fitWindow(w: number, h: number) {
        this.node.getComponent(UITransform)!.setContentSize(w, h);
        this.browser?.fit();
    }
    lateUpdate() {
        this.browser?.tick(10);
    }
    refresh(g: GameReadModel, ui: Readonly<UiState>, scene: SceneBindings, room?: Node) {
        const page = (this.browser ??= new CardBrowserPage(
            this.node,
            g,
            scene,
            this.cardPrefab,
            g.phase === 'battle' ? room : undefined,
            g.phase === 'map' && g.extractionMap?.stage === 1
                ? terraceFrame('painting')
                : g.phase === 'rest'
                  ? scene.screens.rest.getChildByName('Painting')?.getComponent(Sprite)?.spriteFrame
                  : undefined
        ));
        const filter = ui.bagFilter,
            sort = ui.bagSort;
        const stock = filter === 'supplies' || filter === 'overflow';
        const cards = visibleInventory(g, filter, sort).filter(
            (c) => stock || g.content.cards[c.kind].role !== 'supply'
        );
        const key = JSON.stringify([
            filter,
            sort,
            ui.reduced,
            cards.map((c) => [c.id, c.kind, c.zone, c.packedWeight, c.boundMove, c.foil]),
        ]);
        if (key !== page.key) {
            const missing = missingSynthesisMaterials(g.content.catalog.recipes, g.usableCards);
            const option = (id: string, label: string) => ({
                id: 'bag-filter-' + id,
                label,
                selected: filter === id,
                useIcon: true,
            });
            const order = {
                original: say('ordered'),
                name: say('byName'),
                cost: say('byCost'),
                weight: say('byWeight'),
            };
            page.show({
                key,
                title: stock ? say('supplies') : say('deck'),
                items: cards.map((card) => ({
                    kind: card.kind,
                    action: 'inspect-' + card.id,
                    packedWeight: card.packedWeight,
                    instance: { boundMove: card.boundMove, foil: card.foil, reduced: ui.reduced },
                    needed: missing.has(card.kind),
                })),
                backAction: 'modal-close',
                readerBack: 'bag-reader-close',
                inspectAction: 'reader-card',
                filters: stock
                    ? [option('supplies', say('all')), option('overflow', say('safe'))]
                    : [
                          option('all', say('all')),
                          option('deck', say('basic')),
                          option('found', say('found')),
                      ],
                tools: stock
                    ? [
                          { id: 'bag-filter-all', label: say('deck') },
                          { id: 'supply-bag', label: say('inventory') },
                      ]
                    : [
                          { id: 'bag-sort', label: order[sort] },
                          { id: 'bag-filter-supplies', useIcon: true, label: say('supplies') },
                      ],
                empty: stock
                    ? say('bagEmpty')
                    : filter === 'found'
                      ? say('foundEmpty')
                      : say('deckEmpty'),
            });
            page.tick(10);
        }
        const index = ui.bagReader ? cards.findIndex((c) => c.id === ui.inspectedCard) : -1;
        const selected = cards[index];
        if (!selected) {
            page.back();
            return;
        }
        const state = inventoryCardView(selected, g),
            actions: PageAction[] = [];
        if (g.content.cards[selected.kind].role === 'supply') {
            const move = supplyTransferView(selected, g);
            actions.push({
                id: move.actionId,
                payload: selected.id,
                label: move.blocked || move.label,
                disabled: !!move.blocked,
            });
            if (state.canDiscard)
                actions.push({ id: 'discard-' + selected.id, label: state.discardLabel });
        }
        page.inspect(index, actions, state.status);
    }
}
